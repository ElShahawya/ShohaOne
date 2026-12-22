import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  getDocs,
  query,
  orderBy,
  limit
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { readCache, scheduleCacheWrite } from '../utils/storage';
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

interface LiveUpdatesContextType {
  trains: TrainScheduleItem[];
  dynamicModules: DynamicLiveModule[];
  broadcasts: LiveBroadcastNotification[];
  activeLiveBanner: LiveBroadcastNotification | null;
  dismissLiveBanner: () => void;

  saveTrainSchedule: (item: Omit<TrainScheduleItem, 'id' | 'updatedAt'> & { id?: string }) => Promise<TrainScheduleItem>;
  deleteTrainSchedule: (id: string) => Promise<void>;
  updateTrainStatus: (id: string, status: TrainStatus, delayMinutes?: number) => Promise<void>;

  saveDynamicModule: (mod: Omit<DynamicLiveModule, 'id' | 'updatedAt'> & { id?: string }) => Promise<DynamicLiveModule>;
  deleteDynamicModule: (id: string) => Promise<void>;

  sendLiveBroadcast: (payload: Omit<LiveBroadcastNotification, 'id' | 'createdAt'>) => Promise<LiveBroadcastNotification>;
  deleteBroadcast: (id: string) => Promise<void>;

  refreshLiveUpdates: () => Promise<void>;
}

const TRAINS_KEY = 'shaha_trains_v1';
const MODULES_KEY = 'shaha_dynamic_modules_v1';
const BROADCASTS_KEY = 'shaha_live_broadcasts_v1';
const SEEN_BROADCAST_KEY = 'shaha_last_seen_broadcast_v1';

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
      if (!initialLoadDoneRef.current) {
        initialLoadDoneRef.current = true;
        // If there is an unseen broadcast from the last 12 hours, surface it gently once
        const ageMs = Date.now() - new Date(latest.createdAt).getTime();
        if (latest.id !== lastSeenRef.current && ageMs < 12 * 60 * 60 * 1000) {
          lastSeenRef.current = latest.id;
          try {
            localStorage.setItem(SEEN_BROADCAST_KEY, latest.id);
          } catch {}
          setActiveLiveBanner(latest);
        }
        return;
      }

      if (latest.id !== lastSeenRef.current) {
        lastSeenRef.current = latest.id;
        try {
          localStorage.setItem(SEEN_BROADCAST_KEY, latest.id);
        } catch {}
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

  // Real-time Firestore onSnapshot subscriptions for instant online updates
  useEffect(() => {
    if (!db) return;

    const unsubs: Array<() => void> = [];
    try {
      const trainsQ = query(collection(db, 'train_schedules'), orderBy('departureTime', 'asc'), limit(120));
      unsubs.push(
        onSnapshot(
          trainsQ,
          snap => {
            const list = snap.docs.map(d => ({ ...(d.data() as TrainScheduleItem), id: d.id }));
            setTrains(list);
            scheduleCacheWrite(TRAINS_KEY, list);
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
            const list = snap.docs.map(d => ({ ...(d.data() as DynamicLiveModule), id: d.id }));
            setDynamicModules(list);
            scheduleCacheWrite(MODULES_KEY, list);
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
      const [tSnap, mSnap, nSnap] = await Promise.all([
        getDocs(query(collection(db, 'train_schedules'), orderBy('departureTime', 'asc'), limit(120))),
        getDocs(query(collection(db, 'dynamic_modules'), orderBy('order', 'asc'), limit(60))),
        getDocs(query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(30)))
      ]);
      const nextTrains = tSnap.docs.map(d => ({ ...(d.data() as TrainScheduleItem), id: d.id }));
      const nextMods = mSnap.docs.map(d => ({ ...(d.data() as DynamicLiveModule), id: d.id }));
      const nextNotifs = nSnap.docs
        .map(d => ({ ...(d.data() as LiveBroadcastNotification), id: d.id }))
        .filter(n => Boolean(n.title && n.body));

      setTrains(nextTrains);
      scheduleCacheWrite(TRAINS_KEY, nextTrains);
      setDynamicModules(nextMods);
      scheduleCacheWrite(MODULES_KEY, nextMods);
      handleIncomingBroadcasts(nextNotifs);
    } catch {}
  }, [handleIncomingBroadcasts]);

  const saveTrainSchedule = useCallback(
    async (item: Omit<TrainScheduleItem, 'id' | 'updatedAt'> & { id?: string }): Promise<TrainScheduleItem> => {
      const now = new Date().toISOString();
      const id = item.id || `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const entry: TrainScheduleItem = { ...item, id, updatedAt: now };

      setTrains(prev => {
        const exists = prev.some(t => t.id === id);
        const next = (exists ? prev.map(t => (t.id === id ? entry : t)) : [...prev, entry]).sort((a, b) =>
          a.departureTime.localeCompare(b.departureTime)
        );
        scheduleCacheWrite(TRAINS_KEY, next);
        return next;
      });

      if (db) {
        try {
          await setDoc(doc(db, 'train_schedules', id), stripUndefined(entry as unknown as Record<string, unknown>));
        } catch {}
      }
      return entry;
    },
    []
  );

  const deleteTrainSchedule = useCallback(async (id: string) => {
    setTrains(prev => {
      const next = prev.filter(t => t.id !== id);
      scheduleCacheWrite(TRAINS_KEY, next);
      return next;
    });
    if (db) {
      try {
        await deleteDoc(doc(db, 'train_schedules', id));
      } catch {}
    }
  }, []);

  const updateTrainStatus = useCallback(
    async (id: string, status: TrainStatus, delayMinutes?: number) => {
      const target = trains.find(t => t.id === id);
      if (!target) return;
      await saveTrainSchedule({
        ...target,
        status,
        delayMinutes: status === 'delayed' ? delayMinutes || 15 : undefined
      });
    },
    [trains, saveTrainSchedule]
  );

  const saveDynamicModule = useCallback(
    async (mod: Omit<DynamicLiveModule, 'id' | 'updatedAt'> & { id?: string }): Promise<DynamicLiveModule> => {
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

      setDynamicModules(prev => {
        const exists = prev.some(m => m.id === id);
        const next = (exists ? prev.map(m => (m.id === id ? entry : m)) : [...prev, entry]).sort(
          (a, b) => (a.order || 0) - (b.order || 0)
        );
        scheduleCacheWrite(MODULES_KEY, next);
        return next;
      });

      if (db) {
        try {
          await setDoc(doc(db, 'dynamic_modules', id), stripUndefined(entry as unknown as Record<string, unknown>));
        } catch {}
      }
      return entry;
    },
    []
  );

  const deleteDynamicModule = useCallback(async (id: string) => {
    setDynamicModules(prev => {
      const next = prev.filter(m => m.id !== id);
      scheduleCacheWrite(MODULES_KEY, next);
      return next;
    });
    if (db) {
      try {
        await deleteDoc(doc(db, 'dynamic_modules', id));
      } catch {}
    }
  }, []);

  const sendLiveBroadcast = useCallback(
    async (payload: Omit<LiveBroadcastNotification, 'id' | 'createdAt'>): Promise<LiveBroadcastNotification> => {
      const now = new Date().toISOString();
      const id = `bc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const entry: LiveBroadcastNotification = { ...payload, id, createdAt: now };

      setBroadcasts(prev => {
        const next = [entry, ...prev].slice(0, 30);
        scheduleCacheWrite(BROADCASTS_KEY, next);
        return next;
      });

      // Trigger local banner + notification center + device notification immediately
      lastSeenRef.current = id;
      try {
        localStorage.setItem(SEEN_BROADCAST_KEY, id);
      } catch {}
      setActiveLiveBanner(entry);
      pushNotification({
        title: entry.title,
        body: entry.body,
        category: entry.category === 'urgent' ? 'emergency' : 'news'
      });
      void fireDeviceNotification(entry.title, entry.body, entry.targetPage);

      if (db) {
        try {
          await setDoc(doc(db, 'notifications', id), stripUndefined(entry as unknown as Record<string, unknown>));
        } catch {}
      }
      return entry;
    },
    [pushNotification]
  );

  const deleteBroadcast = useCallback(async (id: string) => {
    setBroadcasts(prev => {
      const next = prev.filter(b => b.id !== id);
      scheduleCacheWrite(BROADCASTS_KEY, next);
      return next;
    });
    if (db) {
      try {
        await deleteDoc(doc(db, 'notifications', id));
      } catch {}
    }
  }, []);

  return (
    <LiveUpdatesContext.Provider
      value={{
        trains,
        dynamicModules,
        broadcasts,
        activeLiveBanner,
        dismissLiveBanner: () => setActiveLiveBanner(null),
        saveTrainSchedule,
        deleteTrainSchedule,
        updateTrainStatus,
        saveDynamicModule,
        deleteDynamicModule,
        sendLiveBroadcast,
        deleteBroadcast,
        refreshLiveUpdates
      }}
    >
      {children}
    </LiveUpdatesContext.Provider>
  );
};

export function useLiveUpdates(): LiveUpdatesContextType {
  const ctx = useContext(LiveUpdatesContext);
  if (!ctx) throw new Error('useLiveUpdates must be used within LiveUpdatesProvider');
  return ctx;
}
