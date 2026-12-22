import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Bot,
  SlidersHorizontal,
  ShoppingBag,
  Clock,
  Sun,
  Moon,
  CloudSun,
  Calendar,
  Droplet,
  Newspaper,
  Store,
  Briefcase,
  Building,
  Wallet
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { useCommunityHub } from '../../context/CommunityHubContext';
import { getArabicTimeGreeting, getShahaPrayerTimes } from '../../utils/prayerTimes';
import { navigateTo } from '../../utils/navigation';

interface TodayInShahaCardProps {
  onOpenAssistant: () => void;
  onOpenCustomize: () => void;
}

interface WeatherSnapshot {
  tempC: number;
  labelAr: string;
}

function mapWmoToArabic(code: number): string {
  if (code === 0) return 'سماء صافية';
  if (code <= 3) return 'غائم جزئياً';
  if (code <= 48) return 'ضباب خفيف';
  if (code <= 67) return 'أمطار خفيفة';
  if (code <= 82) return 'زخات مطر';
  return 'طقس متقلب';
}

export const TodayInShahaCard: React.FC<TodayInShahaCardProps> = ({
  onOpenAssistant,
  onOpenCustomize
}) => {
  const { currentUser, bloodRequests, villageNews, isOnline } = useDirectory();
  const { notifications, cart } = useCommunityHub();

  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

  // Fetch real weather for Shaha (31.0409, 31.4258) only when online; never fabricate weather if unavailable
  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=31.0409&longitude=31.4258&current=temperature_2m,weather_code&timezone=Africa%2FCairo',
      { signal: controller.signal }
    )
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (cancelled || !data?.current || typeof data.current.temperature_2m !== 'number') return;
        setWeather({
          tempC: Math.round(data.current.temperature_2m),
          labelAr: mapWmoToArabic(Number(data.current.weather_code || 0))
        });
      })
      .catch(() => {
        // Silently omit weather when offline or blocked — never mock values
      })
      .finally(() => window.clearTimeout(timer));

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [isOnline]);

  const schedule = useMemo(() => getShahaPrayerTimes(now), [now]);
  const greeting = useMemo(() => getArabicTimeGreeting(now), [now]);
  const unreadNotifs = useMemo(() => notifications.filter(n => !n.isRead).length, [notifications]);
  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.quantity, 0), [cart]);
  const urgentBloodCount = useMemo(() => bloodRequests.filter(r => r.status === 'urgent').length, [bloodRequests]);

  const firstName = currentUser?.displayName?.split(' ')[0];

  return (
    <section className="space-y-3 animate-reveal-up" aria-label="النهارده في شها ومواقيت الصلاة">
      {/* Compact Greeting + High-Value Shortcuts Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-3.5 py-2.5 shadow-2xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 border border-emerald-200/60 dark:border-emerald-800/50">
            {now.getHours() >= 6 && now.getHours() < 18 ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
              {greeting}{firstName ? `، ${firstName}` : ' يا أهل شها'}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              {schedule.gregorianDate}{schedule.hijriDate ? ` · ${schedule.hijriDate}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => navigateTo({ page: 'account', tab: 'notifications' })}
            className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
            title="الإشعارات"
          >
            <Bell className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span className="hidden sm:inline">الإشعارات</span>
            {unreadNotifs > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black inline-flex items-center justify-center">
                {unreadNotifs}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAssistant}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition-colors cursor-pointer"
            title="المساعد الذكي لشها ون"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>المساعد</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo({ page: 'orders' })}
            className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/50 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
            title="السلة والطلبات"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span className="hidden sm:inline">الطلبات</span>
            {cartCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black inline-flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCustomize}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer"
            title="تخصيص الصفحة الرئيسية"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden md:inline">تخصيص</span>
          </button>
        </div>
      </div>

      {/* Today in Shaha Card + Prayer Times */}
      <div className="card-luxe p-4 sm:p-5 bg-gradient-to-br from-emerald-950 via-[#0d2e29] to-slate-950 text-white border-emerald-700/30 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Right: Today in Shaha summary & Prayer countdown */}
          <div className="space-y-2.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[11px] font-black">
                <Calendar className="w-3.5 h-3.5" />
                <span>النهارده في شها</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-200 text-[11px] font-black">
                <Clock className="w-3.5 h-3.5" />
                <span>الصلاة القادمة: {schedule.nextPrayer.nameAr} ({schedule.nextPrayer.time12}) · {schedule.countdownLabel}</span>
              </span>
              {weather && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-sky-200 text-[11px] font-bold">
                  <CloudSun className="w-3.5 h-3.5" />
                  <span>{weather.tempC}°م · {weather.labelAr}</span>
                </span>
              )}
            </div>

            {/* 6 Prayer Times Strip */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
              {schedule.prayers.map(p => {
                const isNext = p.key === schedule.nextPrayer.key;
                return (
                  <div
                    key={p.key}
                    className={`rounded-xl px-2.5 py-2 text-center border transition-all ${
                      isNext
                        ? 'bg-amber-400/20 border-amber-300/60 shadow-sm'
                        : 'bg-white/[0.06] border-white/10'
                    }`}
                  >
                    <div className={`text-[11px] font-bold ${isNext ? 'text-amber-200' : 'text-emerald-200/80'}`}>
                      {p.nameAr}
                    </div>
                    <div className="text-xs sm:text-sm font-black tabular-nums mt-0.5 text-white">
                      {p.time12}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Left: Quick Community Hub Portals */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2 shrink-0 lg:w-64">
            <button
              type="button"
              onClick={() => navigateTo({ page: 'marketplace' })}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-right transition-colors cursor-pointer"
            >
              <Store className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="text-xs font-bold truncate">السوق والبيع</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ page: 'realestate' })}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-right transition-colors cursor-pointer"
            >
              <Building className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="text-xs font-bold truncate">العقارات</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ page: 'jobs' })}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-right transition-colors cursor-pointer"
            >
              <Briefcase className="w-4 h-4 text-sky-300 shrink-0" />
              <span className="text-xs font-bold truncate">الوظائف</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ page: 'wallet' })}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-right transition-colors cursor-pointer"
            >
              <Wallet className="w-4 h-4 text-emerald-200 shrink-0" />
              <span className="text-xs font-bold truncate">الميزانية</span>
            </button>
          </div>
        </div>

        {/* Live Pulse Footer Strip */}
        {(urgentBloodCount > 0 || villageNews.length > 0) && (
          <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center gap-3 text-[11px] font-bold">
            {urgentBloodCount > 0 && (
              <button
                type="button"
                onClick={() => navigateTo({ page: 'blood' })}
                className="inline-flex items-center gap-1.5 text-rose-300 hover:text-rose-200 cursor-pointer"
              >
                <Droplet className="w-3.5 h-3.5 fill-rose-400" />
                <span>{urgentBloodCount} نداء دم عاجل الآن</span>
              </button>
            )}
            {villageNews.length > 0 && (
              <button
                type="button"
                onClick={() => navigateTo({ page: 'news' })}
                className="inline-flex items-center gap-1.5 text-emerald-200 hover:text-white cursor-pointer"
              >
                <Newspaper className="w-3.5 h-3.5" />
                <span>{villageNews.length} خبر وتنويه محلي</span>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
