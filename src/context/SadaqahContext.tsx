import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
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
import { useDirectory } from './DirectoryContext';
import {
  AUTHENTIC_DECEASED_DUAS,
  AUTHENTIC_ADHKAR,
  QURAN_PASSAGES,
  DEFAULT_SADAQAH_CMS,
  AuthenticDua,
  AuthenticDhikr,
  QuranShortPassage,
  MushafResourceLink,
  SadaqahCustomBlock,
  SadaqahCmsConfig
} from '../data/sadaqahContent';

export type MemorialStatus = 'pending' | 'approved' | 'rejected' | 'hidden';
export type SadaqahEntryType = 'dua' | 'tasbeeh' | 'quran' | 'charity_deed';
export type SadaqahReportReason = 'duplicate' | 'inaccurate' | 'offensive' | 'privacy';

export interface SadaqahMemorial {
  id: string;
  fullName: string;
  familyGroupName?: string;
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

export interface SadaqahEditRequest {
  id: string;
  memorialId: string;
  memorialName: string;
  requesterUid: string;
  requesterName: string;
  reason: string;
  proposedFullName?: string;
  proposedFamilyGroupName?: string;
  proposedRelationNote?: string;
  proposedDeathDate?: string;
  proposedBio?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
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
  editRequests: SadaqahEditRequest[];

  // Admin-managed CMS config (cloud-synced via site_settings/sadaqah_cms)
  cmsConfig: SadaqahCmsConfig;
  updateCmsConfig: (updater: (prev: SadaqahCmsConfig) => SadaqahCmsConfig) => Promise<{ cloudSynced: boolean }>;

  // Strictly local-only custom Tasbeeh (stored ONLY on the user's device)
  localAdhkar: AuthenticDhikr[];
  addLocalDhikr: (item: { shortLabel?: string; text: string; virtue?: string; suggestedTarget: number }) => AuthenticDhikr;
  updateLocalDhikr: (id: string, patch: Partial<AuthenticDhikr>) => void;
  deleteLocalDhikr: (id: string) => void;

  // Computed ready-to-render lists
  activeDuas: AuthenticDua[];
  activeAdhkar: AuthenticDhikr[];
  activePassages: QuranShortPassage[];
  activeMushafLinks: MushafResourceLink[];
  activeCustomBlocks: SadaqahCustomBlock[];

  findPotentialDuplicates: (fullName: string) => SadaqahMemorial[];
  createMemorial: (
    data: Omit<
      SadaqahMemorial,
      'id' | 'prayersCount' | 'tasbeehCount' | 'quranCount' | 'charityDeedsCount' | 'createdAt' | 'updatedAt'
    >
  ) => Promise<{ item: SadaqahMemorial; cloudSynced: boolean }>;
  updateMemorial: (id: string, patch: Partial<SadaqahMemorial>) => Promise<boolean>;
  deleteMemorial: (id: string) => Promise<void>;
  addAuthorizedContributor: (memorialId: string, email: string) => Promise<boolean>;

  submitSadaqahEditRequest: (
    input: Omit<SadaqahEditRequest, 'id' | 'requesterUid' | 'status' | 'createdAt'> & { requesterUid?: string }
  ) => Promise<{ item: SadaqahEditRequest; cloudSynced: boolean }>;
  reviewSadaqahEditRequest: (
    requestId: string,
    decision: 'approved' | 'rejected',
    options?: { adminNote?: string; reviewerName?: string }
  ) => Promise<boolean>;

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
const EDIT_REQUESTS_KEY = 'shaha_sadaqah_edit_requests_v1';
const CMS_KEY = 'shaha_sadaqah_cms_v1';
const LOCAL_TASBEEH_KEY = 'shaha_sadaqah_local_tasbeeh_v1';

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

function hydrateCmsConfig(raw: Partial<SadaqahCmsConfig> | null | undefined): SadaqahCmsConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_SADAQAH_CMS;
  return {
    heroVerse: typeof raw.heroVerse === 'string' && raw.heroVerse.trim() ? raw.heroVerse : DEFAULT_SADAQAH_CMS.heroVerse,
    heroTitle: typeof raw.heroTitle === 'string' && raw.heroTitle.trim() ? raw.heroTitle : DEFAULT_SADAQAH_CMS.heroTitle,
    heroSubtitle:
      typeof raw.heroSubtitle === 'string' && raw.heroSubtitle.trim()
        ? raw.heroSubtitle
        : DEFAULT_SADAQAH_CMS.heroSubtitle,
    hiddenDefaultDuaIds: Array.isArray(raw.hiddenDefaultDuaIds) ? raw.hiddenDefaultDuaIds : [],
    hiddenDefaultDhikrIds: Array.isArray(raw.hiddenDefaultDhikrIds) ? raw.hiddenDefaultDhikrIds : [],
    hiddenDefaultPassageIds: Array.isArray(raw.hiddenDefaultPassageIds) ? raw.hiddenDefaultPassageIds : [],
    customDuas: Array.isArray(raw.customDuas) ? raw.customDuas : [],
    customAdhkar: Array.isArray(raw.customAdhkar) ? raw.customAdhkar : [],
    customPassages: Array.isArray(raw.customPassages) ? raw.customPassages : [],
    mushafLinks: Array.isArray(raw.mushafLinks) ? raw.mushafLinks : DEFAULT_SADAQAH_CMS.mushafLinks,
    customBlocks: Array.isArray(raw.customBlocks) ? raw.customBlocks : [],
    charityPresets: Array.isArray(raw.charityPresets) && raw.charityPresets.length > 0
      ? raw.charityPresets
      : DEFAULT_SADAQAH_CMS.charityPresets,
    updatedAt: raw.updatedAt
  };
}

export const SadaqahProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin, currentUser } = useDirectory();
  const [memorials, setMemorials] = useState<SadaqahMemorial[]>(() =>
    readCache<SadaqahMemorial[]>(MEMORIALS_KEY, [])
  );
  const [entries, setEntries] = useState<SadaqahEntry[]>(() =>
    readCache<SadaqahEntry[]>(ENTRIES_KEY, [])
  );
  const [reports, setReports] = useState<SadaqahReport[]>(() =>
    readCache<SadaqahReport[]>(REPORTS_KEY, [])
  );
  const [editRequests, setEditRequests] = useState<SadaqahEditRequest[]>(() =>
    readCache<SadaqahEditRequest[]>(EDIT_REQUESTS_KEY, [])
  );
  const [cmsConfig, setCmsConfig] = useState<SadaqahCmsConfig>(() =>
    hydrateCmsConfig(readCache<Partial<SadaqahCmsConfig> | null>(CMS_KEY, null))
  );
  const [localAdhkar, setLocalAdhkar] = useState<AuthenticDhikr[]>(() =>
    readCache<AuthenticDhikr[]>(LOCAL_TASBEEH_KEY, []).map(item => ({ ...item, isLocalOnly: true }))
  );

  const memorialsRef = useRef(memorials);
  memorialsRef.current = memorials;
  const editRequestsRef = useRef(editRequests);
  editRequestsRef.current = editRequests;
  const cmsRef = useRef(cmsConfig);
  cmsRef.current = cmsConfig;

  // 1. Public scoped listeners (memorials, entries, and site_settings/sadaqah_cms)
  useEffect(() => {
    if (!db) return;
    const unsubs: Array<() => void> = [];

    try {
      const cmsDocRef = doc(db, 'site_settings', 'sadaqah_cms');
      unsubs.push(
        onSnapshot(
          cmsDocRef,
          snap => {
            if (snap.exists()) {
              const next = hydrateCmsConfig(snap.data() as Partial<SadaqahCmsConfig>);
              setCmsConfig(next);
              scheduleCacheWrite(CMS_KEY, next);
            }
          },
          () => {}
        )
      );
    } catch {}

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

  // 2. Auth-gated private listeners (user's own pending memorials & user's own reports)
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

      try {
        const ownEditReqsQ = query(
          collection(db, 'sadaqah_edit_requests'),
          where('requesterUid', '==', user.uid),
          limit(50)
        );
        privateUnsubs.push(
          onSnapshot(
            ownEditReqsQ,
            snap => {
              const own = snap.docs.map(d => ({ ...(d.data() as SadaqahEditRequest), id: d.id }));
              setEditRequests(prev => {
                const merged = mergeByIdDesc(prev, own);
                scheduleCacheWrite(EDIT_REQUESTS_KEY, merged);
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

  // Admin-only full edit requests stream (strictly gated on isAdmin & resolved Firebase Auth user)
  useEffect(() => {
    if (!db || !isAdmin || !currentUser?.uid) return;
    let unsub: (() => void) | null = null;
    try {
      const allEditReqsQ = query(collection(db, 'sadaqah_edit_requests'), limit(100));
      unsub = onSnapshot(
        allEditReqsQ,
        snap => {
          const list = snap.docs
            .map(d => ({ ...(d.data() as SadaqahEditRequest), id: d.id }))
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setEditRequests(list);
          scheduleCacheWrite(EDIT_REQUESTS_KEY, list);
        },
        () => {}
      );
    } catch {}
    return () => {
      try {
        unsub?.();
      } catch {}
    };
  }, [isAdmin, currentUser?.uid]);

  // Admin CMS updater (cloud-synced to site_settings/sadaqah_cms)
  const updateCmsConfig = useCallback(
    async (updater: (prev: SadaqahCmsConfig) => SadaqahCmsConfig): Promise<{ cloudSynced: boolean }> => {
      const next: SadaqahCmsConfig = {
        ...updater(cmsRef.current),
        updatedAt: new Date().toISOString()
      };
      setCmsConfig(next);
      cmsRef.current = next;
      scheduleCacheWrite(CMS_KEY, next);

      let cloudSynced = false;
      if (db && auth?.currentUser) {
        try {
          await setDoc(doc(db, 'site_settings', 'sadaqah_cms'), stripUndefined(next as unknown as Record<string, unknown>));
          cloudSynced = true;
        } catch {}
      }
      return { cloudSynced };
    },
    []
  );

  // Strictly device-local personal Tasbeeh CRUD (never leaves localStorage)
  const addLocalDhikr = useCallback(
    (item: { shortLabel?: string; text: string; virtue?: string; suggestedTarget: number }): AuthenticDhikr => {
      const cleanText = item.text.trim();
      const created: AuthenticDhikr = {
        id: `local_dhikr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        shortLabel: item.shortLabel?.trim() || cleanText.slice(0, 28),
        text: cleanText,
        virtue: item.virtue?.trim() || 'تسبيح خاص محفوظ محلياً على جهازك فقط',
        suggestedTarget: Math.max(1, Math.min(10000, Math.floor(item.suggestedTarget) || 33)),
        isActive: true,
        isLocalOnly: true
      };
      setLocalAdhkar(prev => {
        const next = [created, ...prev];
        scheduleCacheWrite(LOCAL_TASBEEH_KEY, next);
        return next;
      });
      return created;
    },
    []
  );

  const updateLocalDhikr = useCallback((id: string, patch: Partial<AuthenticDhikr>) => {
    setLocalAdhkar(prev => {
      const next = prev.map(d => (d.id === id ? { ...d, ...patch, isLocalOnly: true } : d));
      scheduleCacheWrite(LOCAL_TASBEEH_KEY, next);
      return next;
    });
  }, []);

  const deleteLocalDhikr = useCallback((id: string) => {
    setLocalAdhkar(prev => {
      const next = prev.filter(d => d.id !== id);
      scheduleCacheWrite(LOCAL_TASBEEH_KEY, next);
      return next;
    });
  }, []);

  // Computed active lists (defaults minus hidden + admin custom + local-only for adhkar)
  const activeDuas = useMemo(() => {
    const hidden = new Set(cmsConfig.hiddenDefaultDuaIds || []);
    const base = AUTHENTIC_DECEASED_DUAS.filter(d => !hidden.has(d.id));
    const custom = (cmsConfig.customDuas || []).filter(d => d.isActive !== false);
    return [...custom, ...base];
  }, [cmsConfig]);

  const activeAdhkar = useMemo(() => {
    const hidden = new Set(cmsConfig.hiddenDefaultDhikrIds || []);
    const base = AUTHENTIC_ADHKAR.filter(d => !hidden.has(d.id));
    const adminCustom = (cmsConfig.customAdhkar || [])
      .filter(d => d.isActive !== false)
      .map(d => ({ ...d, isAdminAdded: true }));
    const local = localAdhkar.map(d => ({ ...d, isLocalOnly: true }));
    return [...local, ...adminCustom, ...base];
  }, [cmsConfig, localAdhkar]);

  const activePassages = useMemo(() => {
    const hidden = new Set(cmsConfig.hiddenDefaultPassageIds || []);
    const base = QURAN_PASSAGES.filter(p => !hidden.has(p.id));
    const custom = (cmsConfig.customPassages || []).filter(p => p.isActive !== false);
    return [...custom, ...base];
  }, [cmsConfig]);

  const activeMushafLinks = useMemo(
    () => (cmsConfig.mushafLinks || []).filter(l => l.isActive !== false),
    [cmsConfig]
  );

  const activeCustomBlocks = useMemo(
    () => (cmsConfig.customBlocks || []).filter(b => b.isActive !== false),
    [cmsConfig]
  );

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
        familyGroupName: data.familyGroupName?.trim() || undefined,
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

  const updateMemorial = useCallback(async (id: string, patch: Partial<SadaqahMemorial>): Promise<boolean> => {
    const now = new Date().toISOString();
    const cleanPatch = stripUndefined({ ...patch, updatedAt: now } as Record<string, unknown>);
    if (db && auth?.currentUser) {
      try {
        await updateDoc(doc(db, 'sadaqah_memorials', id), cleanPatch);
      } catch (err) {
        console.warn('Sadaqah memorial update denied by Firestore:', err);
        return false;
      }
    }
    setMemorials(prev => {
      const next = prev.map(m => (m.id === id ? { ...m, ...patch, updatedAt: now } : m));
      scheduleCacheWrite(MEMORIALS_KEY, next);
      return next;
    });
    return true;
  }, []);

  const submitSadaqahEditRequest = useCallback(
    async (
      input: Omit<SadaqahEditRequest, 'id' | 'requesterUid' | 'status' | 'createdAt'> & { requesterUid?: string }
    ): Promise<{ item: SadaqahEditRequest; cloudSynced: boolean }> => {
      const now = new Date().toISOString();
      const id = `sed_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const uid = auth?.currentUser?.uid || input.requesterUid || 'guest_local';
      const item: SadaqahEditRequest = {
        id,
        memorialId: input.memorialId,
        memorialName: input.memorialName.trim(),
        requesterUid: uid,
        requesterName: input.requesterName.trim() || 'أحد أهالي شها',
        reason: input.reason.trim().slice(0, 400),
        proposedFullName: input.proposedFullName?.trim() || undefined,
        proposedFamilyGroupName:
          input.proposedFamilyGroupName !== undefined ? input.proposedFamilyGroupName.trim() : undefined,
        proposedRelationNote:
          input.proposedRelationNote !== undefined ? input.proposedRelationNote.trim() : undefined,
        proposedDeathDate:
          input.proposedDeathDate !== undefined ? input.proposedDeathDate.trim() : undefined,
        proposedBio:
          input.proposedBio !== undefined ? input.proposedBio.trim() : undefined,
        status: 'pending',
        createdAt: now
      };

      setEditRequests(prev => {
        const next = [item, ...prev];
        scheduleCacheWrite(EDIT_REQUESTS_KEY, next);
        return next;
      });

      let cloudSynced = false;
      if (db && auth?.currentUser) {
        try {
          await setDoc(doc(db, 'sadaqah_edit_requests', id), stripUndefined(item as unknown as Record<string, unknown>));
          cloudSynced = true;
        } catch {}
      }
      return { item, cloudSynced };
    },
    []
  );

  const reviewSadaqahEditRequest = useCallback(
    async (
      requestId: string,
      decision: 'approved' | 'rejected',
      options?: { adminNote?: string; reviewerName?: string }
    ): Promise<boolean> => {
      const req = editRequestsRef.current.find(r => r.id === requestId);
      if (!req) return false;
      const now = new Date().toISOString();

      if (decision === 'approved') {
        const patch: Partial<SadaqahMemorial> = {};
        if (req.proposedFullName) patch.fullName = req.proposedFullName;
        if (req.proposedFamilyGroupName !== undefined) patch.familyGroupName = req.proposedFamilyGroupName;
        if (req.proposedRelationNote !== undefined) patch.relationNote = req.proposedRelationNote;
        if (req.proposedDeathDate !== undefined) patch.deathDate = req.proposedDeathDate;
        if (req.proposedBio !== undefined) patch.bio = req.proposedBio;

        if (Object.keys(patch).length > 0) {
          const applied = await updateMemorial(req.memorialId, patch);
          if (!applied) return false;
        }
      }

      const reqUpdate = stripUndefined({
        status: decision,
        adminNote: options?.adminNote?.trim() || undefined,
        reviewedBy: options?.reviewerName?.trim() || 'الإدارة',
        reviewedAt: now
      });

      if (db && auth?.currentUser) {
        try {
          await updateDoc(doc(db, 'sadaqah_edit_requests', requestId), reqUpdate);
        } catch {
          return false;
        }
      }

      setEditRequests(prev => {
        const next = prev.map(r =>
          r.id === requestId
            ? {
                ...r,
                status: decision,
                adminNote: options?.adminNote?.trim() || r.adminNote,
                reviewedBy: options?.reviewerName?.trim() || 'الإدارة',
                reviewedAt: now
              }
            : r
        );
        scheduleCacheWrite(EDIT_REQUESTS_KEY, next);
        return next;
      });
      return true;
    },
    [updateMemorial]
  );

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
        editRequests,
        cmsConfig,
        updateCmsConfig,
        localAdhkar,
        addLocalDhikr,
        updateLocalDhikr,
        deleteLocalDhikr,
        activeDuas,
        activeAdhkar,
        activePassages,
        activeMushafLinks,
        activeCustomBlocks,
        findPotentialDuplicates,
        createMemorial,
        updateMemorial,
        deleteMemorial,
        addAuthorizedContributor,
        submitSadaqahEditRequest,
        reviewSadaqahEditRequest,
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
