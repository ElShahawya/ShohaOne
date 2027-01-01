import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  orderBy
} from 'firebase/firestore';
import { db, auth } from './firebase';

function canUseFirestore(): boolean {
  return Boolean(db);
}

function currentUid(): string | null {
  return auth?.currentUser?.uid || null;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export type CommunityPublicCollection =
  | 'village_questions'
  | 'marketplace_items'
  | 'real_estate_listings'
  | 'job_posts';

const PUBLIC_STATUSES: Record<CommunityPublicCollection, string[]> = {
  village_questions: ['open', 'resolved'],
  marketplace_items: ['active'],
  real_estate_listings: ['active'],
  job_posts: ['active']
};

export async function fetchPublicCollection<T extends { id: string; createdAt?: string }>(
  collectionName: CommunityPublicCollection,
  maxItems = 60
): Promise<T[] | null> {
  if (!canUseFirestore()) return null;
  try {
    const q = query(
      collection(db, collectionName),
      where('status', 'in', PUBLIC_STATUSES[collectionName]),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map(d => ({ ...(d.data() as T), id: d.id }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return null;
  }
}

export async function fetchAdminCommunityCollection<T extends { id: string; createdAt?: string }>(
  collectionName: CommunityPublicCollection,
  maxItems = 120
): Promise<T[] | null> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return null;
  try {
    const snap = await getDocs(query(collection(db, collectionName), limit(maxItems)));
    return snap.docs
      .map(d => ({ ...(d.data() as T), id: d.id }))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return null;
  }
}

export async function syncPublicDoc(
  collectionName: CommunityPublicCollection,
  docId: string,
  data: Record<string, unknown>,
  ownerField: 'authorId' | 'sellerId' | 'ownerId' | 'posterId'
): Promise<boolean> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return false;
  try {
    await setDoc(
      doc(db, collectionName, docId),
      stripUndefined({
        ...data,
        [ownerField]: uid
      }),
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function updatePublicDoc(
  collectionName: CommunityPublicCollection,
  docId: string,
  patch: Record<string, unknown>
): Promise<boolean> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return false;
  try {
    await updateDoc(doc(db, collectionName, docId), stripUndefined(patch));
    return true;
  } catch {
    return false;
  }
}

export async function deletePublicDoc(
  collectionName: CommunityPublicCollection,
  docId: string
): Promise<boolean> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return false;
  try {
    await deleteDoc(doc(db, collectionName, docId));
    return true;
  } catch {
    return false;
  }
}

export async function syncUserOrderOrBooking(
  collectionName: 'platform_orders' | 'doctor_bookings',
  docId: string,
  data: Record<string, unknown>,
  ownerField: 'customerId' | 'patientId'
): Promise<boolean> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return false;
  try {
    await setDoc(
      doc(db, collectionName, docId),
      stripUndefined({
        ...data,
        [ownerField]: uid
      }),
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export async function updateOrderOrBookingStatus(
  collectionName: 'platform_orders' | 'doctor_bookings',
  docId: string,
  status: string
): Promise<boolean> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return false;
  try {
    const patch: Record<string, unknown> =
      collectionName === 'platform_orders'
        ? { status, updatedAt: new Date().toISOString() }
        : { status };
    await updateDoc(doc(db, collectionName, docId), patch);
    return true;
  } catch {
    return false;
  }
}

export async function fetchUserOrdersAndBookings<
  TOrder extends { id: string; createdAt?: string },
  TBooking extends { id: string; createdAt?: string }
>(): Promise<{ orders: TOrder[] | null; bookings: TBooking[] | null }> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return { orders: null, bookings: null };

  const mergeById = <T extends { id: string; createdAt?: string }>(lists: T[][]): T[] => {
    const map = new Map<string, T>();
    for (const list of lists) {
      for (const item of list) {
        if (item?.id) map.set(item.id, item);
      }
    }
    return Array.from(map.values()).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  };

  let orders: TOrder[] | null = null;
  try {
    const [asCustomer, asProvider] = await Promise.all([
      getDocs(query(collection(db, 'platform_orders'), where('customerId', '==', uid), limit(60))).catch(() => null),
      getDocs(query(collection(db, 'platform_orders'), where('providerOwnerId', '==', uid), limit(60))).catch(() => null)
    ]);
    const lists: TOrder[][] = [];
    if (asCustomer) lists.push(asCustomer.docs.map(d => ({ ...(d.data() as TOrder), id: d.id })));
    if (asProvider) lists.push(asProvider.docs.map(d => ({ ...(d.data() as TOrder), id: d.id })));
    if (lists.length > 0) orders = mergeById(lists);
  } catch {
    orders = null;
  }

  let bookings: TBooking[] | null = null;
  try {
    const [asPatient, asDoctor] = await Promise.all([
      getDocs(query(collection(db, 'doctor_bookings'), where('patientId', '==', uid), limit(60))).catch(() => null),
      getDocs(query(collection(db, 'doctor_bookings'), where('doctorOwnerId', '==', uid), limit(60))).catch(() => null)
    ]);
    const lists: TBooking[][] = [];
    if (asPatient) lists.push(asPatient.docs.map(d => ({ ...(d.data() as TBooking), id: d.id })));
    if (asDoctor) lists.push(asDoctor.docs.map(d => ({ ...(d.data() as TBooking), id: d.id })));
    if (lists.length > 0) bookings = mergeById(lists);
  } catch {
    bookings = null;
  }

  return { orders, bookings };
}

export async function fetchPublicStoreProducts<T extends { id: string }>(maxItems = 200): Promise<T[] | null> {
  if (!canUseFirestore()) return null;
  try {
    const snap = await getDocs(query(collection(db, 'store_products'), limit(maxItems)));
    return snap.docs.map(d => ({ ...(d.data() as T), id: d.id }));
  } catch {
    return null;
  }
}

export async function syncStoreProductDoc(docId: string, data: Record<string, unknown>): Promise<boolean> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return false;
  try {
    await setDoc(doc(db, 'store_products', docId), stripUndefined(data), { merge: true });
    return true;
  } catch {
    return false;
  }
}

export async function deleteStoreProductDoc(docId: string): Promise<boolean> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return false;
  try {
    await deleteDoc(doc(db, 'store_products', docId));
    return true;
  } catch {
    return false;
  }
}

export interface PrivateHubState {
  walletEntries?: unknown[];
  monthlyBudget?: number;
  cashbackBalances?: unknown[];
  preferences?: Record<string, unknown>;
  favoriteIds?: string[];
  updatedAt?: string;
}

export async function loadPrivateHubState(): Promise<PrivateHubState | null> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private_hub', 'state'));
    return snap.exists() ? (snap.data() as PrivateHubState) : null;
  } catch {
    return null;
  }
}

export async function savePrivateHubState(state: PrivateHubState): Promise<boolean> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return false;
  try {
    await setDoc(
      doc(db, 'users', uid, 'private_hub', 'state'),
      stripUndefined({
        ...state,
        updatedAt: new Date().toISOString()
      }),
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

export interface CloudChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
  isRead: boolean;
}

export interface CloudChatThread {
  id: string;
  participants: string[];
  partnerName: string;
  partnerType: 'admin' | 'provider';
  updatedAt: string;
  lastMessage?: string;
  messages: CloudChatMessage[];
}

export async function fetchUserChatThreads(): Promise<CloudChatThread[] | null> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return null;
  try {
    const q = query(
      collection(db, 'private_chats'),
      where('participants', 'array-contains', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    const threads: CloudChatThread[] = [];
    for (const d of snap.docs) {
      const data = d.data() as Omit<CloudChatThread, 'id' | 'messages'>;
      const msgSnap = await getDocs(
        query(collection(db, 'private_chats', d.id, 'messages'), orderBy('createdAt', 'asc'), limit(100))
      );
      threads.push({
        id: d.id,
        participants: Array.isArray(data.participants) ? data.participants : [uid],
        partnerName: data.partnerName || 'محادثة خاصة',
        partnerType: data.partnerType === 'admin' ? 'admin' : 'provider',
        updatedAt: data.updatedAt || new Date().toISOString(),
        lastMessage: data.lastMessage,
        messages: msgSnap.docs.map(m => ({ ...(m.data() as CloudChatMessage), id: m.id }))
      });
    }
    return threads;
  } catch {
    return null;
  }
}

export async function sendCloudChatMessage(params: {
  threadId: string;
  partnerId?: string;
  partnerName: string;
  partnerType: 'admin' | 'provider';
  messageId: string;
  text: string;
  senderName: string;
}): Promise<boolean> {
  const uid = currentUid();
  if (!canUseFirestore() || !uid) return false;
  const now = new Date().toISOString();
  const safeThreadId = `${uid}_${params.threadId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const participants = params.partnerId && params.partnerId !== uid ? [uid, params.partnerId] : [uid];
  try {
    const threadRef = doc(db, 'private_chats', safeThreadId);
    const existingSnap = await getDoc(threadRef);
    if (existingSnap.exists()) {
      await updateDoc(threadRef, {
        lastMessage: params.text.slice(0, 200),
        updatedAt: now
      });
    } else {
      await setDoc(threadRef, {
        participants,
        partnerName: params.partnerName.slice(0, 120),
        partnerType: params.partnerType,
        lastMessage: params.text.slice(0, 200),
        updatedAt: now
      });
    }
    await setDoc(doc(db, 'private_chats', safeThreadId, 'messages', params.messageId), {
      senderId: uid,
      senderName: params.senderName.slice(0, 100),
      text: params.text.slice(0, 2000),
      createdAt: now,
      isRead: false
    });
    return true;
  } catch {
    return false;
  }
}
