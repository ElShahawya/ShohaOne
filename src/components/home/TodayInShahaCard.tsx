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
  Wallet,
  MessageCircle,
  Stethoscope,
  Sparkles
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { useCommunityHub } from '../../context/CommunityHubContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAccessControl } from '../../context/AccessControlContext';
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
  const { isWorkspaceActivated, activityConfig } = useWorkspace();
  const { hasAccess } = useAccessControl();
  const canUseWorkspace = hasAccess('workspace');
  const canUseProviderPortal = hasAccess('provider_portal');

  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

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
      .catch(() => {});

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

  const appDockItems = [
    { label: 'السوق', icon: Store, color: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/50', onClick: () => navigateTo({ page: 'marketplace' }) },
    { label: 'العقارات', icon: Building, color: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/50', onClick: () => navigateTo({ page: 'realestate' }) },
    { label: 'الوظائف', icon: Briefcase, color: 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/50', onClick: () => navigateTo({ page: 'jobs' }) },
    { label: 'الطلبات', icon: ShoppingBag, badge: cartCount > 0 ? cartCount : undefined, color: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200/70 dark:border-teal-800/50', onClick: () => navigateTo({ page: 'orders' }) },
    { label: 'الميزانية', icon: Wallet, color: 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border-violet-200/70 dark:border-violet-800/50', onClick: () => navigateTo({ page: 'wallet' }) },
    { label: 'المحادثات', icon: MessageCircle, color: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/50', onClick: () => navigateTo({ page: 'chat' }) },
    ...(canUseProviderPortal
      ? [{ label: 'مقدم خدمة', icon: Stethoscope, color: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-200/70 dark:border-cyan-800/50', onClick: () => navigateTo({ page: 'provider' }) }]
      : []),
    { label: 'بنك الدم', icon: Droplet, badge: urgentBloodCount > 0 ? urgentBloodCount : undefined, color: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/50', onClick: () => navigateTo({ page: 'blood' }) }
  ];

  return (
    <section className="space-y-4 animate-reveal-up" aria-label="النهارده في شها ومواقيت الصلاة">
      {/* 1. Native App Greeting & Quick Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 rounded-3xl px-4 py-3 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigateTo({ page: 'account' })}
            className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-700 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-900/20 font-black text-sm cursor-pointer active:scale-95 transition-transform"
            title="حسابي وبروفايلي"
          >
            {firstName ? firstName.charAt(0) : (now.getHours() >= 6 && now.getHours() < 18 ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />)}
          </button>
          <div className="min-w-0">
            <p className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
              {greeting}{firstName ? `، ${firstName}` : ' يا أهل شها'}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              {schedule.gregorianDate}{schedule.hijriDate ? ` · ${schedule.hijriDate}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {canUseWorkspace && isWorkspaceActivated && (
            <button
              type="button"
              onClick={() => navigateTo({ page: 'workspace' })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200/80 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-xs font-black transition-all active:scale-95 cursor-pointer"
              title={activityConfig.workspaceTitleAr}
            >
              <Briefcase className="w-4 h-4" />
              <span>{activityConfig.shortLabelAr}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => navigateTo({ page: 'account', tab: 'notifications' })}
            className="relative inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all active:scale-95 cursor-pointer"
            title="الإشعارات"
          >
            <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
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
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs font-black transition-all active:scale-95 cursor-pointer"
            title="المساعد الذكي لشها ون"
          >
            <Bot className="w-4 h-4" />
            <span>المساعد</span>
          </button>

          <button
            type="button"
            onClick={onOpenCustomize}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold transition-all active:scale-95 cursor-pointer"
            title="تخصيص الصفحة الرئيسية"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden md:inline">تخصيص</span>
          </button>
        </div>
      </div>

      {/* 2. Native Super-App Icon Dock (8 Quick Modules) */}
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 sm:gap-2.5">
        {appDockItems.map(item => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className="relative group flex flex-col items-center justify-center gap-1.5 p-2.5 sm:p-3 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400/70 hover:-translate-y-0.5 active:scale-95 transition-all shadow-2xs cursor-pointer"
          >
            <span className={`w-10 h-10 rounded-2xl border flex items-center justify-center transition-transform group-hover:scale-105 ${item.color}`}>
              <item.icon className="w-5 h-5" />
            </span>
            <span className="text-[11px] font-black text-slate-800 dark:text-slate-100 truncate w-full text-center">
              {item.label}
            </span>
            {item.badge !== undefined && (
              <span className="absolute top-1.5 left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center shadow-xs">
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* 3. Luxury Emerald & Gold Bento Card — Today in Shaha + Prayer Times */}
      <div className="relative overflow-hidden rounded-3xl p-4 sm:p-6 bg-gradient-to-br from-[#062823] via-[#0c3c35] to-[#11191d] text-white border border-emerald-500/25 shadow-xl shadow-emerald-950/20">
        <div
          className="absolute inset-0 pointer-events-none opacity-80"
          style={{
            background:
              'radial-gradient(circle at 85% 15%, rgba(245, 158, 11, 0.16) 0%, transparent 42%), radial-gradient(circle at 12% 85%, rgba(16, 185, 129, 0.2) 0%, transparent 45%)'
          }}
        />
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400/15 border border-emerald-400/30 text-emerald-200 text-xs font-black">
                <Calendar className="w-3.5 h-3.5" />
                <span>النهارده في شها</span>
              </span>
              {weather && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-sky-200 text-xs font-bold">
                  <CloudSun className="w-3.5 h-3.5" />
                  <span>{weather.tempC}°م · {weather.labelAr}</span>
                </span>
              )}
            </div>

            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-black">
              <Clock className="w-3.5 h-3.5 text-amber-300" />
              <span>الصلاة القادمة: {schedule.nextPrayer.nameAr} ({schedule.nextPrayer.time12}) · {schedule.countdownLabel}</span>
            </span>
          </div>

          {/* 6 Prayer Times Tiles */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-2.5">
            {schedule.prayers.map(p => {
              const isNext = p.key === schedule.nextPrayer.key;
              return (
                <div
                  key={p.key}
                  className={`rounded-2xl px-2.5 py-2.5 text-center border transition-all ${
                    isNext
                      ? 'bg-gradient-to-b from-amber-400/25 to-amber-500/10 border-amber-300/70 shadow-md shadow-amber-950/20'
                      : 'bg-white/[0.06] border-white/10 hover:bg-white/[0.09]'
                  }`}
                >
                  <div className={`text-[11px] font-bold flex items-center justify-center gap-1 ${isNext ? 'text-amber-200' : 'text-emerald-200/80'}`}>
                    {isNext && <Sparkles className="w-3 h-3 text-amber-300" />}
                    <span>{p.nameAr}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-black tabular-nums mt-1 text-white">
                    {p.time12}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Pulse Footer Strip */}
          {(urgentBloodCount > 0 || villageNews.length > 0) && (
            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-3 text-xs font-bold">
              {urgentBloodCount > 0 && (
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'blood' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-200 hover:bg-rose-500/30 cursor-pointer"
                >
                  <Droplet className="w-3.5 h-3.5 fill-rose-400" />
                  <span>{urgentBloodCount} نداء دم عاجل الآن</span>
                </button>
              )}
              {villageNews.length > 0 && (
                <button
                  type="button"
                  onClick={() => navigateTo({ page: 'news' })}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-emerald-100 hover:bg-white/15 cursor-pointer"
                >
                  <Newspaper className="w-3.5 h-3.5" />
                  <span>{villageNews.length} خبر وتنويه محلي</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
