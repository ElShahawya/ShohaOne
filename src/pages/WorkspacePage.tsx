import React, { useState, useMemo, Suspense } from 'react';
import {
  Briefcase,
  Plus,
  Minus,
  Trash2,
  ShieldCheck,
  Cloud,
  CloudOff,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Download,
  Users,
  Package,
  Calendar,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Wallet,
  CreditCard,
  Truck,
  UserCheck,
  Search,
  Printer,
  Sparkles,
  Lock,
  Check,
  X,
  Store,
  Pill,
  Stethoscope,
  FlaskConical,
  GraduationCap,
  BookOpen,
  Scale,
  Wrench,
  HardHat,
  Scissors,
  Upload,
  FolderArchive,
  Building2,
  QrCode,
  KeyRound,
  MessageCircle,
  Tag
} from 'lucide-react';
import {
  useWorkspace,
  UserRoleType,
  WORKSPACE_ACTIVITY_REGISTRY,
  WorkspaceRecord,
  WorkspaceTabId,
  LabSampleStage,
  AttendanceState,
  StaffPermission
} from '../context/WorkspaceContext';
import { useDirectory } from '../context/DirectoryContext';
import { matchesQuery } from '../utils/search';
import { escapeHtml } from '../lib/security';
import {
  downloadWorkspaceBackupZip,
  inspectBackupFile,
  type BackupInspectionResult
} from '../utils/shahaBackup';
import {
  SHOP_SPECIALTY_LIST,
  getShopSpecialtyConfig,
  buildWhatsAppLink,
  type ShopSubType
} from '../utils/workspaceSpecialties';
import { requestConfirm } from '../lib/notify';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { CustomSelect } from '../components/common/CustomSelect';
import { MemberPassCardModal } from '../components/workspace/MemberPassCardModal';
import { PassCheckInKioskModal } from '../components/workspace/PassCheckInKioskModal';
import { navigateTo } from '../utils/navigation';
import { useAccessControl } from '../context/AccessControlContext';
import { AccessRequestGate } from '../components/common/AccessRequestGate';

const ShopPosCashierPanel = React.lazy(() =>
  import('../components/workspace/ShopPosCashierPanel').then(m => ({ default: m.ShopPosCashierPanel }))
);
const PharmacyProPanel = React.lazy(() =>
  import('../components/workspace/PharmacyProPanel').then(m => ({ default: m.PharmacyProPanel }))
);
const EducationProPanel = React.lazy(() =>
  import('../components/workspace/EducationProPanel').then(m => ({ default: m.EducationProPanel }))
);
const MedicalProPanel = React.lazy(() =>
  import('../components/workspace/MedicalProPanel').then(m => ({ default: m.MedicalProPanel }))
);
const ProOperationsPanel = React.lazy(() =>
  import('../components/workspace/ProOperationsPanel').then(m => ({ default: m.ProOperationsPanel }))
);

const PanelLoadingSkeleton: React.FC = () => (
  <div className="card-luxe p-5 space-y-3">
    <div className="h-5 w-48 rounded-xl skeleton-shimmer" />
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
      <div className="h-20 rounded-2xl skeleton-shimmer" />
      <div className="h-20 rounded-2xl skeleton-shimmer" />
      <div className="h-20 rounded-2xl skeleton-shimmer hidden sm:block" />
    </div>
  </div>
);

interface WorkspacePageProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onOpenAuthModal?: (tab?: 'signin' | 'signup' | 'reset') => void;
}

const ROLE_ICONS: Record<UserRoleType, React.FC<{ className?: string }>> = {
  citizen: Briefcase,
  shop: Store,
  pharmacy: Pill,
  doctor: Stethoscope,
  lab: FlaskConical,
  teacher: GraduationCap,
  edu_center: Building2,
  stationery: BookOpen,
  lawyer: Scale,
  workshop: Wrench,
  transport: Truck,
  contractor: HardHat,
  beauty: Scissors,
  other: Briefcase
};

const STATUS_OPTIONS = [
  { value: 'pending', label: 'قيد الانتظار' },
  { value: 'in_progress', label: 'جارٍ التنفيذ' },
  { value: 'completed', label: 'مكتمل' },
  { value: 'cancelled', label: 'ملغي' }
];

const LAB_STAGE_OPTIONS: { value: LabSampleStage; label: string }[] = [
  { value: 'registered', label: 'تم التسجيل' },
  { value: 'collected', label: 'تم سحب العينة' },
  { value: 'testing', label: 'قيد التحليل' },
  { value: 'ready', label: 'النتيجة جاهزة' },
  { value: 'delivered', label: 'تم التسليم للمريض' }
];

const ATTENDANCE_OPTIONS: { value: AttendanceState; label: string }[] = [
  { value: 'present', label: 'حاضر' },
  { value: 'absent', label: 'غائب' },
  { value: 'late', label: 'متأخر' }
];

const PAYMENT_METHOD_OPTIONS = [
  { value: 'cash', label: 'نقدي (كاش)' },
  { value: 'transfer', label: 'تحويل / إنستاباي' },
  { value: 'installment', label: 'قسط / دفعة' }
];

const STAFF_PERM_LABELS: { id: StaffPermission; label: string }[] = [
  { id: 'inventory', label: 'المخزون والعناصر' },
  { id: 'clients', label: 'العملاء والملفات' },
  { id: 'records', label: 'العمليات والمواعيد' },
  { id: 'accounts', label: 'الحسابات اليومية' },
  { id: 'debts', label: 'الديون والمستحقات' },
  { id: 'reports', label: 'التقارير' }
];

export const WorkspacePage: React.FC<WorkspacePageProps> = (props) => {
  const { hasAccess } = useAccessControl();
  if (!hasAccess('workspace')) {
    return (
      <AccessRequestGate
        featureKey="workspace"
        onShowToast={props.onShowToast}
        onOpenAuthModal={props.onOpenAuthModal}
      />
    );
  }
  return <WorkspacePageAuthorized {...props} />;
};

const WorkspacePageAuthorized: React.FC<WorkspacePageProps> = ({ onShowToast }) => {
  const { currentUser, isOnline, signInWithGoogle } = useDirectory();
  const {
    workspace,
    activityConfig,
    syncStatus,
    pendingOpsCount,
    lastSyncedAt,
    activateInitialWorkspaceActivity,
    updateWorkspaceMeta,
    upsertWorkspaceItem,
    adjustItemStock,
    deleteWorkspaceItem,
    upsertWorkspaceClient,
    deleteWorkspaceClient,
    regenerateClientPassPin,
    toggleClientPassActive,
    checkInWithPassCard,
    upsertWorkspaceRecord,
    deleteWorkspaceRecord,
    addLedgerEntry,
    deleteLedgerEntry,
    addDebt,
    recordDebtPayment,
    deleteDebt,
    addSupplier,
    deleteSupplier,
    upsertStaffMember,
    deleteStaffMember,
    syncNow,
    exportOwnWorkspaceJson,
    restoreWorkspaceData
  } = useWorkspace();

  const shopSpecialty = getShopSpecialtyConfig(workspace.shopSubType);
  const isShopWorkspace = workspace.activityType === 'shop';

  const [activeTab, setActiveTab] = useState<WorkspaceTabId>(activityConfig.tabs[0]?.id || 'overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [businessNameDraft, setBusinessNameDraft] = useState(workspace.businessName || '');
  const [showExportConfirm, setShowExportConfirm] = useState(false);
  const [backupModalTab, setBackupModalTab] = useState<'export' | 'restore'>('export');
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [restoreInspection, setRestoreInspection] = useState<BackupInspectionResult | null>(null);
  const [isInspectingBackup, setIsInspectingBackup] = useState(false);
  const [activePassClientId, setActivePassClientId] = useState<string | null>(null);
  const [showCheckInKiosk, setShowCheckInKiosk] = useState(false);

  // One-time initial activation state (ONLY shown if user registered as citizen without a locked business activity)
  const [initialRolePick, setInitialRolePick] = useState<UserRoleType>('shop');
  const [initialShopSubType, setInitialShopSubType] = useState<ShopSubType>('grocery');
  const [initialBizName, setInitialBizName] = useState('');
  const [initialCustomName, setInitialCustomName] = useState('');
  const [initialRoleSearch, setInitialRoleSearch] = useState('');

  // Item form
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('');
  const [itemVariantSpec, setItemVariantSpec] = useState('');
  const [itemUnitLabel, setItemUnitLabel] = useState('');
  const [itemBatchNo, setItemBatchNo] = useState('');
  const [itemCost, setItemCost] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemStock, setItemStock] = useState('');
  const [itemBarcode, setItemBarcode] = useState('');
  const [itemExpiry, setItemExpiry] = useState('');
  const [itemSchedule, setItemSchedule] = useState('');
  const [itemNormalRange, setItemNormalRange] = useState('');

  // Client form
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [clientTag, setClientTag] = useState('');
  const [clientNotes, setClientNotes] = useState('');

  // Record form
  const [teacherRecMode, setTeacherRecMode] = useState<'attendance' | 'exam' | 'homework'>('attendance');
  const [doctorRecMode, setDoctorRecMode] = useState<'appointment' | 'prescription'>('appointment');
  const [recTitle, setRecTitle] = useState('');
  const [recClient, setRecClient] = useState('');
  const [recPhone, setRecPhone] = useState('');
  const [recDate, setRecDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recTime, setRecTime] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recPharmacy, setRecPharmacy] = useState('');
  const [recStage, setRecStage] = useState<LabSampleStage>('registered');
  const [recResult, setRecResult] = useState('');
  const [recAttendance, setRecAttendance] = useState<AttendanceState>('present');
  const [recScore, setRecScore] = useState('');
  const [recMaxScore, setRecMaxScore] = useState('100');
  const [recDetails, setRecDetails] = useState('');

  // Ledger form
  const [ledgerType, setLedgerType] = useState<'income' | 'expense'>('income');
  const [ledgerTitle, setLedgerTitle] = useState('');
  const [ledgerCategory, setLedgerCategory] = useState('مبيعات / خدمات');
  const [ledgerAmount, setLedgerAmount] = useState('');
  const [ledgerMethod, setLedgerMethod] = useState<'cash' | 'transfer' | 'installment'>('cash');
  const [ledgerParty, setLedgerParty] = useState('');

  // Debt form & partial payment draft
  const [debtDirection, setDebtDirection] = useState<'receivable' | 'payable'>('receivable');
  const [debtParty, setDebtParty] = useState('');
  const [debtPhone, setDebtPhone] = useState('');
  const [debtTitle, setDebtTitle] = useState('');
  const [debtTotal, setDebtTotal] = useState('');
  const [debtInitialPaid, setDebtInitialPaid] = useState('');
  const [debtDueDate, setDebtDueDate] = useState('');
  const [partialPayDrafts, setPartialPayDrafts] = useState<Record<string, string>>({});

  // Supplier form
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supCat, setSupCat] = useState('');
  const [supTotal, setSupTotal] = useState('');

  // Staff form
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPerms, setStaffPerms] = useState<StaffPermission[]>(['records', 'clients']);

  const isEmptyWorkspace =
    workspace.items.length === 0 &&
    workspace.clients.length === 0 &&
    workspace.records.length === 0 &&
    workspace.ledger.length === 0 &&
    workspace.debts.length === 0;

  // Live financial & operational KPIs (strictly computed from user's real entries)
  const kpis = useMemo(() => {
    const totalIncome = workspace.ledger.filter(l => l.type === 'income').reduce((s, l) => s + l.amount, 0);
    const totalExpense = workspace.ledger.filter(l => l.type === 'expense').reduce((s, l) => s + l.amount, 0);
    const netProfit = Math.round((totalIncome - totalExpense) * 100) / 100;

    const receivables = workspace.debts.filter(d => d.direction === 'receivable');
    const payables = workspace.debts.filter(d => d.direction === 'payable');
    const totalReceivableRemaining = receivables.reduce((s, d) => s + d.remainingAmount, 0);
    const totalReceivableOriginal = receivables.reduce((s, d) => s + d.totalAmount, 0);
    const totalPayableRemaining = payables.reduce((s, d) => s + d.remainingAmount, 0);

    const collectionRate =
      totalReceivableOriginal > 0
        ? Math.round(((totalReceivableOriginal - totalReceivableRemaining) / totalReceivableOriginal) * 100)
        : 0;

    const now = Date.now();
    const soonMs = 30 * 24 * 60 * 60 * 1000;
    const alerts = workspace.items.filter(it => {
      const lowStock = typeof it.stock === 'number' && it.stock <= (it.lowStockThreshold ?? 3);
      const expiring = it.expiryDate ? new Date(it.expiryDate).getTime() - now <= soonMs : false;
      return lowStock || expiring;
    });

    return {
      totalIncome,
      totalExpense,
      netProfit,
      totalReceivableRemaining,
      totalPayableRemaining,
      collectionRate,
      alerts
    };
  }, [workspace]);

  const filteredItems = useMemo(
    () =>
      !searchTerm.trim()
        ? workspace.items
        : workspace.items.filter(
            it =>
              matchesQuery(it.name, searchTerm) ||
              matchesQuery(it.barcode, searchTerm) ||
              matchesQuery(it.scheduleText, searchTerm)
          ),
    [workspace.items, searchTerm]
  );

  const filteredClients = useMemo(
    () =>
      !searchTerm.trim()
        ? workspace.clients
        : workspace.clients.filter(
            c =>
              matchesQuery(c.name, searchTerm) ||
              matchesQuery(c.phone, searchTerm) ||
              matchesQuery(c.guardianName, searchTerm) ||
              matchesQuery(c.groupOrTag, searchTerm)
          ),
    [workspace.clients, searchTerm]
  );

  const filteredRecords = useMemo(
    () =>
      !searchTerm.trim()
        ? workspace.records
        : workspace.records.filter(
            r =>
              matchesQuery(r.title, searchTerm) ||
              matchesQuery(r.clientName, searchTerm) ||
              matchesQuery(r.details, searchTerm)
          ),
    [workspace.records, searchTerm]
  );

  const filteredDebts = useMemo(
    () =>
      !searchTerm.trim()
        ? workspace.debts
        : workspace.debts.filter(
            d => matchesQuery(d.partyName, searchTerm) || matchesQuery(d.title, searchTerm)
          ),
    [workspace.debts, searchTerm]
  );

  // One-time Initial Setup Screen if user entered as 'citizen' without locking an activity yet
  if (!workspace.activityLocked || workspace.activityType === 'citizen') {
    const businessRoles = (Object.keys(WORKSPACE_ACTIVITY_REGISTRY) as UserRoleType[]).filter(k => {
      if (k === 'citizen') return false;
      if (!initialRoleSearch.trim()) return true;
      const c = WORKSPACE_ACTIVITY_REGISTRY[k];
      return matchesQuery(c.labelAr, initialRoleSearch) || matchesQuery(c.descriptionAr, initialRoleSearch);
    });

    return (
      <div className="space-y-5 pb-10" dir="rtl">
        <NativeTopBar
          title="تفعيل مساحة العمل المهنية"
          subtitle="إعداد لمرة واحدة حسب طبيعة نشاطك"
          backLabel="العودة للمنصة"
          onBack={() => navigateTo({ page: 'home' })}
        />

        <div className="card-luxe p-5 sm:p-7 space-y-5 max-w-3xl mx-auto">
          <div className="space-y-1.5 text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>إعداد أولي لمرة واحدة</span>
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              اختر نظام المهنة المناسب لنشاطك
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 max-w-xl mx-auto">
              بمجرد اختيار نشاطك سيُبنى لك نظام إداري مستقل ومخصص بالكامل (فارغ ونظيف بدون بيانات وهمية) ولا تظهر قائمة تبديل للأنشطة داخل لوحة عملك.
            </p>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={initialRoleSearch}
              onChange={e => setInitialRoleSearch(e.target.value)}
              placeholder="ابحث عن مهنتك (محل، صيدلية، طبيب، معمل، مدرس، مكتبة، محامي، ورشة، نقل، مقاول، تجميل...)"
              className="w-full pr-10 pl-3 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {businessRoles.map(key => {
              const cfg = WORKSPACE_ACTIVITY_REGISTRY[key];
              const Icon = ROLE_ICONS[key];
              const active = initialRolePick === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setInitialRolePick(key)}
                  className={`p-3.5 rounded-2xl border text-right flex items-start gap-3 transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-600 ring-2 ring-emerald-500/20'
                      : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                  }`}
                >
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      active ? 'bg-emerald-700 text-white' : 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center justify-between gap-1">
                      <span className="truncate">{cfg.labelAr}</span>
                      {active && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5 line-clamp-2">
                      {cfg.descriptionAr}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {initialRolePick === 'shop' && (
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200/80 dark:border-emerald-800/60 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-emerald-600" /> اختر نوع المحل لتخصيص نظامك تلقائياً
                </span>
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  ملابس · بقالة · إكسسوارات · إلكترونيات · مطعم
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SHOP_SPECIALTY_LIST.map(sp => {
                  const selected = initialShopSubType === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setInitialShopSubType(sp.id)}
                      className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                        selected
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      <div className="text-xs font-black flex items-center justify-between gap-1">
                        <span className="truncate">{sp.shortLabelAr}</span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </div>
                      <p className={`text-[10.5px] mt-0.5 line-clamp-1 ${selected ? 'text-emerald-100' : 'text-slate-500'}`}>
                        {sp.variantLabelAr}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={initialBizName}
              onChange={e => setInitialBizName(e.target.value)}
              placeholder={
                initialRolePick === 'shop'
                  ? getShopSpecialtyConfig(initialShopSubType).businessPlaceholderAr
                  : WORKSPACE_ACTIVITY_REGISTRY[initialRolePick]?.businessPlaceholderAr || 'اسم نشاطك (اختياري)'
              }
              className="px-3.5 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold"
            />
            {initialRolePick === 'other' && (
              <input
                type="text"
                value={initialCustomName}
                onChange={e => setInitialCustomName(e.target.value)}
                placeholder="وصف المهنة الخاصة بك"
                className="px-3.5 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold"
              />
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              activateInitialWorkspaceActivity(
                initialRolePick,
                initialBizName,
                initialCustomName,
                initialRolePick === 'shop' ? initialShopSubType : undefined
              );
              setActiveTab(WORKSPACE_ACTIVITY_REGISTRY[initialRolePick].tabs[0]?.id || 'overview');
              onShowToast?.(`تم تفعيل ${WORKSPACE_ACTIVITY_REGISTRY[initialRolePick].workspaceTitleAr} بنجاح!`, 'success');
            }}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-l from-emerald-700 to-teal-600 hover:from-emerald-800 hover:to-teal-700 text-white font-black text-sm shadow-lg active:scale-[0.99] transition-all cursor-pointer"
          >
            إنشاء وتفعيل مساحة عملي المتخصصة
          </button>
        </div>
      </div>
    );
  }

  // Handlers
  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    upsertWorkspaceItem({
      name: itemName.trim(),
      category: itemCategory.trim() || undefined,
      variantSpec: itemVariantSpec.trim() || undefined,
      unitLabel: itemUnitLabel.trim() || undefined,
      batchNo: itemBatchNo.trim() || undefined,
      costPrice: itemCost ? Number(itemCost) : undefined,
      price: itemPrice ? Number(itemPrice) : undefined,
      stock: itemStock !== '' ? Number(itemStock) : undefined,
      lowStockThreshold: 3,
      barcode: itemBarcode.trim() || undefined,
      expiryDate: itemExpiry || undefined,
      scheduleText: itemSchedule.trim() || undefined,
      normalRange: itemNormalRange.trim() || undefined
    });
    setItemName('');
    setItemCategory('');
    setItemVariantSpec('');
    setItemUnitLabel('');
    setItemBatchNo('');
    setItemCost('');
    setItemPrice('');
    setItemStock('');
    setItemBarcode('');
    setItemExpiry('');
    setItemSchedule('');
    setItemNormalRange('');
    onShowToast?.(`تم حفظ ${activityConfig.entityLabels.item} في مساحة عملك.`, 'success');
  };

  const handleAddClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;
    upsertWorkspaceClient({
      name: clientName.trim(),
      phone: clientPhone.trim() || undefined,
      guardianName: guardianName.trim() || undefined,
      guardianPhone: guardianPhone.trim() || undefined,
      groupOrTag: clientTag.trim() || undefined,
      notes: clientNotes.trim() || undefined
    });
    setClientName('');
    setClientPhone('');
    setGuardianName('');
    setGuardianPhone('');
    setClientTag('');
    setClientNotes('');
    onShowToast?.(`تم حفظ ${activityConfig.entityLabels.client} بنجاح.`, 'success');
  };

  const handleAddRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recTitle.trim()) return;
    let kind: WorkspaceRecord['kind'] = 'order';
    if (workspace.activityType === 'lab') kind = 'lab_test';
    else if (workspace.activityType === 'doctor') kind = doctorRecMode;
    else if (workspace.activityType === 'pharmacy') kind = 'prescription';
    else if (workspace.activityType === 'teacher' || workspace.activityType === 'edu_center') kind = teacherRecMode;
    else if (workspace.activityType === 'workshop') kind = 'work_order';
    else if (workspace.activityType === 'lawyer') kind = 'session';
    else if (workspace.activityType === 'transport') kind = 'trip';
    else if (workspace.activityType === 'contractor') kind = 'extract';
    else if (workspace.activityType === 'beauty') kind = 'appointment';

    upsertWorkspaceRecord({
      kind,
      title: recTitle.trim(),
      clientName: recClient.trim() || undefined,
      clientPhone: recPhone.trim() || undefined,
      date: recDate || undefined,
      timeSlot: recTime.trim() || undefined,
      amount: recAmount ? Number(recAmount) : undefined,
      targetPharmacy: recPharmacy.trim() || undefined,
      sampleStage: kind === 'lab_test' ? recStage : undefined,
      resultSummary: kind === 'lab_test' ? recResult.trim() || undefined : undefined,
      attendanceStatus: kind === 'attendance' ? recAttendance : undefined,
      score: kind === 'exam' && recScore !== '' ? Number(recScore) : undefined,
      maxScore: kind === 'exam' && recMaxScore !== '' ? Number(recMaxScore) : undefined,
      details: recDetails.trim() || undefined,
      status: 'pending'
    });
    setRecTitle('');
    setRecClient('');
    setRecPhone('');
    setRecTime('');
    setRecAmount('');
    setRecPharmacy('');
    setRecResult('');
    setRecScore('');
    setRecDetails('');
    onShowToast?.('تم تسجيل العملية بنجاح في نظامك.', 'success');
  };

  const handleAddLedger = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ledgerTitle.trim() || !ledgerAmount || Number(ledgerAmount) <= 0) return;
    addLedgerEntry({
      type: ledgerType,
      category: ledgerCategory.trim() || (ledgerType === 'income' ? 'إيراد' : 'مصروف'),
      title: ledgerTitle.trim(),
      amount: Number(ledgerAmount),
      paymentMethod: ledgerMethod,
      date: new Date().toISOString().slice(0, 10),
      relatedParty: ledgerParty.trim() || undefined
    });
    setLedgerTitle('');
    setLedgerAmount('');
    setLedgerParty('');
    onShowToast?.('تم قيد العملية في الحسابات اليومية.', 'success');
  };

  const handleAddDebt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtParty.trim() || !debtTitle.trim() || !debtTotal || Number(debtTotal) <= 0) return;
    addDebt({
      direction: debtDirection,
      partyName: debtParty.trim(),
      partyPhone: debtPhone.trim() || undefined,
      title: debtTitle.trim(),
      totalAmount: Number(debtTotal),
      initialPaid: debtInitialPaid ? Number(debtInitialPaid) : 0,
      dueDate: debtDueDate || undefined
    });
    setDebtParty('');
    setDebtPhone('');
    setDebtTitle('');
    setDebtTotal('');
    setDebtInitialPaid('');
    setDebtDueDate('');
    onShowToast?.('تم تسجيل الدين / القسط وحساب المتبقي تلقائياً.', 'success');
  };

  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    addSupplier({
      name: supName.trim(),
      phone: supPhone.trim() || undefined,
      category: supCat.trim() || undefined,
      totalPurchased: supTotal ? Number(supTotal) : 0
    });
    setSupName('');
    setSupPhone('');
    setSupCat('');
    setSupTotal('');
    onShowToast?.('تم إضافة المورد بنجاح.', 'success');
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffRole.trim()) return;
    upsertStaffMember({
      name: staffName.trim(),
      roleTitle: staffRole.trim(),
      phone: staffPhone.trim() || undefined,
      permissions: staffPerms,
      isActive: true
    });
    setStaffName('');
    setStaffRole('');
    setStaffPhone('');
    onShowToast?.('تم إضافة عضو الفريق بصلاحياته.', 'success');
  };

  const handlePrintRecord = (rec: WorkspaceRecord) => {
    const title = workspace.businessName || activityConfig.workspaceTitleAr;
    const html = `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
      <style>body{font-family:Cairo,system-ui,sans-serif;padding:28px;color:#0f172a} .box{border:2px solid #0f766e;border-radius:16px;padding:20px} h1{color:#0f766e;margin:0 0 6px} .row{margin:8px 0;font-size:14px}</style>
      </head><body><div class="box">
      <h1>${escapeHtml(title)}</h1>
      <p style="color:#64748b;margin-top:0">${escapeHtml(activityConfig.labelAr)} — مستند خاص صادر من مساحة العمل</p><hr/>
      <div class="row"><strong>البند / التفاصيل:</strong> ${escapeHtml(rec.title)}</div>
      ${rec.clientName ? `<div class="row"><strong>الاسم:</strong> ${escapeHtml(rec.clientName)}</div>` : ''}
      ${rec.date ? `<div class="row"><strong>التاريخ:</strong> ${escapeHtml(rec.date)} ${escapeHtml(rec.timeSlot || '')}</div>` : ''}
      ${rec.queueNumber ? `<div class="row"><strong>رقم الدور:</strong> #${rec.queueNumber}</div>` : ''}
      ${rec.resultSummary ? `<div class="row"><strong>النتيجة:</strong> ${escapeHtml(rec.resultSummary)}</div>` : ''}
      ${typeof rec.amount === 'number' ? `<div class="row"><strong>القيمة:</strong> ${rec.amount.toLocaleString()} ج.م</div>` : ''}
      ${rec.details ? `<div class="row"><strong>ملاحظات:</strong> ${escapeHtml(rec.details)}</div>` : ''}
      </div><script>window.onload=()=>setTimeout(()=>window.print(),200);</script></body></html>`;
    const win = window.open('', '_blank', 'width=760,height=720');
    if (win) {
      win.opener = null;
      win.document.write(html);
      win.document.close();
    }
  };

  const handleExportCsvAccounts = () => {
    const rows = [
      ['التاريخ', 'النوع', 'التصنيف', 'الوصف', 'المبلغ', 'طريقة الدفع', 'الطرف'].join(','),
      ...workspace.ledger.map(l =>
        [
          l.date,
          l.type === 'income' ? 'إيراد' : 'مصروف',
          `"${(l.category || '').replace(/"/g, '""')}"`,
          `"${(l.title || '').replace(/"/g, '""')}"`,
          l.amount,
          l.paymentMethod,
          `"${(l.relatedParty || '').replace(/"/g, '""')}"`
        ].join(',')
      )
    ].join('\n');
    const blob = new Blob(['\uFEFF' + rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shaha-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast?.('تم تصدير كشف الحسابات بصيغة CSV.', 'success');
  };

  const handleExportBackupZip = async () => {
    setIsExportingZip(true);
    try {
      const manifest = await downloadWorkspaceBackupZip(workspace, activityConfig.workspaceTitleAr);
      setShowExportConfirm(false);
      onShowToast?.(
        `تم تنزيل حزمة .shaha.zip المنظّمة (${Object.keys(manifest.files).length} ملفات موثقة بـ SHA-256).`,
        'success'
      );
    } catch {
      onShowToast?.('تعذّر إنشاء حزمة النسخة الاحتياطية المضغوطة.', 'error');
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleExportBackupLegacyJson = () => {
    const blob = new Blob([exportOwnWorkspaceJson()], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shaha-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast?.('تم تنزيل نسخة JSON الاحتياطية على جهازك فقط.', 'success');
  };

  const handleInspectRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsInspectingBackup(true);
    try {
      const report = await inspectBackupFile(file);
      setRestoreInspection(report);
    } finally {
      setIsInspectingBackup(false);
      e.target.value = '';
    }
  };

  const handleApplyRestore = (mode: 'merge' | 'replace') => {
    if (!restoreInspection?.valid || restoreInspection.scope !== 'workspace' || !restoreInspection.workspaceData) {
      return;
    }
    restoreWorkspaceData(restoreInspection.workspaceData, mode);
    setRestoreInspection(null);
    setShowExportConfirm(false);
    onShowToast?.(
      mode === 'merge'
        ? 'تم دمج بيانات النسخة الاحتياطية بنجاح دون فقدان سجلاتك الحالية.'
        : 'تمت استعادة النسخة الاحتياطية بالكامل بنجاح.',
      'success'
    );
  };

  const RoleIcon = ROLE_ICONS[workspace.activityType] || Briefcase;
  const maxBarBase = Math.max(kpis.totalIncome, kpis.totalExpense, 1);
  const topBarSubtitle = isShopWorkspace
    ? `${shopSpecialty.labelAr} · مساحة عمل مستقلة ومعزولة`
    : `${activityConfig.labelAr} · مساحة عمل مستقلة ومعزولة`;
  const topBarBadge = isShopWorkspace ? shopSpecialty.shortLabelAr : activityConfig.shortLabelAr;

  const renderSpecializedStudio = () => {
    const t = workspace.activityType;
    if (t === 'shop' || t === 'stationery') {
      return <ShopPosCashierPanel onShowToast={onShowToast} />;
    }
    if (t === 'pharmacy') {
      return <PharmacyProPanel onShowToast={onShowToast} />;
    }
    if (t === 'teacher' || t === 'edu_center') {
      return (
        <EducationProPanel
          onShowToast={onShowToast}
          onOpenCheckInKiosk={() => setShowCheckInKiosk(true)}
        />
      );
    }
    if (t === 'doctor' || t === 'lab') {
      return <MedicalProPanel onShowToast={onShowToast} />;
    }
    return <ProOperationsPanel onShowToast={onShowToast} />;
  };

  return (
    <div className="space-y-5 pb-10" dir="rtl">
      <NativeTopBar
        title={workspace.businessName || activityConfig.workspaceTitleAr}
        subtitle={topBarSubtitle}
        backLabel="العودة للمنصة"
        onBack={() => navigateTo({ page: 'home' })}
        badgeText={topBarBadge}
        badgeVariant="emerald"
      />

      {/* Executive Workspace Header (ZERO Activity Switcher Dropdown!) */}
      <div className="relative overflow-hidden rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#062823] via-[#0c3a33] to-slate-950 text-white border border-emerald-500/25 shadow-xl space-y-3.5">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 86% 15%, rgba(245, 158, 11, 0.18) 0%, transparent 45%), radial-gradient(circle at 12% 88%, rgba(16, 185, 129, 0.22) 0%, transparent 48%)'
          }}
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <RoleIcon className="w-5 h-5 text-amber-300" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-base sm:text-lg font-black truncate">
                  {workspace.businessName || activityConfig.workspaceTitleAr}
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-black text-emerald-200">
                  <Lock className="w-3 h-3 text-amber-300" /> خاص ومعزول
                </span>
                {isShopWorkspace && workspace.shopSubType && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/35 text-[10px] font-black text-amber-200">
                    <Tag className="w-3 h-3" /> {shopSpecialty.shortLabelAr}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-emerald-100/80 truncate">
                {activityConfig.features.medicalPrivacy
                  ? 'حماية كاملة لخصوصية البيانات والنتائج الطبية — مشفّرة محلياً ولا تظهر لأي مستخدم آخر'
                  : 'نظام إداري مستقل ومشفّر محلياً لحساباتك وديونك ومخزونك وعملائك — يعمل حتى بدون إنترنت'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-black border ${
                syncStatus === 'synced'
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                  : syncStatus === 'pending_sync' || syncStatus === 'syncing'
                    ? 'bg-amber-400/20 border-amber-300/40 text-amber-200'
                    : 'bg-white/10 border-white/15 text-slate-200'
              }`}
            >
              {syncStatus === 'synced' ? (
                <><CheckCircle2 className="w-3.5 h-3.5" /> تمت المزامنة</>
              ) : syncStatus === 'syncing' ? (
                <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> جارٍ المزامنة...</>
              ) : syncStatus === 'pending_sync' ? (
                <><Cloud className="w-3.5 h-3.5" /> في انتظار المزامنة ({pendingOpsCount})</>
              ) : (
                <><CloudOff className="w-3.5 h-3.5" /> محفوظ محلياً{!isOnline ? ' (بدون إنترنت)' : ''}</>
              )}
            </span>

            {currentUser && isOnline && pendingOpsCount > 0 && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await syncNow();
                  onShowToast?.(ok ? 'تمت المزامنة بنجاح.' : 'بياناتك محفوظة محلياً وستُزامن عند الاستقرار.', ok ? 'success' : 'info');
                }}
                className="px-3 py-1.5 rounded-xl bg-white text-emerald-950 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> مزامنة
              </button>
            )}

            {activityConfig.features.memberPassCard && (
              <button
                type="button"
                onClick={() => setShowCheckInKiosk(true)}
                className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{activityConfig.entityLabels.checkInLabel || 'بوابة الحضور'}</span>
              </button>
            )}

            {!currentUser && (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer"
              >
                ربط بحسابك
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowExportConfirm(true)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> نسخة احتياطية
            </button>
          </div>
        </div>
      </div>

      {/* First-Use Clean Welcome Banner (ZERO Fake Data) */}
      {isEmptyWorkspace && !workspace.setupWelcomeDismissed && (
        <div className="card-luxe p-5 border-emerald-300/70 dark:border-emerald-800/70 bg-gradient-to-br from-emerald-50/70 via-white to-amber-50/40 dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[11px] font-black">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" /> بداية نظيفة بدون بيانات وهمية
              </span>
              <h2 className="font-display text-lg font-black text-slate-900 dark:text-white">
                مرحباً بك في {activityConfig.workspaceTitleAr}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {isShopWorkspace ? shopSpecialty.descriptionAr : activityConfig.descriptionAr}. ابدأ بتسمية نشاطك (اختياري) ثم أضف أول {activityConfig.entityLabels.item} أو {activityConfig.entityLabels.client} أو عملية.
              </p>
            </div>
            <button
              type="button"
              onClick={() => updateWorkspaceMeta({ setupWelcomeDismissed: true })}
              className="p-1.5 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={businessNameDraft}
              onChange={e => setBusinessNameDraft(e.target.value)}
              placeholder={`اكتب اسم ${activityConfig.shortLabelAr} (اختياري)...`}
              className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
            <button
              type="button"
              onClick={() => {
                updateWorkspaceMeta({ businessName: businessNameDraft.trim() });
                onShowToast?.('تم حفظ اسم النشاط بنجاح.', 'success');
              }}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
            >
              حفظ الاسم
            </button>
          </div>
        </div>
      )}

      {/* Specialized Horizontal Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
        {activityConfig.tabs.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setActiveTab(t.id);
              setSearchTerm('');
            }}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black shrink-0 transition-all cursor-pointer ${
              activeTab === t.id
                ? 'bg-emerald-700 text-white shadow-md shadow-emerald-900/20'
                : 'card-luxe text-slate-700 dark:text-slate-200 hover:border-emerald-400'
            }`}
          >
            {t.labelAr}
            {t.id === 'alerts' && kpis.alerts.length > 0 && (
              <span className="mr-1.5 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">
                {kpis.alerts.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Global In-Tab Search Bar for data tabs */}
      {(['items', 'records', 'clients', 'debts'] as WorkspaceTabId[]).includes(activeTab) && (
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="بحث سريع وتصفية داخل هذا القسم..."
            className="w-full pr-10 pl-3 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold focus:outline-none focus:border-emerald-500"
          />
        </div>
      )}

      {/* ── TAB: OVERVIEW & SPECIALIZED ERP STUDIO ───────────────────── */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="card-luxe p-4 space-y-1">
              <div className="text-[11px] text-slate-500 font-bold flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-600" /> إجمالي الإيرادات
              </div>
              <div className="text-xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                {kpis.totalIncome.toLocaleString()} <span className="text-xs font-bold">ج.م</span>
              </div>
            </div>
            <div className="card-luxe p-4 space-y-1">
              <div className="text-[11px] text-slate-500 font-bold flex items-center gap-1.5">
                <TrendingDown className="w-4 h-4 text-rose-500" /> إجمالي المصروفات
              </div>
              <div className="text-xl font-black text-rose-600 tabular-nums">
                {kpis.totalExpense.toLocaleString()} <span className="text-xs font-bold">ج.م</span>
              </div>
            </div>
            <div className="card-luxe p-4 space-y-1">
              <div className="text-[11px] text-slate-500 font-bold flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-amber-500" /> صافي الربح / الرصيد
              </div>
              <div className={`text-xl font-black tabular-nums ${kpis.netProfit >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600'}`}>
                {kpis.netProfit.toLocaleString()} <span className="text-xs font-bold">ج.م</span>
              </div>
            </div>
            <div className="card-luxe p-4 space-y-1">
              <div className="text-[11px] text-slate-500 font-bold flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-sky-600" /> مستحقات لنا (متبقي)
              </div>
              <div className="text-xl font-black text-sky-700 dark:text-sky-400 tabular-nums">
                {kpis.totalReceivableRemaining.toLocaleString()} <span className="text-xs font-bold">ج.م</span>
              </div>
            </div>
          </div>

          {/* Dedicated Lazy-Loaded Profession ERP Studio */}
          <Suspense fallback={<PanelLoadingSkeleton />}>
            {renderSpecializedStudio()}
          </Suspense>

          {/* Visual Financial Health Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card-luxe p-5 space-y-4">
              <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600" /> مؤشر الإيرادات مقابل المصروفات
              </h3>
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-emerald-700 dark:text-emerald-400">الإيرادات</span>
                    <span className="tabular-nums">{kpis.totalIncome.toLocaleString()} ج.م</span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-l from-emerald-600 to-teal-500 transition-all" style={{ width: `${Math.round((kpis.totalIncome / maxBarBase) * 100)}%` }} />
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-rose-600">المصروفات</span>
                    <span className="tabular-nums">{kpis.totalExpense.toLocaleString()} ج.م</span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-l from-rose-600 to-amber-500 transition-all" style={{ width: `${Math.round((kpis.totalExpense / maxBarBase) * 100)}%` }} />
                  </div>
                </div>
                <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex justify-between font-bold">
                    <span className="text-sky-700 dark:text-sky-400">نسبة تحصيل الديون والمستحقات</span>
                    <span className="tabular-nums">{kpis.collectionRate}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-sky-600 transition-all" style={{ width: `${kpis.collectionRate}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="card-luxe p-5 space-y-3">
              <h3 className="font-display text-sm sm:text-base font-black">ملخص سريع للنظام</h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <button type="button" onClick={() => setActiveTab('items')} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:border-emerald-400 border border-transparent text-right cursor-pointer">
                  <div className="text-slate-500 font-bold">{activityConfig.entityLabels.itemsPlural}</div>
                  <div className="text-lg font-black mt-0.5">{workspace.items.length}</div>
                </button>
                <button type="button" onClick={() => setActiveTab('clients')} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:border-emerald-400 border border-transparent text-right cursor-pointer">
                  <div className="text-slate-500 font-bold">{activityConfig.entityLabels.clientsPlural}</div>
                  <div className="text-lg font-black mt-0.5">{workspace.clients.length}</div>
                </button>
                <button type="button" onClick={() => setActiveTab('records')} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:border-emerald-400 border border-transparent text-right cursor-pointer">
                  <div className="text-slate-500 font-bold">{activityConfig.entityLabels.recordsPlural}</div>
                  <div className="text-lg font-black mt-0.5">{workspace.records.length}</div>
                </button>
                <button type="button" onClick={() => setActiveTab('debts')} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:border-emerald-400 border border-transparent text-right cursor-pointer">
                  <div className="text-slate-500 font-bold">علينا للموردين</div>
                  <div className="text-lg font-black text-rose-600 mt-0.5">{kpis.totalPayableRemaining.toLocaleString()} ج.م</div>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB: ITEMS / INVENTORY / GROUPS / LAB TESTS / CASES ──────── */}
      {activeTab === 'items' && (
        <div className="space-y-4">
          <form onSubmit={handleAddItem} className="card-luxe p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
                <Package className="w-4 h-4 text-emerald-600" /> إضافة {activityConfig.entityLabels.item} جديد
              </h3>
              {isShopWorkspace && (
                <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                  {shopSpecialty.labelAr}
                </span>
              )}
            </div>

            {isShopWorkspace && shopSpecialty.quickCategories.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-slate-500">تصنيف سريع:</span>
                {shopSpecialty.quickCategories.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setItemCategory(prev => (prev === cat ? '' : cat))}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-black cursor-pointer transition-all ${
                      itemCategory === cat
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                required
                value={itemName}
                onChange={e => setItemName(e.target.value)}
                placeholder={isShopWorkspace ? shopSpecialty.itemNamePlaceholderAr : `اسم ${activityConfig.entityLabels.item} *`}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              />
              <input
                type="number"
                min="0"
                value={itemPrice}
                onChange={e => setItemPrice(e.target.value)}
                placeholder={workspace.activityType === 'teacher' ? 'الاشتراك الشهري (ج.م)' : 'سعر البيع / الأتعاب (ج.م)'}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black"
              />
              {activityConfig.features.inventory ? (
                <input
                  type="number"
                  min="0"
                  value={itemStock}
                  onChange={e => setItemStock(e.target.value)}
                  placeholder="الكمية بالمخزون"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                />
              ) : (
                <input
                  value={itemSchedule}
                  onChange={e => setItemSchedule(e.target.value)}
                  placeholder={
                    workspace.activityType === 'lawyer'
                      ? 'المحكمة / رقم القضية'
                      : workspace.activityType === 'teacher'
                        ? 'مواعيد المجموعة (سبت وثلاثاء 4م)'
                        : 'المواعيد أو التفاصيل'
                  }
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {activityConfig.features.inventory && (
                <input
                  type="number"
                  min="0"
                  value={itemCost}
                  onChange={e => setItemCost(e.target.value)}
                  placeholder="سعر الشراء / التكلفة (لحساب الربح)"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                />
              )}
              {isShopWorkspace && (
                <>
                  <input
                    value={itemVariantSpec}
                    onChange={e => setItemVariantSpec(e.target.value)}
                    placeholder={shopSpecialty.variantPlaceholderAr}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  />
                  <CustomSelect
                    options={[
                      { value: '', label: 'وحدة البيع (اختياري)' },
                      ...shopSpecialty.unitOptions.map(u => ({ value: u, label: u }))
                    ]}
                    value={itemUnitLabel}
                    onChange={setItemUnitLabel}
                    searchable={false}
                    size="sm"
                  />
                </>
              )}
              {workspace.activityType === 'pharmacy' && (
                <>
                  <input
                    value={itemVariantSpec}
                    onChange={e => setItemVariantSpec(e.target.value)}
                    placeholder="المادة الفعالة والتركيز (مثال: Paracetamol 500mg)"
                    className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                  />
                  <input
                    value={itemBatchNo}
                    onChange={e => setItemBatchNo(e.target.value)}
                    placeholder="رقم التشغيلة Batch (اختياري)"
                    className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                  />
                </>
              )}
              {activityConfig.features.barcode && (
                <input
                  value={itemBarcode}
                  onChange={e => setItemBarcode(e.target.value)}
                  placeholder="الباركود (اختياري)"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              )}
              {(activityConfig.features.expiry || (isShopWorkspace && shopSpecialty.supportsExpiry)) && (
                <input
                  type="date"
                  value={itemExpiry}
                  onChange={e => setItemExpiry(e.target.value)}
                  aria-label="تاريخ انتهاء الصلاحية"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              )}
              {activityConfig.features.labSamples && (
                <input
                  value={itemNormalRange}
                  onChange={e => setItemNormalRange(e.target.value)}
                  placeholder="المعدل الطبيعي للتحليل (مثال: 70 - 110 mg/dL)"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              )}
            </div>

            <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> حفظ {activityConfig.entityLabels.item}
            </button>
          </form>

          <div className="card-luxe p-4 sm:p-5 space-y-2.5">
            <h3 className="font-display text-sm font-black">{activityConfig.entityLabels.itemsPlural} ({filteredItems.length})</h3>
            {filteredItems.length > 0 ? (
              filteredItems.map(it => {
                const margin =
                  typeof it.price === 'number' && typeof it.costPrice === 'number' && it.price > 0
                    ? Math.round((it.price - it.costPrice) * 100) / 100
                    : null;
                return (
                  <div key={it.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                        <span>{it.name}</span>
                        {it.category && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                            {it.category}
                          </span>
                        )}
                        {it.variantSpec && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                            {it.variantSpec}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500 flex items-center gap-2.5 flex-wrap">
                        {typeof it.price === 'number' && (
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            {it.price.toLocaleString()} ج.م{it.unitLabel ? ` / ${it.unitLabel}` : ''}
                          </span>
                        )}
                        {typeof it.costPrice === 'number' && <span>التكلفة: {it.costPrice.toLocaleString()} ج.م</span>}
                        {margin !== null && margin > 0 && (
                          <span className="text-amber-700 dark:text-amber-300 font-bold">ربح: +{margin.toLocaleString()} ج.م</span>
                        )}
                        {typeof it.stock === 'number' && (
                          <span className={it.stock <= (it.lowStockThreshold ?? 3) ? 'text-rose-600 font-black' : ''}>
                            المخزون: {it.stock}
                          </span>
                        )}
                        {it.barcode && <span className="font-mono">#{it.barcode}</span>}
                        {it.batchNo && <span className="font-mono">تشغيلة: {it.batchNo}</span>}
                        {it.expiryDate && <span>الصلاحية: {it.expiryDate}</span>}
                        {it.normalRange && <span>الطبيعي: {it.normalRange}</span>}
                        {it.scheduleText && <span>{it.scheduleText}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {activityConfig.features.inventory && (
                        <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() => adjustItemStock(it.id, -1)}
                            className="w-6 h-6 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                            aria-label="إنقاص المخزون"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-1.5 font-black tabular-nums text-[11px]">{it.stock ?? 0}</span>
                          <button
                            type="button"
                            onClick={() => adjustItemStock(it.id, 1)}
                            className="w-6 h-6 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                            aria-label="زيادة المخزون"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await requestConfirm({
                            title: `حذف ${activityConfig.entityLabels.item}`,
                            description: `هل تريد حذف "${it.name}" من مساحة عملك؟`,
                            confirmLabel: 'حذف',
                            variant: 'danger'
                          });
                          if (ok) deleteWorkspaceItem(it.id);
                        }}
                        className="p-2 text-rose-500 cursor-pointer"
                        aria-label="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">لا توجد عناصر مسجلة حالياً.</div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: RECORDS (LAB SAMPLES / QUEUE / ATTENDANCE & EXAMS / ORDERS) ── */}
      {activeTab === 'records' && (
        <div className="space-y-4">
          <form onSubmit={handleAddRecord} className="card-luxe p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-600" /> تسجيل {activityConfig.entityLabels.record}
              </h3>
              {activityConfig.features.attendanceAndExams && (
                <div className="flex items-center gap-1.5">
                  {([
                    ['attendance', 'حضور وغياب'],
                    ['exam', 'امتحان ودرجة'],
                    ['homework', 'واجب']
                  ] as const).map(([k, lbl]) => (
                    <button key={k} type="button" onClick={() => setTeacherRecMode(k)} className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${teacherRecMode === k ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
                      {lbl}
                    </button>
                  ))}
                </div>
              )}
              {workspace.activityType === 'doctor' && (
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => setDoctorRecMode('appointment')} className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${doctorRecMode === 'appointment' ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>حجز ودور</button>
                  <button type="button" onClick={() => setDoctorRecMode('prescription')} className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${doctorRecMode === 'prescription' ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>وصفة طبية</button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input required value={recTitle} onChange={e => setRecTitle(e.target.value)} placeholder={activityConfig.features.labSamples ? 'اسم التحليل المطلوب (مثلاً: صورة دم كاملة CBC) *' : doctorRecMode === 'prescription' && workspace.activityType === 'doctor' ? 'الأصناف والجرعات الطبية *' : `عنوان / تفاصيل ${activityConfig.entityLabels.record} *`} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input value={recClient} onChange={e => setRecClient(e.target.value)} placeholder={`اسم ${activityConfig.entityLabels.client}`} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input type="tel" value={recPhone} onChange={e => setRecPhone(e.target.value)} placeholder="الهاتف (اختياري)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input type="date" value={recDate} onChange={e => setRecDate(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
              <input value={recTime} onChange={e => setRecTime(e.target.value)} placeholder="الموعد / الفترة" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              {activityConfig.features.labSamples ? (
                <CustomSelect options={LAB_STAGE_OPTIONS} value={recStage} onChange={v => setRecStage(v as LabSampleStage)} searchable={false} size="sm" />
              ) : activityConfig.features.attendanceAndExams && teacherRecMode === 'attendance' ? (
                <CustomSelect options={ATTENDANCE_OPTIONS} value={recAttendance} onChange={v => setRecAttendance(v as AttendanceState)} searchable={false} size="sm" />
              ) : activityConfig.features.attendanceAndExams && teacherRecMode === 'exam' ? (
                <div className="grid grid-cols-2 gap-1.5">
                  <input type="number" value={recScore} onChange={e => setRecScore(e.target.value)} placeholder="الدرجة" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black" />
                  <input type="number" value={recMaxScore} onChange={e => setRecMaxScore(e.target.value)} placeholder="من" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
                </div>
              ) : (
                <input type="number" min="0" value={recAmount} onChange={e => setRecAmount(e.target.value)} placeholder="القيمة / المبلغ (ج.م)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black" />
              )}
            </div>

            {activityConfig.features.labSamples && (
              <input value={recResult} onChange={e => setRecResult(e.target.value)} placeholder="ملخص النتيجة المخبرية (محمي وسري للمريض فقط)..." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
            )}
            {workspace.activityType === 'doctor' && doctorRecMode === 'prescription' && (
              <input value={recPharmacy} onChange={e => setRecPharmacy(e.target.value)} placeholder="الصيدلية المختارة من المريض (اختياري)" className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
            )}

            <input value={recDetails} onChange={e => setRecDetails(e.target.value)} placeholder="ملاحظات إضافية..." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />

            <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> حفظ في السجل
            </button>
          </form>

          <div className="card-luxe p-4 sm:p-5 space-y-2.5">
            <h3 className="font-display text-sm font-black">{activityConfig.entityLabels.recordsPlural} ({filteredRecords.length})</h3>
            {filteredRecords.length > 0 ? (
              filteredRecords.map(r => (
                <div key={r.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1 min-w-0">
                    <div className="font-black text-sm flex items-center gap-2 flex-wrap">
                      {r.queueNumber && <span className="px-2 py-0.5 rounded-lg bg-emerald-700 text-white text-[11px]">دور #{r.queueNumber}</span>}
                      <span>{r.title}</span>
                      {r.attendanceStatus && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-black">
                          {ATTENDANCE_OPTIONS.find(a => a.value === r.attendanceStatus)?.label}
                        </span>
                      )}
                      {typeof r.score === 'number' && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-black">
                          الدرجة: {r.score} / {r.maxScore ?? 100}
                        </span>
                      )}
                    </div>
                    <div className="text-slate-500 flex items-center gap-2.5 flex-wrap">
                      {r.clientName && <span>{r.clientName}</span>}
                      {r.date && <span>{r.date}</span>}
                      {r.timeSlot && <span>{r.timeSlot}</span>}
                      {typeof r.amount === 'number' && <span className="font-black text-emerald-700">{r.amount.toLocaleString()} ج.م</span>}
                      {r.resultSummary && <span className="text-emerald-700 dark:text-emerald-400 font-bold">النتيجة: {r.resultSummary}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <div className="w-36">
                      {r.kind === 'lab_test' ? (
                        <CustomSelect
                          options={LAB_STAGE_OPTIONS}
                          value={r.sampleStage || 'registered'}
                          onChange={v => upsertWorkspaceRecord({ ...r, sampleStage: v as LabSampleStage })}
                          searchable={false}
                          size="sm"
                        />
                      ) : (
                        <CustomSelect
                          options={STATUS_OPTIONS}
                          value={r.status}
                          onChange={v => upsertWorkspaceRecord({ ...r, status: v as WorkspaceRecord['status'] })}
                          searchable={false}
                          size="sm"
                        />
                      )}
                    </div>
                    <button type="button" onClick={() => handlePrintRecord(r)} className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer" title="طباعة فاتورة / تقرير">
                      <Printer className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => deleteWorkspaceRecord(r.id)} className="p-2 text-rose-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">لا توجد عمليات مسجلة بعد.</div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: DAILY ACCOUNTS (REVENUE & EXPENSES) ─────────────────── */}
      {activeTab === 'accounts' && (
        <div className="space-y-4">
          <form onSubmit={handleAddLedger} className="card-luxe p-4 sm:p-5 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setLedgerType('income'); setLedgerCategory(activityConfig.defaultLedgerCategoryAr); }} className={`py-2.5 rounded-xl text-xs font-black cursor-pointer ${ledgerType === 'income' ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
                + تسجيل إيراد
              </button>
              <button type="button" onClick={() => { setLedgerType('expense'); setLedgerCategory('مصروفات تشغيل'); }} className={`py-2.5 rounded-xl text-xs font-black cursor-pointer ${ledgerType === 'expense' ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
                - تسجيل مصروف
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input required value={ledgerTitle} onChange={e => setLedgerTitle(e.target.value)} placeholder="وصف العملية *" className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input required type="number" min="1" value={ledgerAmount} onChange={e => setLedgerAmount(e.target.value)} placeholder="المبلغ (ج.م) *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black" />
              <CustomSelect options={PAYMENT_METHOD_OPTIONS} value={ledgerMethod} onChange={v => setLedgerMethod(v as any)} searchable={false} size="sm" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input value={ledgerCategory} onChange={e => setLedgerCategory(e.target.value)} placeholder="التصنيف" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
              <input value={ledgerParty} onChange={e => setLedgerParty(e.target.value)} placeholder={`اسم ${activityConfig.entityLabels.client} (اختياري)`} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer">
              قيد في الحسابات اليومية
            </button>
          </form>

          <div className="card-luxe p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-black">دفتر الحسابات اليومية ({workspace.ledger.length})</h3>
              {workspace.ledger.length > 0 && (
                <button type="button" onClick={handleExportCsvAccounts} className="text-xs font-black text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> تصدير CSV
                </button>
              )}
            </div>
            {workspace.ledger.length > 0 ? (
              workspace.ledger.map(l => (
                <div key={l.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-black text-sm truncate">{l.title}</div>
                    <div className="text-slate-500">{l.category} · {l.date}{l.relatedParty ? ` · ${l.relatedParty}` : ''}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-sm font-black tabular-nums ${l.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {l.type === 'income' ? '+' : '-'}{l.amount.toLocaleString()} ج.م
                    </span>
                    <button type="button" onClick={() => deleteLedgerEntry(l.id)} className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">لا توجد قيود مالية مسجلة حتى الآن.</div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: DEBTS, INSTALLMENTS & PARTIAL PAYMENTS ──────────────── */}
      {activeTab === 'debts' && (
        <div className="space-y-4">
          <form onSubmit={handleAddDebt} className="card-luxe p-4 sm:p-5 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setDebtDirection('receivable')} className={`py-2.5 rounded-xl text-xs font-black cursor-pointer ${debtDirection === 'receivable' ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
                مستحق لنا (عند {activityConfig.entityLabels.client})
              </button>
              <button type="button" onClick={() => setDebtDirection('payable')} className={`py-2.5 rounded-xl text-xs font-black cursor-pointer ${debtDirection === 'payable' ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
                مستحق علينا (التزامات وموردين)
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input required value={debtParty} onChange={e => setDebtParty(e.target.value)} placeholder={`اسم ${activityConfig.entityLabels.client} *`} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input required value={debtTitle} onChange={e => setDebtTitle(e.target.value)} placeholder={workspace.activityType === 'teacher' || workspace.activityType === 'edu_center' ? 'البيان (مثال: اشتراك شهر ديسمبر) *' : 'البيان أو وصف المستحق *'} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input type="tel" value={debtPhone} onChange={e => setDebtPhone(e.target.value)} placeholder="الهاتف (اختياري)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input required type="number" min="1" value={debtTotal} onChange={e => setDebtTotal(e.target.value)} placeholder="إجمالي المبلغ (ج.م) *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black" />
              <input type="number" min="0" value={debtInitialPaid} onChange={e => setDebtInitialPaid(e.target.value)} placeholder="دفعة مقدمة (اختياري)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input type="date" value={debtDueDate} onChange={e => setDebtDueDate(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer">
              تسجيل المستحق
            </button>
          </form>

          <div className="card-luxe p-4 sm:p-5 space-y-3">
            <h3 className="font-display text-sm font-black">سجل الديون والأقساط والمتبقي ({filteredDebts.length})</h3>
            {filteredDebts.length > 0 ? (
              filteredDebts.map(d => {
                const pct = d.totalAmount > 0 ? Math.round((d.paidAmount / d.totalAmount) * 100) : 100;
                return (
                  <div key={d.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ml-2 ${d.direction === 'receivable' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'}`}>
                          {d.direction === 'receivable' ? 'لنا' : 'علينا'}
                        </span>
                        <span className="font-black text-sm">{d.partyName} — {d.title}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-rose-600">المتبقي: {d.remainingAmount.toLocaleString()} ج.م</span>
                        <button type="button" onClick={() => deleteDebt(d.id)} className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>الإجمالي: {d.totalAmount.toLocaleString()} ج.م · المدفوع: {d.paidAmount.toLocaleString()} ج.م ({pct}%)</span>
                      {d.dueDate && <span>الاستحقاق: {d.dueDate}</span>}
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${pct}%` }} />
                    </div>

                    {d.remainingAmount > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="number"
                          min="1"
                          max={d.remainingAmount}
                          value={partialPayDrafts[d.id] || ''}
                          onChange={e => setPartialPayDrafts(prev => ({ ...prev, [d.id]: e.target.value }))}
                          placeholder="قيمة الدفعة الجزئية..."
                          className="w-40 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = Number(partialPayDrafts[d.id]);
                            if (!val || val <= 0) return;
                            recordDebtPayment(d.id, val);
                            setPartialPayDrafts(prev => ({ ...prev, [d.id]: '' }));
                            onShowToast?.('تم تسجيل الدفعة الجزئية وقيدها في الحسابات اليومية.', 'success');
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
                        >
                          تسجيل دفعة
                        </button>
                        {d.direction === 'receivable' && d.partyPhone && (() => {
                          const waReminder = buildWhatsAppLink(
                            d.partyPhone,
                            `السلام عليكم ${d.partyName}، تذكير لطيف من ${
                              workspace.businessName || activityConfig.workspaceTitleAr
                            } بخصوص (${d.title}): المتبقي ${d.remainingAmount.toLocaleString()} ج.م${
                              d.dueDate ? ` — موعد الاستحقاق: ${d.dueDate}` : ''
                            }.`
                          );
                          return waReminder ? (
                            <a
                              href={waReminder}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1"
                            >
                              <MessageCircle className="w-3.5 h-3.5" /> تذكير واتساب
                            </a>
                          ) : null;
                        })()}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">لا توجد ديون أو أقساط مسجلة حالياً.</div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: MEMBERS / STUDENTS / PATIENTS / CLIENTS + DIGITAL PASS CARDS ── */}
      {activeTab === 'clients' && (
        <div className="space-y-4">
          <form onSubmit={handleAddClient} className="card-luxe p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" /> إضافة {activityConfig.entityLabels.client} جديد
              </h3>
              {activityConfig.features.memberPassCard && (
                <span className="text-[10.5px] font-black px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50 inline-flex items-center gap-1">
                  <KeyRound className="w-3 h-3" />
                  <span>يُصدر له {activityConfig.entityLabels.passCardTitle || 'كارنيه رقمي'} بباسورد تلقائيًا</span>
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input required value={clientName} onChange={e => setClientName(e.target.value)} placeholder={`اسم ${activityConfig.entityLabels.client} *`} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input type="tel" value={clientPhone} onChange={e => setClientPhone(e.target.value)} placeholder="رقم الهاتف" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
              <input
                value={clientTag}
                onChange={e => setClientTag(e.target.value)}
                placeholder={
                  workspace.activityType === 'teacher'
                    ? 'الصف والمجموعة (مثال: 3 ثانوي — سبت)'
                    : workspace.activityType === 'edu_center'
                    ? 'الدورة أو القاعة (مثال: دورة إنجليزي)'
                    : workspace.activityType === 'doctor' || workspace.activityType === 'lab'
                    ? 'رقم الملف الطبي أو السن'
                    : 'التصنيف'
                }
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              />
            </div>
            {activityConfig.features.guardians && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input value={guardianName} onChange={e => setGuardianName(e.target.value)} placeholder="اسم ولي الأمر (اختياري)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
                <input type="tel" value={guardianPhone} onChange={e => setGuardianPhone(e.target.value)} placeholder="رقم هاتف ولي الأمر" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
              </div>
            )}
            <input value={clientNotes} onChange={e => setClientNotes(e.target.value)} placeholder="ملاحظات خاصة (تظل سرية داخل مساحة عملك فقط)..." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer">
              + حفظ {activityConfig.entityLabels.client}
            </button>
          </form>

          <div className="card-luxe p-4 sm:p-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-black">{activityConfig.entityLabels.clientsPlural} ({filteredClients.length})</h3>
              {activityConfig.features.memberPassCard && filteredClients.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCheckInKiosk(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>{activityConfig.entityLabels.checkInLabel || 'بوابة الحضور بالكارنيه'}</span>
                </button>
              )}
            </div>
            {filteredClients.length > 0 ? (
              filteredClients.map(c => (
                <div key={c.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-black text-sm text-slate-900 dark:text-white">{c.name}</span>
                      {c.groupOrTag && (
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                          {c.groupOrTag}
                        </span>
                      )}
                      {activityConfig.features.memberPassCard && c.passCode && (
                        <span
                          dir="ltr"
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full tabular-nums ${
                            c.passActive === false
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {c.passCode}
                        </span>
                      )}
                    </div>
                    {c.phone && <div className="font-mono text-slate-500">{c.phone}</div>}
                    {c.guardianName && <div className="text-slate-600 dark:text-slate-300">ولي الأمر: {c.guardianName} {c.guardianPhone ? `(${c.guardianPhone})` : ''}</div>}
                    {c.notes && <div className="text-slate-500">{c.notes}</div>}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {activityConfig.features.memberPassCard && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!c.passCode || !c.passPin) {
                            regenerateClientPassPin(c.id);
                          }
                          setActivePassClientId(c.id);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 border border-emerald-200/70 dark:border-emerald-800/50 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>الكارنيه والباسورد</span>
                      </button>
                    )}
                    <button type="button" onClick={() => deleteWorkspaceClient(c.id)} className="p-2 text-rose-500 cursor-pointer" aria-label="حذف">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">لا توجد ملفات مسجلة لـ {activityConfig.entityLabels.clientsPlural} بعد.</div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: SUPPLIERS ──────────────────────────────────────────── */}
      {activeTab === 'suppliers' && (
        <div className="space-y-4">
          <form onSubmit={handleAddSupplier} className="card-luxe p-4 sm:p-5 space-y-3">
            <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
              <Truck className="w-4 h-4 text-emerald-600" /> إضافة مورد / شركة توريد
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input required value={supName} onChange={e => setSupName(e.target.value)} placeholder="اسم المورد / الشركة *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input type="tel" value={supPhone} onChange={e => setSupPhone(e.target.value)} placeholder="الهاتف" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
              <input value={supCat} onChange={e => setSupCat(e.target.value)} placeholder="نوع التوريد" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
              <input type="number" min="0" value={supTotal} onChange={e => setSupTotal(e.target.value)} placeholder="إجمالي المشتريات (ج.م)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black" />
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer">+ حفظ المورد</button>
          </form>

          <div className="card-luxe p-4 sm:p-5 space-y-2.5">
            <h3 className="font-display text-sm font-black">قائمة الموردين ({workspace.suppliers.length})</h3>
            {workspace.suppliers.length > 0 ? (
              workspace.suppliers.map(s => (
                <div key={s.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-black text-sm">{s.name} {s.category && <span className="text-slate-500 text-xs">({s.category})</span>}</div>
                    <div className="text-slate-500">{s.phone || '—'} · المشتريات: {s.totalPurchased.toLocaleString()} ج.م</div>
                  </div>
                  <button type="button" onClick={() => deleteSupplier(s.id)} className="p-2 text-rose-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">لا يوجد موردون مسجلون حالياً.</div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: STAFF & PERMISSIONS ─────────────────────────────────── */}
      {activeTab === 'staff' && (
        <div className="space-y-4">
          <form onSubmit={handleAddStaff} className="card-luxe p-4 sm:p-5 space-y-3">
            <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-600" /> إدارة الموظفين والصلاحيات
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input required value={staffName} onChange={e => setStaffName(e.target.value)} placeholder="اسم الموظف / المساعد *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input required value={staffRole} onChange={e => setStaffRole(e.target.value)} placeholder="الوظيفة (كاشير، سكرتير، صيدلي، فني...) *" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input type="tel" value={staffPhone} onChange={e => setStaffPhone(e.target.value)} placeholder="الهاتف" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
            <div className="flex flex-wrap gap-2">
              {STAFF_PERM_LABELS.map(p => {
                const active = staffPerms.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setStaffPerms(prev => (prev.includes(p.id) ? prev.filter(x => x !== p.id) : [...prev, p.id]))}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${active ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'}`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer">+ إضافة عضو فريق</button>
          </form>

          <div className="card-luxe p-4 sm:p-5 space-y-2.5">
            <h3 className="font-display text-sm font-black">فريق العمل ({workspace.staff.length})</h3>
            {workspace.staff.length > 0 ? (
              workspace.staff.map(m => (
                <div key={m.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-black text-sm">{m.name} — <span className="text-emerald-700 dark:text-emerald-400">{m.roleTitle}</span></div>
                    <div className="text-slate-500 mt-0.5">الصلاحيات: {m.permissions.map(p => STAFF_PERM_LABELS.find(x => x.id === p)?.label).join(' · ')}</div>
                  </div>
                  <button type="button" onClick={() => deleteStaffMember(m.id)} className="p-2 text-rose-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">لا يوجد موظفون مسجلون حالياً.</div>
            )}
          </div>
        </div>
      )}

      {/* ── TAB: PHARMACY EXPIRY & LOW STOCK ALERTS ──────────────────── */}
      {activeTab === 'alerts' && (
        <div className="card-luxe p-5 space-y-3">
          <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" /> تنبيهات الصلاحية ونقص المخزون ({kpis.alerts.length})
          </h3>
          {kpis.alerts.length > 0 ? (
            kpis.alerts.map(a => (
              <div key={a.id} className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-center justify-between text-xs">
                <div>
                  <div className="font-black text-sm">{a.name}</div>
                  <div className="text-slate-600 dark:text-slate-300">المخزون: {a.stock ?? 0}{a.expiryDate ? ` · الصلاحية: ${a.expiryDate}` : ''}</div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-500 text-slate-950 font-black text-[10px]">مراجعة عاجلة</span>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-xs text-slate-500">لا توجد تنبيهات صلاحية أو نواقص حالياً.</div>
          )}
        </div>
      )}

      {/* ── TAB: REPORTS & EXPORT ────────────────────────────────────── */}
      {activeTab === 'reports' && (
        <div className="card-luxe p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-black">التقرير المالي والإداري الشامل</h3>
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleExportCsvAccounts} className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-black inline-flex items-center gap-1 cursor-pointer">
                <Download className="w-3.5 h-3.5" /> تصدير الحسابات CSV
              </button>
              <button type="button" onClick={() => setShowExportConfirm(true)} className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer">
                <ShieldCheck className="w-3.5 h-3.5" /> نسخة احتياطية كاملة
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500 font-bold">إجمالي الإيرادات</div>
              <div className="text-lg font-black text-emerald-700 mt-0.5">{kpis.totalIncome.toLocaleString()} ج.م</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500 font-bold">إجمالي المصروفات</div>
              <div className="text-lg font-black text-rose-600 mt-0.5">{kpis.totalExpense.toLocaleString()} ج.م</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500 font-bold">صافي الربح</div>
              <div className="text-lg font-black mt-0.5">{kpis.netProfit.toLocaleString()} ج.م</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500 font-bold">مستحقات لنا (متبقي)</div>
              <div className="text-lg font-black text-sky-700 mt-0.5">{kpis.totalReceivableRemaining.toLocaleString()} ج.م</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500 font-bold">مستحقات علينا للموردين</div>
              <div className="text-lg font-black text-rose-600 mt-0.5">{kpis.totalPayableRemaining.toLocaleString()} ج.م</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70">
              <div className="text-slate-500 font-bold">نسبة التحصيل</div>
              <div className="text-lg font-black text-amber-600 mt-0.5">{kpis.collectionRate}%</div>
            </div>
          </div>
          {lastSyncedAt && (
            <p className="text-[11px] text-slate-400">آخر مزامنة سحابية ناجحة: {new Date(lastSyncedAt).toLocaleString('ar-EG')}</p>
          )}
        </div>
      )}

      {/* Structured .shaha.zip Backup & Verified Restore Center */}
      {showExportConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
          onClick={() => setShowExportConfirm(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-black text-sm">
                <FolderArchive className="w-5 h-5" /> مركز النسخ الاحتياطي والاستعادة (.shaha.zip)
              </div>
              <button
                type="button"
                onClick={() => setShowExportConfirm(false)}
                className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setBackupModalTab('export')}
                className={`py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  backupModalTab === 'export'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                إنشاء حزمة .shaha.zip
              </button>
              <button
                type="button"
                onClick={() => setBackupModalTab('restore')}
                className={`py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  backupModalTab === 'restore'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                فحص واستعادة نسخة
              </button>
            </div>

            {backupModalTab === 'export' ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  يُنشئ النظام حزمة مضغوطة منظّمة بصيغة <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">.shaha.zip</span> مقسّمة إلى مجلدات مرتبة مع ملفات Excel (CSV) وبصمة تحقق رقمية <span className="font-mono font-bold">SHA-256</span> لكل ملف لضمان عدم تلف البيانات.
                </p>

                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 space-y-1.5 text-[11px] font-mono text-slate-700 dark:text-slate-300" dir="ltr">
                  <div className="font-bold text-emerald-700 dark:text-emerald-400">shaha-workspace-{workspace.activityType}.shaha.zip</div>
                  <div className="pl-3">├── manifest.json <span className="text-slate-400">(SHA-256 checksums)</span></div>
                  <div className="pl-3">├── README_AR.txt</div>
                  <div className="pl-3">├── 01_meta/workspace_profile.json</div>
                  <div className="pl-3">├── 02_catalog/items.json <span className="text-slate-400">({workspace.items.length})</span></div>
                  <div className="pl-3">├── 03_people/clients, suppliers, staff <span className="text-slate-400">({workspace.clients.length + workspace.suppliers.length + workspace.staff.length})</span></div>
                  <div className="pl-3">├── 04_operations/records.json <span className="text-slate-400">({workspace.records.length})</span></div>
                  <div className="pl-3">├── 05_finance/daily_ledger & debts <span className="text-slate-400">({workspace.ledger.length + workspace.debts.length})</span></div>
                  <div className="pl-3">└── 06_excel_csv/*.csv <span className="text-slate-400">(4 Arabic Excel files)</span></div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleExportBackupLegacyJson}
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold cursor-pointer"
                  >
                    تنزيل JSON مفرد
                  </button>
                  <button
                    type="button"
                    disabled={isExportingZip}
                    onClick={handleExportBackupZip}
                    className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isExportingZip ? 'جاري ضغط وتوثيق الحزمة...' : 'تنزيل حزمة .shaha.zip'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  اختر ملف <span className="font-mono font-bold">.shaha.zip</span> (أو <span className="font-mono font-bold">.json</span>) لفحص سلامة كل ملف والتحقق من بصمات SHA-256 قبل الاستعادة.
                </p>

                <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-emerald-400/60 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer">
                  <Upload className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
                  <span className="text-xs font-black text-emerald-800 dark:text-emerald-300">
                    {isInspectingBackup ? 'جاري فحص بصمات SHA-256...' : 'اضغط لاختيار ملف النسخة الاحتياطية (.shaha.zip)'}
                  </span>
                  <input
                    type="file"
                    accept=".zip,.shaha.zip,.json"
                    onChange={handleInspectRestoreFile}
                    className="hidden"
                  />
                </label>

                {restoreInspection && (
                  <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 bg-slate-50 dark:bg-slate-800/60">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-black inline-flex items-center gap-1.5 ${restoreInspection.valid ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'}`}>
                        {restoreInspection.valid ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                        {restoreInspection.valid ? 'تم التحقق من سلامة الحزمة بنسبة 100%' : restoreInspection.error || 'حزمة غير صالحة'}
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        {restoreInspection.format}
                      </span>
                    </div>

                    {restoreInspection.fileChecks.length > 0 && (
                      <div className="max-h-36 overflow-y-auto space-y-1 text-[11px] font-mono" dir="ltr">
                        {restoreInspection.fileChecks.map(fc => (
                          <div key={fc.path} className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white dark:bg-slate-900">
                            <span className="truncate text-slate-700 dark:text-slate-300">{fc.path}</span>
                            <span className={fc.status === 'ok' ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                              {fc.status === 'ok' ? `✓ ${fc.sha256Short}` : fc.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {restoreInspection.valid && restoreInspection.scope === 'workspace' && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleApplyRestore('merge')}
                          className="py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
                        >
                          دمج ذكي مع الحالي
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyRestore('replace')}
                          className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black cursor-pointer"
                        >
                          استبدال كامل بالنسخة
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {/* Digital Member / Student / Patient ID Card Modal */}
      {activePassClientId && (() => {
        const targetClient = workspace.clients.find(c => c.id === activePassClientId);
        if (!targetClient) return null;
        return (
          <MemberPassCardModal
            client={targetClient}
            businessName={workspace.businessName}
            activityConfig={activityConfig}
            onClose={() => setActivePassClientId(null)}
            onRegeneratePin={(cid, customPin) => regenerateClientPassPin(cid, customPin)}
            onToggleActive={toggleClientPassActive}
            onShowToast={onShowToast}
          />
        );
      })()}

      {/* PIN / QR Attendance & Arrival Check-In Kiosk Modal */}
      {showCheckInKiosk && (
        <PassCheckInKioskModal
          activityConfig={activityConfig}
          businessName={workspace.businessName}
          records={workspace.records}
          onCheckIn={(codeOrPhone, pin) => checkInWithPassCard(codeOrPhone, pin)}
          onClose={() => setShowCheckInKiosk(false)}
        />
      )}
    </div>
  );
};
