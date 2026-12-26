// DevMeDoAnDrOiD
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';

const DEVICE_ID_STORAGE_KEY = 'shaha_device_session_id_v1';

export interface UserDeviceSession {
  id: string;
  uid: string;
  deviceId: string;
  deviceLabel: string;
  platform: 'android' | 'ios' | 'desktop' | 'web';
  authProvider: string;
  isRevoked: boolean;
  createdAt: string;
  lastActiveAt: string;
}

export function getOrCreateSessionDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,40}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const id =
      'dev_' +
      Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
    return id;
  } catch {
    return 'dev_' + Date.now().toString(36);
  }
}

export function detectCurrentDeviceDescriptor(): {
  deviceLabel: string;
  platform: 'android' | 'ios' | 'desktop' | 'web';
} {
  if (typeof navigator === 'undefined') {
    return { deviceLabel: 'متصفح ويب', platform: 'web' };
  }
  const ua = navigator.userAgent || '';
  const isStandalone = Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as { standalone?: boolean }).standalone
  );

  let os = 'جهاز ويب';
  let platform: 'android' | 'ios' | 'desktop' | 'web' = 'web';

  if (/Android/i.test(ua)) {
    os = 'هاتف أندرويد';
    platform = 'android';
  } else if (/iPhone|iPad|iPod/i.test(ua)) {
    os = /iPad/i.test(ua) ? 'آيباد' : 'آيفون';
    platform = 'ios';
  } else if (/Windows/i.test(ua)) {
    os = 'كمبيوتر ويندوز';
    platform = 'desktop';
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    os = 'كمبيوتر ماك';
    platform = 'desktop';
  } else if (/Linux/i.test(ua)) {
    os = 'جهاز لينكس';
    platform = 'desktop';
  }

  let browser = 'متصفح';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  const modeTag = isStandalone ? 'تطبيق شها ون' : browser;
  return {
    deviceLabel: `${os} · ${modeTag}`.slice(0, 100),
    platform
  };
}

export function buildSessionDocId(uid: string, deviceId: string): string {
  return `${uid}_${deviceId}`;
}

/** Register or refresh the active device session in Firestore (preserving createdAt on refresh). */
export async function registerCurrentDeviceSession(user: User): Promise<void> {
  if (!db || !user?.uid) return;
  const deviceId = getOrCreateSessionDeviceId();
  const docId = buildSessionDocId(user.uid, deviceId);
  const { deviceLabel, platform } = detectCurrentDeviceDescriptor();
  const providerId = (user.providerData?.[0]?.providerId || 'password').slice(0, 40);
  const now = new Date().toISOString();
  const ref = doc(db, 'user_sessions', docId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        deviceLabel,
        platform,
        authProvider: providerId,
        isRevoked: false,
        lastActiveAt: now
      });
    } else {
      const payload: UserDeviceSession = {
        id: docId,
        uid: user.uid,
        deviceId,
        deviceLabel,
        platform,
        authProvider: providerId,
        isRevoked: false,
        createdAt: now,
        lastActiveAt: now
      };
      await setDoc(ref, payload);
    }
  } catch (err) {
    console.warn('Session registration notice:', err);
  }
}

/** List all active device sessions belonging to the signed-in user. */
export async function listActiveUserSessions(uid: string): Promise<UserDeviceSession[]> {
  if (!db || !uid) return [];
  try {
    const q = query(collection(db, 'user_sessions'), where('uid', '==', uid));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as UserDeviceSession)
      .filter((s) => s && !s.isRevoked)
      .sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime());
  } catch {
    return [];
  }
}

/** Revoke a specific device session (remote sign-out). */
export async function revokeDeviceSession(uid: string, targetDeviceId: string): Promise<boolean> {
  if (!db || !uid || !targetDeviceId) return false;
  const docId = buildSessionDocId(uid, targetDeviceId);
  try {
    await setDoc(
      doc(db, 'user_sessions', docId),
      {
        isRevoked: true,
        lastActiveAt: new Date().toISOString()
      },
      { merge: true }
    );
    return true;
  } catch {
    try {
      await deleteDoc(doc(db, 'user_sessions', docId));
      return true;
    } catch {
      return false;
    }
  }
}

/** Revoke every device session except the current device. */
export async function revokeOtherDeviceSessions(uid: string): Promise<number> {
  const currentDeviceId = getOrCreateSessionDeviceId();
  const sessions = await listActiveUserSessions(uid);
  let revokedCount = 0;
  for (const s of sessions) {
    if (s.deviceId !== currentDeviceId) {
      const ok = await revokeDeviceSession(uid, s.deviceId);
      if (ok) revokedCount += 1;
    }
  }
  return revokedCount;
}

/** Delete current device session cleanly when user signs out. */
export async function clearCurrentDeviceSession(uid: string): Promise<void> {
  if (!db || !uid) return;
  const deviceId = getOrCreateSessionDeviceId();
  const docId = buildSessionDocId(uid, deviceId);
  try {
    await deleteDoc(doc(db, 'user_sessions', docId));
  } catch {
    // Ignore offline sign-out errors
  }
}

/**
 * Listen in real time to the current device's session record.
 * If another device revokes this session (`isRevoked === true`), triggers `onRevoked()`.
 */
export function watchCurrentDeviceRevocation(uid: string, onRevoked: () => void): Unsubscribe | null {
  if (!db || !uid) return null;
  const deviceId = getOrCreateSessionDeviceId();
  const docId = buildSessionDocId(uid, deviceId);
  try {
    return onSnapshot(
      doc(db, 'user_sessions', docId),
      (snap) => {
        if (snap.exists() && snap.data()?.isRevoked === true) {
          onRevoked();
        }
      },
      () => {
        // Ignore transient offline snapshot errors
      }
    );
  } catch {
    return null;
  }
}
