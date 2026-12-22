import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useDirectory } from './DirectoryContext';
import { recordCategoryInterest } from '../utils/categoryInterest';
import { apiUrl } from '../lib/net';

// ── Activity Types Registry (extensible for future business types) ───
export type UserRoleType =
  | 'citizen'
  | 'shop'
  | 'pharmacy'
  | 'doctor'
  | 'teacher'
  | 'service_provider'
  | 'other';

export interface ActivityTypeConfig {
  id: UserRoleType;
  labelAr: string;
  shortLabelAr: string;
  descriptionAr: string;
  hasWorkspace: boolean;
  workspaceTitleAr: string;
  tabs: { id: string; labelAr: string }[];
  quickAddLabelAr: string;
  recommendedCategories: string[];
}

export const WORKSPACE_ACTIVITY_REGISTRY: Record<UserRoleType, ActivityTypeConfig> = {
  citizen: {
    id: 'citizen',
    labelAr: 'مستخدم عادي / من أهالي شها',
    shortLabelAr: 'مستخدم عادي',
    descriptionAr: 'تصفح الخدمات والأطباء والمحلات والأخبار والسوق والطلبات',
    hasWorkspace: false,
    workspaceTitleAr: 'مساحة العمل الشخصية',
    tabs: [
      { id: 'items', labelAr: 'الخدمات والبنود' },
      { id: 'clients', labelAr: 'جهات الاتصال' },
      { id: 'records', labelAr: 'الطلبات والمواعيد' }
    ],
    quickAddLabelAr: 'إضافة أول بند',
    recommendedCategories: ['doctors', 'pharmacies', 'groceries', 'restaurants']
  },
  shop: {
    id: 'shop',
    labelAr: 'صاحب محل / مطعم / بقالة',
    shortLabelAr: 'صاحب محل',
    descriptionAr: 'إدارة المنتجات، المخزون، الباركود، الطلبات، العملاء، والمبيعات',
    hasWorkspace: true,
    workspaceTitleAr: 'مساحة عمل المحل',
    tabs: [
      { id: 'items', labelAr: 'المنتجات والمخزون' },
      { id: 'records', labelAr: 'الطلبات والمبيعات' },
      { id: 'clients', labelAr: 'العملاء' },
      { id: 'reports', labelAr: 'التقارير' }
    ],
    quickAddLabelAr: 'إضافة أول منتج',
    recommendedCategories: ['groceries', 'restaurants', 'delivery']
  },
  pharmacy: {
    id: 'pharmacy',
    labelAr: 'صيدلية',
    shortLabelAr: 'صيدلية',
    descriptionAr: 'إدارة الأصناف، المخزون، تواريخ الصلاحية، التنبيهات، والوصفات الواردة',
    hasWorkspace: true,
    workspaceTitleAr: 'مساحة عمل الصيدلية',
    tabs: [
      { id: 'items', labelAr: 'الأصناف والمخزون' },
      { id: 'alerts', labelAr: 'تنبيهات الصلاحية والنواقص' },
      { id: 'records', labelAr: 'الوصفات الواردة' },
      { id: 'clients', labelAr: 'العملاء' }
    ],
    quickAddLabelAr: 'إضافة أول صنف دوائي',
    recommendedCategories: ['pharmacies', 'doctors', 'laboratories']
  },
  doctor: {
    id: 'doctor',
    labelAr: 'طبيب / عيادة',
    shortLabelAr: 'طبيب / عيادة',
    descriptionAr: 'تنظيم المواعيد، الحجوزات، أرقام الطابور، والوصفات الطبية',
    hasWorkspace: true,
    workspaceTitleAr: 'مساحة عمل العيادة',
    tabs: [
      { id: 'records', labelAr: 'المواعيد والطابور' },
      { id: 'clients', labelAr: 'ملفات المرضى' },
      { id: 'prescriptions', labelAr: 'الوصفات الطبية' }
    ],
    quickAddLabelAr: 'إضافة أول موعد / حجز',
    recommendedCategories: ['doctors', 'pharmacies', 'laboratories']
  },
  teacher: {
    id: 'teacher',
    labelAr: 'مدرس / مركز تعليمي',
    shortLabelAr: 'مدرس',
    descriptionAr: 'إدارة الطلاب، المجموعات، جداول الحصص، والمتابعة',
    hasWorkspace: true,
    workspaceTitleAr: 'مساحة عمل المدرس',
    tabs: [
      { id: 'items', labelAr: 'المجموعات والجداول' },
      { id: 'clients', labelAr: 'الطلاب' },
      { id: 'records', labelAr: 'الحصص والمواعيد' }
    ],
    quickAddLabelAr: 'إضافة أول مجموعة دراسية',
    recommendedCategories: ['teachers', 'schools', 'stationery']
  },
  service_provider: {
    id: 'service_provider',
    labelAr: 'مقدم خدمة / حرفة / نقل',
    shortLabelAr: 'مقدم خدمة',
    descriptionAr: 'إدارة الخدمات، العملاء، الطلبات الواردة، والمواعيد',
    hasWorkspace: true,
    workspaceTitleAr: 'مساحة عمل مقدم الخدمة',
    tabs: [
      { id: 'items', labelAr: 'الخدمات والأسعار' },
      { id: 'records', labelAr: 'الطلبات والمواعيد' },
      { id: 'clients', labelAr: 'العملاء' }
    ],
    quickAddLabelAr: 'إضافة أول خدمة',
    recommendedCategories: ['craftsmen', 'transport', 'delivery']
  },
  other: {
    id: 'other',
    labelAr: 'نشاط آخر',
    shortLabelAr: 'نشاط خاص',
    descriptionAr: 'مساحة عمل مرنة لإدارة أعمالك وعملائك ومواعيدك الخاصة',
    hasWorkspace: true,
    workspaceTitleAr: 'مساحة العمل الخاصة',
    tabs: [
      { id: 'items', labelAr: 'العناصر والخدمات' },
      { id: 'records', labelAr: 'المواعيد والعمليات' },
      { id: 'clients', labelAr: 'العملاء' }
    ],
    quickAddLabelAr: 'إضافة أول عنصر',
    recommendedCategories: ['doctors', 'pharmacies', 'groceries']
  }
};

// ── Onboarding & User Profile Preferences ────────────────────────────
export interface OnboardingState {
  completed: boolean;
  role: UserRoleType;
  customActivityName?: string;
  interests: string[]; // category IDs or hub IDs ('news', 'blood', 'marketplace', etc.)
  completedAt?: string;
}

// ── Isolated Workspace Entities (starts 100% empty — ZERO fake data) ─
export interface WorkspaceItem {
  id: string;
  name: string;
  category?: string;
  price?: number;
  stock?: number;
  lowStockThreshold?: number;
  barcode?: string;
  expiryDate?: string; // for pharmacy
  scheduleText?: string; // for teacher groups / service duration
  notes?: string;
  updatedAt: string;
}

export interface WorkspaceClient {
  id: string;
  name: string;
  phone?: string;
  groupOrTag?: string; // e.g. grade/group for teacher, patient tag for doctor
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceRecord {
  id: string;
  kind: 'order' | 'appointment' | 'prescription' | 'session' | 'sale';
  title: string;
  clientName?: string;
  clientPhone?: string;
  date?: string;
  timeSlot?: string;
  queueNumber?: number;
  amount?: number;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  details?: string;
  targetPharmacy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceData {
  ownerId: string;
  activityType: UserRoleType;
  businessName: string;
  setupWelcomeDismissed: boolean;
  items: WorkspaceItem[];
  clients: WorkspaceClient[];
  records: WorkspaceRecord[];
  updatedAt: string;
}

export interface WorkspaceSyncOp {
  opId: string;
  ownerId: string;
  entity: 'meta' | 'item' | 'client' | 'record';
  action: 'upsert' | 'delete';
  payload: unknown;
  timestamp: string;
}

export type SyncStatus = 'local_only' | 'pending_sync' | 'syncing' | 'synced';

const ONBOARDING_KEY = 'shaha_onboarding_v1';
const GUEST_ID_KEY = 'shaha_guest_owner_id_v1';

function getOrCreateGuestId(): string {
  if (typeof window === 'undefined') return 'guest_local';
  try {
    let id = localStorage.getItem(GUEST_ID_KEY);
    if (!id) {
      id = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(GUEST_ID_KEY, id);
    }
    return id;
  } catch {
    return 'guest_local';
  }
}

function emptyWorkspace(ownerId: string, activityType: UserRoleType = 'shop'): WorkspaceData {
  return {
    ownerId,
    activityType,
    businessName: '',
    setupWelcomeDismissed: false,
    items: [],
    clients: [],
    records: [],
    updatedAt: new Date().toISOString()
  };
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, val: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore quota errors
  }
}

interface WorkspaceContextType {
  // Onboarding & Personalization
  onboarding: OnboardingState;
  showOnboardingModal: boolean;
  openOnboarding: () => void;
  closeOnboarding: () => void;
  completeOnboarding: (data: Omit<OnboardingState, 'completed' | 'completedAt'>) => void;
  updateRoleAndInterests: (patch: Partial<Pick<OnboardingState, 'role' | 'interests' | 'customActivityName'>>) => void;

  // Isolated Workspace
  workspace: WorkspaceData;
  activityConfig: ActivityTypeConfig;
  syncStatus: SyncStatus;
  pendingOpsCount: number;
  lastSyncedAt: string | null;
  updateWorkspaceMeta: (patch: Partial<Pick<WorkspaceData, 'businessName' | 'activityType' | 'setupWelcomeDismissed'>>) => void;
  upsertWorkspaceItem: (item: Omit<WorkspaceItem, 'id' | 'updatedAt'> & { id?: string }) => WorkspaceItem;
  deleteWorkspaceItem: (id: string) => void;
  upsertWorkspaceClient: (client: Omit<WorkspaceClient, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => WorkspaceClient;
  deleteWorkspaceClient: (id: string) => void;
  upsertWorkspaceRecord: (rec: Omit<WorkspaceRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => WorkspaceRecord;
  deleteWorkspaceRecord: (id: string) => void;
  syncNow: () => Promise<boolean>;
  exportOwnWorkspaceJson: () => string;
}

const WorkspaceContext = createContext<WorkspaceContextType | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, isOnline } = useDirectory();

  const [guestId] = useState<string>(() => getOrCreateGuestId());
  const ownerId = currentUser?.uid || guestId;
  const prevOwnerRef = useRef<string>(ownerId);

  const [onboarding, setOnboarding] = useState<OnboardingState>(() =>
    readJson<OnboardingState>(ONBOARDING_KEY, {
      completed: false,
      role: 'citizen',
      interests: []
    })
  );

  const [showOnboardingModal, setShowOnboardingModal] = useState<boolean>(() => !onboarding.completed);

  const wsStorageKey = `shaha_workspace_data_v1_${ownerId}`;
  const queueStorageKey = `shaha_workspace_queue_v1_${ownerId}`;

  const [workspace, setWorkspace] = useState<WorkspaceData>(() => {
    const saved = readJson<WorkspaceData | null>(wsStorageKey, null);
    return saved || emptyWorkspace(ownerId, onboarding.role === 'citizen' ? 'service_provider' : onboarding.role);
  });

  const [pendingOps, setPendingOps] = useState<WorkspaceSyncOp[]>(() =>
    readJson<WorkspaceSyncOp[]>(queueStorageKey, [])
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    pendingOps.length > 0 ? 'pending_sync' : 'local_only'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Guest -> Authenticated Account seamless migration (preserves preferences & local workspace without re-onboarding)
  useEffect(() => {
    const prevOwner = prevOwnerRef.current;
    if (prevOwner === ownerId) return;
    prevOwnerRef.current = ownerId;

    const targetKey = `shaha_workspace_data_v1_${ownerId}`;
    const targetQueueKey = `shaha_workspace_queue_v1_${ownerId}`;
    const existingAccountWs = readJson<WorkspaceData | null>(targetKey, null);

    if (prevOwner.startsWith('guest_') && currentUser?.uid) {
      const guestWs = readJson<WorkspaceData | null>(`shaha_workspace_data_v1_${prevOwner}`, null);
      const guestQueue = readJson<WorkspaceSyncOp[]>(`shaha_workspace_queue_v1_${prevOwner}`, []);
      if (!existingAccountWs && guestWs) {
        const migrated: WorkspaceData = { ...guestWs, ownerId: currentUser.uid };
        writeJson(targetKey, migrated);
        setWorkspace(migrated);
        if (guestQueue.length > 0) {
          const remapped = guestQueue.map(op => ({ ...op, ownerId: currentUser.uid }));
          writeJson(targetQueueKey, remapped);
          setPendingOps(remapped);
          setSyncStatus('pending_sync');
        }
        return;
      }
    }

    const loaded = existingAccountWs || emptyWorkspace(ownerId, onboarding.role === 'citizen' ? 'service_provider' : onboarding.role);
    setWorkspace(loaded);
    const loadedQueue = readJson<WorkspaceSyncOp[]>(targetQueueKey, []);
    setPendingOps(loadedQueue);
    setSyncStatus(loadedQueue.length > 0 ? 'pending_sync' : 'local_only');
  }, [ownerId, currentUser?.uid, onboarding.role]);

  const enqueueOp = useCallback(
    (entity: WorkspaceSyncOp['entity'], action: WorkspaceSyncOp['action'], payload: unknown) => {
      const op: WorkspaceSyncOp = {
        opId: `op_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        ownerId,
        entity,
        action,
        payload,
        timestamp: new Date().toISOString()
      };
      setPendingOps(prev => {
        // Deduplicate rapid repeated updates to the same entity ID
        const payloadId = (payload as { id?: string })?.id;
        const filtered = payloadId
          ? prev.filter(p => !(p.entity === entity && (p.payload as { id?: string })?.id === payloadId))
          : prev;
        const next = [...filtered, op];
        writeJson(queueStorageKey, next);
        return next;
      });
      setSyncStatus(currentUser ? 'pending_sync' : 'local_only');
    },
    [ownerId, queueStorageKey, currentUser]
  );

  // Honest server sync — NEVER reports 'synced' unless the server actually responds 200 OK
  const syncNow = useCallback(async (): Promise<boolean> => {
    if (!isOnline || !currentUser) {
      setSyncStatus(pendingOps.length > 0 && currentUser ? 'pending_sync' : 'local_only');
      return false;
    }
    if (pendingOps.length === 0) {
      return true;
    }

    setSyncStatus('syncing');
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch(apiUrl('/api/workspace/sync'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({
          workspace,
          operations: pendingOps
        })
      });

      if (!res.ok) {
        setSyncStatus('pending_sync');
        return false;
      }

      const data = await res.json();
      if (data?.success) {
        setPendingOps([]);
        writeJson(queueStorageKey, []);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
        return true;
      }
      setSyncStatus('pending_sync');
      return false;
    } catch {
      setSyncStatus('pending_sync');
      return false;
    }
  }, [isOnline, currentUser, pendingOps, workspace, queueStorageKey]);

  // Auto-sync queued operations when back online and signed in
  useEffect(() => {
    if (isOnline && currentUser && pendingOps.length > 0) {
      const timer = window.setTimeout(() => {
        void syncNow();
      }, 1500);
      return () => window.clearTimeout(timer);
    }
  }, [isOnline, currentUser, pendingOps.length, syncNow]);

  const persistWorkspace = useCallback(
    (next: WorkspaceData) => {
      setWorkspace(next);
      writeJson(wsStorageKey, next);
    },
    [wsStorageKey]
  );

  const completeOnboarding = useCallback(
    (data: Omit<OnboardingState, 'completed' | 'completedAt'>) => {
      const next: OnboardingState = {
        ...data,
        completed: true,
        completedAt: new Date().toISOString()
      };
      setOnboarding(next);
      writeJson(ONBOARDING_KEY, next);
      setShowOnboardingModal(false);

      // Seed category interest ranking from chosen interests & role
      const roleDefaults = WORKSPACE_ACTIVITY_REGISTRY[data.role]?.recommendedCategories || [];
      data.interests.forEach(catId => recordCategoryInterest(catId, 4));
      roleDefaults.forEach(catId => recordCategoryInterest(catId, 1));

      // Align empty workspace activity type with chosen role
      if (data.role !== 'citizen' && workspace.items.length === 0 && workspace.records.length === 0) {
        const updatedWs: WorkspaceData = {
          ...workspace,
          activityType: data.role,
          updatedAt: new Date().toISOString()
        };
        persistWorkspace(updatedWs);
      }
    },
    [workspace, persistWorkspace]
  );

  const updateRoleAndInterests = useCallback(
    (patch: Partial<Pick<OnboardingState, 'role' | 'interests' | 'customActivityName'>>) => {
      setOnboarding(prev => {
        const next: OnboardingState = { ...prev, ...patch };
        writeJson(ONBOARDING_KEY, next);
        if (patch.interests) {
          patch.interests.forEach(catId => recordCategoryInterest(catId, 3));
        }
        return next;
      });
      if (patch.role && patch.role !== 'citizen') {
        const updatedWs: WorkspaceData = {
          ...workspace,
          activityType: patch.role,
          updatedAt: new Date().toISOString()
        };
        persistWorkspace(updatedWs);
        enqueueOp('meta', 'upsert', { activityType: patch.role });
      }
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const updateWorkspaceMeta = useCallback(
    (patch: Partial<Pick<WorkspaceData, 'businessName' | 'activityType' | 'setupWelcomeDismissed'>>) => {
      const next: WorkspaceData = {
        ...workspace,
        ...patch,
        updatedAt: new Date().toISOString()
      };
      persistWorkspace(next);
      enqueueOp('meta', 'upsert', patch);
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const upsertWorkspaceItem = useCallback(
    (item: Omit<WorkspaceItem, 'id' | 'updatedAt'> & { id?: string }): WorkspaceItem => {
      const entry: WorkspaceItem = {
        ...item,
        id: item.id || `wsi_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        updatedAt: new Date().toISOString()
      };
      const exists = workspace.items.some(i => i.id === entry.id);
      const nextItems = exists
        ? workspace.items.map(i => (i.id === entry.id ? entry : i))
        : [entry, ...workspace.items];
      persistWorkspace({ ...workspace, items: nextItems, updatedAt: entry.updatedAt });
      enqueueOp('item', 'upsert', entry);
      return entry;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const deleteWorkspaceItem = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      persistWorkspace({
        ...workspace,
        items: workspace.items.filter(i => i.id !== id),
        updatedAt: now
      });
      enqueueOp('item', 'delete', { id });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const upsertWorkspaceClient = useCallback(
    (client: Omit<WorkspaceClient, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): WorkspaceClient => {
      const now = new Date().toISOString();
      const existing = client.id ? workspace.clients.find(c => c.id === client.id) : undefined;
      const entry: WorkspaceClient = {
        ...client,
        id: client.id || `wsc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: existing?.createdAt || now,
        updatedAt: now
      };
      const nextClients = existing
        ? workspace.clients.map(c => (c.id === entry.id ? entry : c))
        : [entry, ...workspace.clients];
      persistWorkspace({ ...workspace, clients: nextClients, updatedAt: now });
      enqueueOp('client', 'upsert', entry);
      return entry;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const deleteWorkspaceClient = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      persistWorkspace({
        ...workspace,
        clients: workspace.clients.filter(c => c.id !== id),
        updatedAt: now
      });
      enqueueOp('client', 'delete', { id });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const upsertWorkspaceRecord = useCallback(
    (rec: Omit<WorkspaceRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): WorkspaceRecord => {
      const now = new Date().toISOString();
      const existing = rec.id ? workspace.records.find(r => r.id === rec.id) : undefined;
      const sameDayQueue =
        rec.kind === 'appointment' && !rec.queueNumber
          ? workspace.records.filter(r => r.kind === 'appointment' && r.date === rec.date && r.status !== 'cancelled').length + 1
          : rec.queueNumber;
      const entry: WorkspaceRecord = {
        ...rec,
        id: rec.id || `wsr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        queueNumber: sameDayQueue,
        createdAt: existing?.createdAt || now,
        updatedAt: now
      };
      const nextRecords = existing
        ? workspace.records.map(r => (r.id === entry.id ? entry : r))
        : [entry, ...workspace.records];
      persistWorkspace({ ...workspace, records: nextRecords, updatedAt: now });
      enqueueOp('record', 'upsert', entry);
      return entry;
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const deleteWorkspaceRecord = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      persistWorkspace({
        ...workspace,
        records: workspace.records.filter(r => r.id !== id),
        updatedAt: now
      });
      enqueueOp('record', 'delete', { id });
    },
    [workspace, persistWorkspace, enqueueOp]
  );

  const exportOwnWorkspaceJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        notice: 'نسخة احتياطية خاصة بصاحب مساحة العمل فقط — يمنع مشاركتها بدون إذن',
        workspace
      },
      null,
      2
    );
  }, [workspace]);

  const activityConfig =
    WORKSPACE_ACTIVITY_REGISTRY[workspace.activityType] || WORKSPACE_ACTIVITY_REGISTRY.other;

  return (
    <WorkspaceContext.Provider
      value={{
        onboarding,
        showOnboardingModal,
        openOnboarding: () => setShowOnboardingModal(true),
        closeOnboarding: () => setShowOnboardingModal(false),
        completeOnboarding,
        updateRoleAndInterests,
        workspace,
        activityConfig,
        syncStatus,
        pendingOpsCount: pendingOps.length,
        lastSyncedAt,
        updateWorkspaceMeta,
        upsertWorkspaceItem,
        deleteWorkspaceItem,
        upsertWorkspaceClient,
        deleteWorkspaceClient,
        upsertWorkspaceRecord,
        deleteWorkspaceRecord,
        syncNow,
        exportOwnWorkspaceJson
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace(): WorkspaceContextType {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
