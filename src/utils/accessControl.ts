import {
  collection,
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
import { auth, db } from '../lib/firebase';
import { apiUrl } from '../lib/net';

export type RestrictedFeatureKey =
  | 'workspace'
  | 'provider_portal'
  | 'verified_publisher'
  | 'blood_coordinator';

export type AccessRequestStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export interface RestrictedFeatureMeta {
  key: RestrictedFeatureKey;
  titleAr: string;
  shortTitleAr: string;
  descriptionAr: string;
  whoCanRequestAr: string;
  badgeTone: 'emerald' | 'amber' | 'sky' | 'rose';
}

export const RESTRICTED_FEATURES: Record<RestrictedFeatureKey, RestrictedFeatureMeta> = {
  workspace: {
    key: 'workspace',
    titleAr: 'مساحة العمل المهنية المستقلة',
    shortTitleAr: 'مساحة العمل',
    descriptionAr:
      'نظام إدارة متكامل ومعزول تماماً للمحلات، الصيدليات، العيادات، المعامل، والمدرسين (المخزون، الحسابات، الديون، العملاء، والعمل بدون إنترنت).',
    whoCanRequestAr: 'أصحاب المحلات، الصيدليات، الأطباء، المعامل، المدرسون، ومقدمو الخدمات المعتمدون في شها.',
    badgeTone: 'amber'
  },
  provider_portal: {
    key: 'provider_portal',
    titleAr: 'بوابة مقدمي الخدمات',
    shortTitleAr: 'بوابة مقدم الخدمة',
    descriptionAr:
      'إدارة صفحة نشاطك داخل دليل شها ون، المنتجات والعروض، استقبال الطلبات وحجوزات العيادة والوصفات الطبية.',
    whoCanRequestAr: 'أصحاب الأنشطة والخدمات المسجلة والمعتمدة داخل دليل شها ون.',
    badgeTone: 'sky'
  },
  verified_publisher: {
    key: 'verified_publisher',
    titleAr: 'النشر المجتمعي الموثّق',
    shortTitleAr: 'ناشر موثّق',
    descriptionAr:
      'صلاحية إرسال ونشر الأخبار المحلية الموثّقة والمبادرات المجتمعية والفعاليات المباشرة لأهالي قرية شها.',
    whoCanRequestAr: 'منسقو المبادرات المجتمعية، مراسلو أخبار القرية، ومسؤولو الصفحات المعتمدة.',
    badgeTone: 'emerald'
  },
  blood_coordinator: {
    key: 'blood_coordinator',
    titleAr: 'منسّق بنك الدم والطوارئ',
    shortTitleAr: 'منسّق بنك الدم',
    descriptionAr:
      'صلاحية متابعة وتنسيق نداءات التبرع بالدم العاجلة والتواصل الإنساني الموثّق مع الحالات الحرجة.',
    whoCanRequestAr: 'متطوعو ومنسقو مبادرات التبرع بالدم والحالات الطارئة في شها.',
    badgeTone: 'rose'
  }
};

export const ALL_RESTRICTED_FEATURE_KEYS: RestrictedFeatureKey[] = [
  'workspace',
  'provider_portal',
  'verified_publisher',
  'blood_coordinator'
];

export interface AccessRequest {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  featureKey: RestrictedFeatureKey;
  businessOrActivity: string;
  phone: string;
  reason: string;
  status: AccessRequestStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserAccessGrant {
  uid: string;
  grantedFeatures: RestrictedFeatureKey[];
  updatedBy: string;
  updatedAt: string;
}

const VALID_FEATURE_SET = new Set<string>(ALL_RESTRICTED_FEATURE_KEYS);

export function isValidFeatureKey(val: unknown): val is RestrictedFeatureKey {
  return typeof val === 'string' && VALID_FEATURE_SET.has(val);
}

export function sanitizeFeatureList(raw: unknown): RestrictedFeatureKey[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter(isValidFeatureKey)));
}

export function hasEffectiveFeatureAccess(
  isAdmin: boolean,
  grantedFeatures: RestrictedFeatureKey[],
  featureKey: RestrictedFeatureKey
): boolean {
  if (isAdmin) return true;
  return grantedFeatures.includes(featureKey);
}

async function getCurrentIdToken(): Promise<string | null> {
  try {
    if (!auth?.currentUser) return null;
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

/**
 * Subscribe in real time to the signed-in user's server/Firestore access grants.
 * Grants are written exclusively by Admins in `access_grants/{uid}`.
 */
export function watchUserAccessGrants(
  uid: string,
  onUpdate: (grant: UserAccessGrant) => void
): Unsubscribe {
  if (!uid || !db) {
    onUpdate({ uid, grantedFeatures: [], updatedBy: '', updatedAt: '' });
    return () => {};
  }

  const ref = doc(db, 'access_grants', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ uid, grantedFeatures: [], updatedBy: '', updatedAt: '' });
        return;
      }
      const data = snap.data() as Partial<UserAccessGrant>;
      onUpdate({
        uid,
        grantedFeatures: sanitizeFeatureList(data.grantedFeatures),
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : '',
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : ''
      });
    },
    () => {
      // Fail-closed: never grant restricted features on read error
      onUpdate({ uid, grantedFeatures: [], updatedBy: '', updatedAt: '' });
    }
  );
}

/**
 * Subscribe in real time to the signed-in user's own access requests.
 */
export function watchMyAccessRequests(
  uid: string,
  onUpdate: (requests: AccessRequest[]) => void
): Unsubscribe {
  if (!uid || !db) {
    onUpdate([]);
    return () => {};
  }

  const q = query(collection(db, 'access_requests'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AccessRequest, 'id'>) }))
        .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
      onUpdate(items);
    },
    () => {
      onUpdate([]);
    }
  );
}

/**
 * Fetch user's authoritative grants from the Node/Worker API as a secondary server check.
 */
export async function fetchServerAccessStatus(): Promise<{
  grantedFeatures: RestrictedFeatureKey[];
  requests: AccessRequest[];
} | null> {
  const token = await getCurrentIdToken();
  if (!token) return null;
  try {
    const res = await fetch(apiUrl('/api/access/me'), {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include'
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      grantedFeatures: sanitizeFeatureList(data.grantedFeatures),
      requests: Array.isArray(data.requests) ? data.requests : []
    };
  } catch {
    return null;
  }
}

/**
 * Submit a new access request for a restricted feature (creates pending record in Firestore + server API).
 */
export async function submitAccessRequest(input: {
  userId: string;
  userEmail: string;
  userName: string;
  featureKey: RestrictedFeatureKey;
  businessOrActivity: string;
  phone: string;
  reason: string;
}): Promise<{ success: boolean; request?: AccessRequest; error?: string }> {
  const businessOrActivity = input.businessOrActivity.trim();
  const phone = input.phone.trim();
  const reason = input.reason.trim();

  if (!input.userId) {
    return { success: false, error: 'يرجى تسجيل الدخول بحسابك أولاً لتقديم طلب الصلاحية.' };
  }
  if (!isValidFeatureKey(input.featureKey)) {
    return { success: false, error: 'نوع الصلاحية المطلوب غير صالح.' };
  }
  if (businessOrActivity.length < 2 || businessOrActivity.length > 140) {
    return { success: false, error: 'يرجى كتابة اسم النشاط أو الدور بوضوح (حرفين على الأقل).' };
  }
  if (phone.length < 8 || phone.length > 25) {
    return { success: false, error: 'يرجى إدخال رقم هاتف صحيح للتواصل والتحقق.' };
  }
  if (reason.length < 6 || reason.length > 600) {
    return { success: false, error: 'يرجى توضيح سبب طلب الصلاحية (6 أحرف على الأقل).' };
  }

  const now = new Date().toISOString();
  const id = `ar_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const payload: AccessRequest = {
    id,
    userId: input.userId,
    userEmail: (input.userEmail || '').trim().toLowerCase().slice(0, 160),
    userName: (input.userName || 'مستخدم شها ون').trim().slice(0, 120),
    featureKey: input.featureKey,
    businessOrActivity,
    phone,
    reason,
    status: 'pending',
    createdAt: now,
    updatedAt: now
  };

  let persistedFirestore = false;
  if (Boolean(db)) {
    try {
      await setDoc(doc(db, 'access_requests', id), payload);
      persistedFirestore = true;
    } catch (err: any) {
      return {
        success: false,
        error:
          err?.code === 'permission-denied'
            ? 'تعذر إرسال الطلب لعدم تحقق صلاحيات الحساب. تأكد من تسجيل الدخول وحاول مجدداً.'
            : 'تعذر إرسال طلب الصلاحية حالياً. يرجى المحاولة بعد قليل.'
      };
    }
  }

  // Mirror to backend API for server-side audit & enforcement sync
  const token = await getCurrentIdToken();
  if (token) {
    try {
      await fetch(apiUrl('/api/access/request'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
    } catch {
      // Static GitHub Pages fallback still succeeds via Firestore rules
    }
  }

  if (!persistedFirestore && !token) {
    return { success: false, error: 'تعذر الاتصال بالخادم لتسجيل الطلب.' };
  }

  return { success: true, request: payload };
}

/**
 * Admin: Watch all access requests in real time.
 */
export function watchAllAccessRequestsAdmin(
  onUpdate: (requests: AccessRequest[]) => void
): Unsubscribe {
  if (!db) {
    onUpdate([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, 'access_requests'),
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AccessRequest, 'id'>) }))
        .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
      onUpdate(items);
    },
    () => {
      onUpdate([]);
    }
  );
}

/**
 * Admin: Fetch all active access grants from Firestore.
 */
export async function listAllAccessGrantsAdmin(): Promise<UserAccessGrant[]> {
  if (!db) return [];
  try {
    const snap = await getDocs(collection(db, 'access_grants'));
    return snap.docs.map((d) => {
      const data = d.data() as Partial<UserAccessGrant>;
      return {
        uid: d.id,
        grantedFeatures: sanitizeFeatureList(data.grantedFeatures),
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : '',
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : ''
      };
    });
  } catch {
    return [];
  }
}

async function writeAccessAuditLog(action: string, adminUser: string, target: string, details: string) {
  if (!db) return;
  try {
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await setDoc(doc(db, 'audit_logs', logId), {
      id: logId,
      action,
      adminUser: adminUser.slice(0, 120),
      target: target.slice(0, 160),
      details: details.slice(0, 500),
      timestamp: new Date().toISOString()
    });
  } catch {
    // Non-blocking audit mirror; server API also records immutable audit log
  }
}

/**
 * Admin: Approve, Reject, or Revoke an access request & synchronize `access_grants/{uid}` + Audit Logs.
 */
export async function reviewAccessRequestAdmin(params: {
  request: AccessRequest;
  decision: 'approve' | 'reject' | 'revoke';
  adminUser: string;
  reviewNote?: string;
}): Promise<{ success: boolean; error?: string }> {
  const { request, decision, adminUser, reviewNote = '' } = params;
  const cleanNote = reviewNote.trim().slice(0, 400);
  const now = new Date().toISOString();
  const nextStatus: AccessRequestStatus =
    decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'revoked';

  if (Boolean(db)) {
    try {
      // 1. Update access_grants/{uid} authoritatively first when approving or revoking
      const grantRef = doc(db, 'access_grants', request.userId);
      const grantSnap = await getDoc(grantRef);
      const existingFeatures = grantSnap.exists()
        ? sanitizeFeatureList((grantSnap.data() as Partial<UserAccessGrant>).grantedFeatures)
        : [];

      let nextFeatures = existingFeatures;
      if (decision === 'approve') {
        nextFeatures = Array.from(new Set([...existingFeatures, request.featureKey]));
      } else if (decision === 'revoke') {
        nextFeatures = existingFeatures.filter((f) => f !== request.featureKey);
      }

      if (decision === 'approve' || decision === 'revoke') {
        await setDoc(grantRef, {
          uid: request.userId,
          grantedFeatures: nextFeatures,
          updatedBy: adminUser.slice(0, 120),
          updatedAt: now
        });
      }

      // 2. Update request document status & review trail
      await updateDoc(doc(db, 'access_requests', request.id), {
        status: nextStatus,
        reviewedBy: adminUser.slice(0, 120),
        reviewedAt: now,
        reviewNote: cleanNote,
        updatedAt: now
      });

      // 3. Record immutable audit entry
      const actionMap = {
        approve: 'ACCESS_GRANT_APPROVED',
        reject: 'ACCESS_REQUEST_REJECTED',
        revoke: 'ACCESS_GRANT_REVOKED'
      } as const;
      const featureTitle = RESTRICTED_FEATURES[request.featureKey]?.shortTitleAr || request.featureKey;
      await writeAccessAuditLog(
        actionMap[decision],
        adminUser,
        `${request.userName} (${request.userEmail || request.userId})`,
        `الصلاحية: ${featureTitle} | القرار: ${nextStatus}${cleanNote ? ` | ملاحظة: ${cleanNote}` : ''}`
      );
    } catch (err: any) {
      return {
        success: false,
        error:
          err?.code === 'permission-denied'
            ? 'لا تملك صلاحية إدارية كافية لتعديل صلاحيات المستخدمين.'
            : 'تعذر حفظ قرار المراجعة في قاعدة البيانات.'
      };
    }
  }

  // Mirror decision to backend API (updates server-side enforcement store + server audit log)
  try {
    await fetch(apiUrl('/api/access/admin/review'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        requestId: request.id,
        targetUid: request.userId,
        targetName: request.userName,
        targetEmail: request.userEmail,
        featureKey: request.featureKey,
        action: decision,
        reviewNote: cleanNote
      })
    });
  } catch {
    // Non-blocking when hosted on static GitHub Pages
  }

  return { success: true };
}
