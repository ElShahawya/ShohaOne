import { getApp } from 'firebase/app';
import { doc, setDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { readCache, scheduleCacheWrite } from './storage';

export type PushSupportState = 'granted' | 'denied' | 'default' | 'unsupported';

const PUSH_TOKEN_KEY = 'shaha_web_push_token_v1';
const PUSH_SUB_KEY = 'shaha_web_push_sub_v1';
const PUSH_OPTIN_KEY = 'shaha_push_account_optin_v1';
const REMINDERS_KEY = 'shaha_personal_reminders_v1';

export interface PersonalReminder {
  id: string;
  title: string;
  body: string;
  fireAtIso: string;
  fired?: boolean;
  createdAt: string;
}

export interface PushDiagnostics {
  permission: PushSupportState;
  swActive: boolean;
  isStandalonePwa: boolean;
  hasCloudPushSubscription: boolean;
  periodicSyncSupported: boolean;
  channelMode: 'fcm_and_webpush' | 'webpush' | 'fcm' | 'sw_periodic_bg' | 'disabled';
  accountOptIn: boolean;
}

function getApiBase(): string {
  return (
    ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || '')
      .replace(/\/+$/, '')
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function getRuntimeFirebaseConfig(): { projectId: string; databaseId: string; vapidKey: string } {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
  let cached: Record<string, string> = {};
  try {
    const raw = localStorage.getItem('shaha_fb_cfg_v1');
    if (raw) cached = JSON.parse(raw) as Record<string, string>;
  } catch {}
  return {
    projectId: env.VITE_FIREBASE_PROJECT_ID || cached.projectId || 'shoha-one',
    databaseId: env.VITE_FIREBASE_DATABASE_ID || cached.databaseId || '(default)',
    vapidKey: (env.VITE_FIREBASE_VAPID_KEY || cached.vapidKey || '').trim()
  };
}

export function getPushPermissionState(): PushSupportState {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return 'unsupported';
  }
  return Notification.permission as PushSupportState;
}

export function getSavedPushToken(): string | null {
  try {
    return localStorage.getItem(PUSH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getAccountPushOptIn(): boolean {
  return readCache<boolean>(PUSH_OPTIN_KEY, true);
}

export async function postMessageToSw(message: Record<string, unknown>): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    const target = reg.active || navigator.serviceWorker.controller;
    if (target) {
      target.postMessage(message);
      return true;
    }
  } catch {}
  return false;
}

/**
 * Sync Firebase project ID, quiet hours, and last seen broadcast into sw.js IndexedDB
 * so background periodic sync & push events know exact project and user preferences.
 */
export async function syncServiceWorkerBackgroundState(extra?: {
  lastSeenBroadcastId?: string;
  prefs?: { quietHoursEnabled?: boolean; quietHoursStart?: string; quietHoursEnd?: string };
}): Promise<void> {
  const fb = getRuntimeFirebaseConfig();
  await postMessageToSw({
    type: 'SYNC_SW_CONFIG',
    payload: {
      firebaseConfig: { projectId: fb.projectId, databaseId: fb.databaseId },
      lastSeenBroadcastId: extra?.lastSeenBroadcastId,
      prefs: extra?.prefs
    }
  });
  await postMessageToSw({
    type: 'SYNC_REMINDERS',
    payload: getScheduledReminders()
  });
}

export async function markSwBroadcastSeen(id: string): Promise<void> {
  if (!id) return;
  await postMessageToSw({ type: 'MARK_BROADCAST_SEEN', id });
}

export function setAccountPushOptIn(enabled: boolean): void {
  scheduleCacheWrite(PUSH_OPTIN_KEY, enabled, 50);
  const uid = auth?.currentUser?.uid;
  if (db && uid) {
    // Uses valid firestore.rules path: /users/{userId}/private_hub/{docId}
    setDoc(
      doc(db, 'users', uid, 'private_hub', 'push_device'),
      {
        pushOptIn: enabled,
        fcmToken: enabled ? getSavedPushToken() || '' : '',
        updatedAt: new Date().toISOString()
      },
      { merge: true }
    ).catch(() => {});
  }
}

async function fetchBackendVapidKey(): Promise<string> {
  const runtime = getRuntimeFirebaseConfig();
  if (runtime.vapidKey) return runtime.vapidKey;
  const apiBase = getApiBase();
  try {
    const res = await fetch(`${apiBase}/api/push/vapid-public-key`);
    if (res.ok) {
      const data = (await res.json()) as { publicKey?: string };
      if (data.publicKey) return data.publicKey.trim();
    }
  } catch {}
  return '';
}

async function saveSubscriptionToBackend(payload: {
  fcmToken?: string;
  subscription?: PushSubscriptionJSON;
  userId?: string;
  email?: string;
  accountOptIn: boolean;
}): Promise<void> {
  const apiBase = getApiBase();
  try {
    await fetch(`${apiBase}/api/push/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch {
    // Non-blocking fallback
  }
}

export async function getPushDiagnostics(): Promise<PushDiagnostics> {
  const permission = getPushPermissionState();
  const isStandalonePwa =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true);

  let swActive = false;
  let hasWebPushSub = false;
  let periodicSyncSupported = false;

  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration('./sw.js') || (await navigator.serviceWorker.getRegistration());
      swActive = Boolean(reg?.active);
      periodicSyncSupported = Boolean(reg && 'periodicSync' in reg);
      if (reg && 'pushManager' in reg) {
        const sub = await reg.pushManager.getSubscription();
        hasWebPushSub = Boolean(sub);
      }
    } catch {}
  }

  const hasFcm = Boolean(getSavedPushToken());
  const hasCloudPushSubscription = hasWebPushSub || hasFcm;
  const channelMode: PushDiagnostics['channelMode'] =
    permission !== 'granted'
      ? 'disabled'
      : hasFcm && hasWebPushSub
      ? 'fcm_and_webpush'
      : hasFcm
      ? 'fcm'
      : hasWebPushSub
      ? 'webpush'
      : 'sw_periodic_bg';

  return {
    permission,
    swActive,
    isStandalonePwa,
    hasCloudPushSubscription,
    periodicSyncSupported,
    channelMode,
    accountOptIn: getAccountPushOptIn()
  };
}

export interface EnablePushResult {
  ok: boolean;
  permission: PushSupportState;
  token?: string;
  mode: 'fcm' | 'webpush' | 'sw_periodic_bg' | 'blocked';
  message: string;
}

export async function triggerSwNotification(payload: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  urgent?: boolean;
}): Promise<boolean> {
  if (getPushPermissionState() !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    if (reg.active) {
      reg.active.postMessage({ type: 'SHOW_NOTIFICATION', payload });
      return true;
    }
    await reg.showNotification(payload.title, {
      body: payload.body,
      icon: './brand-icon.svg',
      badge: './brand-icon.svg',
      dir: 'rtl',
      lang: 'ar',
      tag: payload.tag || `shaha-${Date.now()}`,
      data: { url: payload.url || './' }
    });
    return true;
  } catch {
    try {
      new Notification(payload.title, {
        body: payload.body,
        icon: './brand-icon.svg',
        dir: 'rtl',
        lang: 'ar'
      });
      return true;
    } catch {
      return false;
    }
  }
}

export async function enableDeviceWebPush(linkToAccount = true): Promise<EnablePushResult> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return {
      ok: false,
      permission: 'unsupported',
      mode: 'blocked',
      message: 'هذا المتصفح لا يدعم إشعارات الخلفية.'
    };
  }

  const permission = (await Notification.requestPermission()) as PushSupportState;
  if (permission !== 'granted') {
    return {
      ok: false,
      permission,
      mode: 'blocked',
      message: 'تم رفض إذن الإشعارات. يمكنك السماح به من إعدادات المتصفح.'
    };
  }

  // Ensure Service Worker v9 is registered and ready
  let registration = await navigator.serviceWorker.ready.catch(() => null);
  if (!registration) {
    try {
      registration = await navigator.serviceWorker.register('./sw.js');
    } catch {}
  }

  // Sync Firebase project config & reminders into Service Worker IndexedDB
  await syncServiceWorkerBackgroundState();

  // Register Periodic Background Sync & One-Off Sync (works even when browser is closed on PWA-capable browsers)
  if (registration) {
    if ('periodicSync' in registration) {
      try {
        await (
          registration as unknown as {
            periodicSync: { register: (tag: string, opts: { minInterval: number }) => Promise<void> };
          }
        ).periodicSync.register('shaha-live-broadcasts', { minInterval: 15 * 60 * 1000 });
      } catch {}
    }
    if ('sync' in registration) {
      try {
        await (registration as unknown as { sync: { register: (tag: string) => Promise<void> } }).sync.register(
          'shaha-check-notifications'
        );
      } catch {}
    }
  }

  const vapidKey = await fetchBackendVapidKey();
  const uid = auth?.currentUser?.uid;
  const email = auth?.currentUser?.email || undefined;

  let fcmToken: string | undefined;
  let webPushSub: PushSubscriptionJSON | undefined;

  // Channel A: Firebase Cloud Messaging (FCM) Web Push
  if (vapidKey && registration) {
    try {
      const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
      if (await isSupported()) {
        const app = getApp();
        const messaging = getMessaging(app);
        const token = await getToken(messaging, {
          vapidKey,
          serviceWorkerRegistration: registration
        });
        if (token) {
          fcmToken = token;
          try {
            localStorage.setItem(PUSH_TOKEN_KEY, token);
          } catch {}
        }
      }
    } catch {}
  }

  // Channel B: Standard W3C PushManager Subscription (works with any VAPID Push Server)
  if (vapidKey && registration && 'pushManager' in registration) {
    try {
      let sub = await registration.pushManager.getSubscription();
      if (!sub) {
        sub = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey) as unknown as BufferSource
        });
      }
      if (sub) {
        webPushSub = sub.toJSON();
        scheduleCacheWrite(PUSH_SUB_KEY, webPushSub, 50);
      }
    } catch {}
  }

  // Persist to user's private_hub in Firestore (if opted in) + backend push registry
  if (linkToAccount && db && uid) {
    setDoc(
      doc(db, 'users', uid, 'private_hub', 'push_device'),
      {
        pushOptIn: true,
        fcmToken: fcmToken || '',
        endpoint: webPushSub?.endpoint || '',
        updatedAt: new Date().toISOString()
      },
      { merge: true }
    ).catch(() => {});
  }
  scheduleCacheWrite(PUSH_OPTIN_KEY, linkToAccount, 50);

  if (fcmToken || webPushSub) {
    void saveSubscriptionToBackend({
      fcmToken,
      subscription: webPushSub,
      userId: linkToAccount ? uid : undefined,
      email: linkToAccount ? email : undefined,
      accountOptIn: linkToAccount
    });
  }

  if (fcmToken) {
    return {
      ok: true,
      permission: 'granted',
      token: fcmToken,
      mode: 'fcm',
      message: 'تم تفعيل إشعارات الخلفية السحابية (FCM + Service Worker) بنجاح حتى عند إغلاق المتصفح.'
    };
  }

  if (webPushSub) {
    return {
      ok: true,
      permission: 'granted',
      mode: 'webpush',
      message: 'تم تفعيل إشعارات الدفع في الخلفية (Web Push) بنجاح حتى عند إغلاق المتصفح.'
    };
  }

  return {
    ok: true,
    permission: 'granted',
    mode: 'sw_periodic_bg',
    message:
      'تم تفعيل إشعارات الجهاز والمزامنة الخلفية (Service Worker v9). يُنصح بتثبيت شها ون على الشاشة الرئيسية لضمان وصول التنبيهات في الخلفية باستمرار.'
  };
}

/**
 * Called by Admin when sending an instant broadcast to also trigger real Web Push / FCM delivery
 * via the backend API for devices whose browser is completely closed.
 */
export async function dispatchAdminPushBroadcast(payload: {
  id: string;
  title: string;
  body: string;
  category: string;
  targetPage?: string;
}): Promise<{ delivered: number; attempted: boolean }> {
  const apiBase = getApiBase();
  const token = (() => {
    try {
      return localStorage.getItem('shaha_admin_token') || '';
    } catch {
      return '';
    }
  })();

  try {
    const res = await fetch(`${apiBase}/api/push/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      const data = (await res.json()) as { delivered?: number };
      return { delivered: Number(data.delivered || 0), attempted: true };
    }
  } catch {}
  return { delivered: 0, attempted: false };
}

export async function sendTestDeviceNotification(): Promise<boolean> {
  return triggerSwNotification({
    title: 'شها ون | SHAHA ONE',
    body: 'إشعارات الخلفية مفعّلة بنجاح! ستصلك تنبيهات الإدارة والتذكيرات والأخبار الهامة فوراً.',
    tag: 'shaha-test-notif',
    url: './?page=account&tab=notifications'
  });
}

// ==================== PERSONAL REMINDERS ENGINE (SYNCED TO SW INDEXEDDB) ====================
export function getScheduledReminders(): PersonalReminder[] {
  return readCache<PersonalReminder[]>(REMINDERS_KEY, []);
}

export function addScheduledReminder(
  title: string,
  body: string,
  delayMinutes: number,
  exactFireAtIso?: string
): PersonalReminder {
  const fireAt =
    exactFireAtIso || new Date(Date.now() + Math.max(1, delayMinutes) * 60 * 1000).toISOString();
  const item: PersonalReminder = {
    id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: title.trim(),
    body: body.trim() || 'تذكيرك الشخصي من منصة شها ون',
    fireAtIso: fireAt,
    fired: false,
    createdAt: new Date().toISOString()
  };
  const next = [item, ...getScheduledReminders()].slice(0, 25);
  scheduleCacheWrite(REMINDERS_KEY, next, 50);

  // Push reminders immediately to Service Worker IndexedDB so SW can fire them even if tab closes
  void postMessageToSw({ type: 'SYNC_REMINDERS', payload: next });

  const delayMs = Math.max(1000, new Date(fireAt).getTime() - Date.now());
  if (typeof window !== 'undefined' && delayMs <= 24 * 60 * 60 * 1000) {
    window.setTimeout(() => {
      void checkAndFireDueReminders();
    }, delayMs + 250);
  }
  return item;
}

export function deleteScheduledReminder(id: string): PersonalReminder[] {
  const next = getScheduledReminders().filter(r => r.id !== id);
  scheduleCacheWrite(REMINDERS_KEY, next, 50);
  void postMessageToSw({ type: 'SYNC_REMINDERS', payload: next });
  return next;
}

export async function checkAndFireDueReminders(): Promise<void> {
  const list = getScheduledReminders();
  const now = Date.now();
  let changed = false;
  const updated = await Promise.all(
    list.map(async rem => {
      if (!rem.fired && new Date(rem.fireAtIso).getTime() <= now) {
        changed = true;
        await triggerSwNotification({
          title: `تذكير شها ون: ${rem.title}`,
          body: rem.body,
          tag: rem.id,
          url: './?page=account&tab=notifications'
        });
        return { ...rem, fired: true };
      }
      return rem;
    })
  );
  if (changed) {
    scheduleCacheWrite(REMINDERS_KEY, updated, 50);
    void postMessageToSw({ type: 'SYNC_REMINDERS', payload: updated });
  }
}
