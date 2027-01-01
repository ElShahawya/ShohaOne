import React, { useMemo, useState } from 'react';
import {
  Phone,
  Copy,
  Check,
  ExternalLink,
  Navigation,
  MessageSquare,
  Globe,
  PhoneCall
} from 'lucide-react';
import { Listing } from '../../types';
import {
  SocialPlatformIcon,
  collectListingSocialLinks,
  getSocialIconContainerClass
} from '../common/SocialPlatformIcon';
import {
  PROFILE_ACCENT_THEMES,
  resolveListingProfileConfig
} from '../../utils/profileCustomization';
import { navigateTo } from '../../utils/navigation';

interface ProfileContactSectionProps {
  listing: Listing;
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  recordListingCall: (id: string) => Promise<void>;
}

function cleanEgyptPhone(raw: string): string {
  let clean = raw.replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) {
    clean = '20' + clean.substring(1);
  } else if (!clean.startsWith('20')) {
    clean = '20' + clean;
  }
  return clean;
}

export const ProfileContactSection: React.FC<ProfileContactSectionProps> = ({
  listing,
  onShowToast,
  recordListingCall
}) => {
  const [copiedKey, setCopiedKey] = useState<'main' | 'secondary' | null>(null);

  const cfg = useMemo(() => resolveListingProfileConfig(listing), [listing]);
  const theme = PROFILE_ACCENT_THEMES[cfg.accentTone];
  const socialLinks = useMemo(() => collectListingSocialLinks(listing), [listing]);

  const showPhone = cfg.showPhone && Boolean(listing.phone?.trim());
  const whatsappNumber = (listing.whatsapp || listing.phone || '').trim();
  const showWhatsapp = cfg.showWhatsapp && Boolean(whatsappNumber);
  const showSecondaryPhone = cfg.showSecondaryPhone && Boolean(listing.secondaryPhone?.trim());
  const showEmail = cfg.showEmail && Boolean(listing.email?.trim());
  const showSocials = cfg.showSocialLinks && (socialLinks.length > 0 || showEmail);
  const showMaps = cfg.showMapDirections && listing.showMap !== false;
  const showInAppChat = Boolean(listing.ownerUserId);

  const whatsappUrl = showWhatsapp
    ? `https://wa.me/${cleanEgyptPhone(whatsappNumber)}?text=${encodeURIComponent(
        `السلام عليكم، تواصلت معك عبر صفحتك في شها ون (${listing.name}):`
      )}`
    : '';

  const hasCoords = typeof listing.latitude === 'number' && typeof listing.longitude === 'number';
  const directionsUrl = listing.googleMapsUrl
    ? listing.googleMapsUrl
    : hasCoords
      ? `https://www.google.com/maps/dir/?api=1&destination=${listing.latitude},${listing.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(listing.name + ' شها المنصورة')}`;

  const handleCall = (number: string) => {
    recordListingCall(listing.id);
    window.location.href = `tel:${number}`;
  };

  const handleCopy = (text: string, key: 'main' | 'secondary') => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    onShowToast(`تم نسخ الرقم (${text})`, 'success');
  };

  const hasAnyChannel = showPhone || showWhatsapp || showSecondaryPhone || showSocials || showMaps || showInAppChat;

  if (!hasAnyChannel) {
    return (
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2" dir="rtl">
        <PhoneCall className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
        <p className="text-sm font-black text-slate-700 dark:text-slate-200">
          قنوات التواصل غير معروضة حالياً
        </p>
        <p className="text-xs text-slate-500">
          قام صاحب الصفحة بإخفاء قنوات التواصل المباشر مؤقتاً.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4" dir="rtl">
      <div className="p-4 sm:p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/90 shadow-xs space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-2xl border flex items-center justify-center ${theme.softBadgeClass}`}>
              <PhoneCall className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                التواصل والروابط المباشرة
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                اختر وسيلة التواصل المناسبة لك بضغطة واحدة
              </p>
            </div>
          </div>
        </div>

        {/* STYLE 1: MINIMAL CIRCULAR ICON DOCK */}
        {cfg.contactStyle === 'minimal_icons' && (
          <div className="space-y-4">
            <div className="flex items-center justify-start sm:justify-center gap-3.5 sm:gap-5 flex-wrap py-1">
              {showPhone && (
                <button
                  type="button"
                  onClick={() => handleCall(listing.phone)}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer"
                >
                  <span className={`w-13 h-13 rounded-2xl border flex items-center justify-center transition-all group-hover:-translate-y-0.5 group-active:scale-90 shadow-xs ${getSocialIconContainerClass('phone')}`}>
                    <SocialPlatformIcon platform="phone" className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">اتصال</span>
                </button>
              )}

              {showWhatsapp && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 group cursor-pointer"
                >
                  <span className={`w-13 h-13 rounded-2xl border flex items-center justify-center transition-all group-hover:-translate-y-0.5 group-active:scale-90 shadow-xs ${getSocialIconContainerClass('whatsapp')}`}>
                    <SocialPlatformIcon platform="whatsapp" className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">واتساب</span>
                </a>
              )}

              {showInAppChat && (
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'chat' })}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer"
                >
                  <span className={`w-13 h-13 rounded-2xl border flex items-center justify-center transition-all group-hover:-translate-y-0.5 group-active:scale-90 shadow-xs ${getSocialIconContainerClass('chat')}`}>
                    <SocialPlatformIcon platform="chat" className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">محادثة</span>
                </button>
              )}

              {showMaps && (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 group cursor-pointer"
                >
                  <span className={`w-13 h-13 rounded-2xl border flex items-center justify-center transition-all group-hover:-translate-y-0.5 group-active:scale-90 shadow-xs ${getSocialIconContainerClass('maps')}`}>
                    <SocialPlatformIcon platform="maps" className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">الموقع</span>
                </a>
              )}

              {showEmail && (
                <a
                  href={`mailto:${listing.email}`}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer"
                >
                  <span className={`w-13 h-13 rounded-2xl border flex items-center justify-center transition-all group-hover:-translate-y-0.5 group-active:scale-90 shadow-xs ${getSocialIconContainerClass('email')}`}>
                    <SocialPlatformIcon platform="email" className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">البريد</span>
                </a>
              )}

              {cfg.showSocialLinks &&
                socialLinks.map((lnk, idx) => (
                  <a
                    key={idx}
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col items-center gap-1.5 group cursor-pointer"
                    title={lnk.title}
                  >
                    <span className={`w-13 h-13 rounded-2xl border flex items-center justify-center transition-all group-hover:-translate-y-0.5 group-active:scale-90 shadow-xs ${getSocialIconContainerClass(lnk.platform)}`}>
                      <SocialPlatformIcon platform={lnk.platform} className="w-5 h-5" />
                    </span>
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 max-w-[64px] truncate">
                      {lnk.title}
                    </span>
                  </a>
                ))}
            </div>

            {showPhone && (
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
                <span className="text-xs font-bold text-slate-500">الرقم الأساسي</span>
                <div className="flex items-center gap-2">
                  <span dir="ltr" className="font-mono font-black text-sm text-slate-900 dark:text-white">
                    {listing.phone}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(listing.phone, 'main')}
                    className="p-1.5 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-200 cursor-pointer"
                    title="نسخ الرقم"
                  >
                    {copiedKey === 'main' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STYLE 2: PILLS (DEFAULT LIQUID GLASS) */}
        {cfg.contactStyle === 'pills' && (
          <div className="space-y-4">
            {/* Primary Direct Channels */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {showPhone && (
                <div className="flex items-center justify-between gap-2 p-2.5 pr-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
                  <button
                    type="button"
                    onClick={() => handleCall(listing.phone)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-right cursor-pointer group"
                  >
                    <span className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-active:scale-90 ${getSocialIconContainerClass('phone')}`}>
                      <SocialPlatformIcon platform="phone" className="w-4.5 h-4.5" />
                    </span>
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">اتصال هاتفي</span>
                      <span dir="ltr" className="font-mono font-black text-sm text-slate-900 dark:text-white inline-block truncate">
                        {listing.phone}
                      </span>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(listing.phone, 'main')}
                      className="h-9 w-9 rounded-xl bg-white dark:bg-slate-700/80 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-200 hover:text-emerald-600 flex items-center justify-center cursor-pointer"
                      title="نسخ الرقم"
                      aria-label="نسخ الرقم"
                    >
                      {copiedKey === 'main' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCall(listing.phone)}
                      className={`h-9 px-3 rounded-xl font-black text-xs inline-flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 transition-all ${theme.primaryBtnClass}`}
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>اتصال</span>
                    </button>
                  </div>
                </div>
              )}

              {showWhatsapp && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 p-2.5 pr-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 hover:border-emerald-400 dark:hover:border-emerald-600 transition-all group cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${getSocialIconContainerClass('whatsapp')}`}>
                      <SocialPlatformIcon platform="whatsapp" className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 block">واتساب مباشر</span>
                      <span dir="ltr" className="font-mono font-black text-sm text-slate-900 dark:text-white inline-block truncate">
                        {whatsappNumber}
                      </span>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-[#25D366] text-white text-xs font-black shrink-0 shadow-xs">
                    مراسلة
                  </span>
                </a>
              )}
            </div>

            {/* Secondary actions row (Secondary phone, In-App Chat, Directions) */}
            {(showSecondaryPhone || showInAppChat || showMaps) && (
              <div className="flex flex-wrap items-center gap-2">
                {showSecondaryPhone && (
                  <div className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 text-xs">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-slate-500 font-bold">رقم إضافي:</span>
                    <button
                      type="button"
                      onClick={() => handleCall(listing.secondaryPhone!)}
                      dir="ltr"
                      className="font-mono font-black text-slate-900 dark:text-white hover:underline cursor-pointer"
                    >
                      {listing.secondaryPhone}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(listing.secondaryPhone!, 'secondary')}
                      className="text-slate-400 hover:text-emerald-600 cursor-pointer"
                      title="نسخ الرقم الإضافي"
                    >
                      {copiedKey === 'secondary' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}

                {showInAppChat && (
                  <button
                    type="button"
                    onClick={() => navigateTo({ page: 'chat' })}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200/80 dark:border-slate-700/70 text-xs font-black text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>محادثة داخل التطبيق</span>
                  </button>
                )}

                {showMaps && (
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-slate-200/80 dark:border-slate-700/70 text-xs font-black text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    <span>الاتجاهات على الخريطة</span>
                  </a>
                )}
              </div>
            )}

            {/* Clean Social & Web Pills with Crisp Brand SVGs */}
            {showSocials && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-500 dark:text-slate-400">
                  <Globe className="w-3.5 h-3.5" />
                  <span>الحسابات والروابط الرسمية</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {showEmail && (
                    <a
                      href={`mailto:${listing.email}?subject=${encodeURIComponent(`استفسار عبر شها ون - ${listing.name}`)}`}
                      className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200/80 dark:border-slate-700/70 text-xs font-bold text-slate-800 dark:text-slate-200 transition-all hover:-translate-y-0.5 cursor-pointer"
                    >
                      <span className={`w-7 h-7 rounded-xl border flex items-center justify-center ${getSocialIconContainerClass('email')}`}>
                        <SocialPlatformIcon platform="email" className="w-3.5 h-3.5" />
                      </span>
                      <span>البريد الإلكتروني</span>
                    </a>
                  )}

                  {socialLinks.map((lnk, idx) => (
                    <a
                      key={idx}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 text-xs font-bold text-slate-800 dark:text-slate-200 transition-all hover:-translate-y-0.5 hover:shadow-xs cursor-pointer"
                    >
                      <span className={`w-7 h-7 rounded-xl border flex items-center justify-center ${getSocialIconContainerClass(lnk.platform)}`}>
                        <SocialPlatformIcon platform={lnk.platform} className="w-3.5 h-3.5" />
                      </span>
                      <span>{lnk.title}</span>
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STYLE 3: STRUCTURED GRID CARDS */}
        {cfg.contactStyle === 'grid' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {showPhone && (
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-9 h-9 rounded-xl border flex items-center justify-center ${getSocialIconContainerClass('phone')}`}>
                        <SocialPlatformIcon platform="phone" className="w-4 h-4" />
                      </span>
                      <span className="text-xs font-black text-slate-700 dark:text-slate-200">الهاتف الأساسي</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(listing.phone, 'main')}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-500 cursor-pointer"
                      title="نسخ الرقم"
                    >
                      {copiedKey === 'main' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <p dir="ltr" className="text-lg font-mono font-black text-slate-900 dark:text-white text-right">
                    {listing.phone}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCall(listing.phone)}
                    className={`w-full py-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer active:scale-95 transition-all ${theme.primaryBtnClass}`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>اتصال مباشر</span>
                  </button>
                </div>
              )}

              {showWhatsapp && (
                <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-9 h-9 rounded-xl border flex items-center justify-center ${getSocialIconContainerClass('whatsapp')}`}>
                        <SocialPlatformIcon platform="whatsapp" className="w-4.5 h-4.5" />
                      </span>
                      <span className="text-xs font-black text-emerald-900 dark:text-emerald-200">واتساب</span>
                    </div>
                  </div>
                  <p dir="ltr" className="text-lg font-mono font-black text-slate-900 dark:text-white text-right">
                    {whatsappNumber}
                  </p>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer active:scale-95 transition-all"
                  >
                    <SocialPlatformIcon platform="whatsapp" className="w-4 h-4" />
                    <span>فتح محادثة واتساب</span>
                  </a>
                </div>
              )}
            </div>

            {showSecondaryPhone && (
              <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
                <div className="flex items-center gap-2.5">
                  <span className={`w-8 h-8 rounded-xl border flex items-center justify-center ${getSocialIconContainerClass('phone')}`}>
                    <Phone className="w-3.5 h-3.5" />
                  </span>
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 block">رقم إضافي</span>
                    <span dir="ltr" className="font-mono font-black text-xs text-slate-900 dark:text-white inline-block">
                      {listing.secondaryPhone}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(listing.secondaryPhone!, 'secondary')}
                    className="p-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-500 cursor-pointer"
                  >
                    {copiedKey === 'secondary' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCall(listing.secondaryPhone!)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
                  >
                    اتصال
                  </button>
                </div>
              </div>
            )}

            {showSocials && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                {showEmail && (
                  <a
                    href={`mailto:${listing.email}`}
                    className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50/70 dark:hover:bg-amber-950/30 border border-slate-200/80 dark:border-slate-700/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${getSocialIconContainerClass('email')}`}>
                        <SocialPlatformIcon platform="email" className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs font-black text-slate-900 dark:text-white block">البريد الإلكتروني</span>
                        <span className="text-[10px] text-slate-400 block truncate">{listing.email}</span>
                      </div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </a>
                )}

                {socialLinks.map((lnk, idx) => (
                  <a
                    key={idx}
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${getSocialIconContainerClass(lnk.platform)}`}>
                        <SocialPlatformIcon platform={lnk.platform} className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs font-black text-slate-900 dark:text-white block truncate">{lnk.title}</span>
                        <span dir="ltr" className="text-[10px] text-slate-400 block truncate text-right">
                          {lnk.displayUrl}
                        </span>
                      </div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
