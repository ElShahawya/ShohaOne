import React, { useMemo, useState } from 'react';
import { ModalPortal } from '../common/ModalPortal';
import {
  X,
  Calendar,
  Clock,
  CheckCircle2,
  MessageCircle,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Truck,
  Store,
  Stethoscope,
  FlaskConical,
  UtensilsCrossed,
  Car,
  Wrench,
  Pill,
  ShieldCheck,
  ArrowLeft
} from 'lucide-react';
import type { Listing } from '../../types';
import {
  useCommunityHub,
  type DoctorBooking,
  type PlatformOrder,
  type TransportRequest
} from '../../context/CommunityHubContext';
import { useDirectory } from '../../context/DirectoryContext';
import {
  resolveListingBookingProfile,
  getUpcomingBookingDates
} from '../../utils/bookingOrderEngine';
import { buildWhatsAppLink } from '../../utils/workspaceSpecialties';
import { navigateTo } from '../../utils/navigation';

interface QuickBookOrOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  listing: Listing;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface CustomOrderLine {
  id: string;
  name: string;
  quantity: number;
  price: number;
}

export const QuickBookOrOrderModal: React.FC<QuickBookOrOrderModalProps> = ({
  isOpen,
  onClose,
  listing,
  onShowToast
}) => {
  const { currentUser } = useDirectory();
  const {
    storeProducts,
    addToCart,
    createDirectOrder,
    createDoctorBooking,
    createTransportRequest
  } = useCommunityHub();

  const profile = useMemo(() => resolveListingBookingProfile(listing), [listing]);
  const upcomingDates = useMemo(() => getUpcomingBookingDates(7), []);
  const listingMenu = useMemo(
    () => storeProducts.filter(p => p.listingId === listing.id && p.stock > 0),
    [storeProducts, listing.id]
  );

  // Shared customer info
  const [customerName, setCustomerName] = useState(currentUser?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('قرية شها');
  const [notes, setNotes] = useState('');

  // Booking state (doctors, labs, teachers, lawyers, craftsmen, services)
  const [selectedDate, setSelectedDate] = useState(upcomingDates[0]?.iso || new Date().toISOString().slice(0, 10));
  const [selectedSlot, setSelectedSlot] = useState(profile.defaultTimeSlots?.[0] || 'مساءً (05:00 م – 08:00 م)');
  const [visitType, setVisitType] = useState(profile.visitTypes?.[0] || 'حجز موعد');
  const [serviceDetails, setServiceDetails] = useState('');

  // Order state (restaurants, stores, groceries, pharmacies)
  const [fulfillmentType, setFulfillmentType] = useState<'delivery' | 'pickup'>('delivery');
  const [menuQuantities, setMenuQuantities] = useState<Record<string, number>>({});
  const [customLines, setCustomLines] = useState<CustomOrderLine[]>([]);
  const [customItemInput, setCustomItemInput] = useState('');
  const [customQtyInput, setCustomQtyInput] = useState('1');

  // Transport state (drivers, transport, delivery)
  const [transportType, setTransportType] = useState<'ride' | 'delivery'>(
    listing.categoryId === 'delivery' ? 'delivery' : 'ride'
  );
  const [pickup, setPickup] = useState('قرية شها');
  const [destination, setDestination] = useState('المنصورة');
  const [preferredTime, setPreferredTime] = useState('الآن');

  // Confirmation Ticket state
  const [confirmedBooking, setConfirmedBooking] = useState<DoctorBooking | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<PlatformOrder | null>(null);
  const [confirmedTransport, setConfirmedTransport] = useState<TransportRequest | null>(null);

  if (!isOpen) return null;

  const isOrderMode =
    profile.mode === 'food_order' || profile.mode === 'store_order' || profile.mode === 'pharmacy_order';
  const isTransportMode = profile.mode === 'transport_request';
  const isBookingMode = !isOrderMode && !isTransportMode;

  const ModeIcon =
    profile.mode === 'doctor_appointment'
      ? Stethoscope
      : profile.mode === 'lab_booking'
        ? FlaskConical
        : profile.mode === 'food_order'
          ? UtensilsCrossed
          : profile.mode === 'pharmacy_order'
            ? Pill
            : profile.mode === 'store_order'
              ? ShoppingBag
              : profile.mode === 'transport_request'
                ? Car
                : Wrench;

  const selectedMenuItems = listingMenu
    .filter(p => (menuQuantities[p.id] || 0) > 0)
    .map(p => ({
      productId: p.id,
      name: p.name,
      price: p.price,
      quantity: menuQuantities[p.id],
      cashbackPercent: p.cashbackPercent
    }));

  const combinedOrderItems = [
    ...selectedMenuItems,
    ...customLines.map(c => ({
      productId: c.id,
      name: c.name,
      price: c.price,
      quantity: c.quantity
    }))
  ];

  const orderSubtotal = combinedOrderItems.reduce((sum, it) => sum + it.price * it.quantity, 0);

  const addCustomLine = () => {
    const clean = customItemInput.trim();
    if (!clean) return;
    const qty = Math.max(1, Math.round(Number(customQtyInput) || 1));
    setCustomLines(prev => [
      ...prev,
      { id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, name: clean, quantity: qty, price: 0 }
    ]);
    setCustomItemInput('');
    setCustomQtyInput('1');
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      onShowToast?.('يرجى إدخال الاسم ورقم الهاتف لتأكيد الحجز.', 'error');
      return;
    }
    const needsServiceText = profile.mode !== 'doctor_appointment';
    if (needsServiceText && !serviceDetails.trim()) {
      onShowToast?.('يرجى توضيح تفاصيل الخدمة أو التحليل المطلوب.', 'error');
      return;
    }
    const created = createDoctorBooking({
      doctorListingId: listing.id,
      doctorName: listing.name,
      doctorOwnerId: listing.ownerUserId || undefined,
      bookingCategory: profile.bookingCategory || 'service',
      visitType,
      serviceDetails: serviceDetails.trim() || undefined,
      address: address.trim() || undefined,
      patientName: customerName.trim(),
      patientPhone: customerPhone.trim(),
      date: selectedDate,
      timeSlot: selectedSlot,
      notes: notes.trim() || undefined
    });
    setConfirmedBooking(created);
    onShowToast?.(`تم تسجيل حجزك بنجاح لدى ${listing.name} — دور #${created.queueNumber}`, 'success');
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      onShowToast?.('يرجى إدخال الاسم ورقم الهاتف لإرسال الطلب.', 'error');
      return;
    }
    if (fulfillmentType === 'delivery' && !address.trim()) {
      onShowToast?.('يرجى كتابة عنوان التوصيل داخل شها.', 'error');
      return;
    }

    // Also include whatever user typed in customItemInput if they forgot to press "+"
    const finalItems = [...combinedOrderItems];
    if (customItemInput.trim()) {
      finalItems.push({
        productId: `custom_${Date.now()}`,
        name: customItemInput.trim(),
        price: 0,
        quantity: Math.max(1, Math.round(Number(customQtyInput) || 1))
      });
    }
    if (finalItems.length === 0) {
      onShowToast?.('اختر صنفاً من القائمة أو اكتب طلبك أولاً.', 'error');
      return;
    }

    const created = createDirectOrder({
      listingId: listing.id,
      listingName: listing.name,
      providerOwnerId: listing.ownerUserId || undefined,
      orderCategory: profile.orderCategory || 'shop',
      fulfillmentType,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      address: fulfillmentType === 'pickup' ? 'استلام مباشر من المكان' : address.trim(),
      notes: notes.trim() || undefined,
      items: finalItems
    });
    if (created) {
      setConfirmedOrder(created);
      onShowToast?.(`تم إرسال طلبك إلى ${listing.name} بنجاح!`, 'success');
    }
  };

  const handleAddMenuSelectionToCart = () => {
    if (selectedMenuItems.length === 0) {
      onShowToast?.('اختر صنفاً واحداً على الأقل من القائمة لإضافته للسلة.', 'info');
      return;
    }
    selectedMenuItems.forEach(item => {
      addToCart(
        {
          productId: item.productId,
          listingId: listing.id,
          listingName: listing.name,
          name: item.name,
          price: item.price,
          cashbackPercent: item.cashbackPercent
        },
        item.quantity
      );
    });
    onShowToast?.('تمت إضافة الأصناف إلى السلة الموحدة! يمكنك إضافة أصناف من محلات أخرى أو تأكيد الطلب.', 'success');
    onClose();
  };

  const handleSubmitTransport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerPhone.trim() || !pickup.trim() || !destination.trim()) {
      onShowToast?.('يرجى إدخال نقطة الانطلاق والوجهة ورقم الهاتف.', 'error');
      return;
    }
    const created = createTransportRequest({
      serviceType: transportType,
      driverListingId: listing.id,
      driverName: listing.name,
      requesterName: customerName.trim() || currentUser?.displayName || 'مستخدم شها ون',
      requesterPhone: customerPhone.trim(),
      pickup: pickup.trim(),
      destination: destination.trim(),
      preferredTime: preferredTime.trim() || 'الآن',
      notes: notes.trim() || undefined
    });
    setConfirmedTransport(created);
    onShowToast?.(`تم إرسال طلب ${transportType === 'ride' ? 'المشوار' : 'التوصيل'} بنجاح!`, 'success');
  };

  const providerPhone = listing.whatsapp || listing.phone;
  const confirmationWhatsappUrl = useMemo(() => {
    if (confirmedBooking) {
      const msg = [
        `السلام عليكم، حجز جديد عبر منصة شها ون 🌿`,
        `الجهة: ${confirmedBooking.doctorName}`,
        `نوع الطلب: ${confirmedBooking.visitType || 'حجز موعد'}`,
        `الاسم: ${confirmedBooking.patientName} (${confirmedBooking.patientPhone})`,
        `التاريخ: ${confirmedBooking.date} — ${confirmedBooking.timeSlot}`,
        `رقم الدور المبدئي: #${confirmedBooking.queueNumber}`,
        confirmedBooking.serviceDetails ? `التفاصيل: ${confirmedBooking.serviceDetails}` : '',
        confirmedBooking.address ? `العنوان: ${confirmedBooking.address}` : '',
        confirmedBooking.notes ? `ملاحظات: ${confirmedBooking.notes}` : ''
      ]
        .filter(Boolean)
        .join('\n');
      return buildWhatsAppLink(providerPhone, msg);
    }
    if (confirmedOrder) {
      const msg = [
        `السلام عليكم، طلب جديد عبر منصة شها ون 🌿`,
        `المكان: ${confirmedOrder.listingName}`,
        `رقم الطلب: ${confirmedOrder.id.slice(0, 14)}`,
        `الاستلام: ${confirmedOrder.fulfillmentType === 'pickup' ? 'استلام من المكان' : `توصيل إلى: ${confirmedOrder.address}`}`,
        `العميل: ${confirmedOrder.customerName} (${confirmedOrder.customerPhone})`,
        `--- الطلبات ---`,
        ...confirmedOrder.items.map(
          it => `• ${it.name} × ${it.quantity}${it.price > 0 ? ` (${(it.price * it.quantity).toLocaleString()} ج.م)` : ''}`
        ),
        confirmedOrder.total > 0 ? `الإجمالي التقريبي: ${confirmedOrder.total.toLocaleString()} ج.م` : '',
        confirmedOrder.notes ? `ملاحظات: ${confirmedOrder.notes}` : ''
      ]
        .filter(Boolean)
        .join('\n');
      return buildWhatsAppLink(providerPhone, msg);
    }
    if (confirmedTransport) {
      const msg = [
        `السلام عليكم، طلب ${confirmedTransport.serviceType === 'ride' ? 'مشوار' : 'توصيل طلب'} عبر شها ون 🌿`,
        `العميل: ${confirmedTransport.requesterName} (${confirmedTransport.requesterPhone})`,
        `من: ${confirmedTransport.pickup}`,
        `إلى: ${confirmedTransport.destination}`,
        `الوقت: ${confirmedTransport.preferredTime}`,
        confirmedTransport.notes ? `ملاحظات: ${confirmedTransport.notes}` : ''
      ]
        .filter(Boolean)
        .join('\n');
      return buildWhatsAppLink(providerPhone, msg);
    }
    return null;
  }, [confirmedBooking, confirmedOrder, confirmedTransport, providerPhone]);

  const isConfirmed = Boolean(confirmedBooking || confirmedOrder || confirmedTransport);

  return (
    <ModalPortal isOpen={isOpen} onClose={onClose}>
    <div
      className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/75 backdrop-blur-md animate-fade-in"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={profile.modalTitleAr}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl bg-white dark:bg-slate-900 rounded-t-[2rem] sm:rounded-[2rem] border border-emerald-500/25 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-l from-[#062823] via-[#0c3a33] to-slate-950 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <ModeIcon className="w-5 h-5 text-amber-300" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-black truncate">{profile.modalTitleAr}</h2>
              <p className="text-[11px] text-emerald-200/90 truncate">{listing.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {isConfirmed ? (
            /* ── INSTANT CONFIRMATION TICKET ──────────────────────────── */
            <div className="text-center space-y-4 py-2">
              <div className="w-16 h-16 rounded-3xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-black text-slate-900 dark:text-white">
                  {confirmedBooking
                    ? 'تم تسجيل حجزك بنجاح!'
                    : confirmedOrder
                      ? 'تم إرسال طلبك بنجاح!'
                      : 'تم إرسال طلب التوصيل بنجاح!'}
                </h3>
                <p className="text-xs text-slate-500">
                  تم حفظ الطلب داخل حسابك ويمكنك متابعة حالته لحظة بلحظة من صفحة «طلباتي وحجوزاتي»
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-right space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-bold">مقدم الخدمة</span>
                  <span className="font-black text-slate-900 dark:text-white">{listing.name}</span>
                </div>
                {confirmedBooking && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-bold">رقم الدور المبدئي</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-700 text-white font-black">
                        دور #{confirmedBooking.queueNumber}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-bold">الموعد</span>
                      <span className="font-black">
                        {confirmedBooking.date} · {confirmedBooking.timeSlot}
                      </span>
                    </div>
                  </>
                )}
                {confirmedOrder && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-bold">عدد الأصناف</span>
                      <span className="font-black">
                        {confirmedOrder.items.reduce((s, i) => s + i.quantity, 0)} صنف
                      </span>
                    </div>
                    {confirmedOrder.total > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 font-bold">الإجمالي عند الاستلام</span>
                        <span className="font-black text-emerald-700 dark:text-emerald-400">
                          {confirmedOrder.total.toLocaleString()} ج.م
                        </span>
                      </div>
                    )}
                  </>
                )}
                {confirmedTransport && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 font-bold">المسار</span>
                    <span className="font-black">
                      {confirmedTransport.pickup} ← {confirmedTransport.destination}
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {confirmationWhatsappUrl && (
                  <a
                    href={confirmationWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-md"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>إرسال نسخة لواتساب {confirmedBooking ? 'الجهة' : 'المحل'}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    try {
                      sessionStorage.setItem(
                        'shaha_orders_initial_tab',
                        confirmedOrder ? 'orders' : 'bookings'
                      );
                    } catch {}
                    onClose();
                    navigateTo({ page: 'orders' });
                  }}
                  className="py-3 px-4 rounded-2xl bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>متابعة في طلباتي وحجوزاتي</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : isBookingMode ? (
            /* ── BOOKING FORM (DOCTORS / LABS / TEACHERS / LAWYERS / CRAFTSMEN) ── */
            <form onSubmit={handleSubmitBooking} className="space-y-4">
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center gap-2 text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{profile.subtitleAr}</span>
              </div>

              {/* Visit / Service Type Pills */}
              {profile.visitTypes && profile.visitTypes.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-slate-700 dark:text-slate-200">نوع الحجز / الخدمة</label>
                  <div className="flex flex-wrap gap-2">
                    {profile.visitTypes.map(vt => (
                      <button
                        key={vt}
                        type="button"
                        onClick={() => setVisitType(vt)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                          visitType === vt
                            ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        {vt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Upcoming 7-Day Date Strip */}
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600" /> اختر اليوم المناسب
                </label>
                <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
                  {upcomingDates.map(d => (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => setSelectedDate(d.iso)}
                      className={`px-3 py-2 rounded-2xl border text-center shrink-0 min-w-[74px] transition-all cursor-pointer ${
                        selectedDate === d.iso
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      <div className="text-[11px] font-black">{d.dayName}</div>
                      <div className={`text-[10px] mt-0.5 ${selectedDate === d.iso ? 'text-emerald-100' : 'text-slate-500'}`}>
                        {d.shortLabel}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Time Slot Pills */}
              {profile.defaultTimeSlots && (
                <div className="space-y-1.5">
                  <label className="text-xs font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-600" /> الفترة المفضلة
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {profile.defaultTimeSlots.map(slot => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`px-3 py-2 rounded-xl text-[11px] font-black border text-center transition-all cursor-pointer ${
                          selectedSlot === slot
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Customer Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  placeholder="الاسم بالكامل *"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
                />
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={e => setCustomerPhone(e.target.value)}
                  placeholder="رقم الهاتف / واتساب *"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Service / Test / Clinical Details */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500">
                  {profile.serviceInputLabelAr || 'تفاصيل الحجز'}
                </label>
                <input
                  required={profile.mode !== 'doctor_appointment'}
                  value={serviceDetails}
                  onChange={e => setServiceDetails(e.target.value)}
                  placeholder={profile.serviceInputPlaceholderAr}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500"
                />
              </div>

              {(visitType.includes('منزل') || profile.bookingCategory === 'craftsman') && (
                <input
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="العنوان داخل قرية شها..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                />
              )}

              <textarea
                rows={2}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="ملاحظات إضافية (اختياري)..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-emerald-500"
              />

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-l from-emerald-700 to-teal-600 hover:from-emerald-800 hover:to-teal-700 text-white text-xs sm:text-sm font-black shadow-lg cursor-pointer liquid-press"
              >
                تأكيد {profile.modalTitleAr}
              </button>
            </form>
          ) : isOrderMode ? (
            /* ── ORDER FORM (RESTAURANTS / SHOPS / GROCERIES / PHARMACIES) ── */
            <form onSubmit={handleSubmitOrder} className="space-y-4">
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center gap-2 text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>الدفع عند الاستلام مباشرة مع المكان — شها ون لا يفرض أي عمولات إضافية</span>
              </div>

              {/* Fulfillment Mode */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFulfillmentType('delivery')}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-black border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    fulfillmentType === 'delivery'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Truck className="w-4 h-4" /> توصيل للمنزل
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillmentType('pickup')}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-black border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    fulfillmentType === 'pickup'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Store className="w-4 h-4" /> استلام من المكان
                </button>
              </div>

              {/* Live Store / Restaurant Menu Items (when available) */}
              {listingMenu.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-800 dark:text-white">
                      القائمة المتاحة ({listingMenu.length})
                    </span>
                    {selectedMenuItems.length > 0 && (
                      <button
                        type="button"
                        onClick={handleAddMenuSelectionToCart}
                        className="text-[11px] font-black text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        + نقل المختار للسلة الموحدة
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pl-1">
                    {listingMenu.map(item => {
                      const qty = menuQuantities[item.id] || 0;
                      return (
                        <div
                          key={item.id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs transition-all ${
                            qty > 0
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-400/70'
                              : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/70 dark:border-slate-700/70'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-black text-slate-900 dark:text-white truncate">{item.name}</div>
                            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                              {item.price.toLocaleString()} ج.م
                              {item.cashbackPercent ? ` · كاش باك ${item.cashbackPercent}%` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {qty > 0 ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setMenuQuantities(prev => ({ ...prev, [item.id]: Math.max(0, qty - 1) }))
                                  }
                                  className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-6 text-center font-black tabular-nums">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => setMenuQuantities(prev => ({ ...prev, [item.id]: qty + 1 }))}
                                  className="w-7 h-7 rounded-lg bg-emerald-700 text-white flex items-center justify-center cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setMenuQuantities(prev => ({ ...prev, [item.id]: 1 }))}
                                className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black cursor-pointer"
                              >
                                + إضافة
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Direct Custom Items Builder (works for EVERY store/restaurant/pharmacy even without catalog!) */}
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-700 dark:text-slate-200">
                  {listingMenu.length > 0 ? 'أو أضف أصنافاً أخرى غير موجودة بالقائمة' : 'اكتب الأصناف المطلوبة'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    value={customItemInput}
                    onChange={e => setCustomItemInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomLine();
                      }
                    }}
                    placeholder={profile.serviceInputPlaceholderAr}
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="number"
                    min="1"
                    value={customQtyInput}
                    onChange={e => setCustomQtyInput(e.target.value)}
                    className="w-16 px-2 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black text-center"
                    aria-label="الكمية"
                  />
                  <button
                    type="button"
                    onClick={addCustomLine}
                    className="px-3 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> أضف
                  </button>
                </div>

                {customLines.length > 0 && (
                  <div className="space-y-1.5">
                    {customLines.map(line => (
                      <div
                        key={line.id}
                        className="px-3 py-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-bold">
                          {line.name} <strong className="text-emerald-700 dark:text-emerald-400">× {line.quantity}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setCustomLines(prev => prev.filter(c => c.id !== line.id))}
                          className="text-rose-500 p-1 cursor-pointer"
                          aria-label="حذف الصنف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Customer Delivery Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  placeholder="الاسم بالكامل *"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                />
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={e => setCustomerPhone(e.target.value)}
                  placeholder="رقم الهاتف / واتساب *"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>

              {fulfillmentType === 'delivery' && (
                <input
                  required
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="عنوان التوصيل بالتفصيل داخل شها *"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                />
              )}

              <textarea
                rows={2}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="ملاحظات إضافية (مثال: بدون شطة، التوصيل بعد العصر...)"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-l from-emerald-700 to-teal-600 hover:from-emerald-800 hover:to-teal-700 text-white text-xs sm:text-sm font-black shadow-lg cursor-pointer liquid-press"
              >
                إرسال الطلب الآن{orderSubtotal > 0 ? ` (${orderSubtotal.toLocaleString()} ج.م)` : ''}
              </button>
            </form>
          ) : (
            /* ── TRANSPORT / DELIVERY FORM ─────────────────────────────── */
            <form onSubmit={handleSubmitTransport} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTransportType('ride')}
                  className={`py-2.5 rounded-2xl text-xs font-black border cursor-pointer ${
                    transportType === 'ride'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  طلب مشوار / توصيلة
                </button>
                <button
                  type="button"
                  onClick={() => setTransportType('delivery')}
                  className={`py-2.5 rounded-2xl text-xs font-black border cursor-pointer ${
                    transportType === 'delivery'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  توصيل طلبات / أمانات
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  value={pickup}
                  onChange={e => setPickup(e.target.value)}
                  placeholder="نقطة الانطلاق *"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                />
                <input
                  required
                  value={destination}
                  onChange={e => setDestination(e.target.value)}
                  placeholder="الوجهة *"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {['الآن فوراً', 'خلال 30 دقيقة', 'بعد ساعة', 'موعد محدد اليوم'].map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPreferredTime(t)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${
                      preferredTime === t
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  placeholder="اسمك *"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                />
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={e => setCustomerPhone(e.target.value)}
                  placeholder="رقم الهاتف *"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>

              <textarea
                rows={2}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="ملاحظات (عدد الركاب، تفاصيل الطلب المطلوب توصيله...)"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-l from-emerald-700 to-teal-600 hover:from-emerald-800 hover:to-teal-700 text-white text-xs sm:text-sm font-black shadow-lg cursor-pointer liquid-press"
              >
                إرسال طلب {transportType === 'ride' ? 'المشوار' : 'التوصيل'} الآن
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
