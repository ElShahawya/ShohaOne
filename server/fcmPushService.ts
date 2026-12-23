import crypto from 'crypto';
import type { App as AdminApp } from 'firebase-admin/app';
import type { Messaging, MulticastMessage, BatchResponse } from 'firebase-admin/messaging';
import type { Firestore as AdminFirestore } from 'firebase-admin/firestore';

export interface StoredPushDevice {
  id: string; // deterministic doc/key: `${userId || 'guest'}_${deviceId}` or hash of token
  deviceId: string;
  fcmToken: string;
  userId?: string;
  platform: string;
  userAgent?: string;
  accountOptIn: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PushDispatchPayload {
  id?: string;
  idempotencyKey?: string;
  title: string;
  body: string;
  category?: string;
  targetPage?: string;
  url?: string;
  urgent?: boolean;
  dataOnly?: boolean;
  targetUserIds?: string[];
  extraData?: Record<string, string>;
}

export interface PushDispatchResult {
  ok: boolean;
  notificationId: string;
  deduplicated: boolean;
  fcmAdminReady: boolean;
  targetedTokens: number;
  delivered: number;
  failed: number;
  retriedCount: number;
  cleanedTokens: number;
  error?: string;
}

export interface ScheduledPushJob {
  id: string;
  title: string;
  body: string;
  category: string;
  targetPage?: string;
  url?: string;
  urgent?: boolean;
  dataOnly?: boolean;
  targetUserIds?: string[];
  fireAtIso: string;
  status: 'pending' | 'processing' | 'sent' | 'failed' | 'cancelled';
  attempts: number;
  lastError?: string;
  result?: { delivered: number; failed: number; cleanedTokens: number };
  createdAt: string;
  updatedAt: string;
}

export interface MessagingLike {
  sendEachForMulticast(message: MulticastMessage): Promise<BatchResponse>;
}

const PERMANENT_TOKEN_ERROR_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/mismatched-credential',
  'messaging/invalid-argument'
]);

const TRANSIENT_ERROR_CODES = new Set([
  'messaging/internal-error',
  'messaging/server-unavailable',
  'messaging/quota-exceeded',
  'messaging/third-party-auth-error'
]);

const FCM_BATCH_SIZE = 500;
const IDEMPOTENCY_TTL_MS = 15 * 60 * 1000;
const RETRY_DELAYS_MS = [400, 1200, 2800];

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function hashKey(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, 24);
}

export class FcmPushService {
  private adminApp: AdminApp | null = null;
  private messagingClient: MessagingLike | null = null;
  private firestoreClient: AdminFirestore | null = null;
  private initAttempted = false;
  private initError: string | null = null;
  private projectId: string;

  // In-memory mirrors (fast reads + zero-cost local/dev fallback)
  private devicesByToken = new Map<string, StoredPushDevice>();
  private scheduledJobs = new Map<string, ScheduledPushJob>();
  private recentIdempotencyKeys = new Map<string, number>();
  private schedulerTimer: ReturnType<typeof setInterval> | null = null;

  constructor(projectId = 'shoha-one', injectedMessaging?: MessagingLike) {
    this.projectId = projectId;
    if (injectedMessaging) {
      this.messagingClient = injectedMessaging;
      this.initAttempted = true;
    }
  }

  /**
   * Lazily initializes Firebase Admin SDK from environment credentials
   * (FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS / GCP ADC).
   */
  async ensureAdminReady(): Promise<boolean> {
    if (this.messagingClient) return true;
    if (this.initAttempted) return false;
    this.initAttempted = true;

    try {
      const adminAppMod = await import('firebase-admin/app');
      const adminMsgMod = await import('firebase-admin/messaging');
      const adminFsMod = await import('firebase-admin/firestore');

      const existingApps = adminAppMod.getApps();
      if (existingApps.length > 0) {
        this.adminApp = existingApps[0];
      } else {
        const saJsonRaw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
        if (saJsonRaw) {
          const parsed = JSON.parse(saJsonRaw) as Record<string, string>;
          this.adminApp = adminAppMod.initializeApp({
            credential: adminAppMod.cert(parsed as unknown as Parameters<typeof adminAppMod.cert>[0]),
            projectId: parsed.project_id || this.projectId
          });
        } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
          this.adminApp = adminAppMod.initializeApp({
            credential: adminAppMod.applicationDefault(),
            projectId: this.projectId
          });
        } else {
          // No server service-account credentials configured in this environment
          this.initError = 'FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS not set';
          return false;
        }
      }

      this.messagingClient = adminMsgMod.getMessaging(this.adminApp) as unknown as Messaging;
      try {
        const dbId = (process.env.FIREBASE_DATABASE_ID || process.env.VITE_FIREBASE_DATABASE_ID || '').trim();
        this.firestoreClient = dbId && dbId !== '(default)'
          ? adminFsMod.getFirestore(this.adminApp, dbId)
          : adminFsMod.getFirestore(this.adminApp);
      } catch {
        this.firestoreClient = null;
      }

      return true;
    } catch (err) {
      this.initError = err instanceof Error ? err.message : String(err);
      return false;
    }
  }

  isFcmAdminReady(): boolean {
    return Boolean(this.messagingClient);
  }

  getInitError(): string | null {
    return this.initError;
  }

  // ==================== DEVICE TOKEN REGISTRY ====================

  async registerDevice(input: {
    fcmToken: string;
    deviceId?: string;
    userId?: string;
    platform?: string;
    userAgent?: string;
    accountOptIn?: boolean;
  }): Promise<StoredPushDevice> {
    const token = input.fcmToken.trim();
    const deviceId = (input.deviceId || hashKey(token)).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const now = new Date().toISOString();
    const prev = this.devicesByToken.get(token);

    const record: StoredPushDevice = {
      id: input.userId ? `${input.userId}_${deviceId}` : `guest_${deviceId}`,
      deviceId,
      fcmToken: token,
      userId: input.accountOptIn !== false ? input.userId : undefined,
      platform: (input.platform || 'web').slice(0, 40),
      userAgent: input.userAgent?.slice(0, 180),
      accountOptIn: input.accountOptIn !== false,
      isActive: true,
      createdAt: prev?.createdAt || now,
      updatedAt: now
    };

    // Remove any older token registered for the exact same (userId + deviceId) to avoid token drift duplicates
    for (const [oldTok, dev] of this.devicesByToken.entries()) {
      if (oldTok !== token && dev.deviceId === deviceId && dev.userId === record.userId) {
        this.devicesByToken.delete(oldTok);
      }
    }
    this.devicesByToken.set(token, record);

    if (this.firestoreClient && record.userId) {
      this.firestoreClient
        .collection('push_subscriptions')
        .doc(record.id)
        .set(
          {
            userId: record.userId,
            deviceId: record.deviceId,
            token: record.fcmToken,
            platform: record.platform,
            isActive: true,
            updatedAt: record.updatedAt
          },
          { merge: true }
        )
        .catch(() => {});
    }

    return record;
  }

  async unregisterDevice(input: { fcmToken?: string; deviceId?: string; userId?: string }): Promise<boolean> {
    let removed = false;
    const tok = input.fcmToken?.trim();
    if (tok && this.devicesByToken.has(tok)) {
      const dev = this.devicesByToken.get(tok)!;
      this.devicesByToken.delete(tok);
      removed = true;
      if (this.firestoreClient && dev.id) {
        this.firestoreClient.collection('push_subscriptions').doc(dev.id).delete().catch(() => {});
      }
    }
    if (input.deviceId) {
      for (const [k, dev] of this.devicesByToken.entries()) {
        if (dev.deviceId === input.deviceId && (!input.userId || dev.userId === input.userId)) {
          this.devicesByToken.delete(k);
          removed = true;
          if (this.firestoreClient) {
            this.firestoreClient.collection('push_subscriptions').doc(dev.id).delete().catch(() => {});
          }
        }
      }
    }
    return removed;
  }

  async cleanupStaleTokens(tokens: string[]): Promise<number> {
    if (tokens.length === 0) return 0;
    let cleaned = 0;
    for (const token of tokens) {
      const dev = this.devicesByToken.get(token);
      if (dev) {
        this.devicesByToken.delete(token);
        cleaned++;
        if (this.firestoreClient) {
          this.firestoreClient.collection('push_subscriptions').doc(dev.id).delete().catch(() => {});
        }
      }
    }

    // Also remove from Firestore if token existed only in Firestore
    if (this.firestoreClient) {
      for (const token of tokens) {
        try {
          const snap = await this.firestoreClient
            .collection('push_subscriptions')
            .where('token', '==', token)
            .limit(5)
            .get();
          for (const d of snap.docs) {
            await d.ref.delete();
            if (cleaned === 0) cleaned++;
          }
        } catch {}
      }
    }

    return cleaned;
  }

  async collectActiveTokens(targetUserIds?: string[]): Promise<string[]> {
    const tokenSet = new Set<string>();
    const targetSet = targetUserIds && targetUserIds.length > 0 ? new Set(targetUserIds) : null;

    // 1. Collect from fast in-memory registry
    for (const dev of this.devicesByToken.values()) {
      if (!dev.isActive || !dev.fcmToken) continue;
      if (targetSet && (!dev.userId || !targetSet.has(dev.userId))) continue;
      tokenSet.add(dev.fcmToken);
    }

    // 2. Merge persisted tokens from Firestore push_subscriptions (if Admin SDK is ready)
    if (this.firestoreClient) {
      try {
        const snap = await this.firestoreClient.collection('push_subscriptions').limit(2000).get();
        for (const docSnap of snap.docs) {
          const data = docSnap.data() as { token?: string; userId?: string; isActive?: boolean };
          if (data.isActive === false || !data.token) continue;
          if (targetSet && (!data.userId || !targetSet.has(data.userId))) continue;
          tokenSet.add(data.token);
        }
      } catch {}
    }

    return Array.from(tokenSet);
  }

  getStats() {
    return {
      fcmAdminReady: this.isFcmAdminReady(),
      registeredDevices: this.devicesByToken.size,
      scheduledPending: Array.from(this.scheduledJobs.values()).filter(j => j.status === 'pending').length,
      scheduledTotal: this.scheduledJobs.size,
      initError: this.initError
    };
  }

  // ==================== IDEMPOTENCY / DEDUP ====================

  private checkAndMarkIdempotency(key: string): boolean {
    const now = Date.now();
    // Prune expired entries
    for (const [k, exp] of this.recentIdempotencyKeys.entries()) {
      if (exp <= now) this.recentIdempotencyKeys.delete(k);
    }
    if (this.recentIdempotencyKeys.has(key)) {
      return true; // Duplicate!
    }
    this.recentIdempotencyKeys.set(key, now + IDEMPOTENCY_TTL_MS);
    return false;
  }

  // ==================== FCM HTTP v1 DISPATCH + RETRY + CLEANUP ====================

  async sendNotification(payload: PushDispatchPayload): Promise<PushDispatchResult> {
    const notificationId = (payload.id || `push_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).trim();
    const idempKey = (payload.idempotencyKey || notificationId).trim();

    if (this.checkAndMarkIdempotency(idempKey)) {
      return {
        ok: true,
        notificationId,
        deduplicated: true,
        fcmAdminReady: this.isFcmAdminReady(),
        targetedTokens: 0,
        delivered: 0,
        failed: 0,
        retriedCount: 0,
        cleanedTokens: 0
      };
    }

    const ready = await this.ensureAdminReady();
    const tokens = await this.collectActiveTokens(payload.targetUserIds);

    if (!ready || !this.messagingClient) {
      return {
        ok: true,
        notificationId,
        deduplicated: false,
        fcmAdminReady: false,
        targetedTokens: tokens.length,
        delivered: 0,
        failed: 0,
        retriedCount: 0,
        cleanedTokens: 0,
        error: this.initError || 'Firebase Admin SDK credentials not configured'
      };
    }

    if (tokens.length === 0) {
      return {
        ok: true,
        notificationId,
        deduplicated: false,
        fcmAdminReady: true,
        targetedTokens: 0,
        delivered: 0,
        failed: 0,
        retriedCount: 0,
        cleanedTokens: 0
      };
    }

    const targetUrl =
      payload.url || (payload.targetPage ? `./?page=${encodeURIComponent(payload.targetPage)}` : './');
    const isUrgent = Boolean(payload.urgent || payload.category === 'urgent' || payload.category === 'emergency');
    const dataOnly = payload.dataOnly !== false; // Default to Data-only for full SW control & zero duplicates

    const dataPayload: Record<string, string> = {
      id: notificationId,
      tag: `shaha-push-${notificationId}`,
      title: payload.title.slice(0, 160),
      body: payload.body.slice(0, 1000),
      category: payload.category || 'general',
      targetPage: payload.targetPage || '',
      url: targetUrl,
      urgent: isUrgent ? 'true' : 'false',
      sentAt: new Date().toISOString(),
      ...(payload.extraData || {})
    };

    let delivered = 0;
    let failed = 0;
    let retriedCount = 0;
    const staleTokens: string[] = [];

    // Process in FCM-compliant chunks of 500 tokens
    for (let i = 0; i < tokens.length; i += FCM_BATCH_SIZE) {
      let pendingBatch = tokens.slice(i, i + FCM_BATCH_SIZE);
      let attempt = 0;

      while (pendingBatch.length > 0) {
        const multicastMsg: MulticastMessage = {
          tokens: pendingBatch,
          data: dataPayload,
          ...(dataOnly
            ? {}
            : {
                notification: {
                  title: dataPayload.title,
                  body: dataPayload.body
                }
              }),
          webpush: {
            headers: {
              Urgency: isUrgent ? 'high' : 'normal',
              TTL: isUrgent ? '3600' : '86400'
            },
            fcmOptions: {
              link: targetUrl
            }
          }
        };

        try {
          const batchRes = await this.messagingClient.sendEachForMulticast(multicastMsg);
          const nextRetryTokens: string[] = [];

          batchRes.responses.forEach((resp, idx) => {
            const tok = pendingBatch[idx];
            if (resp.success) {
              delivered++;
            } else {
              const code = resp.error?.code || '';
              if (PERMANENT_TOKEN_ERROR_CODES.has(code)) {
                staleTokens.push(tok);
                failed++;
              } else if (TRANSIENT_ERROR_CODES.has(code) && attempt < RETRY_DELAYS_MS.length) {
                nextRetryTokens.push(tok);
              } else {
                failed++;
              }
            }
          });

          if (nextRetryTokens.length > 0 && attempt < RETRY_DELAYS_MS.length) {
            const delayMs = RETRY_DELAYS_MS[attempt];
            attempt++;
            retriedCount += nextRetryTokens.length;
            await sleep(delayMs);
            pendingBatch = nextRetryTokens;
          } else {
            break;
          }
        } catch {
          if (attempt < RETRY_DELAYS_MS.length) {
            const delayMs = RETRY_DELAYS_MS[attempt];
            attempt++;
            retriedCount += pendingBatch.length;
            await sleep(delayMs);
          } else {
            failed += pendingBatch.length;
            break;
          }
        }
      }
    }

    const cleanedTokens = await this.cleanupStaleTokens(staleTokens);

    return {
      ok: true,
      notificationId,
      deduplicated: false,
      fcmAdminReady: true,
      targetedTokens: tokens.length,
      delivered,
      failed,
      retriedCount,
      cleanedTokens
    };
  }

  // ==================== SCHEDULED NOTIFICATIONS QUEUE ====================

  async scheduleNotification(input: {
    title: string;
    body: string;
    category?: string;
    targetPage?: string;
    url?: string;
    urgent?: boolean;
    dataOnly?: boolean;
    targetUserIds?: string[];
    fireAtIso: string;
  }): Promise<ScheduledPushJob> {
    const fireTime = new Date(input.fireAtIso).getTime();
    if (!Number.isFinite(fireTime)) {
      throw new Error('تاريخ الجدولة غير صالح');
    }

    const now = new Date().toISOString();
    const job: ScheduledPushJob = {
      id: `sched_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      title: input.title.trim().slice(0, 160),
      body: input.body.trim().slice(0, 1000),
      category: input.category || 'general',
      targetPage: input.targetPage,
      url: input.url,
      urgent: Boolean(input.urgent),
      dataOnly: input.dataOnly !== false,
      targetUserIds: input.targetUserIds,
      fireAtIso: new Date(fireTime).toISOString(),
      status: 'pending',
      attempts: 0,
      createdAt: now,
      updatedAt: now
    };

    this.scheduledJobs.set(job.id, job);

    if (this.firestoreClient) {
      this.firestoreClient
        .collection('scheduled_notifications')
        .doc(job.id)
        .set(job)
        .catch(() => {});
    }

    return job;
  }

  listScheduledNotifications(): ScheduledPushJob[] {
    return Array.from(this.scheduledJobs.values()).sort((a, b) =>
      a.fireAtIso.localeCompare(b.fireAtIso)
    );
  }

  async cancelScheduledNotification(id: string): Promise<boolean> {
    const job = this.scheduledJobs.get(id);
    if (!job || job.status !== 'pending') return false;
    job.status = 'cancelled';
    job.updatedAt = new Date().toISOString();
    if (this.firestoreClient) {
      this.firestoreClient
        .collection('scheduled_notifications')
        .doc(id)
        .set({ status: 'cancelled', updatedAt: job.updatedAt }, { merge: true })
        .catch(() => {});
    }
    return true;
  }

  async processDueScheduledNotifications(nowMs = Date.now()): Promise<number> {
    let processed = 0;
    for (const job of this.scheduledJobs.values()) {
      if (job.status !== 'pending') continue;
      if (new Date(job.fireAtIso).getTime() > nowMs) continue;

      job.status = 'processing';
      job.attempts += 1;
      job.updatedAt = new Date().toISOString();

      try {
        const res = await this.sendNotification({
          id: job.id,
          idempotencyKey: job.id,
          title: job.title,
          body: job.body,
          category: job.category,
          targetPage: job.targetPage,
          url: job.url,
          urgent: job.urgent,
          dataOnly: job.dataOnly,
          targetUserIds: job.targetUserIds
        });
        job.status = 'sent';
        job.result = {
          delivered: res.delivered,
          failed: res.failed,
          cleanedTokens: res.cleanedTokens
        };
        job.updatedAt = new Date().toISOString();
        processed++;
      } catch (err) {
        job.status = job.attempts >= 3 ? 'failed' : 'pending';
        job.lastError = err instanceof Error ? err.message : String(err);
        job.updatedAt = new Date().toISOString();
      }

      if (this.firestoreClient) {
        this.firestoreClient
          .collection('scheduled_notifications')
          .doc(job.id)
          .set(job, { merge: true })
          .catch(() => {});
      }
    }
    return processed;
  }

  startScheduler(intervalMs = 30_000): void {
    if (this.schedulerTimer) return;
    this.schedulerTimer = setInterval(() => {
      void this.processDueScheduledNotifications();
    }, intervalMs);
    this.schedulerTimer.unref?.();
  }

  stopScheduler(): void {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }
}
