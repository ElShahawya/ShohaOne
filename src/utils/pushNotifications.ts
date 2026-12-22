import { getApp } from 'firebase/app';

export type PushSupportState = 'granted' | 'denied' | 'default' | 'unsupported';

const PUSH_TOKEN_KEY = 'shaha_web_push_token_v1';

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

export interface EnablePushResult {
  ok: boolean;
  permission: PushSupportState;
  token?: string;
  mode: 'fcm' | 'sw_local' | 'blocked';
  message: string;
}

export async function enableDeviceWebPush(): Promise<EnablePushResult> {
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
          return {
            ok: true,
            permission: 'granted',
            token,
            mode: 'fcm',
            message: 'تم تفعيل إشعارات الجهاز السحابية (FCM Web Push) بنجاح حتى عند إغلاق المتصفح.'
          };
        }
      }
    } catch {
      // Fall through to Service Worker local notifications
    }
  }

  return {
    ok: true,
    permission: 'granted',
    mode: 'sw_local',
    message: 'تم تفعيل إشعارات الجهاز عبر Service Worker بنجاح.'
  };
}

export async function sendTestDeviceNotification(): Promise<boolean> {
  if (getPushPermissionState() !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification('شها ون | SHAHA ONE', {
      body: 'إشعارات جهازك مفعّلة بنجاح! ستصلك تنبيهات الطلبات والحجوزات والأخبار الهامة فوراً.',
      icon: './brand-icon.svg',
      badge: './brand-icon.svg',
      dir: 'rtl',
      lang: 'ar',
      tag: 'shaha-test-notif',
      data: { url: './?page=account' }
    });
    return true;
  } catch {
    try {
      new Notification('شها ون | SHAHA ONE', {
        body: 'إشعارات جهازك مفعّلة بنجاح!',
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
