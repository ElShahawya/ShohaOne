import React, { useState, useMemo, useEffect } from 'react';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  Package,
  RotateCcw,
  Percent,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Truck,
  Store,
  MessageCircle,
  Phone,
  CalendarCheck2,
  RefreshCw,
  Clock,
  Car
} from 'lucide-react';
import {
  useCommunityHub,
  OrderStatus,
  PlatformOrder,
  DoctorBooking
} from '../context/CommunityHubContext';
import { useDirectory } from '../context/DirectoryContext';
import {
  BOOKING_STATUS_META,
  BOOKING_CATEGORY_LABELS
} from '../utils/bookingOrderEngine';
import { buildWhatsAppLink } from '../utils/workspaceSpecialties';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { goBack, navigateTo } from '../utils/navigation';
import { requestConfirm } from '../lib/notify';

const ORDER_STATUS_META: Record<OrderStatus, { label: string; color: string; stepIndex: number }> = {
  new: { label: 'جديد', color: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300', stepIndex: 0 },
  accepted: { label: 'مقبول', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300', stepIndex: 1 },
  preparing: { label: 'قيد التجهيز', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300', stepIndex: 2 },
  on_the_way: { label: 'في الطريق', color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300', stepIndex: 3 },
  completed: { label: 'مكتمل', color: 'bg-emerald-600 text-white', stepIndex: 4 },
  cancelled: { label: 'ملغي', color: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300', stepIndex: -1 }
};

const ORDER_STEPS: { id: Exclude<OrderStatus, 'cancelled'>; label: string }[] = [
  { id: 'new', label: 'جديد' },
  { id: 'accepted', label: 'مقبول' },
  { id: 'preparing', label: 'تجهيز' },
  { id: 'on_the_way', label: 'في الطريق' },
  { id: 'completed', label: 'مكتمل' }
];

const BOOKING_STEPS = [
  { id: 'waiting', label: 'في الانتظار' },
  { id: 'confirmed', label: 'مؤكد' },
  { id: 'in_consultation', label: 'قيد التنفيذ' },
  { id: 'completed', label: 'مكتمل' }
] as const;

type OrdersPageTab = 'cart' | 'orders' | 'bookings' | 'cashback';

interface OrdersPageProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const OrdersPage: React.FC<OrdersPageProps> = ({ onShowToast }) => {
  const {
    cart,
    updateCartQty,
    removeFromCart,
    orders,
    checkoutCart,
    updateOrderStatus,
    reorderOrder,
    doctorBookings,
    updateBookingStatus,
    transportRequests,
    updateTransportStatus,
    refreshOrdersAndBookings,
    cashbackBalances
  } = useCommunityHub();
  const { currentUser, listings } = useDirectory();

  const [tab, setTab] = useState<OrdersPageTab>(() => {
    try {
      const preferred = sessionStorage.getItem('shaha_orders_initial_tab') as OrdersPageTab | null;
      if (preferred && ['cart', 'orders', 'bookings', 'cashback'].includes(preferred)) {
        sessionStorage.removeItem('shaha_orders_initial_tab');
        return preferred;
      }
    } catch {}
    return cart.length > 0 ? 'cart' : 'orders';
  });

  const [orderFilter, setOrderFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');
  const [refreshing, setRefreshing] = useState(false);

  const [customerName, setCustomerName] = useState(currentUser?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [fulfillmentType, setFulfillmentType] = useState<'delivery' | 'pickup'>('delivery');
  const [address, setAddress] = useState('قرية شها');
  const [notes, setNotes] = useState('');
  const [redeemCashback, setRedeemCashback] = useState(false);

  // Pull latest cloud statuses on page open
  useEffect(() => {
    void refreshOrdersAndBookings();
  }, [refreshOrdersAndBookings]);

  // Interactive Cashback Calculator (verifies exact math: e.g. 100 * 5% = 5, 700 * 5% = 35)
  const [calcInvoice, setCalcInvoice] = useState('700');
  const [calcRate, setCalcRate] = useState('5');
  const calcDiscount = useMemo(() => {
    const inv = Math.max(0, Number(calcInvoice) || 0);
    const rate = Math.max(0, Math.min(100, Number(calcRate) || 0));
    return Math.round(((inv * rate) / 100) * 100) / 100;
  }, [calcInvoice, calcRate]);

  // Group cart items by store/listing
  const groupedCart = useMemo(() => {
    const map = new Map<string, { listingName: string; items: typeof cart; subtotal: number }>();
    for (const item of cart) {
      const existing = map.get(item.listingId) || { listingName: item.listingName, items: [], subtotal: 0 };
      existing.items.push(item);
      existing.subtotal += item.price * item.quantity;
      map.set(item.listingId, existing);
    }
    return Array.from(map.entries());
  }, [cart]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    if (orderFilter === 'active') return orders.filter(o => !['completed', 'cancelled'].includes(o.status));
    return orders.filter(o => o.status === orderFilter);
  }, [orders, orderFilter]);

  const totalBookingsCount = doctorBookings.length + transportRequests.length;

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshOrdersAndBookings();
      onShowToast?.('تم تحديث حالة الطلبات والحجوزات من الخادم.', 'success');
    } finally {
      setRefreshing(false);
    }
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) return;
    if (fulfillmentType === 'delivery' && !address.trim()) return;

    const providerOwnerMap: Record<string, string> = {};
    groupedCart.forEach(([listingId]) => {
      const matched = listings.find(l => l.id === listingId);
      if (matched?.ownerUserId) providerOwnerMap[listingId] = matched.ownerUserId;
    });

    const created = checkoutCart({
      name: customerName.trim(),
      phone: customerPhone.trim(),
      address: fulfillmentType === 'pickup' ? 'استلام مباشر من المحل' : address.trim(),
      fulfillmentType,
      notes: notes.trim() || undefined,
      redeemCashback,
      providerOwnerMap
    });
    if (created.length > 0) {
      onShowToast?.(`تم إرسال ${created.length} طلب بنجاح! يمكنك متابعته أو إرساله لواتساب المحل فوراً.`, 'success');
      setTab('orders');
    }
  };

  const handleCancelOrder = async (order: PlatformOrder) => {
    const ok = await requestConfirm({
      title: 'إلغاء الطلب',
      description: `هل أنت متأكد من رغبتك في إلغاء الطلب لدى «${order.listingName}»؟`,
      confirmLabel: 'تأكيد الإلغاء',
      variant: 'danger'
    });
    if (!ok) return;
    updateOrderStatus(order.id, 'cancelled');
    onShowToast?.('تم إلغاء الطلب بنجاح', 'info');
  };

  const handleCancelBooking = async (bk: DoctorBooking) => {
    const ok = await requestConfirm({
      title: 'إلغاء الحجز',
      description: `هل تريد إلغاء حجزك لدى «${bk.doctorName}» بتاريخ ${bk.date}؟`,
      confirmLabel: 'تأكيد الإلغاء',
      variant: 'danger'
    });
    if (!ok) return;
    updateBookingStatus(bk.id, 'cancelled');
    onShowToast?.('تم إلغاء الحجز بنجاح.', 'info');
  };

  const buildOrderWhatsappUrl = (order: PlatformOrder, rawStorePhone: string): string | null => {
    const lines = [
      `السلام عليكم، طلب جديد من منصة شها ون 🌿`,
      `المحل: ${order.listingName}`,
      `رقم الطلب: ${order.id.slice(0, 14)}`,
      `الاستلام: ${order.fulfillmentType === 'pickup' ? 'استلام من المكان' : `توصيل — ${order.address}`}`,
      `العميل: ${order.customerName} (${order.customerPhone})`,
      `--- الأصناف ---`,
      ...order.items.map(
        it => `• ${it.name} × ${it.quantity}${it.price > 0 ? ` = ${(it.price * it.quantity).toLocaleString()} ج.م` : ''}`
      ),
      order.cashbackUsed > 0 ? `خصم كاش باك مطبق: -${order.cashbackUsed} ج.م` : '',
      order.total > 0 ? `الإجمالي عند الاستلام: ${order.total.toLocaleString()} ج.م` : '',
      order.notes ? `ملاحظات: ${order.notes}` : ''
    ].filter(Boolean);
    return buildWhatsAppLink(rawStorePhone, lines.join('\n'));
  };

  const buildBookingWhatsappUrl = (bk: DoctorBooking, rawPhone: string): string | null => {
    const lines = [
      `السلام عليكم، تأكيد حجز من منصة شها ون 🌿`,
      `الجهة: ${bk.doctorName}`,
      bk.visitType ? `النوع: ${bk.visitType}` : '',
      `الاسم: ${bk.patientName} (${bk.patientPhone})`,
      `الموعد: ${bk.date} · ${bk.timeSlot}`,
      `رقم الدور: #${bk.queueNumber}`,
      bk.serviceDetails ? `التفاصيل: ${bk.serviceDetails}` : '',
      bk.address ? `العنوان: ${bk.address}` : '',
      bk.notes ? `ملاحظات: ${bk.notes}` : ''
    ].filter(Boolean);
    return buildWhatsAppLink(rawPhone, lines.join('\n'));
  };

  return (
    <div className="space-y-5" dir="rtl">
      <NativeTopBar
        title="الطلبات والحجوزات والسلة"
        subtitle="متابعة مباشرة لكل طلباتك وحجوزات الأطباء والخدمات"
        onBack={() => goBack()}
      />

      {/* Zero-commission Platform Notice + Live Refresh */}
      <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 flex flex-wrap items-center justify-between gap-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
        <div className="flex items-center gap-2.5 flex-1 min-w-[220px]">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>
            شها ون وسيلة ربط مباشرة بينك وبين مقدم الخدمة فقط — لا يوجد دفع إلكتروني ولا عمولات، والكاش باك خصم حسابي لدى نفس المحل فقط.
          </span>
        </div>
        <button
          type="button"
          onClick={handleManualRefresh}
          disabled={refreshing}
          className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300/80 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>تحديث الحالة</span>
        </button>
      </div>

      {/* 4 Unified Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => setTab('cart')}
          className={`py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all liquid-press ${
            tab === 'cart' ? 'bg-emerald-700 text-white shadow-sm' : 'card-luxe text-slate-700 dark:text-slate-200'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>السلة ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all liquid-press ${
            tab === 'orders' ? 'bg-emerald-700 text-white shadow-sm' : 'card-luxe text-slate-700 dark:text-slate-200'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>طلباتي ({orders.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('bookings')}
          className={`py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all liquid-press ${
            tab === 'bookings' ? 'bg-emerald-700 text-white shadow-sm' : 'card-luxe text-slate-700 dark:text-slate-200'
          }`}
        >
          <CalendarCheck2 className="w-4 h-4" />
          <span>حجوزاتي ({totalBookingsCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('cashback')}
          className={`py-2.5 px-3 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all liquid-press ${
            tab === 'cashback' ? 'bg-emerald-700 text-white shadow-sm' : 'card-luxe text-slate-700 dark:text-slate-200'
          }`}
        >
          <Percent className="w-4 h-4" />
          <span>الكاش باك</span>
        </button>
      </div>

      {/* TAB 1: Multi-Store Cart */}
      {tab === 'cart' && (
        groupedCart.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-4">
              {groupedCart.map(([listingId, group]) => (
                <div key={listingId} className="card-luxe p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <h3 className="font-display text-sm sm:text-base font-black text-emerald-700 dark:text-emerald-400">
                      {group.listingName}
                    </h3>
                    <span className="text-xs font-black text-slate-700 dark:text-slate-200">
                      الإجمالي: {group.subtotal.toLocaleString()} ج.م
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {group.items.map(it => (
                      <div key={it.productId} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">{it.name}</p>
                          <p className="text-[11px] text-slate-500">{it.price} ج.م × {it.quantity}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button type="button" onClick={() => updateCartQty(it.productId, it.quantity - 1)} className="p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer"><Minus className="w-3.5 h-3.5" /></button>
                          <span className="w-6 text-center text-xs font-black">{it.quantity}</span>
                          <button type="button" onClick={() => updateCartQty(it.productId, it.quantity + 1)} className="p-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer"><Plus className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => removeFromCart(it.productId)} className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleCheckout} className="card-luxe p-5 space-y-3 h-fit">
              <h3 className="font-display text-base font-black">تأكيد تفاصيل الطلب</h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFulfillmentType('delivery')}
                  className={`py-2 rounded-xl text-xs font-black border inline-flex items-center justify-center gap-1 cursor-pointer ${
                    fulfillmentType === 'delivery'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Truck className="w-3.5 h-3.5" /> توصيل
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillmentType('pickup')}
                  className={`py-2 rounded-xl text-xs font-black border inline-flex items-center justify-center gap-1 cursor-pointer ${
                    fulfillmentType === 'pickup'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" /> استلام
                </button>
              </div>
              <input required value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="الاسم بالكامل *" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              <input required type="tel" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="رقم الهاتف *" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-emerald-500" />
              {fulfillmentType === 'delivery' && (
                <input required value={address} onChange={e => setAddress(e.target.value)} placeholder="عنوان التوصيل داخل شها *" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              )}
              <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="ملاحظات للمحل أو التوصيل..." className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-emerald-500" />
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={redeemCashback} onChange={e => setRedeemCashback(e.target.checked)} className="accent-emerald-600" />
                <span>تطبيق رصيد خصم الكاش باك المتاح لدى نفس المحل</span>
              </label>
              <button type="submit" className="w-full py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-black cursor-pointer liquid-press">
                إرسال الطلب ({groupedCart.length} {groupedCart.length === 1 ? 'محل' : 'محلات'})
              </button>
            </form>
          </div>
        ) : (
          <div className="card-luxe p-10 text-center space-y-2">
            <ShoppingBag className="w-12 h-12 text-slate-400 mx-auto" />
            <h3 className="font-display text-base font-black">سلة المشتريات فارغة حالياً</h3>
            <p className="text-xs text-slate-500">أضف منتجات من محلات ومطاعم شها وسيتم تصنيفها تلقائياً حسب كل محل.</p>
          </div>
        )
      )}

      {/* TAB 2: Orders Lifecycle */}
      {tab === 'orders' && (
        <div className="space-y-3.5">
          {orders.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
              {(
                [
                  { id: 'all', label: `الكل (${orders.length})` },
                  { id: 'active', label: `نشطة (${orders.filter(o => !['completed', 'cancelled'].includes(o.status)).length})` },
                  { id: 'completed', label: `مكتملة (${orders.filter(o => o.status === 'completed').length})` },
                  { id: 'cancelled', label: `ملغية (${orders.filter(o => o.status === 'cancelled').length})` }
                ] as const
              ).map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOrderFilter(f.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black shrink-0 cursor-pointer ${
                    orderFilter === f.id
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}

          {filteredOrders.length > 0 ? (
            filteredOrders.map(order => {
              const meta = ORDER_STATUS_META[order.status];
              const canCancel = order.status === 'new' || order.status === 'accepted';
              const storeListing = listings.find(l => l.id === order.listingId);
              const storeWaOrPhone = storeListing?.whatsapp || storeListing?.phone || '';
              const waUrl = storeWaOrPhone ? buildOrderWhatsappUrl(order, storeWaOrPhone) : null;
              return (
                <div key={order.id} className="card-luxe p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => storeListing && navigateTo({ page: 'listing', listingId: storeListing.id })}
                        className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white hover:text-emerald-700 cursor-pointer text-right"
                      >
                        {order.listingName}
                      </button>
                      <p className="text-[11px] text-slate-500">
                        رقم الطلب: {order.id.slice(0, 14)} · {new Date(order.createdAt).toLocaleString('ar-EG')}
                        {order.fulfillmentType === 'pickup' ? ' · استلام من المكان' : ' · توصيل للمنزل'}
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-black ${meta.color}`}>
                      {meta.label}
                    </span>
                  </div>

                  {/* 5-Stage Native Visual Progress Stepper */}
                  {order.status !== 'cancelled' && (
                    <div className="grid grid-cols-5 gap-1.5 pt-1">
                      {ORDER_STEPS.map((step, idx) => {
                        const doneOrActive = idx <= meta.stepIndex;
                        return (
                          <div key={step.id} className="space-y-1 text-center">
                            <div
                              className={`h-1.5 rounded-full transition-all ${
                                doneOrActive
                                  ? 'bg-gradient-to-l from-emerald-600 to-teal-500'
                                  : 'bg-slate-200 dark:bg-slate-800'
                              }`}
                            />
                            <span
                              className={`block text-[10px] font-black ${
                                doneOrActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 space-y-1 text-xs">
                    {order.items.map(it => (
                      <div key={it.productId} className="flex justify-between">
                        <span className="font-semibold">{it.name} × {it.quantity}</span>
                        <span className="font-bold">
                          {it.price > 0 ? `${(it.price * it.quantity).toLocaleString()} ج.م` : 'حسب التسعير'}
                        </span>
                      </div>
                    ))}
                    {order.cashbackUsed > 0 && (
                      <div className="flex justify-between text-amber-700 dark:text-amber-300 font-bold">
                        <span>خصم كاش باك مطبق</span>
                        <span>-{order.cashbackUsed} ج.م</span>
                      </div>
                    )}
                    {order.total > 0 && (
                      <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between font-black text-emerald-700 dark:text-emerald-400">
                        <span>الإجمالي النهائي (دفع مباشر عند الاستلام)</span>
                        <span>{order.total.toLocaleString()} ج.م</span>
                      </div>
                    )}
                    {order.cashbackEarned > 0 && (
                      <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        + {order.cashbackEarned} ج.م رصيد خصم كاش باك لدى {order.listingName}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-emerald-600" />
                      {order.address}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {waUrl && order.status !== 'cancelled' && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-xs liquid-press"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>إرسال للمحل واتساب</span>
                        </a>
                      )}
                      {storeListing?.phone && (
                        <a
                          href={`tel:${storeListing.phone}`}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          <span>اتصال</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          reorderOrder(order.id);
                          setTab('cart');
                          onShowToast?.('تمت إعادة إضافة المنتجات إلى السلة', 'success');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer liquid-press"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>إعادة الطلب</span>
                      </button>
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => void handleCancelOrder(order)}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer liquid-press"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>إلغاء</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="card-luxe p-10 text-center space-y-2">
              <Package className="w-12 h-12 text-slate-400 mx-auto" />
              <h3 className="font-display text-base font-black">لا توجد طلبات مسجلة في هذا التصنيف</h3>
              <p className="text-xs text-slate-500">يمكنك الطلب مباشرة من صفحة أي مطعم أو محل أو صيدلية داخل شها ون.</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Unified Bookings & Service / Transport Requests */}
      {tab === 'bookings' && (
        <div className="space-y-4">
          {doctorBookings.length > 0 ? (
            <div className="space-y-3.5">
              {doctorBookings.map(bk => {
                const meta = BOOKING_STATUS_META[bk.status];
                const canCancel = bk.status === 'waiting' || bk.status === 'confirmed';
                const providerListing = listings.find(l => l.id === bk.doctorListingId);
                const providerPhone = providerListing?.whatsapp || providerListing?.phone || '';
                const waUrl = providerPhone ? buildBookingWhatsappUrl(bk, providerPhone) : null;
                const catBadge = bk.bookingCategory ? BOOKING_CATEGORY_LABELS[bk.bookingCategory] : 'حجز موعد';

                return (
                  <div key={bk.id} className="card-luxe p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-xl bg-emerald-700 text-white text-xs font-black">
                            دور #{bk.queueNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => providerListing && navigateTo({ page: 'listing', listingId: providerListing.id })}
                            className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white hover:text-emerald-700 cursor-pointer"
                          >
                            {bk.doctorName}
                          </button>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10.5px] font-bold">
                            {bk.visitType || catBadge}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-emerald-600" />
                            {bk.date} · {bk.timeSlot}
                          </span>
                          <span>· {bk.patientName}</span>
                        </p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-black ${meta.color}`}>
                        {meta.label}
                      </span>
                    </div>

                    {/* 4-Stage Booking Progress Stepper */}
                    {bk.status !== 'cancelled' && (
                      <div className="grid grid-cols-4 gap-1.5 pt-1">
                        {BOOKING_STEPS.map((step, idx) => {
                          const doneOrActive = idx <= meta.stepIndex;
                          return (
                            <div key={step.id} className="space-y-1 text-center">
                              <div
                                className={`h-1.5 rounded-full transition-all ${
                                  doneOrActive
                                    ? 'bg-gradient-to-l from-emerald-600 to-teal-500'
                                    : 'bg-slate-200 dark:bg-slate-800'
                                }`}
                              />
                              <span
                                className={`block text-[10px] font-black ${
                                  doneOrActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'
                                }`}
                              >
                                {step.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {(bk.serviceDetails || bk.address || bk.notes) && (
                      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                        {bk.serviceDetails && <div><strong>التفاصيل:</strong> {bk.serviceDetails}</div>}
                        {bk.address && <div><strong>العنوان:</strong> {bk.address}</div>}
                        {bk.notes && <div><strong>ملاحظات:</strong> {bk.notes}</div>}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {waUrl && bk.status !== 'cancelled' && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-xs liquid-press"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>تأكيد عبر واتساب</span>
                        </a>
                      )}
                      {providerListing?.phone && (
                        <a
                          href={`tel:${providerListing.phone}`}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          <span>اتصال</span>
                        </a>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => void handleCancelBooking(bk)}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer liquid-press"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>إلغاء الحجز</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {/* Transport & Delivery Requests */}
          {transportRequests.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="font-display text-sm font-black flex items-center gap-2 text-slate-800 dark:text-white">
                <Car className="w-4 h-4 text-emerald-600" /> طلبات المشاوير والتوصيل ({transportRequests.length})
              </h3>
              {transportRequests.map(tr => (
                <div key={tr.id} className="card-luxe p-4 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                  <div className="space-y-0.5">
                    <div className="font-black text-sm text-slate-900 dark:text-white">
                      {tr.serviceType === 'ride' ? 'مشوار' : 'توصيل'}: {tr.pickup} ← {tr.destination}
                    </div>
                    <div className="text-slate-500">
                      {tr.driverName ? `${tr.driverName} · ` : ''}الوقت: {tr.preferredTime}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-black">
                      {tr.status === 'requested'
                        ? 'مطلوب'
                        : tr.status === 'accepted'
                          ? 'مقبول'
                          : tr.status === 'picked_up'
                            ? 'في الطريق'
                            : tr.status === 'arrived'
                              ? 'وصل'
                              : 'ملغي'}
                    </span>
                    {tr.status === 'requested' && (
                      <button
                        type="button"
                        onClick={() => updateTransportStatus(tr.id, 'cancelled')}
                        className="px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 font-bold cursor-pointer"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {totalBookingsCount === 0 && (
            <div className="card-luxe p-10 text-center space-y-2">
              <CalendarCheck2 className="w-12 h-12 text-slate-400 mx-auto" />
              <h3 className="font-display text-base font-black">لا توجد حجوزات أو طلبات خدمات بعد</h3>
              <p className="text-xs text-slate-500">
                افتح صفحة أي طبيب أو معمل أو مدرس أو صنايعي أو سائق في شها ون واضغط «احجز الآن» لمتابعة دورك وموعدك هنا.
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Cashback Calculator & Per-Provider Ledger */}
      {tab === 'cashback' && (
        <div className="space-y-4">
          <div className="card-luxe p-5 space-y-3">
            <h3 className="font-display text-base font-black flex items-center gap-2">
              <Percent className="w-5 h-5 text-emerald-600" />
              <span>حاسبة خصم الكاش باك الحسابي</span>
            </h3>
            <p className="text-xs text-slate-500">
              يُحسب الخصم بدقة رياضية وفق نسبة كل مقدم خدمة (مثال: فاتورة 100 ج.م بنسبة 5% = 5 ج.م، وفاتورة 700 ج.م = 35 ج.م)، ويُستخدم لدى نفس مقدم الخدمة فقط.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-bold mb-1">قيمة الفاتورة (ج.م)</label>
                <input type="number" min="0" value={calcInvoice} onChange={e => setCalcInvoice(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-black" />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">نسبة خصم المحل (%)</label>
                <input type="number" min="0" max="100" value={calcRate} onChange={e => setCalcRate(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-black" />
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-center">
                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">قيمة رصيد الخصم</div>
                <div className="text-lg font-black text-emerald-800 dark:text-emerald-200">{calcDiscount} ج.م</div>
              </div>
            </div>
          </div>

          {cashbackBalances.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {cashbackBalances.map(cb => (
                <div key={cb.listingId} className="card-luxe p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-black">{cb.listingName}</h4>
                    <span className="text-xs font-black text-emerald-700 dark:text-emerald-400">
                      متاح: {cb.available} ج.م
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-3">
                    <span>المكتسب: {cb.earned} ج.م</span>
                    <span>المستخدم: {cb.used} ج.م</span>
                  </div>
                  <p className="text-[10px] text-amber-700 dark:text-amber-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    قابل للاستخدام كخصم لدى {cb.listingName} فقط
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="card-luxe p-8 text-center text-xs text-slate-500">
              لا يوجد رصيد خصم كاش باك مكتسب حتى الآن.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
