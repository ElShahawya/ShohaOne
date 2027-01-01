import React, { useMemo } from 'react';
import {
  Phone,
  Navigation,
  Heart,
  QrCode,
  CalendarCheck2,
  MessageSquare
} from 'lucide-react';
import { Listing } from '../../types';
import { resolveListingBookingProfile } from '../../utils/bookingOrderEngine';
import { SocialPlatformIcon } from '../common/SocialPlatformIcon';
import {
  PROFILE_ACCENT_THEMES,
  resolveListingBookingEligibility,
  resolveListingProfileConfig
} from '../../utils/profileCustomization';
import { navigateTo } from '../../utils/navigation';

interface ProfileMobileBarProps {
  listing: Listing;
  isFavorited: boolean;
  onToggleFavorite: () => void;
  onOpenQr: () => void;
  onShare: () => void;
  onOpenBookOrOrder?: () => void;
  recordListingCall: (id: string) => Promise<void>;
}

export const ProfileMobileBar: React.FC<ProfileMobileBarProps> = ({
  listing,
  isFavorited,
  onToggleFavorite,
  onOpenQr,
  onOpenBookOrOrder,
  recordListingCall
}) => {
  const cfg = useMemo(() => resolveListingProfileConfig(listing), [listing]);
  const eligibility = useMemo(() => resolveListingBookingEligibility(listing), [listing]);
  const theme = PROFILE_ACCENT_THEMES[cfg.accentTone];
  const bookingProfile = useMemo(() => resolveListingBookingProfile(listing), [listing]);

  const cleanPhone = (raw: string) => {
    let clean = raw.replace(/[^0-9]/g, '');
    if (clean.startsWith('0')) {
      clean = '20' + clean.substring(1);
    } else if (!clean.startsWith('20')) {
      clean = '20' + clean;
    }
    return clean;
  };

  const handleCall = () => {
    if (!listing.phone) return;
    recordListingCall(listing.id);
    window.location.href = `tel:${listing.phone}`;
  };

  const showPhone = cfg.showPhone && Boolean(listing.phone?.trim());
  const whatsappNumber = (listing.whatsapp || listing.phone || '').trim();
  const showWhatsapp = cfg.showWhatsapp && Boolean(whatsappNumber);
  const showBooking = eligibility.canVisitorsBook && Boolean(onOpenBookOrOrder);
  const showMaps = cfg.showMapDirections && listing.showMap !== false;
  const showChat = Boolean(listing.ownerUserId) && cfg.primaryAction === 'chat';

  const whatsappUrl = showWhatsapp
    ? `https://wa.me/${cleanPhone(whatsappNumber)}?text=${encodeURIComponent(
        `السلام عليكم، تواصلت معك عبر صفحتك في شها ون (${listing.name}):`
      )}`
    : '';

  const hasCoords = typeof listing.latitude === 'number' && typeof listing.longitude === 'number';
  const directionsUrl = listing.googleMapsUrl
    ? listing.googleMapsUrl
    : hasCoords
      ? `https://www.google.com/maps/dir/?api=1&destination=${listing.latitude},${listing.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(listing.name + ' شها المنصورة')}`;

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 sm:hidden bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800/90 px-2.5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-2xl"
      dir="rtl"
    >
      <div className="flex items-center gap-1.5 max-w-md mx-auto">
        {/* Primary CTA: Booking/Order (ONLY when approved & enabled!) */}
        {showBooking && (
          <button
            type="button"
            onClick={onOpenBookOrOrder}
            className={`flex-[1.35] py-3 px-2.5 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 shadow-md transition-transform active:scale-95 cursor-pointer min-h-[44px] ${theme.primaryBtnClass}`}
          >
            <CalendarCheck2 className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="truncate">{bookingProfile.shortCtaAr}</span>
          </button>
        )}

        {/* In-App Chat primary fallback when owner chooses chat */}
        {!showBooking && showChat && (
          <button
            type="button"
            onClick={() => navigateTo({ page: 'chat' })}
            className={`flex-[1.2] py-3 px-2.5 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 shadow-md transition-transform active:scale-95 cursor-pointer min-h-[44px] ${theme.primaryBtnClass}`}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span>محادثة</span>
          </button>
        )}

        {/* Phone Call Button */}
        {showPhone && (
          <button
            type="button"
            onClick={handleCall}
            className={`flex-1 py-3 px-2.5 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 shadow-sm transition-transform active:scale-95 cursor-pointer min-h-[44px] ${
              showBooking || showChat
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
                : theme.primaryBtnClass
            }`}
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span>اتصال</span>
          </button>
        )}

        {/* WhatsApp Button with crisp brand SVG */}
        {showWhatsapp && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`py-3 rounded-2xl bg-[#25D366] active:bg-[#1ebe5d] text-white shadow-sm transition-transform active:scale-95 cursor-pointer min-h-[44px] flex items-center justify-center gap-1.5 ${
              !showBooking && !showChat ? 'flex-1 px-3 font-black text-xs' : 'min-w-[44px] px-3'
            }`}
            title="واتساب"
            aria-label="واتساب"
          >
            <SocialPlatformIcon platform="whatsapp" className="w-4.5 h-4.5 shrink-0" />
            {!showBooking && !showChat && <span>واتساب</span>}
          </a>
        )}

        {/* Directions / Map */}
        {showMaps && (
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-teal-700 dark:text-teal-400 active:scale-95 transition-transform cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
            title="الاتجاهات عبر الخريطة"
            aria-label="الاتجاهات عبر الخريطة"
          >
            <Navigation className="w-4 h-4" />
          </a>
        )}

        {/* QR Code */}
        <button
          type="button"
          onClick={onOpenQr}
          className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 active:scale-95 transition-transform cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
          title="كود QR"
          aria-label="كود QR"
        >
          <QrCode className="w-4 h-4" />
        </button>

        {/* Favorite */}
        <button
          type="button"
          onClick={onToggleFavorite}
          className={`p-3 rounded-2xl transition-transform active:scale-95 cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center ${
            isFavorited
              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-500'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
          }`}
          title={isFavorited ? 'في المفضلة' : 'حفظ في المفضلة'}
          aria-label={isFavorited ? 'في المفضلة' : 'حفظ في المفضلة'}
        >
          <Heart className={`w-4 h-4 ${isFavorited ? 'fill-current text-rose-500' : 'text-slate-400'}`} />
        </button>
      </div>
    </div>
  );
};
