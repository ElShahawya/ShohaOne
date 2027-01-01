import React from 'react';
import {
  Clock,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Truck,
  PhoneCall,
  Sun,
  Moon,
  ShieldCheck
} from 'lucide-react';
import { Listing } from '../../types';

interface ProfileHoursSectionProps {
  listing: Listing;
}

export const ProfileHoursSection: React.FC<ProfileHoursSectionProps> = ({ listing }) => {
  const isClosed = listing.availabilityStatus === 'closed' || listing.isOpenNow === false;
  const isOutOfHours = listing.availabilityStatus === 'out_of_hours';
  const statusLabel = isClosed
    ? 'مغلق حالياً'
    : isOutOfHours
      ? 'خارج ساعات العمل'
      : 'مفتوح / متاح للتواصل';
  const statusClasses = isClosed
    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
    : isOutOfHours
      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
      : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
  const dotClass = isClosed ? 'bg-rose-500' : isOutOfHours ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse';

  return (
    <div className="space-y-4" dir="rtl">
      <div className="p-5 sm:p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800/90 shadow-xs space-y-5">
        <div className="flex items-center justify-between gap-2 flex-wrap pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Clock className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                مواعيد العمل وحالة التوفر
              </h3>
              <p className="text-[11px] text-slate-500">ساعات الاستقبال والخدمة داخل شها</p>
            </div>
          </div>

          <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black border ${statusClasses}`}>
            <span className={`w-2 h-2 rounded-full ${dotClass}`} />
            <span>{statusLabel}</span>
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex items-start gap-3">
          <Calendar className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="text-xs font-bold text-slate-500 block">أوقات العمل المحددة:</span>
            <p className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              {listing.workingHours || 'يومياً (متاح للتواصل والاستفسار)'}
            </p>
          </div>
        </div>

        {listing.deliveryAvailable && (
          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200/80 dark:border-emerald-800/60 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Truck className="w-4.5 h-4.5" />
            </div>
            <div className="space-y-0.5">
              <h4 className="text-xs sm:text-sm font-black text-emerald-900 dark:text-emerald-200">
                خدمة التوصيل المنزلي متوفرة بشها
              </h4>
              <p className="text-xs text-emerald-700 dark:text-emerald-400">
                يمكنك طلب التوصيل إلى منزلك داخل القرية والمناطق التابعة.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
