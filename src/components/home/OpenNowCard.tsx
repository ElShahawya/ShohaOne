import React, { useMemo } from 'react';
import { Clock, Phone, MapPin, ArrowLeft, CheckCircle2, Plus } from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { Listing } from '../../types';
import { navigateTo } from '../../utils/navigation';

interface OpenNowCardProps {
  onSelectListing: (listing: Listing) => void;
  onOpenAddService: () => void;
}

export const OpenNowCard: React.FC<OpenNowCardProps> = ({
  onSelectListing,
  onOpenAddService
}) => {
  const { listings, categories } = useDirectory();

  const openListings = useMemo(() => {
    return listings
      .filter(
        l =>
          l.status === 'active' &&
          (l.isOpenNow === true || l.availabilityStatus === 'open_now' || l.availabilityStatus === 'accepting_requests')
      )
      .slice(0, 8);
  }, [listings]);

  const getCategoryName = (catId: string) =>
    categories.find(c => c.id === catId)?.nameAr || 'خدمة محلية';

  return (
    <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-4 shadow-2xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-200/60 dark:border-emerald-800/50">
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>مين فتح دلوقتي</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {openListings.length}
              </span>
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              المحلات والصيدليات والعيادات الفاتحة حالياً
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigateTo({ page: 'categories' })}
          className="text-[11px] font-black text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <span>الدليل</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>

      {openListings.length > 0 ? (
        <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 overflow-x-auto sm:overflow-visible snap-x snap-mandatory pb-1 max-w-full overscroll-x-contain scrollbar-hide">
          {openListings.map(item => (
            <div
              key={item.id}
              onClick={() => onSelectListing(item)}
              className="w-[235px] sm:w-auto shrink-0 snap-start p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 hover:border-emerald-400 transition-all cursor-pointer flex flex-col justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 truncate">
                    {getCategoryName(item.categoryId)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 dark:text-emerald-300 shrink-0">
                    <CheckCircle2 className="w-3 h-3" />
                    مفتوح
                  </span>
                </div>
                <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                  {item.name}
                </h3>
                {item.address && (
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0 text-emerald-600" />
                    <span className="truncate">{item.address}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {item.workingHours || 'متاح للاستقبال'}
                </span>
                {item.phone && (
                  <a
                    href={`tel:${item.phone}`}
                    onClick={e => e.stopPropagation()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold shrink-0"
                  >
                    <Phone className="w-3 h-3" />
                    <span>اتصال</span>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
              لا توجد خدمات محدَّثة بحالة «مفتوح الآن» حالياً
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              تظهر هنا الصيدليات والمحلات والعيادات فور تحديث مواعيد عملها
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddService}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>أضف نشاطك</span>
          </button>
        </div>
      )}
    </section>
  );
};
