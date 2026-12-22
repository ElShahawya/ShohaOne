import React from 'react';
import { Bell, X, ArrowLeft, AlertTriangle, TrainFront } from 'lucide-react';
import { useLiveUpdates } from '../../context/LiveUpdatesContext';
import { navigateTo, AppRoute } from '../../utils/navigation';

export const LiveBroadcastBanner: React.FC = () => {
  const { activeLiveBanner, dismissLiveBanner } = useLiveUpdates();
  if (!activeLiveBanner) return null;

  const isUrgent = activeLiveBanner.category === 'urgent';
  const isTrain = activeLiveBanner.category === 'trains';

  const handleOpen = () => {
    const target = activeLiveBanner.targetPage;
    dismissLiveBanner();
    if (target) {
      navigateTo({ page: target as AppRoute['page'] } as AppRoute);
    }
  };

  return (
    <div
      className="fixed top-3 inset-x-3 z-[70] mx-auto max-w-lg animate-reveal-up"
      dir="rtl"
      role="status"
      aria-live="polite"
    >
      <div
        className={`rounded-3xl p-3.5 sm:p-4 shadow-2xl border backdrop-blur-2xl flex items-start gap-3 ${
          isUrgent
            ? 'bg-rose-950/95 border-rose-500/50 text-white'
            : 'bg-slate-900/95 border-emerald-500/40 text-white'
        }`}
      >
        <div
          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
            isUrgent
              ? 'bg-rose-600 text-white'
              : isTrain
                ? 'bg-amber-400 text-slate-950'
                : 'bg-emerald-600 text-white'
          }`}
        >
          {isUrgent ? (
            <AlertTriangle className="w-5 h-5" />
          ) : isTrain ? (
            <TrainFront className="w-5 h-5" />
          ) : (
            <Bell className="w-5 h-5" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display text-xs sm:text-sm font-black truncate">
              {activeLiveBanner.title}
            </h4>
            <button
              type="button"
              onClick={dismissLiveBanner}
              className="p-1 rounded-lg text-white/60 hover:text-white cursor-pointer shrink-0"
              aria-label="إغلاق الإشعار"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] sm:text-xs text-white/85 leading-snug line-clamp-2">
            {activeLiveBanner.body}
          </p>
          {activeLiveBanner.targetPage && (
            <button
              type="button"
              onClick={handleOpen}
              className="inline-flex items-center gap-1 pt-1 text-[11px] font-black text-amber-300 hover:underline cursor-pointer"
            >
              <span>عرض التفاصيل الآن</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
