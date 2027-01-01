import React, { useMemo } from 'react';
import {
  Stethoscope,
  FlaskConical,
  UtensilsCrossed,
  ShoppingBag,
  Pill,
  Car,
  Wrench,
  Plus,
  CalendarCheck2,
  ShieldCheck,
  Sparkles,
  ArrowLeft
} from 'lucide-react';
import type { Listing } from '../../types';
import { useCommunityHub } from '../../context/CommunityHubContext';
import { resolveListingBookingProfile } from '../../utils/bookingOrderEngine';
import { navigateTo } from '../../utils/navigation';

interface ProfileActionCardProps {
  listing: Listing;
  onOpenBookOrOrder: () => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ProfileActionCard: React.FC<ProfileActionCardProps> = ({
  listing,
  onOpenBookOrOrder,
  onShowToast
}) => {
  const { storeProducts, addToCart, orders, doctorBookings, transportRequests } = useCommunityHub();
  const profile = useMemo(() => resolveListingBookingProfile(listing), [listing]);

  const listingMenu = useMemo(
    () => storeProducts.filter(p => p.listingId === listing.id && p.stock > 0),
    [storeProducts, listing.id]
  );

  const myActiveCount = useMemo(() => {
    const activeOrders = orders.filter(
      o => o.listingId === listing.id && !['completed', 'cancelled'].includes(o.status)
    ).length;
    const activeBookings = doctorBookings.filter(
      b => b.doctorListingId === listing.id && !['completed', 'cancelled'].includes(b.status)
    ).length;
    const activeTrips = transportRequests.filter(
      t => t.driverListingId === listing.id && !['arrived', 'cancelled'].includes(t.status)
    ).length;
    return activeOrders + activeBookings + activeTrips;
  }, [orders, doctorBookings, transportRequests, listing.id]);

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

  return (
    <div
      className="relative overflow-hidden rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#062823] via-[#0b3b33] to-slate-950 text-white border border-emerald-500/30 shadow-xl space-y-4"
      dir="rtl"
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 85% 15%, rgba(251, 191, 36, 0.2) 0%, transparent 45%), radial-gradient(circle at 12% 90%, rgba(16, 185, 129, 0.22) 0%, transparent 48%)'
        }}
      />

      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
            <ModeIcon className="w-5 h-5 text-amber-300" />
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-sm sm:text-base font-black text-white">
                {profile.modalTitleAr}
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/35 text-[10px] font-black text-amber-200">
                <Sparkles className="w-3 h-3" /> بدون عمولات
              </span>
            </div>
            <p className="text-[11.5px] text-emerald-100/85 leading-relaxed">
              {profile.subtitleAr}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={onOpenBookOrOrder}
            className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer liquid-press transition-all"
          >
            <CalendarCheck2 className="w-4 h-4" />
            <span>{profile.primaryCtaAr}</span>
          </button>

          {myActiveCount > 0 && (
            <button
              type="button"
              onClick={() => navigateTo({ page: 'orders' })}
              className="w-full sm:w-auto px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-emerald-100 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>لديك {myActiveCount} نشط</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Live Menu / Store Catalog Preview right on the Profile Page */}
      {profile.supportsMenuCatalog && listingMenu.length > 0 && (
        <div className="relative z-10 pt-3 border-t border-white/10 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-black text-emerald-200">
              أصناف متوفرة للطلب المباشر ({listingMenu.length})
            </span>
            <button
              type="button"
              onClick={onOpenBookOrOrder}
              className="text-[11px] font-bold text-amber-300 hover:underline cursor-pointer"
            >
              عرض القائمة والطلب السريع ←
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {listingMenu.slice(0, 4).map(prod => (
              <div
                key={prod.id}
                className="p-2.5 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-black text-white truncate">{prod.name}</div>
                  <div className="text-[11px] text-amber-300 font-bold">
                    {prod.price.toLocaleString()} ج.م
                    {prod.cashbackPercent ? ` · كاش باك ${prod.cashbackPercent}%` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    addToCart({
                      productId: prod.id,
                      listingId: listing.id,
                      listingName: listing.name,
                      name: prod.name,
                      price: prod.price,
                      cashbackPercent: prod.cashbackPercent
                    });
                    onShowToast?.(`تمت إضافة "${prod.name}" إلى السلة!`, 'success');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> للسلة
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="relative z-10 flex items-center gap-1.5 text-[10.5px] text-emerald-200/75">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>تواصل مباشر ومتابعة حالة الطلب/الحجز من داخل التطبيق — بدون دفع إلكتروني أو رسوم خفية</span>
      </div>
    </div>
  );
};
