import React, { useState, useMemo } from 'react';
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
  MessageCircle,
  Phone
} from 'lucide-react';
import { useCommunityHub, OrderStatus, PlatformOrder } from '../context/CommunityHubContext';
import { useDirectory } from '../context/DirectoryContext';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { goBack } from '../utils/navigation';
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

function formatEgyptWhatsappNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `20${digits.slice(1)}`;
  return `20${digits}`;
}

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
    cashbackBalances
  } = useCommunityHub();
  const { currentUser, listings } = useDirectory();

  const [tab, setTab] = useState<'cart' | 'orders' | 'cashback'>('cart');
  const [customerName, setCustomerName] = useState(currentUser?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('قرية شها');
  const [notes, setNotes] = useState('');
  const [redeemCashback, setRedeemCashback] = useState(false);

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

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !address.trim()) return;
    const created = checkoutCart({
      name: customerName.trim(),
      phone: customerPhone.trim(),
      address: address.trim(),
      notes: notes.trim() || undefined,
      redeemCashback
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

  const buildOrderWhatsappUrl = (order: PlatformOrder, rawStorePhone: string): string => {
    const waNum = formatEgyptWhatsappNumber(rawStorePhone);
    const lines = [
      `السلام عليكم، طلب جديد من منصة شها ون 🌿`,
      `المحل: ${order.listingName}`,
      `رقم الطلب: ${order.id.slice(0, 14)}`,
      `العميل: ${order.customerName} (${order.customerPhone})`,
      `العنوان: ${order.address}`,
      `--- الأصناف ---`,
      ...order.items.map(it => `• ${it.name} × ${it.quantity} = ${(it.price * it.quantity).toLocaleString()} ج.م`),
      order.cashbackUsed > 0 ? `خصم كاش باك مطبق: -${order.cashbackUsed} ج.م` : '',
      `الإجمالي عند الاستلام: ${order.total.toLocaleString()} ج.م`,
      order.notes ? `ملاحظات: ${order.notes}` : ''
    ].filter(Boolean);
    return `https://wa.me/${waNum}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  return (
    <div className="space-y-5">
      <NativeTopBar title="السلة والطلبات والكاش باك" onBack={() => goBack()} />

      {/* Zero-commission Platform Notice */}
      <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 flex items-center gap-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
        <span>
          شها ون وسيلة ربط مباشرة بينك وبين المحل فقط — لا يوجد دفع إلكتروني ولا عمولات على الطلبات، والكاش باك خصم حسابي يُستخدم لدى نفس مقدم الخدمة فقط ولا يُسحب أو يُحوّل.
        </span>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-2">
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
              <input required value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="الاسم بالكامل *" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              <input required type="tel" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="رقم الهاتف *" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-emerald-500" />
              <input required value={address} onChange={e => setAddress(e.target.value)} placeholder="عنوان التوصيل داخل شها *" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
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
        orders.length > 0 ? (
          <div className="space-y-3.5">
            {orders.map(order => {
              const meta = ORDER_STATUS_META[order.status];
              const canCancel = order.status === 'new' || order.status === 'accepted';
              const storeListing = listings.find(l => l.id === order.listingId);
              const storeWaOrPhone = storeListing?.whatsapp || storeListing?.phone || '';
              return (
                <div key={order.id} className="card-luxe p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white">
                        {order.listingName}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        رقم الطلب: {order.id.slice(0, 14)} · {new Date(order.createdAt).toLocaleString('ar-EG')}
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
                        <span className="font-bold">{(it.price * it.quantity).toLocaleString()} ج.م</span>
                      </div>
                    ))}
                    {order.cashbackUsed > 0 && (
                      <div className="flex justify-between text-amber-700 dark:text-amber-300 font-bold">
                        <span>خصم كاش باك مطبق</span>
                        <span>-{order.cashbackUsed} ج.م</span>
                      </div>
                    )}
                    <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between font-black text-emerald-700 dark:text-emerald-400">
                      <span>الإجمالي النهائي (دفع مباشر عند الاستلام)</span>
                      <span>{order.total.toLocaleString()} ج.م</span>
                    </div>
                    {order.cashbackEarned > 0 && (
                      <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        + {order.cashbackEarned} ج.م رصيد خصم كاش باك لدى {order.listingName}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5 text-emerald-600" />
                      العنوان: {order.address}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {storeWaOrPhone && order.status !== 'cancelled' && (
                        <a
                          href={buildOrderWhatsappUrl(order, storeWaOrPhone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-xs liquid-press"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>إرسال للمحل عبر واتساب</span>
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
            })}
          </div>
        ) : (
          <div className="card-luxe p-10 text-center space-y-2">
            <Package className="w-12 h-12 text-slate-400 mx-auto" />
            <h3 className="font-display text-base font-black">لا توجد طلبات مسجلة بعد</h3>
            <p className="text-xs text-slate-500">ستظهر هنا جميع طلباتك وحالاتها لحظة بلحظة.</p>
          </div>
        )
      )}

      {/* TAB 3: Cashback Calculator & Per-Provider Ledger */}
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
