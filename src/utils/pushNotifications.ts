import { getApp } from 'firebase/app';
import { doc, setDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { readCache, scheduleCacheWrite } from './storage';

export type PushSupportState = 'granted' | 'denied' | 'default' | 'unsupported';

const PUSH_TOKEN_KEY = 'shaha_web_push_token_v1';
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

export function setAccountPushOptIn(enabled: boolean): void {
  scheduleCacheWrite(PUSH_OPTIN_KEY, enabled, 50);
  const uid = auth?.currentUser?.uid;
  if (db && uid) {
    setDoc(
      doc(db, 'users', uid),
      {
        pushOptIn: enabled,
        pushUpdatedAt: new Date().toISOString()
      },
      { merge: true }
    ).catch(() => {});
  }
}

export interface EnablePushResult {
  ok: boolean;
  permission: PushSupportState;
  token?: string;
  mode: 'fcm' | 'sw_local' | 'blocked';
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
      message: 'هذا المتصفح لا يدعم إشعارات الجهاز.'
    };
  }

  const permission = (await Notification.requestPermission()) as PushSupportState;
  if (permission !== 'granted') {
    return {
      ok: false,
      permission,
      mode: 'blocked',
      message: 'تم رفض إذن الإشعارات. يمكنك تفعيله من إعدادات المتصفح.'
    };
  }

  const registration = await navigator.serviceWorker.ready.catch(() => null);

  // Register Periodic Background Sync where supported (Chrome/Edge Android PWA)
  if (registration && 'periodicSync' in registration) {
    try {
      await (registration as unknown as { periodicSync: { register: (tag: string, opts: { minInterval: number }) => Promise<void> } })
        .periodicSync.register('shaha-live-broadcasts', { minInterval: 15 * 60 * 1000 });
    } catch {
      // Optional enhancement; ignore if browser denies periodicSync
    }
  }

  const vapidKey =
    ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_FIREBASE_VAPID_KEY || '').trim();

  // Attempt full FCM Web Push registration when Firebase app + VAPID key are configured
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
          try {
            localStorage.setItem(PUSH_TOKEN_KEY, token);
          } catch {}
          // Optionally attach FCM token to signed-in user profile if user opted in
          const uid = auth?.currentUser?.uid;
          if (linkToAccount && db && uid) {
            setDoc(
              doc(db, 'users', uid),
              {
                fcmToken: token,
                pushOptIn: true,
                pushUpdatedAt: new Date().toISOString()
              },
              { merge: true }
            ).catch(() => {});
          }
          return {
            ok: true,
            permission: 'granted',
            token,
            mode: 'fcm',
            message: 'تم تفعيل إشعارات الجهاز السحابية (FCM Web Push) بنجاح — ستصلك التنبيهات حتى عند إغلاق المتصفح.'
          };
        }
      }
    } catch {
      // Fall through to Service Worker local notifications
    }
  }

  if (linkToAccount) {
    setAccountPushOptIn(true);
  }

  return {
    ok: true,
    permission: 'granted',
    mode: 'sw_local',
    message: 'تم تفعيل إشعارات الجهاز والتذكيرات عبر Service Worker بنجاح.'
  };
}

export async function sendTestDeviceNotification(): Promise<boolean> {
  return triggerSwNotification({
    title: 'شها ون | SHAHA ONE',
    body: 'إشعارات جهازك مفعّلة بنجاح! ستصلك تنبيهات الإدارة والتذكيرات والأخبار الهامة فوراً.',
    tag: 'shaha-test-notif',
    url: './?page=account'
  });
}

// ==================== PERSONAL REMINDERS ENGINE ====================
export function getScheduledReminders(): PersonalReminder[] {
  return readCache<PersonalReminder[]>(REMINDERS_KEY, []);
}

export function addScheduledReminder(title: string, body: string, delayMinutes: number): PersonalReminder {
  const fireAt = new Date(Date.now() + Math.max(1, delayMinutes) * 60 * 1000).toISOString();
  const item: PersonalReminder = {
    id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: title.trim(),
    body: body.trim() || 'تذكير من منصة شها ون',
    fireAtIso: fireAt,
    fired: false,
    createdAt: new Date().toISOString()
  };
  const next = [item, ...getScheduledReminders()].slice(0, 25);
  scheduleCacheWrite(REMINDERS_KEY, next, 50);

  // Schedule immediate timer for active session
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
          url: './?page=account'
        });
        return { ...rem, fired: true };
      }
      return rem;
    })
  );
  if (changed) {
    scheduleCacheWrite(REMINDERS_KEY, updated, 50);
  }
}
