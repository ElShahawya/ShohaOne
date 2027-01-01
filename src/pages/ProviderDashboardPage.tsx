import React, { useState, useMemo } from 'react';
import {
  Store,
  Stethoscope,
  Pill,
  Car,
  Plus,
  Trash2,
  AlertTriangle,
  Search,
  ShieldCheck,
  Send,
  ShoppingCart,
  Eye,
  PhoneCall,
  Share2,
  TrendingUp,
  CalendarClock,
  PackageCheck,
  RefreshCw,
  MessageCircle,
  ArrowLeft,
  SlidersHorizontal,
  ExternalLink
} from 'lucide-react';
import { useCommunityHub, OrderStatus, BookingStatus, TransportStatus } from '../context/CommunityHubContext';
import { useDirectory } from '../context/DirectoryContext';
import type { Listing } from '../types';
import { matchesQuery } from '../utils/search';
import { NEXT_ORDER_STATUS, NEXT_BOOKING_STATUS } from '../utils/bookingOrderEngine';
import { buildWhatsAppLink } from '../utils/workspaceSpecialties';
import { BOOKING_APPROVAL_META, resolveListingBookingEligibility } from '../utils/profileCustomization';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { CustomSelect } from '../components/common/CustomSelect';
import { EditProfileModal } from '../components/modals/EditProfileModal';
import { goBack, navigateTo } from '../utils/navigation';
import { useAccessControl } from '../context/AccessControlContext';
import { AccessRequestGate } from '../components/common/AccessRequestGate';

interface ProviderDashboardPageProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onOpenAuthModal?: (tab?: 'signin' | 'signup' | 'reset') => void;
}

export const ProviderDashboardPage: React.FC<ProviderDashboardPageProps> = (props) => {
  const { hasAccess } = useAccessControl();
  if (!hasAccess('provider_portal')) {
    return (
      <AccessRequestGate
        featureKey="provider_portal"
        onShowToast={props.onShowToast}
        onOpenAuthModal={props.onOpenAuthModal}
      />
    );
  }
  return <ProviderDashboardPageAuthorized {...props} />;
};

const ProviderDashboardPageAuthorized: React.FC<ProviderDashboardPageProps> = ({ onShowToast }) => {
  const { listings, currentUser, isAdmin, updateListingProfile } = useDirectory();
  const [customizingListing, setCustomizingListing] = useState<Listing | null>(null);
  const {
    storeProducts,
    saveStoreProduct,
    deleteStoreProduct,
    addToCart,
    orders,
    updateOrderStatus,
    doctorBookings,
    createDoctorBooking,
    updateBookingStatus,
    prescriptions,
    sendPrescription,
    updatePrescriptionStatus,
    pharmacyMedicines,
    savePharmacyMedicine,
    deletePharmacyMedicine,
    transportRequests,
    createTransportRequest,
    updateTransportStatus,
    refreshOrdersAndBookings
  } = useCommunityHub();

  const [roleTab, setRoleTab] = useState<'shop' | 'doctor' | 'pharmacy' | 'transport'>('shop');
  const [refreshingIncoming, setRefreshingIncoming] = useState(false);

  const ownedListings = useMemo(
    () => (currentUser?.uid ? listings.filter(l => l.ownerUserId === currentUser.uid) : []),
    [listings, currentUser?.uid]
  );

  const managedShopListings = useMemo(() => {
    const shopOwned = ownedListings.filter(l =>
      ['groceries', 'stores', 'restaurants', 'pharmacies', 'stationery', 'libraries'].includes(l.categoryId)
    );
    if (shopOwned.length > 0) return shopOwned;
    if (ownedListings.length > 0) return ownedListings;
    if (isAdmin) {
      return listings.filter(
        l => l.status === 'active' && ['groceries', 'stores', 'restaurants', 'pharmacies'].includes(l.categoryId)
      );
    }
    return [];
  }, [ownedListings, isAdmin, listings]);

  // Shop product form (bound to actual listingId so items appear live on ListingDetailPage!)
  const [selectedShopListingId, setSelectedShopListingId] = useState<string>(managedShopListings[0]?.id || '');
  const [prodListingName, setProdListingName] = useState(managedShopListings[0]?.name || 'متجري في شها');
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('10');
  const [prodBarcode, setProdBarcode] = useState('');
  const [prodCashback, setProdCashback] = useState('0');

  // Doctor booking & prescription forms
  const [bkDoctorName, setBkDoctorName] = useState('');
  const [bkPatientName, setBkPatientName] = useState(currentUser?.displayName || '');
  const [bkPhone, setBkPhone] = useState('');
  const [bkDate, setBkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bkSlot, setBkSlot] = useState('06:00 مساءً');
  const [rxPatient, setRxPatient] = useState('');
  const [rxPharmacy, setRxPharmacy] = useState('');
  const [rxMeds, setRxMeds] = useState('');

  // Pharmacy inventory & public availability search
  const [medPharmacyName, setMedPharmacyName] = useState('صيدليتي في شها');
  const [medName, setMedName] = useState('');
  const [medPrice, setMedPrice] = useState('');
  const [medQty, setMedQty] = useState('5');
  const [medExpiry, setMedExpiry] = useState('');
  const [publicMedSearch, setPublicMedSearch] = useState('');

  // Transport / delivery request form
  const [trType, setTrType] = useState<'ride' | 'delivery'>('ride');
  const [trPickup, setTrPickup] = useState('قرية شها');
  const [trDest, setTrDest] = useState('المنصورة');
  const [trTime, setTrTime] = useState('الآن');
  const [trPhone, setTrPhone] = useState('');
  const [trNotes, setTrNotes] = useState('');

  const doctorsList = useMemo(() => listings.filter(l => l.categoryId === 'doctors' && l.status === 'active'), [listings]);
  const pharmaciesList = useMemo(() => listings.filter(l => l.categoryId === 'pharmacies' && l.status === 'active'), [listings]);

  // Real-time Performance Metrics strictly from the provider's owned listings & active hub data (ZERO fake numbers)
  const providerAnalytics = useMemo(() => {
    const scopeListings = ownedListings.length > 0 ? ownedListings : isAdmin ? listings : [];

    const totalViews = scopeListings.reduce((sum, l) => sum + (l.viewsCount || 0), 0);
    const totalCalls = scopeListings.reduce((sum, l) => sum + (l.callsCount || 0), 0);
    const totalSharesAndQr = scopeListings.reduce(
      (sum, l) => sum + (l.sharesCount || 0) + (l.qrScansCount || 0),
      0
    );
    const activeOrdersCount = orders.filter((o) => !['completed', 'cancelled'].includes(o.status)).length;
    const completedOrdersRevenue = orders
      .filter((o) => o.status === 'completed')
      .reduce((sum, o) => sum + (o.total || 0), 0);
    const pendingBookingsCount = doctorBookings.filter(
      (b) => b.status === 'waiting' || b.status === 'confirmed'
    ).length;
    const lowStockProductsCount = storeProducts.filter(
      (p) => p.stock <= (p.lowStockThreshold ?? 3)
    ).length;

    const nowMs = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const expiringMedsCount = pharmacyMedicines.filter((m) => {
      if (!m.expiryDate) return false;
      const exp = Date.parse(m.expiryDate);
      return !Number.isNaN(exp) && exp - nowMs <= thirtyDaysMs;
    }).length;

    return {
      ownedCount: scopeListings.length,
      isAdminAggregate: ownedListings.length === 0 && isAdmin,
      totalViews,
      totalCalls,
      totalSharesAndQr,
      activeOrdersCount,
      completedOrdersRevenue,
      pendingBookingsCount,
      lowStockProductsCount,
      expiringMedsCount
    };
  }, [listings, ownedListings, isAdmin, orders, doctorBookings, storeProducts, pharmacyMedicines]);

  // Public medicine search — NEVER exposes internal stock quantity!
  const publicMedicineResults = useMemo(() => {
    if (!publicMedSearch.trim()) return [];
    return pharmacyMedicines
      .filter(m => matchesQuery(m.medicineName, publicMedSearch))
      .map(m => ({
        id: m.id,
        medicineName: m.medicineName,
        pharmacyName: m.pharmacyName,
        price: m.price,
        isAvailable: m.isAvailable && m.quantity > 0
      }));
  }, [pharmacyMedicines, publicMedSearch]);

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim() || !prodPrice) return;
    const targetListing = managedShopListings.find(l => l.id === selectedShopListingId) || managedShopListings[0];
    const resolvedListingId = targetListing?.id || `store_${prodListingName.trim()}`;
    const resolvedListingName = targetListing?.name || prodListingName.trim() || 'متجر في شها';
    saveStoreProduct({
      listingId: resolvedListingId,
      listingName: resolvedListingName,
      name: prodName.trim(),
      price: Number(prodPrice),
      stock: Number(prodStock) || 0,
      lowStockThreshold: 3,
      barcode: prodBarcode.trim() || undefined,
      cashbackPercent: Math.max(0, Math.min(targetListing?.cashbackPercent ?? 0, Number(prodCashback) || 0))
    });
    setProdName('');
    setProdPrice('');
    setProdBarcode('');
    onShowToast?.(`تم نشر الصنف في قائمة «${resolvedListingName}» ليظهر للعملاء مباشرة!`, 'success');
  };

  const handleCreateBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bkDoctorName.trim() || !bkPatientName.trim() || !bkPhone.trim()) return;
    const matchedDoc = doctorsList.find(d => d.name.trim() === bkDoctorName.trim());
    const entry = createDoctorBooking({
      doctorListingId: matchedDoc?.id || `doc_${bkDoctorName.trim()}`,
      doctorName: matchedDoc?.name || bkDoctorName.trim(),
      doctorOwnerId: matchedDoc?.ownerUserId || undefined,
      bookingCategory: 'doctor',
      patientName: bkPatientName.trim(),
      patientPhone: bkPhone.trim(),
      date: bkDate,
      timeSlot: bkSlot
    });
    onShowToast?.(`تم حجز الموعد بنجاح — رقم الدور #${entry.queueNumber}`, 'success');
  };

  const handleSendRx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rxPatient.trim() || !rxPharmacy.trim() || !rxMeds.trim()) return;
    sendPrescription({
      doctorListingId: 'doc_active',
      doctorName: bkDoctorName || currentUser?.displayName || 'الطبيب المعالج',
      patientName: rxPatient.trim(),
      pharmacyListingId: `ph_${rxPharmacy.trim()}`,
      pharmacyName: rxPharmacy.trim(),
      medications: rxMeds.trim()
    });
    setRxPatient('');
    setRxMeds('');
    onShowToast?.('تم إرسال الوصفة الطبية بسرية للصيدلية المختارة.', 'success');
  };

  const handleAddMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim() || !medPrice) return;
    savePharmacyMedicine({
      pharmacyListingId: `ph_${medPharmacyName.trim()}`,
      pharmacyName: medPharmacyName.trim() || 'صيدلية شها',
      medicineName: medName.trim(),
      price: Number(medPrice),
      quantity: Number(medQty) || 0,
      expiryDate: medExpiry || undefined,
      isAvailable: (Number(medQty) || 0) > 0
    });
    setMedName('');
    setMedPrice('');
    onShowToast?.('تم حفظ الصنف في مخزون الصيدلية الخاص.', 'success');
  };

  const handleTransportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trPickup.trim() || !trDest.trim() || !trPhone.trim()) return;
    createTransportRequest({
      serviceType: trType,
      requesterName: currentUser?.displayName || 'عميل شها ون',
      requesterPhone: trPhone.trim(),
      pickup: trPickup.trim(),
      destination: trDest.trim(),
      preferredTime: trTime.trim() || 'الآن',
      notes: trNotes.trim() || undefined
    });
    setTrNotes('');
    onShowToast?.('تم إرسال طلب المشوار / التوصيل بنجاح!', 'success');
  };

  return (
    <div className="space-y-5">
      <NativeTopBar title="بوابة مقدمي الخدمات والأنظمة المتخصصة" onBack={() => goBack()} />

      {/* Live Provider Performance Command Center (Real Firestore + Hub Metrics) */}
      <section className="relative overflow-hidden rounded-[1.85rem] bg-gradient-to-l from-[#062823] via-[#0d3b34] to-slate-950 text-white p-5 sm:p-6 shadow-xl border border-emerald-500/25 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/35 text-amber-200 text-[11px] font-black">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>
                {providerAnalytics.isAdminAggregate
                  ? `ملخص أداء جميع الخدمات النشطة (${providerAnalytics.ownedCount})`
                  : `ملخص الأداء اللحظي لنشاطك (${providerAnalytics.ownedCount} نشاط موثّق)`}
              </span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-black">
              مؤشرات التفاعل والطلبات والمخزون
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={refreshingIncoming}
              onClick={async () => {
                setRefreshingIncoming(true);
                try {
                  await refreshOrdersAndBookings();
                  onShowToast?.('تم تحديث الطلبات والحجوزات الواردة.', 'success');
                } finally {
                  setRefreshingIncoming(false);
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingIncoming ? 'animate-spin' : ''}`} />
              <span>تحديث الوارد</span>
            </button>
            {providerAnalytics.lowStockProductsCount > 0 && (
              <button
                type="button"
                onClick={() => setRoleTab('shop')}
                className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{providerAnalytics.lowStockProductsCount} منتج قرب النفاد</span>
              </button>
            )}
            {providerAnalytics.expiringMedsCount > 0 && (
              <button
                type="button"
                onClick={() => setRoleTab('pharmacy')}
                className="px-3 py-1.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{providerAnalytics.expiringMedsCount} دواء قريب الصلاحية</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: 'المشاهدات', value: providerAnalytics.totalViews.toLocaleString('ar-EG'), Icon: Eye, tone: 'text-emerald-300' },
            { label: 'المكالمات', value: providerAnalytics.totalCalls.toLocaleString('ar-EG'), Icon: PhoneCall, tone: 'text-amber-300' },
            { label: 'مشاركات وQR', value: providerAnalytics.totalSharesAndQr.toLocaleString('ar-EG'), Icon: Share2, tone: 'text-sky-300' },
            { label: 'طلبات جارية', value: String(providerAnalytics.activeOrdersCount), Icon: PackageCheck, tone: 'text-teal-300' },
            { label: 'حجوزات منتظرة', value: String(providerAnalytics.pendingBookingsCount), Icon: CalendarClock, tone: 'text-violet-300' },
            { label: 'مبيعات مكتملة', value: `${providerAnalytics.completedOrdersRevenue.toLocaleString('ar-EG')} ج.م`, Icon: TrendingUp, tone: 'text-amber-200' }
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 p-3 space-y-1"
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-emerald-100/80">
                <span className="truncate">{kpi.label}</span>
                <kpi.Icon className={`w-3.5 h-3.5 shrink-0 ${kpi.tone}`} />
              </div>
              <div className="text-base sm:text-lg font-black text-white tabular-nums truncate">
                {kpi.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 flex items-center gap-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
        <span>
          بيانات كل مقدم خدمة (المحل، العيادة، الصيدلية) معزولة تماماً، ولا تظهر كميات المخزون الداخلية أو الوصفات الطبية للعامة.
        </span>
      </div>

      {/* Owned Listings Page Customizer & Booking Status Strip */}
      {ownedListings.length > 0 && (
        <section className="card-luxe p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-display text-sm font-black text-slate-900 dark:text-white">
                تخصيص صفحاتك وإعدادات الحجز والطلب ({ownedListings.length})
              </h3>
            </div>
            <span className="text-[11px] font-bold text-slate-500">
              تحكّم في المظهر، الأقسام، أيقونات التواصل، وطلب تفعيل الحجز
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ownedListings.map(item => {
              const eligibility = resolveListingBookingEligibility(item);
              const badge = BOOKING_APPROVAL_META[eligibility.status];
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs font-black text-slate-900 dark:text-white truncate">{item.name}</div>
                    <span className={`inline-flex text-[10px] font-black px-2 py-0.5 rounded-full border ${badge.badgeClass}`}>
                      الحجز والطلب: {badge.labelAr}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => navigateTo({ page: 'listing', listingId: item.id })}
                      className="p-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-200 cursor-pointer"
                      title="عرض الصفحة"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomizingListing(item)}
                      className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>تخصيص</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Role Switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {([
          { id: 'shop', label: 'المحلات والمنتجات', Icon: Store },
          { id: 'doctor', label: 'الأطباء والحجوزات', Icon: Stethoscope },
          { id: 'pharmacy', label: 'الصيدليات والأدوية', Icon: Pill },
          { id: 'transport', label: 'النقل والتوصيل', Icon: Car }
        ] as const).map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setRoleTab(item.id)}
            className={`py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
              roleTab === item.id ? 'bg-emerald-700 text-white shadow-sm' : 'card-luxe'
            }`}
          >
            <item.Icon className="w-4 h-4" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* SHOP & PRODUCTS TAB */}
      {roleTab === 'shop' && (
        <div className="space-y-4">
          <form onSubmit={handleAddProduct} className="card-luxe p-4 space-y-3">
            <h3 className="font-display text-sm font-black">إضافة منتج أو وجبة لقائمة المحل (تظهر للعملاء للطلب المباشر)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {managedShopListings.length > 0 ? (
                <CustomSelect
                  options={managedShopListings.map(l => ({ value: l.id, label: l.name }))}
                  value={selectedShopListingId || managedShopListings[0].id}
                  onChange={v => {
                    setSelectedShopListingId(v);
                    const found = managedShopListings.find(l => l.id === v);
                    if (found) setProdListingName(found.name);
                  }}
                  searchable
                  size="sm"
                />
              ) : (
                <input value={prodListingName} onChange={e => setProdListingName(e.target.value)} placeholder="اسم المحل / المطعم" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              )}
              <input required value={prodName} onChange={e => setProdName(e.target.value)} placeholder="اسم المنتج أو الوجبة *" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input required type="number" min="1" value={prodPrice} onChange={e => setProdPrice(e.target.value)} placeholder="السعر (ج.م) *" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input type="number" min="0" value={prodStock} onChange={e => setProdStock(e.target.value)} placeholder="الكمية المتاحة" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input value={prodBarcode} onChange={e => setProdBarcode(e.target.value)} placeholder="الباركود (اختياري)" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
              <input type="number" min="0" max="50" value={prodCashback} onChange={e => setProdCashback(e.target.value)} placeholder="نسبة الكاش باك %" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <button type="submit" className="py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer">
                <Plus className="w-4 h-4" /> حفظ ونشر
              </button>
            </div>
          </form>

          <div className="card-luxe p-4 space-y-2.5">
            <h3 className="font-display text-sm font-black">المنتجات المسجلة ({storeProducts.length})</h3>
            {storeProducts.length > 0 ? (
              storeProducts.map(p => (
                <div key={p.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs sm:text-sm font-black">{p.name} <span className="text-[11px] font-semibold text-slate-500">({p.listingName})</span></div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">{p.price} ج.م</span>
                      <span>المخزون: {p.stock}</span>
                      {p.stock <= p.lowStockThreshold && (
                        <span className="text-amber-600 font-black inline-flex items-center gap-0.5"><AlertTriangle className="w-3 h-3" /> نقص مخزون</span>
                      )}
                      {p.cashbackPercent ? <span>كاش باك {p.cashbackPercent}%</span> : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        addToCart({
                          productId: p.id,
                          listingId: p.listingId,
                          listingName: p.listingName,
                          name: p.name,
                          price: p.price,
                          cashbackPercent: p.cashbackPercent
                        });
                        onShowToast?.(`تمت إضافة «${p.name}» إلى السلة!`, 'success');
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" /> للسلة
                    </button>
                    <button type="button" onClick={() => deleteStoreProduct(p.id)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 py-4 text-center">لا توجد منتجات مضافة بعد.</p>
            )}
          </div>

          {orders.length > 0 && (
            <div className="card-luxe p-4 space-y-2.5">
              <h3 className="font-display text-sm font-black">إدارة حالات الطلبات الواردة ({orders.length})</h3>
              {orders.map(o => {
                const nextStep = NEXT_ORDER_STATUS[o.status];
                const customerWa = buildWhatsAppLink(
                  o.customerPhone,
                  `السلام عليكم ${o.customerName}، بخصوص طلبك من ${o.listingName} (${o.id.slice(0, 12)}) — الحالة الآن محدثة من داخل شها ون.`
                );
                return (
                  <div key={o.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-black text-slate-900 dark:text-white">
                          {o.customerName} ({o.customerPhone}){o.total > 0 ? ` — ${o.total.toLocaleString()} ج.م` : ''}
                        </div>
                        <div className="text-slate-500">
                          {o.listingName} · {o.fulfillmentType === 'pickup' ? 'استلام من المكان' : o.address}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                          {o.items.map(it => `${it.name} ×${it.quantity}`).join('، ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                        {nextStep && (
                          <button
                            type="button"
                            onClick={() => {
                              updateOrderStatus(o.id, nextStep.next);
                              onShowToast?.(`تم تحديث حالة الطلب إلى «${nextStep.labelAr}».`, 'success');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>{nextStep.labelAr}</span>
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                        )}
                        {customerWa && (
                          <a
                            href={customerWa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black inline-flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> واتساب
                          </a>
                        )}
                        <div className="w-32">
                          <CustomSelect
                            options={[
                              { value: 'new', label: 'جديد' },
                              { value: 'accepted', label: 'مقبول' },
                              { value: 'preparing', label: 'قيد التجهيز' },
                              { value: 'on_the_way', label: 'في الطريق' },
                              { value: 'completed', label: 'مكتمل' },
                              { value: 'cancelled', label: 'ملغي' }
                            ]}
                            value={o.status}
                            onChange={v => updateOrderStatus(o.id, v as OrderStatus)}
                            searchable={false}
                            size="sm"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* DOCTORS & BOOKINGS TAB */}
      {roleTab === 'doctor' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <form onSubmit={handleCreateBooking} className="card-luxe p-4 space-y-3">
              <h3 className="font-display text-sm font-black">حجز موعد طبيب وتنظيم رقم الدور</h3>
              <input
                required
                list="doctors-datalist"
                value={bkDoctorName}
                onChange={e => setBkDoctorName(e.target.value)}
                placeholder="اسم الطبيب / العيادة *"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              />
              <datalist id="doctors-datalist">
                {doctorsList.map(d => <option key={d.id} value={d.name} />)}
              </datalist>
              <div className="grid grid-cols-2 gap-2">
                <input required value={bkPatientName} onChange={e => setBkPatientName(e.target.value)} placeholder="اسم المريض *" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
                <input required type="tel" value={bkPhone} onChange={e => setBkPhone(e.target.value)} placeholder="رقم الهاتف *" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={bkDate} onChange={e => setBkDate(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
                <input value={bkSlot} onChange={e => setBkSlot(e.target.value)} placeholder="الفترة (مثلاً 6 مساءً)" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer">
                تأكيد الحجز وإصدار رقم الدور
              </button>
            </form>

            <form onSubmit={handleSendRx} className="card-luxe p-4 space-y-3">
              <h3 className="font-display text-sm font-black">إرسال وصفة اختيارية إلى صيدلية يختارها المريض</h3>
              <p className="text-[11px] text-slate-500">تحتوي الوصفة على بيانات الدواء فقط وتبقى سرية بين الطبيب والمريض والصيدلية المختارة.</p>
              <input required value={rxPatient} onChange={e => setRxPatient(e.target.value)} placeholder="اسم المريض *" className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input required list="pharmacies-datalist" value={rxPharmacy} onChange={e => setRxPharmacy(e.target.value)} placeholder="اسم الصيدلية المختارة *" className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <datalist id="pharmacies-datalist">
                {pharmaciesList.map(p => <option key={p.id} value={p.name} />)}
              </datalist>
              <textarea required rows={2} value={rxMeds} onChange={e => setRxMeds(e.target.value)} placeholder="الأصناف والجرعات المطلوبة للوصفة فقط *" className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer">
                <Send className="w-3.5 h-3.5" /> إرسال الوصفة للصيدلية
              </button>
            </form>
          </div>

          <div className="card-luxe p-4 space-y-2.5">
            <h3 className="font-display text-sm font-black">طابور الحجوزات الواردة ({doctorBookings.length})</h3>
            {doctorBookings.length > 0 ? (
              doctorBookings.map(b => {
                const nextBk = NEXT_BOOKING_STATUS[b.status];
                const patientWa = buildWhatsAppLink(
                  b.patientPhone,
                  `السلام عليكم ${b.patientName}، تم تحديث حالة حجزك لدى ${b.doctorName} (دور #${b.queueNumber} بتاريخ ${b.date} · ${b.timeSlot}).`
                );
                return (
                  <div key={b.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-black text-slate-900 dark:text-white">
                        دور #{b.queueNumber} — {b.patientName} ({b.doctorName})
                      </div>
                      <div className="text-slate-500">
                        {b.date} · {b.timeSlot}{b.visitType ? ` · ${b.visitType}` : ''}
                      </div>
                      {b.serviceDetails && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{b.serviceDetails}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      {nextBk && (
                        <button
                          type="button"
                          onClick={() => {
                            updateBookingStatus(b.id, nextBk.next);
                            onShowToast?.(`تم تحديث الحجز إلى «${nextBk.labelAr}».`, 'success');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>{nextBk.labelAr}</span>
                          <ArrowLeft className="w-3 h-3" />
                        </button>
                      )}
                      {patientWa && (
                        <a
                          href={patientWa}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> واتساب
                        </a>
                      )}
                      <div className="w-32">
                        <CustomSelect
                          options={[
                            { value: 'waiting', label: 'في الانتظار' },
                            { value: 'confirmed', label: 'مؤكد' },
                            { value: 'in_consultation', label: 'داخل الكشف' },
                            { value: 'completed', label: 'مكتمل' },
                            { value: 'cancelled', label: 'ملغي' }
                          ]}
                          value={b.status}
                          onChange={v => updateBookingStatus(b.id, v as BookingStatus)}
                          searchable={false}
                          size="sm"
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 py-4 text-center">لا توجد حجوزات مسجلة حالياً.</p>
            )}
          </div>
        </div>
      )}

      {/* PHARMACIES TAB */}
      {roleTab === 'pharmacy' && (
        <div className="space-y-4">
          {/* Public Medicine Availability Search (NEVER exposes stock quantity) */}
          <div className="card-luxe p-4 space-y-3 border-emerald-200 dark:border-emerald-900/60">
            <h3 className="font-display text-sm font-black flex items-center gap-1.5">
              <Search className="w-4 h-4 text-emerald-600" />
              <span>البحث العام عن توفر دواء في صيدليات شها (حالة التوفر فقط دون كشف المخزون)</span>
            </h3>
            <input
              type="text"
              value={publicMedSearch}
              onChange={e => setPublicMedSearch(e.target.value)}
              placeholder="اكتب اسم الدواء للتحقق من توفره..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
            {publicMedSearch.trim() && (
              publicMedicineResults.length > 0 ? (
                <div className="space-y-2">
                  {publicMedicineResults.map(r => (
                    <div key={r.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-black">{r.medicineName}</span>
                        <span className="text-slate-500 mr-2">({r.pharmacyName} · {r.price} ج.م)</span>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full font-black ${r.isAvailable ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}`}>
                        {r.isAvailable ? 'متوفر' : 'غير متوفر'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">لم يتم تسجيل هذا الدواء في الصيدليات حالياً.</p>
              )
            )}
          </div>

          {/* Private Pharmacy Inventory Management */}
          <form onSubmit={handleAddMedicine} className="card-luxe p-4 space-y-3">
            <h3 className="font-display text-sm font-black">إدارة مخزون الصيدلية الخاص (معزول عن الصيدليات الأخرى)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input value={medPharmacyName} onChange={e => setMedPharmacyName(e.target.value)} placeholder="اسم الصيدلية" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input required value={medName} onChange={e => setMedName(e.target.value)} placeholder="اسم الصنف / الدواء *" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input required type="number" min="1" value={medPrice} onChange={e => setMedPrice(e.target.value)} placeholder="السعر (ج.م) *" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input type="number" min="0" value={medQty} onChange={e => setMedQty(e.target.value)} placeholder="الكمية الداخلية (خاصة)" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input type="date" value={medExpiry} onChange={e => setMedExpiry(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
              <button type="submit" className="py-2 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer">حفظ الصنف</button>
            </div>
          </form>

          {pharmacyMedicines.length > 0 && (
            <div className="card-luxe p-4 space-y-2">
              <h3 className="font-display text-sm font-black">أصناف الصيدلية ({pharmacyMedicines.length})</h3>
              {pharmacyMedicines.map(m => (
                <div key={m.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-black">{m.medicineName} — {m.price} ج.م</div>
                    <div className="text-slate-500">الكمية الخاصة: {m.quantity}{m.expiryDate ? ` · الصلاحية: ${m.expiryDate}` : ''}</div>
                  </div>
                  <button type="button" onClick={() => deletePharmacyMedicine(m.id)} className="p-1.5 text-rose-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          )}

          {prescriptions.length > 0 && (
            <div className="card-luxe p-4 space-y-2">
              <h3 className="font-display text-sm font-black">الوصفات الواردة للصيدلية ({prescriptions.length})</h3>
              {prescriptions.map(rx => (
                <div key={rx.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-black">{rx.patientName} ← {rx.pharmacyName} (د. {rx.doctorName})</div>
                    <div className="text-slate-600 dark:text-slate-300 mt-0.5">{rx.medications}</div>
                  </div>
                  <div className="w-36">
                    <CustomSelect
                      options={[
                        { value: 'sent', label: 'واردة' },
                        { value: 'ready', label: 'جاهزة للاستلام' },
                        { value: 'dispensed', label: 'تم الصرف' }
                      ]}
                      value={rx.status}
                      onChange={v => updatePrescriptionStatus(rx.id, v as any)}
                      searchable={false}
                      size="sm"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TRANSPORT & DELIVERY TAB */}
      {roleTab === 'transport' && (
        <div className="space-y-4">
          <form onSubmit={handleTransportSubmit} className="card-luxe p-4 space-y-3">
            <h3 className="font-display text-sm font-black">طلب مشوار أو توصيل (تتبع خاص بين صاحب الطلب والسائق فقط)</h3>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setTrType('ride')} className={`py-2 rounded-xl text-xs font-black cursor-pointer ${trType === 'ride' ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>طلب رحلة / مشوار</button>
              <button type="button" onClick={() => setTrType('delivery')} className={`py-2 rounded-xl text-xs font-black cursor-pointer ${trType === 'delivery' ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>طلب توصيل</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input required value={trPickup} onChange={e => setTrPickup(e.target.value)} placeholder="نقطة البداية *" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input required value={trDest} onChange={e => setTrDest(e.target.value)} placeholder="الوجهة *" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input value={trTime} onChange={e => setTrTime(e.target.value)} placeholder="الوقت المطلوب" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold" />
              <input required type="tel" value={trPhone} onChange={e => setTrPhone(e.target.value)} placeholder="رقم هاتفك *" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            </div>
            <input value={trNotes} onChange={e => setTrNotes(e.target.value)} placeholder="ملاحظات إضافية..." className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer">
              إرسال الطلب الآن
            </button>
          </form>

          {transportRequests.length > 0 && (
            <div className="card-luxe p-4 space-y-2">
              <h3 className="font-display text-sm font-black">حالة طلبات النقل والتوصيل الخاصة بك</h3>
              {transportRequests.map(t => (
                <div key={t.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-black">{t.serviceType === 'ride' ? 'مشوار' : 'توصيل'}: {t.pickup} ← {t.destination}</div>
                    <div className="text-slate-500">الوقت: {t.preferredTime}</div>
                  </div>
                  <div className="w-36">
                    <CustomSelect
                      options={[
                        { value: 'requested', label: 'بانتظار السائق' },
                        { value: 'accepted', label: 'تم القبول' },
                        { value: 'picked_up', label: 'في الطريق' },
                        { value: 'arrived', label: 'تم الوصول' },
                        { value: 'cancelled', label: 'ملغي' }
                      ]}
                      value={t.status}
                      onChange={v => updateTransportStatus(t.id, v as TransportStatus)}
                      searchable={false}
                      size="sm"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {customizingListing && (
        <EditProfileModal
          isOpen={Boolean(customizingListing)}
          onClose={() => setCustomizingListing(null)}
          listing={customizingListing}
          isAdmin={isAdmin}
          onSave={async (updates) => updateListingProfile(customizingListing.id, updates)}
          onShowToast={(msg, type) => onShowToast?.(msg, type)}
        />
      )}
    </div>
  );
};
