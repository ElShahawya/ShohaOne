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
import { recordCategoryInterest, sortCategoriesSmartly } from '../utils/categoryInterest';
import { Listing } from '../types';
import {
  Sparkles,
  ArrowLeft,
  PhoneCall,
  Droplet,
  Layers,
  X,
  HeartHandshake,
  SlidersHorizontal,
  ShieldCheck,
  TrainFront,
  Store,
  Building,
  Briefcase,
  ShoppingBag
} from 'lucide-react';

import { FeedAdCard } from '../components/ads/FeedAdCard';
import { TopQuickActions } from '../components/home/TopQuickActions';
import { DynamicLiveModulesSection } from '../components/home/DynamicLiveModulesSection';
import { RecentlyViewedBar, recordRecentlyViewed } from '../components/common/RecentlyViewedBar';
import { FavoritesBar } from '../components/common/FavoritesBar';
import { MansouraEmergencySchedule } from '../components/emergency/MansouraEmergencySchedule';
import { scheduleIdleTask } from '../lib/net';

const HOME_CAT_GROUPS: { id: 'smart' | 'health' | 'commerce' | 'education_pro' | 'community'; label: string; catIds?: string[] }[] = [
  { id: 'smart', label: 'الأهم لك' },
  { id: 'health', label: 'الصحة', catIds: ['doctors', 'pharmacies', 'labs', 'blood'] },
  { id: 'commerce', label: 'التسوق والمطاعم', catIds: ['groceries', 'restaurants', 'bookstores'] },
  { id: 'education_pro', label: 'التعليم والمهن', catIds: ['teachers', 'schools', 'lawyers', 'craftsmen'] },
  { id: 'community', label: 'النقل والمجتمع', catIds: ['drivers', 'delivery', 'mosques', 'charity'] }
];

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
  const { categories, listings, advertisements, bloodRequests, isAdActiveNow } = useDirectory();
  const { preferences } = useCommunityHub();
  const urgentBloodCount = useMemo(() => bloodRequests.filter(r => r.status === 'urgent').length, [bloodRequests]);

  const [searchQuery, setSearchQuery] = useState('');
  const [secondaryReady, setSecondaryReady] = useState(false);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [homeCatGroup, setHomeCatGroup] = useState<'smart' | 'health' | 'commerce' | 'education_pro' | 'community'>('smart');

  useEffect(() => {
    return scheduleIdleTask(() => {
      setSecondaryReady(true);
    }, 150);
  }, []);

  const deferredQuery = useDeferredValue(searchQuery);

  const handleSelectWithHistory = (listing: Listing) => {
    recordRecentlyViewed(listing);
    if (listing.categoryId) recordCategoryInterest(listing.categoryId, 1);
    onSelectListing(listing);
  };

  const handleOpenCategory = (catId: string) => {
    recordCategoryInterest(catId, 2);
    navigateTo({ page: 'category', categoryId: catId });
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
    () => categories.filter(c => c.isActive !== false),
    [categories]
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

  // Smart 2-row ranking: User personal interest -> Most popular -> Featured
  const { sorted: rankedCategories, isPersonalized } = useMemo(
    () => sortCategoriesSmartly(activeCategories, categoryCounts),
    [activeCategories, categoryCounts]
  );

  const displayedHomeCategories = useMemo(() => {
    if (homeCatGroup === 'smart') return rankedCategories.slice(0, 8);
    const groupDef = HOME_CAT_GROUPS.find(g => g.id === homeCatGroup);
    if (!groupDef?.catIds) return rankedCategories.slice(0, 8);
    return activeCategories.filter(c => groupDef.catIds?.includes(c.id));
  }, [homeCatGroup, rankedCategories, activeCategories]);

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
          <section
            key={id}
            className="rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-5 shadow-2xs space-y-3.5 animate-reveal-up"
            style={{ animationDelay: '40ms' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 shadow-sm shadow-emerald-600/20">
                  <Layers className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 flex-wrap">
                    <span>أقسام شها ون</span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/50">
                      {homeCatGroup === 'smart'
                        ? isPersonalized
                          ? 'مخصص لك'
                          : 'الأكثر طلباً'
                        : HOME_CAT_GROUPS.find(g => g.id === homeCatGroup)?.label}
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    اختر الفئة أو تصفح أهم الأقسام المتكيفة مع اهتماماتك
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigateTo({ page: 'categories' })}
                className="text-xs font-black text-white bg-emerald-700 hover:bg-emerald-800 flex items-center gap-1.5 shrink-0 group cursor-pointer px-3.5 py-2 rounded-2xl shadow-sm active:scale-95 transition-all"
              >
                <span>كل الأقسام ({activeCategories.length})</span>
                <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
              </button>
            </div>

            {/* Category Faction Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5 max-w-full overscroll-x-contain">
              {HOME_CAT_GROUPS.map(g => {
                const active = homeCatGroup === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setHomeCatGroup(g.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>

            {/* Strictly crisp 4-column Bento grid */}
            <div className="grid grid-cols-4 gap-2 sm:gap-3">
              {displayedHomeCategories.map((category, idx) => {
                const count = getCount(category.id);
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => handleOpenCategory(category.id)}
                    style={{ animationDelay: `${Math.min(idx * 20, 140)}ms` }}
                    className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 h-full flex flex-col items-center justify-between p-2.5 sm:p-3.5 text-center relative overflow-hidden group hover:bg-white dark:hover:bg-slate-800 hover:border-emerald-500/80 hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.96] cursor-pointer touch-manipulation select-none transition-all duration-200 ease-out"
                  >
                    <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-emerald-500/0 via-amber-400/90 to-emerald-500/0 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                    <div className="mb-1.5 sm:mb-2 transition-transform duration-200 ease-out group-hover:scale-105">
                      <CategoryIconBadge category={category} size="md" />
                    </div>
                    <div className="w-full min-w-0">
                      <h3 className="font-display font-black text-[11px] sm:text-xs text-slate-900 dark:text-white line-clamp-1 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                        {category.nameAr}
                      </h3>
                      <span className="hidden sm:inline-block text-[10px] font-bold text-emerald-700/85 dark:text-emerald-400/85 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full mt-1 tabular-nums border border-emerald-200/40 dark:border-emerald-800/40">
                        {count > 0 ? `${count} جهة` : 'تصفح'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        );

      case 'featured_listings':
        if (featuredListings.length === 0) return null;
        return (
          <section key={id} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-200/70 dark:border-amber-800/50">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-lg font-black text-slate-900 dark:text-white tracking-tight truncate">
                    أبرز الأرقام والخدمات الموثقة
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                    أعلى تقييماً وطلباً من أهالي شها
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigateTo({ page: 'categories' })}
                className="text-[11px] font-black text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <span>المزيد</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 overflow-x-auto sm:overflow-visible snap-x snap-mandatory pb-1 max-w-full overscroll-x-contain scrollbar-hide">
              {feedAds.length > 0 && (
                <div className="w-[285px] sm:w-auto shrink-0 snap-start">
                  <FeedAdCard ad={feedAds[0]} />
                </div>
              )}
              {featuredListings.map(listing => (
                <div key={listing.id} className="w-[285px] sm:w-auto shrink-0 snap-start">
                  <ListingCard
                    listing={listing}
                    onOpenDetails={handleSelectWithHistory}
                    onCopyPhone={onCopyPhone}
                  />
                </div>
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
              <div className="space-y-4 sm:space-y-5">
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
          <section key={id} className="space-y-3" aria-label="الخدمات العاجلة والمشاركة المجتمعية">
            {/* Row 1: High-Impact Varied Bento Duo (Blood Bank + Emergency One-Tap) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Blood Bank Bento Card */}
              <div
                onClick={() => navigateTo({ page: 'blood' })}
                className="relative overflow-hidden rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-rose-600 via-rose-700 to-rose-950 text-white shadow-md shadow-rose-900/15 hover:shadow-lg active:scale-[0.99] transition-all cursor-pointer group flex flex-col justify-between gap-3"
              >
                <div className="absolute -left-6 -top-6 w-28 h-28 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                <div className="relative z-10 flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Droplet className="w-5 h-5 text-rose-100" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm sm:text-base font-black leading-tight">
                        بنك الدم التطوعي بشها
                      </h3>
                      <p className="text-[11px] text-rose-100/90 mt-0.5 leading-snug">
                        فصائل الدم والمتبرعون بخصوصية تامة
                      </p>
                    </div>
                  </div>

                  {urgentBloodCount > 0 ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black shrink-0 animate-pulse">
                      {urgentBloodCount} عاجل
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold shrink-0">
                      <ShieldCheck className="w-3 h-3" /> محمي
                    </span>
                  )}
                </div>

                <div className="relative z-10 flex items-center justify-between pt-2 border-t border-white/15 text-[11px] font-black text-rose-50">
                  <span>تصفح الفصائل أو سجّل كمتبرع</span>
                  <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Emergency Numbers & Hospitals Bento Card */}
              <div
                onClick={() => navigateTo({ page: 'emergency' })}
                className="relative overflow-hidden rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-slate-900 via-[#1f1215] to-slate-950 text-white border border-red-500/25 shadow-md hover:border-red-400/50 active:scale-[0.99] transition-all cursor-pointer group flex flex-col justify-between gap-3"
              >
                <div className="relative z-10 flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-red-500/20 border border-red-400/30 text-red-300 flex items-center justify-center shrink-0">
                      <PhoneCall className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm sm:text-base font-black leading-tight">
                        طوارئ شها والدقهلية
                      </h3>
                      <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                        اتصال فوري وجدول مستشفيات المنصورة
                      </p>
                    </div>
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { label: 'إسعاف', num: '123' },
                      { label: 'نجدة', num: '122' },
                      { label: 'إطفاء', num: '180' }
                    ].map(em => (
                      <a
                        key={em.num}
                        href={`tel:${em.num}`}
                        onClick={e => e.stopPropagation()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-red-600/90 hover:bg-red-500 text-white text-[10px] font-black transition-colors"
                      >
                        <span>{em.label}</span>
                        <span dir="ltr" className="font-mono">{em.num}</span>
                      </a>
                    ))}
                  </div>
                  <ArrowLeft className="w-4 h-4 text-red-300 shrink-0 group-hover:-translate-x-1 transition-transform" />
                </div>
              </div>
            </div>

            {/* Row 2: Compact Side-by-Side Community Contribution Strip */}
            <TopQuickActions
              onOpenAddService={onOpenAddService}
              onOpenReport={() => (onOpenReport ? onOpenReport() : undefined)}
            />

            {/* Row 3: Non-duplicate Community & Customize Trio */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => navigateTo({ page: 'sadaqah' })}
                className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-gradient-to-l from-[#06241f] via-[#0c352e] to-slate-900 text-white border border-emerald-500/30 hover:border-amber-300/60 text-xs font-black cursor-pointer active:scale-[0.98] transition-all shadow-sm"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-xl bg-white/10 text-amber-300 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <span className="truncate">صدقة جارية لأهل شها</span>
                </span>
                <ArrowLeft className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => navigateTo({ page: 'charity' })}
                className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/70 dark:border-emerald-900/50 hover:border-emerald-500 text-xs font-black text-slate-800 dark:text-slate-100 cursor-pointer active:scale-[0.98] transition-all shadow-2xs"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <HeartHandshake className="w-4 h-4" />
                  </span>
                  <span className="truncate">المبادرات الخيرية</span>
                </span>
                <ArrowLeft className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setIsCustomizeOpen(true)}
                className="flex items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200/70 dark:border-amber-900/50 hover:border-amber-500 text-xs font-black text-slate-800 dark:text-slate-100 cursor-pointer active:scale-[0.98] transition-all shadow-2xs"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-xl bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <SlidersHorizontal className="w-4 h-4" />
                  </span>
                  <span className="truncate">ترتيب الرئيسية</span>
                </span>
                <ArrowLeft className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              </button>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* 1. Always-visible Emergency Strip */}
      <EmergencyBanner />

      {/* 2. Hero Search Section — First Fold Priority (Zero Ads at Top) */}
      <HeroSearch
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectListing={handleSelectWithHistory}
        onSelectCategory={handleOpenCategory}
        onOpenAddService={onOpenAddService}
      />

      {/* 3. Signature Super-App Quick Services Dock (Unique shortcuts, zero duplication) */}
      <section aria-label="الوصول السريع للخدمات الذكية" className="grid grid-cols-5 gap-1.5 sm:gap-3">
        {[
          {
            page: 'trains' as const,
            label: 'القطارات',
            icon: TrainFront,
            iconBg: 'bg-emerald-950 dark:bg-emerald-900 text-amber-300 border border-emerald-700/50'
          },
          {
            page: 'marketplace' as const,
            label: 'السوق',
            icon: Store,
            iconBg: 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60'
          },
          {
            page: 'realestate' as const,
            label: 'العقارات',
            icon: Building,
            iconBg: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60'
          },
          {
            page: 'jobs' as const,
            label: 'الوظائف',
            icon: Briefcase,
            iconBg: 'bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/60'
          },
          {
            page: 'orders' as const,
            label: 'الطلبات',
            icon: ShoppingBag,
            iconBg: 'bg-slate-100 dark:bg-slate-800 text-emerald-800 dark:text-amber-300 border border-slate-200/80 dark:border-slate-700'
          }
        ].map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.page}
              type="button"
              onClick={() => navigateTo({ page: item.page })}
              className="rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 p-2 sm:p-3 flex flex-col items-center justify-center gap-1.5 shadow-2xs hover:border-emerald-500/80 hover:shadow-md hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer group"
            >
              <span
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform ${item.iconBg}`}
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
              </span>
              <span className="font-display text-[10px] sm:text-xs font-black text-slate-800 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 truncate max-w-full transition-colors">
                {item.label}
              </span>
            </button>
          );
        })}
      </section>

      {/* Real-time Admin Live Modules (home_top placement) */}
      <DynamicLiveModulesSection placement="home_top" />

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

      {/* Real-time Admin Live Modules (home_middle placement) */}
      <DynamicLiveModulesSection placement="home_middle" />

      {/* Customize Home Modal */}
      <CustomizeHomeModal isOpen={isCustomizeOpen} onClose={() => setIsCustomizeOpen(false)} />
    </div>
  );
};
