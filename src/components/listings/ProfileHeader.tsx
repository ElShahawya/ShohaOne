import React, { useMemo } from 'react';
import {
  Sparkles,
  Truck,
  Star,
  Eye,
  PhoneCall,
  Share2,
  Maximize2,
  UserCheck,
  Store,
  Building2,
  Building,
  Briefcase,
  MapPin,
  Clock,
  Heart,
  SlidersHorizontal,
  QrCode,
  Flag,
  Megaphone,
  CheckCircle2
} from 'lucide-react';
import { Listing, Category, ListingEntityType } from '../../types';
import { CategoryIconBadge } from '../common/CategoryIcon';
import { VerificationBadgesList } from '../common/VerificationBadgesList';
import { IconicVerifiedBadge } from '../common/IconicVerifiedBadge';
import {
  PROFILE_ACCENT_THEMES,
  resolveListingProfileConfig
} from '../../utils/profileCustomization';

interface ProfileHeaderProps {
  listing: Listing;
  category?: Category;
  entityType: ListingEntityType;
  isFavorited: boolean;
  onToggleFavorite: () => void;
  onOpenLightbox: (index: number) => void;
  onOpenReport: () => void;
  onOpenQr?: () => void;
  onShare?: () => void;
  canEdit?: boolean;
  onOpenEditModal?: () => void;
}

function getMonogramInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ش';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return (parts[0][0] + ' ' + parts[1][0]).toUpperCase();
}

const ENTITY_CONFIG: Record<
  ListingEntityType,
  { label: string; icon: React.ElementType }
> = {
  person: { label: 'ملف شخصي ومهني', icon: UserCheck },
  shop: { label: 'محل ونشاط تجاري', icon: Store },
  company: { label: 'شركة ومؤسسة', icon: Building },
  place: { label: 'مكان ومرفق عام', icon: Building2 },
  service: { label: 'خدمة وحرفة', icon: Briefcase }
};

function resolveAvailabilityPill(listing: Listing): { label: string; dotClass: string; badgeClass: string } | null {
  if (listing.availabilityStatus === 'closed' || listing.isOpenNow === false) {
    return {
      label: 'مغلق حالياً',
      dotClass: 'bg-rose-500',
      badgeClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/60'
    };
  }
  if (listing.availabilityStatus === 'out_of_hours') {
    return {
      label: 'خارج أوقات العمل',
      dotClass: 'bg-amber-500',
      badgeClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60'
    };
  }
  if (listing.availabilityStatus === 'accepting_requests') {
    return {
      label: 'يستقبل الطلبات',
      dotClass: 'bg-emerald-500 animate-pulse',
      badgeClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60'
    };
  }
  if (listing.availabilityStatus === 'open_now' || listing.isOpenNow === true) {
    return {
      label: 'مفتوح الآن',
      dotClass: 'bg-emerald-500 animate-pulse',
      badgeClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60'
    };
  }
  return null;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  listing,
  category,
  entityType,
  isFavorited,
  onToggleFavorite,
  onOpenLightbox,
  onOpenReport,
  onOpenQr,
  onShare,
  canEdit = false,
  onOpenEditModal
}) => {
  const cfg = useMemo(() => resolveListingProfileConfig(listing), [listing]);
  const theme = PROFILE_ACCENT_THEMES[cfg.accentTone];
  const entityMeta = ENTITY_CONFIG[entityType] || ENTITY_CONFIG.service;
  const EntityIcon = entityMeta.icon;
  const availabilityPill = resolveAvailabilityPill(listing);

  const isCompact = cfg.layoutStyle === 'compact_native';
  const isMinimal = cfg.layoutStyle === 'minimal_clean';
  const isShowcase = cfg.layoutStyle === 'showcase_pro';

  const coverHeightClass =
    cfg.coverHeight === 'compact'
      ? 'h-24 sm:h-32'
      : cfg.coverHeight === 'hero' || isShowcase
        ? 'h-44 sm:h-60'
        : 'h-32 sm:h-44';

  const avatarSizeClass = isCompact
    ? 'w-20 h-20 sm:w-24 sm:h-24'
    : 'w-24 h-24 sm:w-32 sm:h-32';

  const avatarShapeClass = entityType === 'person' ? 'rounded-full' : 'rounded-3xl';

  return (
    <div
      className={`relative rounded-3xl overflow-hidden transition-all ${
        isMinimal
          ? 'bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs'
          : 'bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800/90 shadow-lg shadow-slate-900/5'
      }`}
      dir="rtl"
    >
      {/* 1. Cover Banner (hidden in minimal_clean unless a real cover image was uploaded) */}
      {(!isMinimal || Boolean(listing.coverImageUrl)) && (
        <div className={`relative w-full ${coverHeightClass} overflow-hidden bg-slate-950`}>
          {listing.coverImageUrl ? (
            <>
              <img
                src={listing.coverImageUrl}
                alt={`غلاف ${listing.name}`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
            </>
          ) : (
            <div className={`w-full h-full bg-gradient-to-br ${theme.coverGradient} relative overflow-hidden`}>
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 82% 22%, rgba(251,191,36,0.45), transparent 45%), radial-gradient(circle at 15% 85%, rgba(16,185,129,0.4), transparent 50%)'
                }}
              />
              <div className="absolute inset-0 opacity-[0.07] bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
            </div>
          )}

          {/* Top Floating Utility Cluster (clean, single row, never duplicated) */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
            {/* Right side: Favorite */}
            <button
              type="button"
              onClick={onToggleFavorite}
              className={`h-10 w-10 rounded-2xl backdrop-blur-md transition-all cursor-pointer flex items-center justify-center active:scale-90 shadow-md ${
                isFavorited
                  ? 'bg-rose-500 text-white shadow-rose-500/30'
                  : 'bg-black/35 hover:bg-black/55 text-white border border-white/20'
              }`}
              title={isFavorited ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
              aria-label={isFavorited ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
            >
              <Heart className={`w-4 h-4 ${isFavorited ? 'fill-current' : ''}`} />
            </button>

            {/* Left side: QR, Share, Report, and Owner Customize */}
            <div className="flex items-center gap-1.5">
              {onOpenQr && (
                <button
                  type="button"
                  onClick={onOpenQr}
                  className="h-10 w-10 rounded-2xl bg-black/35 hover:bg-black/55 text-white backdrop-blur-md border border-white/20 flex items-center justify-center transition-all active:scale-90 cursor-pointer shadow-md"
                  title="بطاقة QR"
                  aria-label="بطاقة QR"
                >
                  <QrCode className="w-4 h-4" />
                </button>
              )}
              {onShare && (
                <button
                  type="button"
                  onClick={onShare}
                  className="h-10 w-10 rounded-2xl bg-black/35 hover:bg-black/55 text-white backdrop-blur-md border border-white/20 flex items-center justify-center transition-all active:scale-90 cursor-pointer shadow-md"
                  title="مشاركة الصفحة"
                  aria-label="مشاركة الصفحة"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onOpenReport}
                className="h-10 w-10 rounded-2xl bg-black/35 hover:bg-black/55 text-white/90 hover:text-amber-300 backdrop-blur-md border border-white/20 flex items-center justify-center transition-all active:scale-90 cursor-pointer shadow-md"
                title="إبلاغ عن بيانات غير دقيقة"
                aria-label="إبلاغ عن بيانات غير دقيقة"
              >
                <Flag className="w-4 h-4" />
              </button>
              {canEdit && onOpenEditModal && (
                <button
                  type="button"
                  onClick={onOpenEditModal}
                  className="h-10 px-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 shadow-lg transition-all active:scale-95 cursor-pointer"
                  title="تخصيص وتعديل الصفحة"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">تخصيص الصفحة</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Main Identity Area */}
      <div className={`px-4 sm:px-7 ${isCompact ? 'pb-4' : 'pb-6'} ${isMinimal && !listing.coverImageUrl ? 'pt-5' : 'pt-0'} relative`}>
        <div
          className={`flex flex-col sm:flex-row items-start sm:items-end justify-between gap-3.5 ${
            !isMinimal || listing.coverImageUrl ? (isCompact ? '-mt-10 sm:-mt-12 mb-3' : '-mt-12 sm:-mt-16 mb-4') : 'mb-4'
          }`}
        >
          {/* Avatar + Entity Pill */}
          <div className="flex items-end gap-3.5">
            <div className="relative shrink-0">
              {listing.imageUrl ? (
                <button
                  type="button"
                  onClick={() => onOpenLightbox(0)}
                  className={`relative overflow-hidden border-4 border-white dark:border-slate-900 shadow-xl bg-white dark:bg-slate-800 group cursor-pointer active:scale-95 transition-all ${avatarSizeClass} ${avatarShapeClass}`}
                  title="اضغط لتكبير الصورة"
                >
                  <img
                    src={listing.imageUrl}
                    alt={listing.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                    <Maximize2 className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </button>
              ) : (
                <div
                  className={`flex items-center justify-center font-black text-white shadow-xl border-4 border-white dark:border-slate-900 select-none bg-gradient-to-br ${theme.coverGradient} text-2xl sm:text-3xl ${avatarSizeClass} ${avatarShapeClass}`}
                >
                  <span>{getMonogramInitials(listing.name)}</span>
                </div>
              )}

              <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-xl bg-white dark:bg-slate-900 border-2 border-white dark:border-slate-900 shadow-md flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                <EntityIcon className="w-4 h-4" />
              </div>
            </div>

            {/* Minimal mode utility actions when no cover */}
            {isMinimal && !listing.coverImageUrl && (
              <div className="flex items-center gap-1.5 pb-1">
                <button
                  type="button"
                  onClick={onToggleFavorite}
                  className={`h-9 w-9 rounded-xl border flex items-center justify-center cursor-pointer ${
                    isFavorited
                      ? 'bg-rose-500 border-rose-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                  title={isFavorited ? 'في المفضلة' : 'حفظ في المفضلة'}
                >
                  <Heart className={`w-4 h-4 ${isFavorited ? 'fill-current' : ''}`} />
                </button>
                {onOpenQr && (
                  <button
                    type="button"
                    onClick={onOpenQr}
                    className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                    title="كود QR"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>
                )}
                {canEdit && onOpenEditModal && (
                  <button
                    type="button"
                    onClick={onOpenEditModal}
                    className="h-9 px-3 rounded-xl bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>تخصيص</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Metrics Row (respects owner showMetrics setting) */}
          {cfg.showMetrics && (
            <div className="flex items-center gap-2 flex-wrap">
              {typeof listing.ratingsCount === 'number' && listing.ratingsCount > 0 && typeof listing.rating === 'number' && (
                <div className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 text-xs font-black tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>{listing.rating.toFixed(1)}</span>
                  <span className="text-[10px] text-amber-700/70 dark:text-amber-400/80 font-bold">
                    ({listing.ratingsCount})
                  </span>
                </div>
              )}

              <div className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-slate-600 dark:text-slate-300 text-xs font-bold tabular-nums">
                <Eye className="w-3.5 h-3.5 text-slate-400" />
                <span>{listing.viewsCount || 0}</span>
              </div>

              <div className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-slate-600 dark:text-slate-300 text-xs font-bold tabular-nums">
                <PhoneCall className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{listing.callsCount || 0}</span>
              </div>
            </div>
          )}
        </div>

        {/* 3. Name, Specialty & Status Pills */}
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {category && (
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-xl border ${theme.softBadgeClass}`}>
                <CategoryIconBadge category={category} size="sm" />
                <span>{category.nameAr}</span>
              </span>
            )}

            {listing.subcategoryId && (
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {listing.subcategoryId}
              </span>
            )}

            {availabilityPill && (
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-black px-2.5 py-1 rounded-xl border ${availabilityPill.badgeClass}`}>
                <span className={`w-2 h-2 rounded-full ${availabilityPill.dotClass}`} />
                <span>{availabilityPill.label}</span>
              </span>
            )}

            {listing.isFeatured && (
              <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                <Sparkles className="w-3 h-3" />
                <span>مميز</span>
              </span>
            )}

            {listing.deliveryAvailable && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/60">
                <Truck className="w-3 h-3" />
                <span>توصيل متاح</span>
              </span>
            )}
          </div>

          <div className="space-y-1">
            <h1 className="font-display text-xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 flex-wrap">
              <span>{listing.name}</span>
              <IconicVerifiedBadge listing={listing} size="md" />
            </h1>

            {listing.titleOrSpecialty && (
              <p className="text-sm sm:text-base text-emerald-700 dark:text-emerald-400 font-bold">
                {listing.titleOrSpecialty}
              </p>
            )}
          </div>

          {/* Official Admin Verification Badges */}
          <VerificationBadgesList
            badgeIds={listing.verificationBadges}
            isLegacyVerified={listing.isVerified}
            history={listing.verificationHistory}
            size="md"
            showLabel={true}
          />

          {/* Owner Pinned Welcome Banner */}
          {cfg.welcomeBanner && (
            <div className={`p-3 rounded-2xl border flex items-start gap-2.5 text-xs font-bold ${theme.softBadgeClass}`}>
              <Megaphone className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{cfg.welcomeBanner}</p>
            </div>
          )}

          {/* Owner Custom Highlights (clearly distinct from official Admin verification badges) */}
          {cfg.highlights.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {cfg.highlights.map((hl, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 text-[11px] font-bold text-slate-700 dark:text-slate-200"
                >
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{hl}</span>
                </span>
              ))}
            </div>
          )}

          {/* Compact Address & Working Hours Strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-1">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-semibold">{listing.address || 'شها، مركز المنصورة'}</span>
            </div>
            {listing.workingHours && (
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="font-semibold">{listing.workingHours}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
