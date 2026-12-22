import React, { lazy, Suspense, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useDirectory } from '../context/DirectoryContext';
import { useCommunityHub, DEFAULT_HOME_WIDGETS } from '../context/CommunityHubContext';
import { HeroSearch } from '../components/home/HeroSearch';
import { EmergencyBanner } from '../components/home/EmergencyBanner';
import { TodayInShahaCard } from '../components/home/TodayInShahaCard';
import { OpenNowCard } from '../components/home/OpenNowCard';
import { AskVillageSection } from '../components/home/AskVillageSection';
import { CustomizeHomeModal } from '../components/home/CustomizeHomeModal';
import { ListingCard } from '../components/listings/ListingCard';
import { CategoryIconBadge } from '../components/common/CategoryIcon';
import { navigateTo } from '../utils/navigation';
import { matchesQuery, matchesPhone } from '../utils/search';
import { Listing } from '../types';
import {
  Sparkles,
  ArrowLeft,
  PlusCircle,
  PhoneCall,
  Droplet,
  Layers,
  X,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

import { FeedAdCard } from '../components/ads/FeedAdCard';
import { TopQuickActions } from '../components/home/TopQuickActions';
import { RecentlyViewedBar, recordRecentlyViewed } from '../components/common/RecentlyViewedBar';
import { FavoritesBar } from '../components/common/FavoritesBar';
import { MansouraEmergencySchedule } from '../components/emergency/MansouraEmergencySchedule';
import { scheduleIdleTask } from '../lib/net';

const HeroAdSlider = lazy(() =>
  import('../components/ads/HeroAdSlider').then(m => ({ default: m.HeroAdSlider }))
);
const DealsStoryBar = lazy(() =>
  import('../components/ads/DealsStoryBar').then(m => ({ default: m.DealsStoryBar }))
);
const AdsShowcaseFeed = lazy(() =>
  import('../components/ads/AdsShowcaseFeed').then(m => ({ default: m.AdsShowcaseFeed }))
);
const ShahaFacebookPages = lazy(() =>
  import('../components/community/ShahaFacebookPages').then(m => ({ default: m.ShahaFacebookPages }))
);
const VillageNewsSection = lazy(() =>
  import('../components/news/VillageNewsSection').then(m => ({ default: m.VillageNewsSection }))
);

interface HomePageProps {
  onSelectListing: (listing: Listing) => void;
  onOpenAddService: () => void;
  onOpenReport?: () => void;
  onOpenAssistant?: () => void;
  onCopyPhone: (phone: string) => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  onSelectListing,
  onOpenAddService,
  onOpenReport,
  onOpenAssistant,
  onCopyPhone,
  onShowToast
}) => {
  const { categories, listings, advertisements, isAdActiveNow } = useDirectory();
  const { preferences } = useCommunityHub();

  const [searchQuery, setSearchQuery] = useState('');
  const [secondaryReady, setSecondaryReady] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);

  useEffect(() => {
    return scheduleIdleTask(() => {
      setSecondaryReady(true);
    }, 150);
  }, []);

  const deferredQuery = useDeferredValue(searchQuery);

  const handleSelectWithHistory = (listing: Listing) => {
    recordRecentlyViewed(listing);
    onSelectListing(listing);
  };

  // Smart Arabic-normalized & synonym-aware live homepage search
  const searchResults = useMemo(() => {
    const q = deferredQuery.trim();
    if (!q) return [];
    return listings.filter(l => {
      if (l.status === 'hidden') return false;
      return (
        matchesQuery(l.name, q) ||
        matchesQuery(l.titleOrSpecialty, q) ||
        matchesPhone(l.phone, q) ||
        matchesQuery(l.address, q) ||
        matchesQuery(l.subcategoryId, q)
      );
    });
  }, [listings, deferredQuery]);

  const featuredListings = useMemo(
    () =>
      listings
        .filter(l => l.status === 'active' && (l.isFeatured || l.isVerified))
        .slice(0, 6),
    [listings]
  );

  const feedAds = useMemo(
    () => advertisements.filter(ad => ad.placement === 'feed_interstitial' && isAdActiveNow(ad)),
    [advertisements, isAdActiveNow]
  );

  const activeCategories = useMemo(
    () => categories.filter(c => c.isActive !== false).sort((a, b) => (a.order || 0) - (b.order || 0)),
    [categories]
  );

  const visibleCategories = useMemo(
    () => (showAllCategories ? activeCategories : activeCategories.slice(0, 8)),
    [activeCategories, showAllCategories]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const listing of listings) {
      if (listing.status === 'active') {
        counts[listing.categoryId] = (counts[listing.categoryId] || 0) + 1;
      }
    }
    return counts;
  }, [listings]);

  const getCount = (catId: string) => categoryCounts[catId] || 0;

  const hiddenSet = useMemo(() => new Set(preferences.hiddenHomeWidgets), [preferences.hiddenHomeWidgets]);
  const widgetOrder = useMemo(
    () => (preferences.homeWidgetsOrder.length > 0 ? preferences.homeWidgetsOrder : DEFAULT_HOME_WIDGETS),
    [preferences.homeWidgetsOrder]
  );

  const renderWidget = (id: string) => {
    if (hiddenSet.has(id)) return null;

    switch (id) {
      case 'today_in_shaha':
        return (
          <TodayInShahaCard
            key={id}
            onOpenAssistant={() => onOpenAssistant?.()}
            onOpenCustomize={() => setIsCustomizeOpen(true)}
          />
        );

      case 'hospital_schedule':
        return (
          <MansouraEmergencySchedule
            key={id}
            compactTeaser={true}
            onOpenFullView={() => navigateTo({ page: 'emergency' })}
          />
        );

      case 'open_now':
        return (
          <OpenNowCard
            key={id}
            onSelectListing={handleSelectWithHistory}
            onOpenAddService={onOpenAddService}
          />
        );

      case 'categories':
        return (
          <section key={id} className="space-y-4 animate-reveal-up" style={{ animationDelay: '50ms' }}>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-200/60 dark:border-emerald-900/50 shadow-2xs">
                  <Layers className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-lg sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 flex-wrap">
                    <span>أقسام خدمات شها</span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                      {activeCategories.length}
                    </span>
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    تصفح الأطباء، الصيدليات، المعلمين، الحرفيين، وكافة خدمات القرية
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigateTo({ page: 'categories' })}
                className="text-xs sm:text-sm font-black text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 flex items-center gap-1 shrink-0 group cursor-pointer bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 px-3.5 py-2 rounded-2xl border border-emerald-200/50 dark:border-emerald-900/40 transition-all"
              >
                <span>جميع الأقسام</span>
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
              {visibleCategories.map((category, idx) => {
                const count = getCount(category.id);
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => navigateTo({ page: 'category', categoryId: category.id })}
                    style={{ animationDelay: `${Math.min(idx * 20, 140)}ms` }}
                    className="card-luxe animate-reveal-up h-full flex flex-col items-center justify-between p-3.5 sm:p-4 text-center relative overflow-hidden group hover:border-emerald-500/80 dark:hover:border-emerald-500/70 hover:-translate-y-0.5 active:scale-[0.97] cursor-pointer touch-manipulation select-none transition-all duration-200 ease-out"
                  >
                    <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-emerald-500/0 via-emerald-500/70 to-teal-400/0 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                    <div className="mb-2.5 transition-transform duration-200 ease-out group-hover:scale-105">
                      <CategoryIconBadge category={category} size="md" />
                    </div>
                    <div className="w-full">
                      <h3 className="card-title text-xs sm:text-sm text-slate-900 dark:text-white line-clamp-1 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                        {category.nameAr}
                      </h3>
                      <span className="inline-block text-[10px] sm:text-[11px] font-bold text-emerald-700/85 dark:text-emerald-400/85 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full mt-1 tabular-nums border border-emerald-200/40 dark:border-emerald-800/40">
                        {count > 0 ? `${count} جهة مسجلة` : 'متاح للتسجيل'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeCategories.length > 8 && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => setShowAllCategories(prev => !prev)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 text-xs font-black text-slate-700 dark:text-slate-200 shadow-2xs transition-all cursor-pointer"
                >
                  {showAllCategories ? (
                    <>
                      <span>عرض الأقسام المختصرة</span>
                      <ChevronUp className="w-4 h-4 text-emerald-600" />
                    </>
                  ) : (
                    <>
                      <span>عرض كل الأقسام ({activeCategories.length} قسم)</span>
                      <ChevronDown className="w-4 h-4 text-emerald-600" />
                    </>
                  )}
                </button>
              </div>
            )}
          </section>
        );

      case 'featured_listings':
        if (featuredListings.length === 0) return null;
        return (
          <section key={id}>
            <div className="flex items-center justify-between gap-3 mb-5 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <h2 className="font-display text-lg sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  أبرز الأرقام والخدمات الموثقة بشها
                </h2>
              </div>
              <span className="text-xs font-bold text-slate-500 hidden sm:inline">
                أعلى تقييماً وطلباً من أهالي القرية
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {feedAds.length > 0 && <FeedAdCard ad={feedAds[0]} />}
              {featuredListings.map(listing => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  onOpenDetails={handleSelectWithHistory}
                  onCopyPhone={onCopyPhone}
                />
              ))}
            </div>
          </section>
        );

      case 'ask_village':
        return <AskVillageSection key={id} compact={true} onShowToast={onShowToast} />;

      case 'village_news':
        return (
          <Suspense key={id} fallback={null}>
            {secondaryReady && (
              <section>
                <VillageNewsSection
                  limit={3}
                  onNavigateToFullNews={() => navigateTo({ page: 'news' })}
                />
              </section>
            )}
          </Suspense>
        );

      case 'ads_and_offers':
        return (
          <Suspense key={id} fallback={null}>
            {secondaryReady && (
              <div className="space-y-6">
                <HeroAdSlider />
                <DealsStoryBar />
                <AdsShowcaseFeed limit={3} initialMode="stack" />
              </div>
            )}
          </Suspense>
        );

      case 'community_pages':
        return (
          <Suspense key={id} fallback={null}>
            {secondaryReady && (
              <section>
                <ShahaFacebookPages onShowToast={onShowToast} />
              </section>
            )}
          </Suspense>
        );

      case 'quick_cards':
        return (
          <div key={id} className="space-y-6">
            <TopQuickActions
              onOpenAddService={onOpenAddService}
              onOpenReport={() => (onOpenReport ? onOpenReport() : undefined)}
            />

            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Blood Bank Teaser */}
              <div
                onClick={() => navigateTo({ page: 'blood' })}
                className="card-luxe p-6 hover:border-rose-400 transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950 text-rose-600 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Droplet className="w-6 h-6" />
                  </div>
                  <h3 className="font-display text-lg font-black text-slate-900 dark:text-white mb-1">
                    بنك الدم التطوعي بشها
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    قاعدة بيانات موثقة لفصائل الدم مع حماية خصوصية أرقام المتبرعين لإنقاذ الحالات الطارئة.
                  </p>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-rose-600">
                  <span>تصفح المتبرعين أو سجل الآن</span>
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Emergency Numbers Teaser */}
              <div
                onClick={() => navigateTo({ page: 'emergency' })}
                className="card-luxe p-6 hover:border-red-400 transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950 text-red-600 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <PhoneCall className="w-6 h-6" />
                  </div>
                  <h3 className="font-display text-lg font-black text-slate-900 dark:text-white mb-1">
                    طوارئ شها والدقهلية
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    الإسعاف (123)، النجدة (122)، الإطفاء (180)، وجدول استقبال مستشفيات المنصورة بنقرة واحدة.
                  </p>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-red-600">
                  <span>دليل أرقام الطوارئ</span>
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Add Service CTA */}
              <div
                onClick={onOpenAddService}
                className="card-luxe p-6 hover:border-emerald-400 transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <PlusCircle className="w-6 h-6" />
                  </div>
                  <h3 className="font-display text-lg font-black text-slate-900 dark:text-white mb-1">
                    أضف رقمك أو خدمتك مجاناً
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    هل تقدم خدمة أو تمتلك محلاً أو عيادة في شها؟ أضف بياناتك لتصل لآلاف المواطنين في القرية.
                  </p>
                </div>
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-emerald-600">
                  <span>تقديم طلب إضافة رقم</span>
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                </div>
              </div>
            </section>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-5 sm:space-y-7">
      {/* 1. Always-visible Emergency Strip */}
      <EmergencyBanner />

      {/* 2. Hero Search Section — First Fold Priority (Zero Ads at Top) */}
      <HeroSearch
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectListing={handleSelectWithHistory}
        onSelectCategory={catId => {
          navigateTo({ page: 'category', categoryId: catId });
        }}
        onOpenAddService={onOpenAddService}
      />

      {/* Live Homepage Search Results when user types */}
      {searchQuery.trim() && (
        <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-emerald-200 dark:border-emerald-900/60 shadow-xl space-y-4 animate-fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <span>نتائج البحث لـ «{searchQuery}»</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold">
                {searchResults.length} نتيجة
              </span>
            </h2>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              <span>مسح البحث</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {searchResults.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {searchResults.map(listing => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  onOpenDetails={handleSelectWithHistory}
                  onCopyPhone={onCopyPhone}
                />
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-slate-500 text-xs font-semibold">
              لا توجد أرقام أو خدمات مطابقة لـ «{searchQuery}». يمكنك اختيار قسم آخر أو استخدام البحث الشامل (Ctrl+K).
            </div>
          )}
        </section>
      )}

      {/* Bookmarked Favorites & Recently Viewed */}
      <div id="favorites-section" className="scroll-mt-28">
        <FavoritesBar onSelectListing={handleSelectWithHistory} onCopyPhone={onCopyPhone} />
      </div>
      <RecentlyViewedBar onSelectListing={handleSelectWithHistory} />

      {/* Customizable Homepage Widgets */}
      {widgetOrder.map(widgetId => renderWidget(widgetId))}

      {/* Customize Home Modal */}
      <CustomizeHomeModal isOpen={isCustomizeOpen} onClose={() => setIsCustomizeOpen(false)} />
    </div>
  );
};
