import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDocs,
  getDoc,
  query,
  orderBy,
  limit
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { readCache, scheduleCacheWrite } from '../utils/storage';
import {
  markSwBroadcastSeen,
  syncServiceWorkerBackgroundState,
  dispatchAdminPushBroadcast
} from '../utils/pushNotifications';
import { useCommunityHub } from './CommunityHubContext';

export type TrainType = 'مميز' | 'روسي' | 'مكيف' | 'VIP' | 'تحيا مصر' | 'إسباني';
export type TrainStatus = 'on_time' | 'delayed' | 'cancelled';

export interface TrainScheduleItem {
  id: string;
  trainNumber: string;
  trainType: TrainType;
  fromStation: string;
  toStation: string;
  departureTime: string; // HH:mm 24h
  arrivalTime?: string;
  days: string; // e.g., 'يومياً'
  status: TrainStatus;
  delayMinutes?: number;
  notes?: string;
  isActive: boolean;
  updatedAt: string;
}

export type DynamicModuleType =
  | 'quick_shortcut'
  | 'info_card'
  | 'schedule_list'
  | 'external_link'
  | 'urgent_alert';

export type DynamicModulePlacement = 'home_top' | 'home_middle' | 'categories';
export type DynamicModuleAccent = 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';

export interface DynamicLiveModule {
  id: string;
  title: string;
  subtitle: string;
  body?: string;
  moduleType: DynamicModuleType;
  placement: DynamicModulePlacement;
  accent: DynamicModuleAccent;
  badgeText?: string;
  actionUrl?: string;
  actionPage?: string;
  items?: { label: string; value: string }[];
  order: number;
  isActive: boolean;
  updatedAt: string;
}

export type BroadcastCategory = 'urgent' | 'trains' | 'news' | 'offers' | 'general';

export interface LiveBroadcastNotification {
  id: string;
  title: string;
  body: string;
  category: BroadcastCategory;
  targetPage?: string;
  senderName?: string;
  createdAt: string;
}

export interface LiveSaveResult<T> {
  item: T;
  cloudSynced: boolean;
  error?: string;
}

interface LiveUpdatesContextType {
  trains: TrainScheduleItem[];
  dynamicModules: DynamicLiveModule[];
  broadcasts: LiveBroadcastNotification[];
  activeLiveBanner: LiveBroadcastNotification | null;
  dismissLiveBanner: () => void;
  lastCloudSyncAt: string | null;
  lastSyncError: string | null;

  saveTrainSchedule: (
    item: Omit<TrainScheduleItem, 'id' | 'updatedAt'> & { id?: string }
  ) => Promise<LiveSaveResult<TrainScheduleItem>>;
  deleteTrainSchedule: (id: string) => Promise<{ cloudSynced: boolean }>;
  updateTrainStatus: (id: string, status: TrainStatus, delayMinutes?: number) => Promise<void>;
  toggleTrainActive: (id: string) => Promise<void>;

  saveDynamicModule: (
    mod: Omit<DynamicLiveModule, 'id' | 'updatedAt'> & { id?: string }
  ) => Promise<LiveSaveResult<DynamicLiveModule>>;
  deleteDynamicModule: (id: string) => Promise<{ cloudSynced: boolean }>;
  toggleDynamicModuleActive: (id: string) => Promise<void>;

  sendLiveBroadcast: (
    payload: Omit<LiveBroadcastNotification, 'id' | 'createdAt'>
  ) => Promise<LiveSaveResult<LiveBroadcastNotification>>;
  deleteBroadcast: (id: string) => Promise<{ cloudSynced: boolean }>;

  refreshLiveUpdates: () => Promise<void>;
}

const TRAINS_KEY = 'shaha_trains_v1';
const MODULES_KEY = 'shaha_dynamic_modules_v1';
const BROADCASTS_KEY = 'shaha_live_broadcasts_v1';
const SEEN_BROADCAST_KEY = 'shaha_last_seen_broadcast_v1';

// Resilient site_settings mirror docs so live updates work immediately online
// even if a Firebase project has not yet deployed rules for newer sub-collections.
const TRAINS_MIRROR_DOC = 'live_trains_registry';
const MODULES_MIRROR_DOC = 'live_modules_registry';

const LiveUpdatesContext = createContext<LiveUpdatesContextType | null>(null);

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

async function fireDeviceNotification(title: string, body: string, targetPage?: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  const targetUrl = targetPage ? `./?page=${targetPage}` : './';
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, {
        body,
        icon: './brand-icon.svg',
        badge: './brand-icon.svg',
        dir: 'rtl',
        lang: 'ar',
        tag: `shaha-live-${Date.now()}`,
        data: { url: targetUrl }
      });
      return;
    }
  } catch {}
  try {
    new Notification(title, { body, icon: './brand-icon.svg', dir: 'rtl', lang: 'ar' });
  } catch {}
}

export const LiveUpdatesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pushNotification } = useCommunityHub();

  const [trains, setTrains] = useState<TrainScheduleItem[]>(() => readCache<TrainScheduleItem[]>(TRAINS_KEY, []));
  const [dynamicModules, setDynamicModules] = useState<DynamicLiveModule[]>(() =>
    readCache<DynamicLiveModule[]>(MODULES_KEY, [])
  );
  const [broadcasts, setBroadcasts] = useState<LiveBroadcastNotification[]>(() =>
    readCache<LiveBroadcastNotification[]>(BROADCASTS_KEY, [])
  );
  const [activeLiveBanner, setActiveLiveBanner] = useState<LiveBroadcastNotification | null>(null);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);

  const trainsRef = useRef(trains);
  trainsRef.current = trains;
  const modulesRef = useRef(dynamicModules);
  modulesRef.current = dynamicModules;

  const lastSeenRef = useRef<string>(
    typeof window !== 'undefined' ? localStorage.getItem(SEEN_BROADCAST_KEY) || '' : ''
  );
  const initialLoadDoneRef = useRef(false);

  const handleIncomingBroadcasts = useCallback(
    (items: LiveBroadcastNotification[]) => {
      setBroadcasts(items);
      scheduleCacheWrite(BROADCASTS_KEY, items);
      if (items.length === 0) return;

      const latest = items[0];
      void syncServiceWorkerBackgroundState({ lastSeenBroadcastId: latest.id });
      if (!initialLoadDoneRef.current) {
        initialLoadDoneRef.current = true;
        const ageMs = Date.now() - new Date(latest.createdAt).getTime();
        if (latest.id !== lastSeenRef.current && ageMs < 12 * 60 * 60 * 1000) {
          lastSeenRef.current = latest.id;
          try {
            localStorage.setItem(SEEN_BROADCAST_KEY, latest.id);
          } catch {}
          void markSwBroadcastSeen(latest.id);
          setActiveLiveBanner(latest);
        }
        return;
      }

      if (latest.id !== lastSeenRef.current) {
        lastSeenRef.current = latest.id;
        try {
          localStorage.setItem(SEEN_BROADCAST_KEY, latest.id);
        } catch {}
        void markSwBroadcastSeen(latest.id);
        setActiveLiveBanner(latest);
        pushNotification({
          title: latest.title,
          body: latest.body,
          category: latest.category === 'urgent' ? 'emergency' : 'news'
        });
        void fireDeviceNotification(latest.title, latest.body, latest.targetPage);
      }
    },
    [pushNotification]
  );

  // Real-time Firestore onSnapshot subscriptions (dedicated collections + resilient site_settings mirrors)
  useEffect(() => {
    if (!db) return;

    const unsubs: Array<() => void> = [];
    let primaryTrainsLoaded = false;
    let primaryModulesLoaded = false;

    try {
      const trainsQ = query(collection(db, 'train_schedules'), orderBy('departureTime', 'asc'), limit(120));
      unsubs.push(
        onSnapshot(
          trainsQ,
          snap => {
            primaryTrainsLoaded = true;
            const list = snap.docs.map(d => ({ ...(d.data() as TrainScheduleItem), id: d.id }));
            if (list.length > 0 || trainsRef.current.length === 0) {
              setTrains(list);
              scheduleCacheWrite(TRAINS_KEY, list);
            }
            setLastCloudSyncAt(new Date().toISOString());
          },
          () => {}
        )
      );
    } catch {}

    try {
      unsubs.push(
        onSnapshot(
          doc(db, 'site_settings', TRAINS_MIRROR_DOC),
          snap => {
            if (!snap.exists()) return;
            const data = snap.data() as { items?: TrainScheduleItem[] };
            if (Array.isArray(data.items) && (!primaryTrainsLoaded || data.items.length > 0)) {
              const sorted = [...data.items].sort((a, b) => a.departureTime.localeCompare(b.departureTime));
              setTrains(sorted);
              scheduleCacheWrite(TRAINS_KEY, sorted);
              setLastCloudSyncAt(new Date().toISOString());
            }
          },
          () => {}
        )
      );
    } catch {}

    try {
      const modQ = query(collection(db, 'dynamic_modules'), orderBy('order', 'asc'), limit(60));
      unsubs.push(
        onSnapshot(
          modQ,
          snap => {
            primaryModulesLoaded = true;
            const list = snap.docs.map(d => ({ ...(d.data() as DynamicLiveModule), id: d.id }));
            if (list.length > 0 || modulesRef.current.length === 0) {
              setDynamicModules(list);
              scheduleCacheWrite(MODULES_KEY, list);
            }
            setLastCloudSyncAt(new Date().toISOString());
          },
          () => {}
        )
      );
    } catch {}

    try {
      unsubs.push(
        onSnapshot(
          doc(db, 'site_settings', MODULES_MIRROR_DOC),
          snap => {
            if (!snap.exists()) return;
            const data = snap.data() as { items?: DynamicLiveModule[] };
            if (Array.isArray(data.items) && (!primaryModulesLoaded || data.items.length > 0)) {
              const sorted = [...data.items].sort((a, b) => (a.order || 0) - (b.order || 0));
              setDynamicModules(sorted);
              scheduleCacheWrite(MODULES_KEY, sorted);
              setLastCloudSyncAt(new Date().toISOString());
            }
          },
          () => {}
        )
      );
    } catch {}

    try {
      const notifQ = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(30));
      unsubs.push(
        onSnapshot(
          notifQ,
          snap => {
            const list = snap.docs
              .map(d => ({ ...(d.data() as LiveBroadcastNotification), id: d.id }))
              .filter(n => Boolean(n.title && n.body));
            handleIncomingBroadcasts(list);
            setLastCloudSyncAt(new Date().toISOString());
          },
          () => {}
        )
      );
    } catch {}

    return () => {
      unsubs.forEach(u => {
        try {
          u();
        } catch {}
      });
    };
  }, [handleIncomingBroadcasts]);

  const refreshLiveUpdates = useCallback(async () => {
    if (!db) return;
    try {
      const [tSnap, tMirror, mSnap, mMirror, nSnap] = await Promise.all([
        getDocs(query(collection(db, 'train_schedules'), orderBy('departureTime', 'asc'), limit(120))).catch(() => null),
        getDoc(doc(db, 'site_settings', TRAINS_MIRROR_DOC)).catch(() => null),
        getDocs(query(collection(db, 'dynamic_modules'), orderBy('order', 'asc'), limit(60))).catch(() => null),
        getDoc(doc(db, 'site_settings', MODULES_MIRROR_DOC)).catch(() => null),
        getDocs(query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(30))).catch(() => null)
      ]);

      const primaryTrains = tSnap ? tSnap.docs.map(d => ({ ...(d.data() as TrainScheduleItem), id: d.id })) : [];
      const mirrorTrains =
        tMirror && tMirror.exists() && Array.isArray((tMirror.data() as { items?: TrainScheduleItem[] }).items)
          ? ((tMirror.data() as { items: TrainScheduleItem[] }).items || [])
          : [];
      const mergedTrains = (primaryTrains.length >= mirrorTrains.length ? primaryTrains : mirrorTrains).sort((a, b) =>
        a.departureTime.localeCompare(b.departureTime)
      );
      if (tSnap || tMirror?.exists()) {
        setTrains(mergedTrains);
        scheduleCacheWrite(TRAINS_KEY, mergedTrains);
      }

      const primaryMods = mSnap ? mSnap.docs.map(d => ({ ...(d.data() as DynamicLiveModule), id: d.id })) : [];
      const mirrorMods =
        mMirror && mMirror.exists() && Array.isArray((mMirror.data() as { items?: DynamicLiveModule[] }).items)
          ? ((mMirror.data() as { items: DynamicLiveModule[] }).items || [])
          : [];
      const mergedMods = (primaryMods.length >= mirrorMods.length ? primaryMods : mirrorMods).sort(
        (a, b) => (a.order || 0) - (b.order || 0)
      );
      if (mSnap || mMirror?.exists()) {
        setDynamicModules(mergedMods);
        scheduleCacheWrite(MODULES_KEY, mergedMods);
      }

      if (nSnap) {
        const nextNotifs = nSnap.docs
          .map(d => ({ ...(d.data() as LiveBroadcastNotification), id: d.id }))
          .filter(n => Boolean(n.title && n.body));
        handleIncomingBroadcasts(nextNotifs);
      }
      setLastCloudSyncAt(new Date().toISOString());
    } catch {}
  }, [handleIncomingBroadcasts]);

  const syncTrainsToCloud = useCallback(async (entry: TrainScheduleItem | null, nextList: TrainScheduleItem[], deleteId?: string) => {
    if (!db) return { cloudSynced: false, error: 'قاعدة البيانات غير متصلة حالياً' };
    let primaryOk = false;
    let mirrorOk = false;
    let lastErr = '';

    try {
      if (deleteId) {
        await deleteDoc(doc(db, 'train_schedules', deleteId));
      } else if (entry) {
        await setDoc(doc(db, 'train_schedules', entry.id), stripUndefined(entry as unknown as Record<string, unknown>));
      }
      primaryOk = true;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : 'تعذر الحفظ في train_schedules';
    }

    try {
      await setDoc(doc(db, 'site_settings', TRAINS_MIRROR_DOC), {
        items: nextList.map(item => stripUndefined(item as unknown as Record<string, unknown>)),
        updatedAt: new Date().toISOString()
      });
      mirrorOk = true;
    } catch (err) {
      if (!lastErr) lastErr = err instanceof Error ? err.message : 'تعذر المزامنة السحابية';
    }

    const cloudSynced = primaryOk || mirrorOk;
    if (cloudSynced) {
      setLastCloudSyncAt(new Date().toISOString());
      setLastSyncError(null);
    } else {
      setLastSyncError(lastErr || 'تم الحفظ محلياً فقط — تأكد من تسجيل الدخول بحساب المشرف');
    }
    return { cloudSynced, error: cloudSynced ? undefined : lastErr };
  }, []);

  const syncModulesToCloud = useCallback(async (entry: DynamicLiveModule | null, nextList: DynamicLiveModule[], deleteId?: string) => {
    if (!db) return { cloudSynced: false, error: 'قاعدة البيانات غير متصلة حالياً' };
    let primaryOk = false;
    let mirrorOk = false;
    let lastErr = '';

    try {
      if (deleteId) {
        await deleteDoc(doc(db, 'dynamic_modules', deleteId));
      } else if (entry) {
        await setDoc(doc(db, 'dynamic_modules', entry.id), stripUndefined(entry as unknown as Record<string, unknown>));
      }
      primaryOk = true;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : 'تعذر الحفظ في dynamic_modules';
    }

    try {
      await setDoc(doc(db, 'site_settings', MODULES_MIRROR_DOC), {
        items: nextList.map(item => stripUndefined(item as unknown as Record<string, unknown>)),
        updatedAt: new Date().toISOString()
      });
      mirrorOk = true;
    } catch (err) {
      if (!lastErr) lastErr = err instanceof Error ? err.message : 'تعذر المزامنة السحابية';
    }

    const cloudSynced = primaryOk || mirrorOk;
    if (cloudSynced) {
      setLastCloudSyncAt(new Date().toISOString());
      setLastSyncError(null);
    } else {
      setLastSyncError(lastErr || 'تم الحفظ محلياً فقط — تأكد من تسجيل الدخول بحساب المشرف');
    }
    return { cloudSynced, error: cloudSynced ? undefined : lastErr };
  }, []);

  const saveTrainSchedule = useCallback(
    async (
      item: Omit<TrainScheduleItem, 'id' | 'updatedAt'> & { id?: string }
    ): Promise<LiveSaveResult<TrainScheduleItem>> => {
      const now = new Date().toISOString();
      const id = item.id || `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const entry: TrainScheduleItem = {
        ...item,
        id,
        arrivalTime: item.arrivalTime?.trim() || undefined,
        notes: item.notes?.trim() || undefined,
        updatedAt: now
      };

      const prev = trainsRef.current;
      const exists = prev.some(t => t.id === id);
      const next = (exists ? prev.map(t => (t.id === id ? entry : t)) : [...prev, entry]).sort((a, b) =>
        a.departureTime.localeCompare(b.departureTime)
      );
      setTrains(next);
      scheduleCacheWrite(TRAINS_KEY, next);

      const sync = await syncTrainsToCloud(entry, next);
      return { item: entry, cloudSynced: sync.cloudSynced, error: sync.error };
    },
    [syncTrainsToCloud]
  );

  const deleteTrainSchedule = useCallback(
    async (id: string): Promise<{ cloudSynced: boolean }> => {
      const next = trainsRef.current.filter(t => t.id !== id);
      setTrains(next);
      scheduleCacheWrite(TRAINS_KEY, next);
      const sync = await syncTrainsToCloud(null, next, id);
      return { cloudSynced: sync.cloudSynced };
    },
    [syncTrainsToCloud]
  );

  const updateTrainStatus = useCallback(
    async (id: string, status: TrainStatus, delayMinutes?: number) => {
      const target = trainsRef.current.find(t => t.id === id);
      if (!target) return;
      await saveTrainSchedule({
        ...target,
        status,
        delayMinutes: status === 'delayed' ? delayMinutes || 15 : undefined
      });
    },
    [saveTrainSchedule]
  );

  const toggleTrainActive = useCallback(
    async (id: string) => {
      const target = trainsRef.current.find(t => t.id === id);
      if (!target) return;
      await saveTrainSchedule({
        ...target,
        isActive: !target.isActive
      });
    },
    [saveTrainSchedule]
  );

  const saveDynamicModule = useCallback(
    async (
      mod: Omit<DynamicLiveModule, 'id' | 'updatedAt'> & { id?: string }
    ): Promise<LiveSaveResult<DynamicLiveModule>> => {
      const now = new Date().toISOString();
      const id = mod.id || `mod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const entry: DynamicLiveModule = {
        ...mod,
        id,
        actionUrl: mod.actionUrl?.trim() || undefined,
        actionPage: mod.actionPage?.trim() || undefined,
        badgeText: mod.badgeText?.trim() || undefined,
        body: mod.body?.trim() || undefined,
        updatedAt: now
      };

      const prev = modulesRef.current;
      const exists = prev.some(m => m.id === id);
      const next = (exists ? prev.map(m => (m.id === id ? entry : m)) : [...prev, entry]).sort(
        (a, b) => (a.order || 0) - (b.order || 0)
      );
      setDynamicModules(next);
      scheduleCacheWrite(MODULES_KEY, next);

      const sync = await syncModulesToCloud(entry, next);
      return { item: entry, cloudSynced: sync.cloudSynced, error: sync.error };
    },
    [syncModulesToCloud]
  );

  const deleteDynamicModule = useCallback(
    async (id: string): Promise<{ cloudSynced: boolean }> => {
      const next = modulesRef.current.filter(m => m.id !== id);
      setDynamicModules(next);
      scheduleCacheWrite(MODULES_KEY, next);
      const sync = await syncModulesToCloud(null, next, id);
      return { cloudSynced: sync.cloudSynced };
    },
    [syncModulesToCloud]
  );

  const toggleDynamicModuleActive = useCallback(
    async (id: string) => {
      const target = modulesRef.current.find(m => m.id === id);
      if (!target) return;
      await saveDynamicModule({
        ...target,
        isActive: !target.isActive
      });
    },
    [saveDynamicModule]
  );

  const sendLiveBroadcast = useCallback(
    async (
      payload: Omit<LiveBroadcastNotification, 'id' | 'createdAt'>
    ): Promise<LiveSaveResult<LiveBroadcastNotification>> => {
      const now = new Date().toISOString();
      const id = `bc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const entry: LiveBroadcastNotification = {
        ...payload,
        id,
        targetPage: payload.targetPage?.trim() || undefined,
        senderName: payload.senderName?.trim() || 'إدارة شها ون',
        createdAt: now
      };

      setBroadcasts(prev => {
        const next = [entry, ...prev].slice(0, 30);
        scheduleCacheWrite(BROADCASTS_KEY, next);
        return next;
      });

      lastSeenRef.current = id;
      try {
        localStorage.setItem(SEEN_BROADCAST_KEY, id);
      } catch {}
      void markSwBroadcastSeen(id);
      setActiveLiveBanner(entry);
      pushNotification({
        title: entry.title,
        body: entry.body,
        category: entry.category === 'urgent' ? 'emergency' : 'news'
      });
      void fireDeviceNotification(entry.title, entry.body, entry.targetPage);
      void dispatchAdminPushBroadcast({
        id: entry.id,
        title: entry.title,
        body: entry.body,
        category: entry.category,
        targetPage: entry.targetPage
      });

      let cloudSynced = false;
      let errMsg: string | undefined;
      if (db) {
        try {
          await setDoc(doc(db, 'notifications', id), stripUndefined(entry as unknown as Record<string, unknown>));
          cloudSynced = true;
          setLastCloudSyncAt(now);
          setLastSyncError(null);
        } catch (err) {
          errMsg = err instanceof Error ? err.message : 'تعذر إرسال الإشعار للسحابة';
          setLastSyncError(errMsg);
        }
      }
      return { item: entry, cloudSynced, error: errMsg };
    },
    [pushNotification]
  );

  const deleteBroadcast = useCallback(async (id: string): Promise<{ cloudSynced: boolean }> => {
    setBroadcasts(prev => {
      const next = prev.filter(b => b.id !== id);
      scheduleCacheWrite(BROADCASTS_KEY, next);
      return next;
    });
    if (db) {
      try {
        await deleteDoc(doc(db, 'notifications', id));
        return { cloudSynced: true };
      } catch {
        return { cloudSynced: false };
      }
    }
    return { cloudSynced: false };
  }, []);

  const dismissLiveBanner = useCallback(() => {
    setActiveLiveBanner(null);
  }, []);

  return (
    <LiveUpdatesContext.Provider
      value={{
        trains,
        dynamicModules,
        broadcasts,
        activeLiveBanner,
        dismissLiveBanner,
        lastCloudSyncAt,
        lastSyncError,
        saveTrainSchedule,
        deleteTrainSchedule,
        updateTrainStatus,
        toggleTrainActive,
        saveDynamicModule,
        deleteDynamicModule,
        toggleDynamicModuleActive,
        sendLiveBroadcast,
        deleteBroadcast,
        refreshLiveUpdates
      }}
    >
      {children}
    </LiveUpdatesContext.Provider>
  );
};

export const useLiveUpdates = () => {
  const ctx = useContext(LiveUpdatesContext);
  if (!ctx) throw new Error('useLiveUpdates must be used inside LiveUpdatesProvider');
  return ctx;
};
