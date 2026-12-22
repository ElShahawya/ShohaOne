import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
  increment
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../lib/firebase';
import { readCache, scheduleCacheWrite } from '../utils/storage';
import { normalizeArabicText } from '../utils/search';

export type MemorialStatus = 'pending' | 'approved' | 'rejected' | 'hidden';
export type SadaqahEntryType = 'dua' | 'tasbeeh' | 'quran' | 'charity_deed';
export type SadaqahReportReason = 'duplicate' | 'inaccurate' | 'offensive' | 'privacy';

export interface SadaqahMemorial {
  id: string;
  fullName: string;
  relationNote?: string;
  deathDate?: string;
  bio?: string;
  photoUrl?: string;
  createdByUid: string;
  createdByName: string;
  allowFamilyContributions: boolean;
  status: MemorialStatus;
  prayersCount: number;
  tasbeehCount: number;
  quranCount: number;
  charityDeedsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SadaqahEntry {
  id: string;
  memorialId: string;
  entryType: SadaqahEntryType;
  authorUid: string;
  authorName: string;
  text: string;
  count?: number;
  status: 'approved' | 'pending' | 'flagged';
  createdAt: string;
}

export interface SadaqahReport {
  id: string;
  memorialId: string;
  memorialName: string;
  entryId?: string;
  reason: SadaqahReportReason;
  details: string;
  reporterUid: string;
  status: 'pending' | 'resolved';
  createdAt: string;
}

interface SadaqahContextType {
  memorials: SadaqahMemorial[];
  entries: SadaqahEntry[];
  reports: SadaqahReport[];

  findPotentialDuplicates: (fullName: string) => SadaqahMemorial[];
  createMemorial: (
    data: Omit<
      SadaqahMemorial,
      'id' | 'prayersCount' | 'tasbeehCount' | 'quranCount' | 'charityDeedsCount' | 'createdAt' | 'updatedAt'
    >
  ) => Promise<{ item: SadaqahMemorial; cloudSynced: boolean }>;
  updateMemorial: (id: string, patch: Partial<SadaqahMemorial>) => Promise<void>;
  deleteMemorial: (id: string) => Promise<void>;
  addAuthorizedContributor: (memorialId: string, email: string) => Promise<boolean>;

  addSadaqahEntry: (
    entry: Omit<SadaqahEntry, 'id' | 'authorUid' | 'createdAt'> & { authorUid?: string }
  ) => Promise<{ item: SadaqahEntry; cloudSynced: boolean }>;
  deleteSadaqahEntry: (id: string) => Promise<void>;

  submitSadaqahReport: (
    report: Omit<SadaqahReport, 'id' | 'status' | 'createdAt'>
  ) => Promise<{ ok: boolean }>;
  resolveSadaqahReport: (id: string) => Promise<void>;
}

const MEMORIALS_KEY = 'shaha_sadaqah_memorials_v1';
const ENTRIES_KEY = 'shaha_sadaqah_entries_v1';
const REPORTS_KEY = 'shaha_sadaqah_reports_v1';

const SadaqahContext = createContext<SadaqahContextType | null>(null);

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function mergeByIdDesc<T extends { id: string; createdAt?: string }>(a: T[], b: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of a) map.set(item.id, item);
  for (const item of b) map.set(item.id, item);
  return Array.from(map.values()).sort((x, y) => (y.createdAt || '').localeCompare(x.createdAt || ''));
}

export const SadaqahProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [memorials, setMemorials] = useState<SadaqahMemorial[]>(() =>
    readCache<SadaqahMemorial[]>(MEMORIALS_KEY, [])
  );
  const [entries, setEntries] = useState<SadaqahEntry[]>(() =>
    readCache<SadaqahEntry[]>(ENTRIES_KEY, [])
  );
  const [reports, setReports] = useState<SadaqahReport[]>(() =>
    readCache<SadaqahReport[]>(REPORTS_KEY, [])
  );

  const memorialsRef = useRef(memorials);
  memorialsRef.current = memorials;

  // 1. Public scoped listeners (always match allow read: status == 'approved')
  useEffect(() => {
    if (!db) return;
    const unsubs: Array<() => void> = [];

    try {
      const approvedMemorialsQ = query(
        collection(db, 'sadaqah_memorials'),
        where('status', '==', 'approved'),
        limit(200)
      );
      unsubs.push(
        onSnapshot(
          approvedMemorialsQ,
          snap => {
            const approved = snap.docs.map(d => ({ ...(d.data() as SadaqahMemorial), id: d.id }));
            setMemorials(prev => {
              const nonApprovedLocal = prev.filter(m => m.status !== 'approved');
              const merged = mergeByIdDesc(nonApprovedLocal, approved);
              scheduleCacheWrite(MEMORIALS_KEY, merged);
              return merged;
            });
          },
          () => {}
        )
      );
    } catch {}

    try {
      const approvedEntriesQ = query(
        collection(db, 'sadaqah_entries'),
        where('status', '==', 'approved'),
        limit(300)
      );
      unsubs.push(
        onSnapshot(
          approvedEntriesQ,
          snap => {
            const list = snap.docs
              .map(d => ({ ...(d.data() as SadaqahEntry), id: d.id }))
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            setEntries(list);
            scheduleCacheWrite(ENTRIES_KEY, list);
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
  }, []);

  // 2. Auth-gated private listeners (user's own pending memorials & user's own reports; admin sees all)
  useEffect(() => {
    if (!db || !auth) return;
    let privateUnsubs: Array<() => void> = [];

    const cleanupPrivate = () => {
      privateUnsubs.forEach(u => {
        try {
          u();
        } catch {}
      });
      privateUnsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, user => {
      cleanupPrivate();
      if (!user || !db) return;

      try {
        const ownMemorialsQ = query(
          collection(db, 'sadaqah_memorials'),
          where('createdByUid', '==', user.uid),
          limit(50)
        );
        privateUnsubs.push(
          onSnapshot(
            ownMemorialsQ,
            snap => {
              const own = snap.docs.map(d => ({ ...(d.data() as SadaqahMemorial), id: d.id }));
              setMemorials(prev => {
                const merged = mergeByIdDesc(prev, own);
                scheduleCacheWrite(MEMORIALS_KEY, merged);
                return merged;
              });
            },
            () => {}
          )
        );
      } catch {}

      try {
        const ownReportsQ = query(
          collection(db, 'sadaqah_reports'),
          where('reporterUid', '==', user.uid),
          limit(50)
        );
        privateUnsubs.push(
          onSnapshot(
            ownReportsQ,
            snap => {
              const own = snap.docs.map(d => ({ ...(d.data() as SadaqahReport), id: d.id }));
              setReports(prev => {
                const merged = mergeByIdDesc(prev, own);
                scheduleCacheWrite(REPORTS_KEY, merged);
                return merged;
              });
            },
            () => {}
          )
        );
      } catch {}
    });

    return () => {
      cleanupPrivate();
      unsubAuth();
    };
  }, []);

  const findPotentialDuplicates = useCallback((fullName: string): SadaqahMemorial[] => {
    const norm = normalizeArabicText(fullName).trim();
    if (norm.length < 3) return [];
    const tokens = norm.split(/\s+/).filter(t => t.length >= 2);
    return memorialsRef.current.filter(m => {
      if (m.status === 'rejected' || m.status === 'hidden') return false;
      const target = normalizeArabicText(m.fullName);
      if (target === norm) return true;
      if (tokens.length >= 2 && tokens.every(tok => target.includes(tok))) return true;
      return false;
    });
  }, []);

  const createMemorial = useCallback(
    async (
      data: Omit<
        SadaqahMemorial,
        'id' | 'prayersCount' | 'tasbeehCount' | 'quranCount' | 'charityDeedsCount' | 'createdAt' | 'updatedAt'
      >
    ): Promise<{ item: SadaqahMemorial; cloudSynced: boolean }> => {
      const now = new Date().toISOString();
      const id = `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const item: SadaqahMemorial = {
        ...data,
        id,
        fullName: data.fullName.trim(),
        relationNote: data.relationNote?.trim() || undefined,
        deathDate: data.deathDate?.trim() || undefined,
        bio: data.bio?.trim() || undefined,
        photoUrl: data.photoUrl?.trim() || undefined,
        prayersCount: 0,
        tasbeehCount: 0,
        quranCount: 0,
        charityDeedsCount: 0,
        createdAt: now,
        updatedAt: now
      };

      setMemorials(prev => {
        const next = [item, ...prev];
        scheduleCacheWrite(MEMORIALS_KEY, next);
        return next;
      });

      let cloudSynced = false;
      if (db && auth?.currentUser) {
        try {
          await setDoc(doc(db, 'sadaqah_memorials', id), stripUndefined(item as unknown as Record<string, unknown>));
          cloudSynced = true;
        } catch {}
      }
      return { item, cloudSynced };
    },
    []
  );

  const updateMemorial = useCallback(async (id: string, patch: Partial<SadaqahMemorial>) => {
    const now = new Date().toISOString();
    setMemorials(prev => {
      const next = prev.map(m => (m.id === id ? { ...m, ...patch, updatedAt: now } : m));
      scheduleCacheWrite(MEMORIALS_KEY, next);
      return next;
    });
    if (db && auth?.currentUser) {
      try {
        await updateDoc(
          doc(db, 'sadaqah_memorials', id),
          stripUndefined({ ...patch, updatedAt: now } as Record<string, unknown>)
        );
      } catch {}
    }
  }, []);

  const deleteMemorial = useCallback(async (id: string) => {
    setMemorials(prev => {
      const next = prev.filter(m => m.id !== id);
      scheduleCacheWrite(MEMORIALS_KEY, next);
      return next;
    });
    if (db && auth?.currentUser) {
      try {
        await deleteDoc(doc(db, 'sadaqah_memorials', id));
      } catch {}
    }
  }, []);

  // Store family contributor grants in a strictly private subcollection (zero email PII on public doc)
  const addAuthorizedContributor = useCallback(async (memorialId: string, email: string): Promise<boolean> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) return false;
    if (db && auth?.currentUser) {
      try {
        await setDoc(doc(db, 'sadaqah_memorials', memorialId, 'contributors', cleanEmail), {
          email: cleanEmail,
          grantedByUid: auth.currentUser.uid,
          createdAt: new Date().toISOString()
        });
        return true;
      } catch {
        return false;
      }
    }
    return true;
  }, []);

  const addSadaqahEntry = useCallback(
    async (
      entry: Omit<SadaqahEntry, 'id' | 'authorUid' | 'createdAt'> & { authorUid?: string }
    ): Promise<{ item: SadaqahEntry; cloudSynced: boolean }> => {
      const now = new Date().toISOString();
      const id = `se_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const uid = auth?.currentUser?.uid || entry.authorUid || 'guest_local';
      const item: SadaqahEntry = {
        ...entry,
        id,
        authorUid: uid,
        authorName: entry.authorName.trim() || 'فاعل خير',
        text: entry.text.trim(),
        createdAt: now
      };

      setEntries(prev => {
        const next = [item, ...prev].slice(0, 300);
        scheduleCacheWrite(ENTRIES_KEY, next);
        return next;
      });

      const delta = entry.count && entry.count > 0 ? Math.min(Math.floor(entry.count), 1000) : 1;
      const counterKey: keyof SadaqahMemorial =
        entry.entryType === 'dua'
          ? 'prayersCount'
          : entry.entryType === 'tasbeeh'
          ? 'tasbeehCount'
          : entry.entryType === 'quran'
          ? 'quranCount'
          : 'charityDeedsCount';

      setMemorials(prev => {
        const next = prev.map(m =>
          m.id === entry.memorialId
            ? { ...m, [counterKey]: (Number(m[counterKey]) || 0) + delta, updatedAt: now }
            : m
        );
        scheduleCacheWrite(MEMORIALS_KEY, next);
        return next;
      });

      let cloudSynced = false;
      if (db && auth?.currentUser) {
        try {
          await setDoc(doc(db, 'sadaqah_entries', id), stripUndefined(item as unknown as Record<string, unknown>));
          await updateDoc(doc(db, 'sadaqah_memorials', entry.memorialId), {
            [counterKey]: increment(delta)
          }).catch(() => {});
          cloudSynced = true;
        } catch {}
      }
      return { item, cloudSynced };
    },
    []
  );

  const deleteSadaqahEntry = useCallback(async (id: string) => {
    setEntries(prev => {
      const next = prev.filter(e => e.id !== id);
      scheduleCacheWrite(ENTRIES_KEY, next);
      return next;
    });
    if (db && auth?.currentUser) {
      try {
        await deleteDoc(doc(db, 'sadaqah_entries', id));
      } catch {}
    }
  }, []);

  const submitSadaqahReport = useCallback(
    async (report: Omit<SadaqahReport, 'id' | 'status' | 'createdAt'>): Promise<{ ok: boolean }> => {
      const now = new Date().toISOString();
      const id = `srep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const item: SadaqahReport = {
        ...report,
        id,
        reporterUid: auth?.currentUser?.uid || report.reporterUid || 'guest_local',
        details: report.details.trim(),
        status: 'pending',
        createdAt: now
      };
      setReports(prev => {
        const next = [item, ...prev];
        scheduleCacheWrite(REPORTS_KEY, next);
        return next;
      });
      if (db && auth?.currentUser) {
        try {
          await setDoc(doc(db, 'sadaqah_reports', id), stripUndefined(item as unknown as Record<string, unknown>));
        } catch {}
      }
      return { ok: true };
    },
    []
  );

  const resolveSadaqahReport = useCallback(async (id: string) => {
    setReports(prev => {
      const next = prev.map(r => (r.id === id ? { ...r, status: 'resolved' as const } : r));
      scheduleCacheWrite(REPORTS_KEY, next);
      return next;
    });
    if (db && auth?.currentUser) {
      try {
        await updateDoc(doc(db, 'sadaqah_reports', id), { status: 'resolved' });
      } catch {}
    }
  }, []);

  return (
    <SadaqahContext.Provider
      value={{
        memorials,
        entries,
        reports,
        findPotentialDuplicates,
        createMemorial,
        updateMemorial,
        deleteMemorial,
        addAuthorizedContributor,
        addSadaqahEntry,
        deleteSadaqahEntry,
        submitSadaqahReport,
        resolveSadaqahReport
      }}
    >
      {children}
    </SadaqahContext.Provider>
  );
};

export const useSadaqah = () => {
  const ctx = useContext(SadaqahContext);
  if (!ctx) throw new Error('useSadaqah must be used inside SadaqahProvider');
  return ctx;
};
