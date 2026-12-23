import { getApp } from 'firebase/app';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { readCache, scheduleCacheWrite } from './storage';

export type PushSupportState = 'granted' | 'denied' | 'default' | 'unsupported';

export type DetailedPushStatus =
  | 'active'
  | 'ios_install_required'
  | 'permission_denied'
  | 'permission_default'
  | 'unsupported'
  | 'sw_inactive'
  | 'vapid_missing';

const PUSH_TOKEN_KEY = 'shaha_web_push_token_v1';
const PUSH_SUB_KEY = 'shaha_web_push_sub_v1';
const PUSH_OPTIN_KEY = 'shaha_push_account_optin_v1';
const DEVICE_ID_KEY = 'shaha_device_id_v1';
const REMINDERS_KEY = 'shaha_personal_reminders_v1';

export interface PersonalReminder {
  id: string;
  title: string;
  body: string;
  fireAtIso: string;
  fired?: boolean;
  createdAt: string;
}

export interface ForegroundPushPayload {
  id: string;
  title: string;
  body: string;
  category?: string;
  targetPage?: string;
  url?: string;
  urgent?: boolean;
}

export interface PushDiagnostics {
  permission: PushSupportState;
  status: DetailedPushStatus;
  deviceId: string;
  swActive: boolean;
  isStandalonePwa: boolean;
  isIosSafari: boolean;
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

function detectPlatformLabel(): string {
  if (typeof navigator === 'undefined') return 'web';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'android-web';
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios-pwa';
  if (/windows/i.test(ua)) return 'windows-web';
  if (/mac os/i.test(ua)) return 'macos-web';
  return 'web';
}

export function isIosBrowserNotStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return !standalone;
}

/**
 * Generates or returns a stable per-device identifier so a single user logged in on
 * multiple devices (phone, tablet, desktop) keeps independent FCM token records.
 */
export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const created =
      'dev_' +
      Array.from(bytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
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

async function getCurrentFirebaseIdToken(): Promise<string | null> {
  try {
    if (auth?.currentUser) {
      return await auth.currentUser.getIdToken();
    }
  } catch {}
  return null;
}

/**
 * Persists this device's FCM token to Firestore `push_subscriptions/{uid}_{deviceId}`
 * (strictly owner-isolated in firestore.rules) and syncs with the secure backend.
 */
async function persistDeviceTokenEverywhere(token: string, accountOptIn: boolean): Promise<void> {
  const deviceId = getOrCreateDeviceId();
  const platform = detectPlatformLabel();
  const uid = auth?.currentUser?.uid;
  const now = new Date().toISOString();

  if (accountOptIn && db && uid && token.length >= 10) {
    const subDocId = `${uid}_${deviceId}`.slice(0, 128);
    setDoc(
      doc(db, 'push_subscriptions', subDocId),
      {
        userId: uid,
        deviceId,
        token,
        platform,
        isActive: true,
        updatedAt: now
      },
      { merge: true }
    ).catch(() => {});
  }

  const apiBase = getApiBase();
  const idToken = accountOptIn ? await getCurrentFirebaseIdToken() : null;
  try {
    await fetch(`${apiBase}/api/push/subscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
      },
      body: JSON.stringify({
        fcmToken: token,
        deviceId,
        platform,
        accountOptIn
      })
    });
  } catch {
    // Non-blocking fallback when running static GitHub Pages without dedicated Node backend
  }
}

export function setAccountPushOptIn(enabled: boolean): void {
  scheduleCacheWrite(PUSH_OPTIN_KEY, enabled, 50);
  const uid = auth?.currentUser?.uid;
  const deviceId = getOrCreateDeviceId();
  const savedToken = getSavedPushToken();

  if (!enabled) {
    if (db && uid) {
      const subDocId = `${uid}_${deviceId}`.slice(0, 128);
      deleteDoc(doc(db, 'push_subscriptions', subDocId)).catch(() => {});
    }
    if (savedToken) {
      void persistDeviceTokenEverywhere(savedToken, false);
    }
    return;
  }

  if (savedToken) {
    void persistDeviceTokenEverywhere(savedToken, true);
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

export async function getPushDiagnostics(): Promise<PushDiagnostics> {
  const permission = getPushPermissionState();
  const deviceId = getOrCreateDeviceId();
  const isIosSafari = isIosBrowserNotStandalone();
  const isStandalonePwa =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true);

  let swActive = false;
  let hasWebPushSub = false;
  let periodicSyncSupported = false;

  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg =
        (await navigator.serviceWorker.getRegistration('./sw.js')) ||
        (await navigator.serviceWorker.getRegistration());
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

  let status: DetailedPushStatus = 'permission_default';
  if (isIosSafari) {
    status = 'ios_install_required';
  } else if (permission === 'unsupported') {
    status = 'unsupported';
  } else if (permission === 'denied') {
    status = 'permission_denied';
  } else if (permission === 'granted') {
    if (!swActive) status = 'sw_inactive';
    else if (hasCloudPushSubscription) status = 'active';
    else status = getRuntimeFirebaseConfig().vapidKey ? 'active' : 'vapid_missing';
  }

  return {
    permission,
    status,
    deviceId,
    swActive,
    isStandalonePwa,
    isIosSafari,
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
  id?: string;
  title: string;
  body: string;
  url?: string;
  targetPage?: string;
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
      data: { url: payload.url || './', targetPage: payload.targetPage || '' }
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
  if (isIosBrowserNotStandalone()) {
    return {
      ok: false,
      permission: 'unsupported',
      mode: 'blocked',
      message: 'على iPhone/iPad يلزم إضافة «شها ون» إلى الشاشة الرئيسية أولاً (مشاركة ← إضافة إلى الشاشة الرئيسية) لتفعيل إشعارات الخلفية.'
    };
  }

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
      message: 'تم رفض إذن الإشعارات. يمكنك السماح به من إعدادات المتصفح ثم إعادة المحاولة.'
    };
  }

  // Ensure unified Service Worker is registered and ready (no conflicting FCM SW scope)
  let registration = await navigator.serviceWorker.ready.catch(() => null);
  if (!registration) {
    try {
      registration = await navigator.serviceWorker.register('./sw.js');
    } catch {}
  }

  await syncServiceWorkerBackgroundState();

  // Register Periodic Background Sync & One-Off Sync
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
  let fcmToken: string | undefined;
  let webPushSub: PushSubscriptionJSON | undefined;

  // Channel A: Firebase Cloud Messaging (FCM) Web Push via unified SW registration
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

  // Channel B: Standard W3C PushManager Subscription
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

  scheduleCacheWrite(PUSH_OPTIN_KEY, linkToAccount, 50);

  if (fcmToken) {
    await persistDeviceTokenEverywhere(fcmToken, linkToAccount);
    return {
      ok: true,
      permission: 'granted',
      token: fcmToken,
      mode: 'fcm',
      message: 'تم تفعيل إشعارات الخلفية السحابية (FCM Web Push) بنجاح حتى عند إغلاق التطبيق والمتصفح.'
    };
  }

  if (webPushSub) {
    return {
      ok: true,
      permission: 'granted',
      mode: 'webpush',
      message: 'تم تفعيل إشعارات الدفع في الخلفية (Web Push) بنجاح.'
    };
  }

  return {
    ok: true,
    permission: 'granted',
    mode: 'sw_periodic_bg',
    message:
      'تم تفعيل إشعارات الجهاز والمزامنة الخلفية. يُنصح بتثبيت شها ون على الشاشة الرئيسية لضمان وصول التنبيهات باستمرار.'
  };
}

/**
 * Cleanly unsubscribes this device from FCM & Web Push, removing its Firestore & backend records.
 */
export async function disableDeviceWebPush(): Promise<boolean> {
  const deviceId = getOrCreateDeviceId();
  const savedToken = getSavedPushToken();
  const uid = auth?.currentUser?.uid;

  try {
    const { getMessaging, deleteToken, isSupported } = await import('firebase/messaging');
    if (await isSupported()) {
      const messaging = getMessaging(getApp());
      await deleteToken(messaging).catch(() => {});
    }
  } catch {}

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager?.getSubscription();
      if (sub) await sub.unsubscribe().catch(() => {});
    }
  } catch {}

  try {
    localStorage.removeItem(PUSH_TOKEN_KEY);
    localStorage.removeItem(PUSH_SUB_KEY);
  } catch {}

  if (db && uid) {
    const subDocId = `${uid}_${deviceId}`.slice(0, 128);
    deleteDoc(doc(db, 'push_subscriptions', subDocId)).catch(() => {});
  }

  const apiBase = getApiBase();
  const idToken = await getCurrentFirebaseIdToken();
  try {
    await fetch(`${apiBase}/api/push/unsubscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
      },
      body: JSON.stringify({ fcmToken: savedToken || undefined, deviceId })
    });
  } catch {}

  return true;
}

/**
 * Automatically refreshes and re-binds the device's FCM token whenever a user logs in
 * (only if notification permission is already granted — never prompts uninvited).
 */
export async function syncPushTokenForCurrentUser(): Promise<void> {
  if (getPushPermissionState() !== 'granted') return;
  const optIn = getAccountPushOptIn();
  const vapidKey = await fetchBackendVapidKey();
  if (!vapidKey || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.ready;
    const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
    if (!(await isSupported())) return;
    const token = await getToken(getMessaging(getApp()), {
      vapidKey,
      serviceWorkerRegistration: registration
    });
    if (token) {
      try {
        localStorage.setItem(PUSH_TOKEN_KEY, token);
      } catch {}
      await persistDeviceTokenEverywhere(token, optIn);
    }
  } catch {}
}

// ==================== FOREGROUND FCM + SW MESSAGE LISTENER (WITH DEDUP) ====================
const recentForegroundIds = new Set<string>();

function isDuplicateForegroundId(id: string): boolean {
  if (!id) return false;
  if (recentForegroundIds.has(id)) return true;
  recentForegroundIds.add(id);
  if (recentForegroundIds.size > 80) {
    const oldest = recentForegroundIds.values().next().value;
    if (oldest) recentForegroundIds.delete(oldest);
  }
  return false;
}

export function initForegroundPushListener(callbacks: {
  onPushReceived: (payload: ForegroundPushPayload) => void;
  onDeepLinkNavigate?: (target: { url?: string; targetPage?: string }) => void;
}): () => void {
  if (typeof window === 'undefined') return () => {};

  let unsubFcm: (() => void) | null = null;
  let disposed = false;

  const dispatchOnce = (payload: ForegroundPushPayload) => {
    if (isDuplicateForegroundId(payload.id)) return;
    void postMessageToSw({ type: 'MARK_NOTIFICATION_SEEN', id: payload.id });
    callbacks.onPushReceived(payload);
  };

  // 1. Listen to SW -> App messages (FCM foreground handoff + notification click deep-links)
  const handleSwMessage = (event: MessageEvent) => {
    const msg = event.data as {
      type?: string;
      payload?: ForegroundPushPayload;
      url?: string;
      targetPage?: string;
    };
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'FCM_FOREGROUND_PUSH' && msg.payload) {
      dispatchOnce({
        id: msg.payload.id || `sw-${Date.now()}`,
        title: msg.payload.title || 'شها ون | SHAHA ONE',
        body: msg.payload.body || '',
        category: msg.payload.category,
        targetPage: msg.payload.targetPage,
        url: msg.payload.url,
        urgent: msg.payload.urgent
      });
    } else if (msg.type === 'NOTIFICATION_CLICK_NAVIGATE') {
      callbacks.onDeepLinkNavigate?.({ url: msg.url, targetPage: msg.targetPage });
    }
  };

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
  }

  // 2. Attach Firebase Messaging foreground `onMessage` listener
  void (async () => {
    try {
      const { getMessaging, onMessage, isSupported } = await import('firebase/messaging');
      if (disposed || !(await isSupported())) return;
      const messaging = getMessaging(getApp());
      unsubFcm = onMessage(messaging, payload => {
        const data = (payload.data || {}) as Record<string, string>;
        const notif = payload.notification || {};
        const id = data.id || payload.messageId || `fcm-${Date.now()}`;
        dispatchOnce({
          id,
          title: data.title || notif.title || 'شها ون | SHAHA ONE',
          body: data.body || notif.body || '',
          category: data.category || 'general',
          targetPage: data.targetPage || '',
          url: data.url || (data.targetPage ? `./?page=${data.targetPage}` : './'),
          urgent: data.urgent === 'true' || data.category === 'urgent' || data.category === 'emergency'
        });
      });
    } catch {
      // Messaging SDK not initialized or unsupported in this browser
    }
  })();

  return () => {
    disposed = true;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    }
    unsubFcm?.();
  };
}

// ==================== ADMIN BROADCAST & SCHEDULING API ====================
function getAdminBearerToken(): string {
  try {
    return localStorage.getItem('shaha_admin_token') || '';
  } catch {
    return '';
  }
}

export async function dispatchAdminPushBroadcast(payload: {
  id: string;
  title: string;
  body: string;
  category: string;
  targetPage?: string;
  urgent?: boolean;
  dataOnly?: boolean;
  targetUserIds?: string[];
}): Promise<{ delivered: number; failed: number; cleanedTokens: number; attempted: boolean; fcmAdminReady?: boolean }> {
  const apiBase = getApiBase();
  const token = getAdminBearerToken();

  try {
    const res = await fetch(`${apiBase}/api/push/broadcast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify({ ...payload, idempotencyKey: payload.id, dataOnly: payload.dataOnly !== false })
    });
    if (res.ok) {
      const data = (await res.json()) as {
        delivered?: number;
        failed?: number;
        cleanedTokens?: number;
        fcmAdminReady?: boolean;
      };
      return {
        delivered: Number(data.delivered || 0),
        failed: Number(data.failed || 0),
        cleanedTokens: Number(data.cleanedTokens || 0),
        fcmAdminReady: Boolean(data.fcmAdminReady),
        attempted: true
      };
    }
  } catch {}
  return { delivered: 0, failed: 0, cleanedTokens: 0, attempted: false };
}

export async function scheduleAdminPushNotification(payload: {
  title: string;
  body: string;
  category?: string;
  targetPage?: string;
  urgent?: boolean;
  fireAtIso: string;
}): Promise<{ ok: boolean; jobId?: string; error?: string }> {
  const apiBase = getApiBase();
  const token = getAdminBearerToken();
  try {
    const res = await fetch(`${apiBase}/api/push/schedule`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload)
    });
    const data = (await res.json()) as { ok?: boolean; job?: { id: string }; error?: string };
    return { ok: Boolean(res.ok && data.ok), jobId: data.job?.id, error: data.error };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بخادم الجدولة' };
  }
}

export async function cancelScheduledPushNotification(id: string): Promise<boolean> {
  const apiBase = getApiBase();
  const token = getAdminBearerToken();
  try {
    const res = await fetch(`${apiBase}/api/push/scheduled/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(res.ok && data.ok);
  } catch {
    return false;
  }
}

export async function sendTestDeviceNotification(): Promise<boolean> {
  return triggerSwNotification({
    id: `test-${Date.now()}`,
    title: 'شها ون | SHAHA ONE',
    body: 'إشعارات الخلفية مفعّلة بنجاح! ستصلك تنبيهات الإدارة والتذكيرات والأخبار الهامة فوراً.',
    tag: 'shaha-test-notif',
    url: './?page=account&tab=notifications',
    targetPage: 'account'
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
          id: `rem-${rem.id}`,
          title: `تذكير شها ون: ${rem.title}`,
          body: rem.body,
          tag: `rem-${rem.id}`,
          url: './?page=account&tab=notifications',
          targetPage: 'account'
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
