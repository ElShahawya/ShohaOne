import React, { useState, useMemo } from 'react';
import {
  Briefcase,
  Plus,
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
  FileText,
  Sparkles,
  Lock,
  X
} from 'lucide-react';
import {
  useWorkspace,
  UserRoleType,
  WORKSPACE_ACTIVITY_REGISTRY,
  WorkspaceRecord
} from '../context/WorkspaceContext';
import { useDirectory } from '../context/DirectoryContext';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { navigateTo } from '../utils/navigation';

interface WorkspacePageProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const STATUS_LABELS: Record<WorkspaceRecord['status'], { label: string; color: string }> = {
  pending: { label: 'قيد الانتظار', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  in_progress: { label: 'جارٍ التنفيذ', color: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' },
  completed: { label: 'مكتمل', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
  cancelled: { label: 'ملغي', color: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' }
};

export const WorkspacePage: React.FC<WorkspacePageProps> = ({ onShowToast }) => {
  const { currentUser, isOnline, signInWithGoogle } = useDirectory();
  const {
    workspace,
    activityConfig,
    syncStatus,
    pendingOpsCount,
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
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<string>(activityConfig.tabs[0]?.id || 'items');
  const [businessNameDraft, setBusinessNameDraft] = useState(workspace.businessName || '');
  const [showExportConfirm, setShowExportConfirm] = useState(false);

  // Item form (Product / Medicine / Group / Service)
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemStock, setItemStock] = useState('');
  const [itemBarcode, setItemBarcode] = useState('');
  const [itemExpiry, setItemExpiry] = useState('');
  const [itemSchedule, setItemSchedule] = useState('');

  // Client form (Client / Patient / Student)
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientTag, setClientTag] = useState('');
  const [clientNotes, setClientNotes] = useState('');

  // Record form (Order / Appointment / Prescription / Session / Sale)
  const [recTitle, setRecTitle] = useState('');
  const [recClient, setRecClient] = useState('');
  const [recPhone, setRecPhone] = useState('');
  const [recDate, setRecDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recTime, setRecTime] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recPharmacy, setRecPharmacy] = useState('');
  const [recDetails, setRecDetails] = useState('');

  const isEmptyWorkspace =
    workspace.items.length === 0 &&
    workspace.clients.length === 0 &&
    workspace.records.length === 0;

  // Pharmacy expiry & low-stock alerts (computed strictly from real entered items)
  const pharmacyAlerts = useMemo(() => {
    const now = Date.now();
    const soonMs = 30 * 24 * 60 * 60 * 1000;
    return workspace.items.filter(it => {
      const lowStock = typeof it.stock === 'number' && it.stock <= (it.lowStockThreshold ?? 3);
      const expiringSoon = it.expiryDate ? new Date(it.expiryDate).getTime() - now <= soonMs : false;
      return lowStock || expiringSoon;
    });
  }, [workspace.items]);

  // Shop sales & inventory real metrics
  const shopMetrics = useMemo(() => {
    const completedSales = workspace.records
      .filter(r => r.status === 'completed' && typeof r.amount === 'number')
      .reduce((s, r) => s + (r.amount || 0), 0);
    const lowStockCount = workspace.items.filter(
      it => typeof it.stock === 'number' && it.stock <= (it.lowStockThreshold ?? 3)
    ).length;
    return {
      totalItems: workspace.items.length,
      totalClients: workspace.clients.length,
      totalOrders: workspace.records.length,
      completedSales,
      lowStockCount
    };
  }, [workspace]);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    upsertWorkspaceItem({
      name: itemName.trim(),
      price: itemPrice ? Number(itemPrice) : undefined,
      stock: itemStock !== '' ? Number(itemStock) : undefined,
      lowStockThreshold: 3,
      barcode: itemBarcode.trim() || undefined,
      expiryDate: itemExpiry || undefined,
      scheduleText: itemSchedule.trim() || undefined
    });
    setItemName('');
    setItemPrice('');
    setItemStock('');
    setItemBarcode('');
    setItemExpiry('');
    setItemSchedule('');
    onShowToast?.('تم الحفظ محلياً في مساحة عملك الخاصة.', 'success');
  };

  const handleAddClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;
    upsertWorkspaceClient({
      name: clientName.trim(),
      phone: clientPhone.trim() || undefined,
      groupOrTag: clientTag.trim() || undefined,
      notes: clientNotes.trim() || undefined
    });
    setClientName('');
    setClientPhone('');
    setClientTag('');
    setClientNotes('');
    onShowToast?.('تمت الإضافة بنجاح في سجل مساحة العمل.', 'success');
  };

  const handleAddRecord = (e: React.FormEvent, forcedKind?: WorkspaceRecord['kind']) => {
    e.preventDefault();
    if (!recTitle.trim()) return;
    const defaultKind: WorkspaceRecord['kind'] =
      forcedKind ||
      (workspace.activityType === 'doctor'
        ? 'appointment'
        : workspace.activityType === 'pharmacy'
          ? 'prescription'
          : workspace.activityType === 'teacher'
            ? 'session'
            : 'order');

    upsertWorkspaceRecord({
      kind: defaultKind,
      title: recTitle.trim(),
      clientName: recClient.trim() || undefined,
      clientPhone: recPhone.trim() || undefined,
      date: recDate || undefined,
      timeSlot: recTime.trim() || undefined,
      amount: recAmount ? Number(recAmount) : undefined,
      targetPharmacy: recPharmacy.trim() || undefined,
      details: recDetails.trim() || undefined,
      status: 'pending'
    });
    setRecTitle('');
    setRecClient('');
    setRecPhone('');
    setRecTime('');
    setRecAmount('');
    setRecPharmacy('');
    setRecDetails('');
    onShowToast?.('تم تسجيل العملية في مساحة عملك الخاصة.', 'success');
  };

  const handleExportDownload = () => {
    const json = exportOwnWorkspaceJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shaha-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExportConfirm(false);
    onShowToast?.('تم تنزيل نسختك الاحتياطية الخاصة على جهازك فقط.', 'success');
  };

  const handleManualSync = async () => {
    const ok = await syncNow();
    if (ok) onShowToast?.('تمت مزامنة مساحة العمل بنجاح مع الخادم.', 'success');
    else onShowToast?.('تعذرت المزامنة الآن — بياناتك محفوظة محلياً بأمان وستُزامن تلقائياً.', 'info');
  };

  // Terminology adapted to the chosen activity type
  const entityLabels = useMemo(() => {
    switch (workspace.activityType) {
      case 'pharmacy':
        return { item: 'صنف دوائي', client: 'عميل / مريض', record: 'وصفة واردة' };
      case 'doctor':
        return { item: 'خدمة / كشف', client: 'مريض', record: 'موعد / حجز' };
      case 'teacher':
        return { item: 'مجموعة دراسية', client: 'طالب', record: 'حصة / موعد' };
      case 'shop':
        return { item: 'منتج', client: 'عميل', record: 'طلب / مبيعة' };
      default:
        return { item: 'خدمة / بند', client: 'عميل', record: 'طلب / موعد' };
    }
  }, [workspace.activityType]);

  return (
    <div className="space-y-5 pb-8" dir="rtl">
      <NativeTopBar
        title={workspace.businessName ? `${workspace.businessName}` : activityConfig.workspaceTitleAr}
        subtitle="مساحة عمل مستقلة وخاصة بك فقط"
        backLabel="العودة للمنصة"
        onBack={() => navigateTo({ page: 'home' })}
        badgeText={activityConfig.shortLabelAr}
        badgeVariant="emerald"
      />

      {/* Isolation + Honest Sync Status Header */}
      <div className="card-luxe p-4 bg-gradient-to-br from-[#062823] via-[#0d3b34] to-slate-950 text-white border-emerald-500/25 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-amber-300" />
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black truncate">
                مساحة عمل معزولة تماماً عن ملفك العام وباقي المستخدمين
              </div>
              <div className="text-[11px] text-emerald-100/80">
                تعمل حتى بدون إنترنت مع حفظ محلي آمن وقائمة مزامنة تلقائية
              </div>
            </div>
          </div>

          {/* Honest Sync Status Pill */}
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
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>تمت المزامنة</span>
                </>
              ) : syncStatus === 'syncing' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>جارٍ المزامنة...</span>
                </>
              ) : syncStatus === 'pending_sync' ? (
                <>
                  <Cloud className="w-3.5 h-3.5" />
                  <span>في انتظار المزامنة ({pendingOpsCount})</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-3.5 h-3.5" />
                  <span>محفوظ محلياً{!isOnline ? ' (بدون إنترنت)' : ''}</span>
                </>
              )}
            </span>

            {currentUser && isOnline && pendingOpsCount > 0 && (
              <button
                type="button"
                onClick={handleManualSync}
                className="px-3 py-1.5 rounded-xl bg-white text-emerald-950 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>مزامنة الآن</span>
              </button>
            )}

            {!currentUser && (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer"
              >
                ربط بحسابك للمزامنة
              </button>
            )}
          </div>
        </div>

        {/* Activity Switcher & Business Name */}
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-emerald-200 font-bold">نوع النشاط:</span>
            <select
              value={workspace.activityType}
              onChange={e => {
                const nextType = e.target.value as UserRoleType;
                updateWorkspaceMeta({ activityType: nextType });
                setActiveTab(WORKSPACE_ACTIVITY_REGISTRY[nextType].tabs[0]?.id || 'items');
              }}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white focus:outline-none"
            >
              {(Object.keys(WORKSPACE_ACTIVITY_REGISTRY) as UserRoleType[])
                .filter(k => k !== 'citizen')
                .map(k => (
                  <option key={k} value={k} className="text-slate-900">
                    {WORKSPACE_ACTIVITY_REGISTRY[k].labelAr}
                  </option>
                ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            {lastSyncedAt && (
              <span className="text-[10px] text-emerald-200/75 hidden sm:inline">
                آخر مزامنة: {new Date(lastSyncedAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowExportConfirm(true)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>نسخة احتياطية خاصة</span>
            </button>
          </div>
        </div>
      </div>

      {/* First-Use Clean Empty Welcome Guide (ZERO Fake Data) */}
      {isEmptyWorkspace && !workspace.setupWelcomeDismissed && (
        <div className="card-luxe p-5 sm:p-6 border-emerald-300/70 dark:border-emerald-800/70 bg-gradient-to-br from-emerald-50/70 via-white to-amber-50/40 dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[11px] font-black">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>مساحة عمل نظيفة وجاهزة لبدايتك</span>
              </span>
              <h2 className="font-display text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                مرحباً بك في {activityConfig.workspaceTitleAr}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                {activityConfig.descriptionAr}. مساحتك فارغة تماماً بدون أي بيانات تجريبية وهمية — ابدأ بإضافة أول {entityLabels.item} أو {entityLabels.client} أو {entityLabels.record} بحريتك.
              </p>
            </div>
            <button
              type="button"
              onClick={() => updateWorkspaceMeta({ setupWelcomeDismissed: true })}
              className="p-1.5 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-400 cursor-pointer shrink-0"
              title="إخفاء رسالة الترحيب"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Optional Business Name Setup */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={businessNameDraft}
              onChange={e => setBusinessNameDraft(e.target.value)}
              placeholder="اسم نشاطك (اختياري، مثلاً: صيدلية الشفاء / عيادة د. أحمد...)"
              className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
            <button
              type="button"
              onClick={() => {
                updateWorkspaceMeta({ businessName: businessNameDraft.trim() });
                onShowToast?.('تم حفظ اسم نشاطك في مساحة العمل.', 'success');
              }}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
            >
              حفظ الاسم
            </button>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {activityConfig.tabs.map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-black hover:bg-emerald-50 cursor-pointer"
              >
                + {t.labelAr}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Activity-Specific Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
        {activityConfig.tabs.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black shrink-0 transition-all cursor-pointer ${
              activeTab === t.id
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'card-luxe text-slate-700 dark:text-slate-200'
            }`}
          >
            {t.labelAr}
          </button>
        ))}
      </div>

      {/* TAB: ITEMS (Products / Medicines / Teacher Groups / Services) */}
      {activeTab === 'items' && (
        <div className="space-y-4">
          <form onSubmit={handleAddItem} className="card-luxe p-4 sm:p-5 space-y-3">
            <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
              <Package className="w-4 h-4 text-emerald-600" />
              <span>إضافة {entityLabels.item} جديد</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                required
                value={itemName}
                onChange={e => setItemName(e.target.value)}
                placeholder={`اسم ${entityLabels.item} *`}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              />
              <input
                type="number"
                min="0"
                value={itemPrice}
                onChange={e => setItemPrice(e.target.value)}
                placeholder={workspace.activityType === 'teacher' ? 'قيمة الاشتراك الشهري (ج.م)' : 'السعر (ج.م)'}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black"
              />
              {(workspace.activityType === 'shop' || workspace.activityType === 'pharmacy') ? (
                <input
                  type="number"
                  min="0"
                  value={itemStock}
                  onChange={e => setItemStock(e.target.value)}
                  placeholder="الكمية في المخزون"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                />
              ) : (
                <input
                  value={itemSchedule}
                  onChange={e => setItemSchedule(e.target.value)}
                  placeholder={workspace.activityType === 'teacher' ? 'مواعيد المجموعة (مثلاً: سبت وثلاثاء 4م)' : 'المدة أو المواعيد المتاحة'}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                />
              )}
            </div>

            {(workspace.activityType === 'shop' || workspace.activityType === 'pharmacy') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={itemBarcode}
                  onChange={e => setItemBarcode(e.target.value)}
                  placeholder="الباركود (اختياري)"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
                {workspace.activityType === 'pharmacy' && (
                  <input
                    type="date"
                    value={itemExpiry}
                    onChange={e => setItemExpiry(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                )}
              </div>
            )}

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>حفظ {entityLabels.item}</span>
            </button>
          </form>

          <div className="card-luxe p-4 sm:p-5 space-y-2.5">
            <h3 className="font-display text-sm font-black">السجل الحالي ({workspace.items.length})</h3>
            {workspace.items.length > 0 ? (
              workspace.items.map(it => (
                <div key={it.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-black text-sm text-slate-900 dark:text-white">{it.name}</div>
                    <div className="text-slate-500 flex items-center gap-2.5 flex-wrap">
                      {typeof it.price === 'number' && <span className="font-bold text-emerald-700 dark:text-emerald-400">{it.price} ج.م</span>}
                      {typeof it.stock === 'number' && <span>المخزون: {it.stock}</span>}
                      {it.barcode && <span className="font-mono">#{it.barcode}</span>}
                      {it.expiryDate && <span>الصلاحية: {it.expiryDate}</span>}
                      {it.scheduleText && <span>{it.scheduleText}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteWorkspaceItem(it.id)}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">
                لا يوجد أي {entityLabels.item} مضاف بعد — أضف أول {entityLabels.item} من النموذج أعلاه.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: CLIENTS (Clients / Patients / Students) */}
      {activeTab === 'clients' && (
        <div className="space-y-4">
          <form onSubmit={handleAddClient} className="card-luxe p-4 sm:p-5 space-y-3">
            <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600" />
              <span>إضافة {entityLabels.client} جديد</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input required value={clientName} onChange={e => setClientName(e.target.value)} placeholder={`اسم ${entityLabels.client} *`} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input type="tel" value={clientPhone} onChange={e => setClientPhone(e.target.value)} placeholder="رقم الهاتف (اختياري)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
              <input value={clientTag} onChange={e => setClientTag(e.target.value)} placeholder={workspace.activityType === 'teacher' ? 'الصف / المجموعة' : 'تصنيف أو ملاحظة سريعة'} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
            </div>
            <input value={clientNotes} onChange={e => setClientNotes(e.target.value)} placeholder="ملاحظات خاصة (لا تظهر لأي شخص آخر)..." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" />
              <span>حفظ {entityLabels.client}</span>
            </button>
          </form>

          <div className="card-luxe p-4 sm:p-5 space-y-2.5">
            <h3 className="font-display text-sm font-black">قائمة {entityLabels.client} ({workspace.clients.length})</h3>
            {workspace.clients.length > 0 ? (
              workspace.clients.map(c => (
                <div key={c.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-black text-sm">{c.name} {c.groupOrTag && <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">({c.groupOrTag})</span>}</div>
                    {c.phone && <div className="font-mono text-slate-500">{c.phone}</div>}
                    {c.notes && <div className="text-slate-500 mt-0.5">{c.notes}</div>}
                  </div>
                  <button type="button" onClick={() => deleteWorkspaceClient(c.id)} className="p-2 text-rose-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">لا توجد سجلات حالياً — ابدأ بإضافة أول {entityLabels.client}.</div>
            )}
          </div>
        </div>
      )}

      {/* TAB: RECORDS OR PRESCRIPTIONS */}
      {(activeTab === 'records' || activeTab === 'prescriptions') && (
        <div className="space-y-4">
          <form
            onSubmit={e => handleAddRecord(e, activeTab === 'prescriptions' ? 'prescription' : undefined)}
            className="card-luxe p-4 sm:p-5 space-y-3"
          >
            <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
              {activeTab === 'prescriptions' ? <FileText className="w-4 h-4 text-emerald-600" /> : <Calendar className="w-4 h-4 text-emerald-600" />}
              <span>{activeTab === 'prescriptions' ? 'إنشاء وصفة طبية خاصة' : `إضافة ${entityLabels.record} جديد`}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input required value={recTitle} onChange={e => setRecTitle(e.target.value)} placeholder={activeTab === 'prescriptions' ? 'الأصناف والجرعات *' : `عنوان ${entityLabels.record} *`} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input value={recClient} onChange={e => setRecClient(e.target.value)} placeholder={`اسم ${entityLabels.client}`} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input type="tel" value={recPhone} onChange={e => setRecPhone(e.target.value)} placeholder="الهاتف (اختياري)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input type="date" value={recDate} onChange={e => setRecDate(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
              <input value={recTime} onChange={e => setRecTime(e.target.value)} placeholder="الوقت / الفترة" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              {activeTab === 'prescriptions' ? (
                <input value={recPharmacy} onChange={e => setRecPharmacy(e.target.value)} placeholder="الصيدلية المختارة (اختياري)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              ) : (
                <input type="number" min="0" value={recAmount} onChange={e => setRecAmount(e.target.value)} placeholder="المبلغ (ج.م - اختياري)" className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black" />
              )}
            </div>
            <input value={recDetails} onChange={e => setRecDetails(e.target.value)} placeholder="ملاحظات إضافية..." className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" />
              <span>حفظ</span>
            </button>
          </form>

          <div className="card-luxe p-4 sm:p-5 space-y-2.5">
            <h3 className="font-display text-sm font-black">السجلات ({workspace.records.filter(r => activeTab === 'prescriptions' ? r.kind === 'prescription' : r.kind !== 'prescription').length})</h3>
            {workspace.records.filter(r => activeTab === 'prescriptions' ? r.kind === 'prescription' : r.kind !== 'prescription').length > 0 ? (
              workspace.records
                .filter(r => activeTab === 'prescriptions' ? r.kind === 'prescription' : r.kind !== 'prescription')
                .map(r => (
                  <div key={r.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-black text-sm flex items-center gap-2">
                        {r.queueNumber && <span className="px-2 py-0.5 rounded-lg bg-emerald-700 text-white text-[11px]">دور #{r.queueNumber}</span>}
                        <span>{r.title}</span>
                      </div>
                      <div className="text-slate-500 flex items-center gap-2 flex-wrap">
                        {r.clientName && <span>{r.clientName}</span>}
                        {r.date && <span>{r.date}</span>}
                        {r.timeSlot && <span>{r.timeSlot}</span>}
                        {typeof r.amount === 'number' && <span className="font-bold text-emerald-700">{r.amount} ج.م</span>}
                        {r.targetPharmacy && <span>الصيدلية: {r.targetPharmacy}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={r.status}
                        onChange={e => upsertWorkspaceRecord({ ...r, status: e.target.value as WorkspaceRecord['status'] })}
                        className={`px-2.5 py-1.5 rounded-xl font-bold text-[11px] ${STATUS_LABELS[r.status].color}`}
                      >
                        <option value="pending">قيد الانتظار</option>
                        <option value="in_progress">جارٍ التنفيذ</option>
                        <option value="completed">مكتمل</option>
                        <option value="cancelled">ملغي</option>
                      </select>
                      <button type="button" onClick={() => deleteWorkspaceRecord(r.id)} className="p-1.5 text-rose-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">لا توجد سجلات بعد.</div>
            )}
          </div>
        </div>
      )}

      {/* TAB: PHARMACY ALERTS */}
      {activeTab === 'alerts' && (
        <div className="card-luxe p-5 space-y-3">
          <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <span>تنبيهات الصلاحية ونقص المخزون ({pharmacyAlerts.length})</span>
          </h3>
          {pharmacyAlerts.length > 0 ? (
            pharmacyAlerts.map(a => (
              <div key={a.id} className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-center justify-between text-xs">
                <div>
                  <div className="font-black">{a.name}</div>
                  <div className="text-slate-600 dark:text-slate-300">
                    المخزون: {a.stock ?? 0}{a.expiryDate ? ` · تاريخ الصلاحية: ${a.expiryDate}` : ''}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-500 text-slate-950 font-black text-[10px]">يتطلب مراجعة</span>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-xs text-slate-500">
              لا توجد تنبيهات صلاحية أو نواقص حالياً.
            </div>
          )}
        </div>
      )}

      {/* TAB: SHOP REPORTS */}
      {activeTab === 'reports' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="card-luxe p-4 space-y-1">
            <div className="text-xs text-slate-500 font-bold flex items-center gap-1"><Package className="w-4 h-4 text-emerald-600" /> المنتجات</div>
            <div className="text-2xl font-black">{shopMetrics.totalItems}</div>
          </div>
          <div className="card-luxe p-4 space-y-1">
            <div className="text-xs text-slate-500 font-bold flex items-center gap-1"><Users className="w-4 h-4 text-sky-600" /> العملاء</div>
            <div className="text-2xl font-black">{shopMetrics.totalClients}</div>
          </div>
          <div className="card-luxe p-4 space-y-1">
            <div className="text-xs text-slate-500 font-bold flex items-center gap-1"><BarChart3 className="w-4 h-4 text-amber-600" /> المبيعات المكتملة</div>
            <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400">{shopMetrics.completedSales.toLocaleString()} ج.م</div>
          </div>
          <div className="card-luxe p-4 space-y-1">
            <div className="text-xs text-slate-500 font-bold flex items-center gap-1"><AlertTriangle className="w-4 h-4 text-rose-500" /> نواقص المخزون</div>
            <div className="text-2xl font-black text-rose-600">{shopMetrics.lowStockCount}</div>
          </div>
        </div>
      )}

      {/* Owner-Confirmed Export Modal */}
      {showExportConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm" onClick={() => setShowExportConfirm(false)}>
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-black text-sm">
              <ShieldCheck className="w-5 h-5" />
              <span>تأكيد تصدير نسخة احتياطية خاصة</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              سيتم تنزيل ملف JSON يحتوي على بيانات مساحة عملك الخاصة على جهازك فقط. حافظ على سرية هذا الملف ولا تشاركه مع أطراف غير مصرح لها.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowExportConfirm(false)} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold cursor-pointer">إلغاء</button>
              <button type="button" onClick={handleExportDownload} className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer">تأكيد التنزيل</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
