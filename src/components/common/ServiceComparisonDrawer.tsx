import React, { useMemo } from 'react';
import {
  X,
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  Star,
  CheckCircle2,
  Trash2,
  Scale,
  Truck,
  Crown,
  Sparkles
} from 'lucide-react';
import { Listing } from '../../types';
import { getAvailabilityStatus } from '../../utils/availability';
import { IconicVerifiedBadge } from './IconicVerifiedBadge';

interface ServiceComparisonDrawerProps {
  items: Listing[];
  isOpen: boolean;
  onClose: () => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onSelectListing: (listing: Listing) => void;
}

export const ServiceComparisonDrawer: React.FC<ServiceComparisonDrawerProps> = ({
  items,
  isOpen,
  onClose,
  onRemoveItem,
  onClearAll,
  onSelectListing
}) => {
  const topRatedId = useMemo(() => {
    let bestId: string | null = null;
    let bestScore = 0;
    for (const item of items) {
      const score = (item.rating || 0) * 10 + (item.isVerified ? 5 : 0) + (item.deliveryAvailable ? 2 : 0);
      if (score > bestScore && (item.rating || 0) > 0) {
        bestScore = score;
        bestId = item.id;
      }
    }
    return bestId;
  }, [items]);

  if (!isOpen || items.length === 0) return null;

  const openWhatsApp = (listing: Listing) => {
    const raw = (listing.whatsapp || listing.phone || '').replace(/[^0-9]/g, '');
    if (!raw) return;
    const intl = raw.startsWith('0') ? `20${raw.slice(1)}` : raw.startsWith('20') ? raw : `20${raw}`;
    window.open(`https://wa.me/${intl}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="fixed inset-0 z-[105] bg-slate-950/65 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="مقارنة الخدمات الذكية"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-[2rem] bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-emerald-200/70 dark:border-emerald-900/60 shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-l from-emerald-900 via-teal-800 to-emerald-950 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-300/35 text-amber-300 flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-sm sm:text-base font-black truncate">
                  المقارنة الذكية للخدمات ({items.length}/3)
                </h2>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-black text-amber-200">
                  <Sparkles className="w-3 h-3" />
                  <span>ميزة مجانية</span>
                </span>
              </div>
              <p className="text-[11px] text-emerald-100/80 truncate">
                قارن حالة العمل الآن، التقييم، التوثيق، التوصيل، والموقع لاختيار الأنسب فوراً
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClearAll}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-rose-500/30 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">مسح الكل</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المقارنة"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Comparison Cards Grid */}
        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const avail = getAvailabilityStatus(item.workingHours);
            const isTopPick = topRatedId === item.id;

            return (
              <div
                key={item.id}
                className={`relative rounded-3xl p-4 border flex flex-col justify-between gap-4 transition-all ${
                  isTopPick
                    ? 'bg-gradient-to-b from-amber-50/70 via-white to-emerald-50/40 dark:from-amber-950/25 dark:via-slate-900 dark:to-emerald-950/20 border-amber-400/70 dark:border-amber-600/50 shadow-md'
                    : 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/70'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      {isTopPick && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-800 dark:text-amber-300 border border-amber-400/40 text-[10px] font-black">
                          <Crown className="w-3 h-3" />
                          <span>الأعلى تقييماً في المقارنة</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onSelectListing(item);
                          onClose();
                        }}
                        className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white hover:text-emerald-700 dark:hover:text-emerald-400 text-right flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="truncate">{item.name}</span>
                        <IconicVerifiedBadge listing={item} size="sm" />
                      </button>
                      {item.titleOrSpecialty && (
                        <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 truncate">
                          {item.titleOrSpecialty}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`إزالة ${item.name} من المقارنة`}
                      className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Structured Comparison Rows */}
                  <div className="divide-y divide-slate-200/70 dark:divide-slate-700/60 text-xs">
                    <div className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400 font-bold">الحالة الآن</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
                          avail.isOpen
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                            : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {avail.isOpen ? 'فاتح دلوقتي' : avail.statusText || 'غير محدد'}
                      </span>
                    </div>

                    <div className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400 font-bold">التقييم</span>
                      <span className="font-black text-amber-700 dark:text-amber-300 inline-flex items-center gap-1 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {typeof item.rating === 'number' && item.rating > 0
                          ? `${item.rating.toFixed(1)} (${item.ratingsCount || 0})`
                          : 'بدون تقييم بعد'}
                      </span>
                    </div>

                    <div className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400 font-bold">التوثيق والتوصيل</span>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        {item.isVerified && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-black">
                            <CheckCircle2 className="w-3 h-3" />
                            موثّق
                          </span>
                        )}
                        {item.deliveryAvailable && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 text-[10px] font-black">
                            <Truck className="w-3 h-3" />
                            توصيل
                          </span>
                        )}
                        {!item.isVerified && !item.deliveryAvailable && (
                          <span className="text-[11px] text-slate-400 font-semibold">قياسي</span>
                        )}
                      </div>
                    </div>

                    <div className="py-2 space-y-1">
                      <span className="text-slate-500 dark:text-slate-400 font-bold flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-emerald-600" />
                        <span>مواعيد العمل</span>
                      </span>
                      <p className="text-slate-800 dark:text-slate-200 font-semibold leading-relaxed">
                        {item.workingHours || 'غير مسجلة'}
                      </p>
                    </div>

                    <div className="py-2 space-y-1">
                      <span className="text-slate-500 dark:text-slate-400 font-bold flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                        <span>العنوان</span>
                      </span>
                      <p className="text-slate-800 dark:text-slate-200 font-semibold leading-relaxed">
                        {item.address || 'قرية شها'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Instant Actions */}
                <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                  <a
                    href={`tel:${item.phone}`}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-l from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span dir="ltr" className="tabular-nums truncate">{item.phone}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => openWhatsApp(item)}
                    aria-label="تواصل واتساب"
                    className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
