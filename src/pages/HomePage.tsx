import React, { lazy, Suspense, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useDirectory } from '../context/DirectoryContext';
import { useCommunityHub, DEFAULT_HOME_WIDGETS } from '../context/CommunityHubContext';
import { useLiveUpdates } from '../context/LiveUpdatesContext';
import { useSadaqah } from '../context/SadaqahContext';
import { HeroSearch } from '../components/home/HeroSearch';
import { EmergencyBanner } from '../components/home/EmergencyBanner';
import { TodayInShahaCard } from '../components/home/TodayInShahaCard';
import { OpenNowCard } from '../components/home/OpenNowCard';
import { AskVillageSection } from '../components/home/AskVillageSection';
import { CustomizeHomeModal } from '../components/home/CustomizeHomeModal';
import { ListingCard } from '../components/listings/ListingCard';
import { CategoryIconBadge } from '../components/common/CategoryIcon';
import { navigateTo } from '../utils/navigation';
import { scoreSearchMatch, matchesPhone } from '../utils/search';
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
  const { categories, listings, advertisements, bloodRequests, emergencyNumbers, villageNews, isAdActiveNow } = useDirectory();
  const { preferences, marketplaceItems, realEstateListings, jobPosts } = useCommunityHub();
  const { trains } = useLiveUpdates();
  const { memorials } = useSadaqah();
  const urgentBloodCount = useMemo(() => bloodRequests.filter(r => r.status === 'urgent').length, [bloodRequests]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchTab, setSearchTab] = useState<'all' | 'services' | 'urgent_trains' | 'market' | 'community'>('all');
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

  // Unified Arabic-normalized, diacritic-insensitive, synonym & typo-tolerant live homepage search
  const unifiedSearch = useMemo(() => {
    const q = deferredQuery.trim();
    if (!q) {
      return {
        categories: [] as typeof categories,
        listings: [] as Listing[],
        emergency: [] as typeof emergencyNumbers,
        trains: [] as typeof trains,
        memorials: [] as typeof memorials,
        news: [] as typeof villageNews,
        market: [] as typeof marketplaceItems,
        realestate: [] as typeof realEstateListings,
        jobs: [] as typeof jobPosts,
        total: 0
      };
    }

    const matchedCategories = categories
      .filter(c => c.isActive !== false)
      .map(c => ({ c, s: scoreSearchMatch([c.nameAr, c.descriptionAr, ...(c.subcategories || [])], q) }))
      .filter(x => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .map(x => x.c);

    const matchedListings = listings
      .filter(l => l.status !== 'hidden')
      .map(l => {
        const textScore = scoreSearchMatch([l.name, l.titleOrSpecialty, l.subcategoryId, l.address, l.description], q);
        const phoneHit = matchesPhone(l.phone, q) || matchesPhone(l.whatsapp, q);
        const s = Math.max(textScore, phoneHit ? 95 : 0) + (l.isVerified ? 4 : 0);
        return { l, s };
      })
      .filter(x => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .map(x => x.l);

    const matchedEmergency = emergencyNumbers.filter(
      em => scoreSearchMatch([em.titleAr, em.descriptionAr, 'طوارئ اسعاف نجده مطافي'], q) > 0 || matchesPhone(em.phone, q)
    );

    const matchedTrains = trains.filter(
      t => t.isActive && scoreSearchMatch([`قطار ${t.trainNumber}`, t.fromStation, t.toStation, t.trainType, t.notes, 'قطارات محطه'], q) > 0
    );

    const matchedMemorials = memorials.filter(
      m => m.status === 'approved' && scoreSearchMatch([m.fullName, m.relationNote, m.bio, 'صدقه جاريه متوفي دعاء'], q) > 0
    );

    const matchedNews = villageNews.filter(n => scoreSearchMatch([n.title, n.summary, n.content], q) > 0).slice(0, 4);
    const matchedMarket = marketplaceItems
      .filter(m => m.status === 'active' && scoreSearchMatch([m.title, m.description], q) > 0)
      .slice(0, 4);
    const matchedRealEstate = realEstateListings
      .filter(r => r.status === 'active' && scoreSearchMatch([r.title, r.location, r.description], q) > 0)
      .slice(0, 4);
    const matchedJobs = jobPosts
      .filter(j => j.status === 'active' && scoreSearchMatch([j.title, j.companyOrPerson, j.requirements], q) > 0)
      .slice(0, 4);

    const total =
      matchedCategories.length +
      matchedListings.length +
      matchedEmergency.length +
      matchedTrains.length +
      matchedMemorials.length +
      matchedNews.length +
      matchedMarket.length +
      matchedRealEstate.length +
      matchedJobs.length;

    return {
      categories: matchedCategories,
      listings: matchedListings,
      emergency: matchedEmergency,
      trains: matchedTrains,
      memorials: matchedMemorials,
      news: matchedNews,
      market: matchedMarket,
      realestate: matchedRealEstate,
      jobs: matchedJobs,
      total
    };
  }, [deferredQuery, categories, listings, emergencyNumbers, trains, memorials, villageNews, marketplaceItems, realEstateListings, jobPosts]);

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

      {/* Live Unified Homepage Search Results when user types */}
      {searchQuery.trim() && (
        <section className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 border border-emerald-200 dark:border-emerald-900/60 shadow-xl space-y-4 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
              <span>نتائج البحث الشامل لـ «{searchQuery}»</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold tabular-nums">
                {unifiedSearch.total} نتيجة
              </span>
            </h2>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchTab('all');
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              <span>مسح البحث</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Search Type Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5 max-w-full overscroll-x-contain">
            {[
              { id: 'all' as const, label: `الكل (${unifiedSearch.total})` },
              {
                id: 'services' as const,
                label: `الخدمات والأقسام (${unifiedSearch.listings.length + unifiedSearch.categories.length})`
              },
              {
                id: 'urgent_trains' as const,
                label: `طوارئ وقطارات (${unifiedSearch.emergency.length + unifiedSearch.trains.length})`
              },
              {
                id: 'market' as const,
                label: `سوق وعقار ووظائف (${unifiedSearch.market.length + unifiedSearch.realestate.length + unifiedSearch.jobs.length})`
              },
              {
                id: 'community' as const,
                label: `أخبار وصدقة جارية (${unifiedSearch.news.length + unifiedSearch.memorials.length})`
              }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSearchTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  searchTab === tab.id
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {unifiedSearch.total > 0 ? (
            <div className="space-y-5">
              {/* Matching Categories */}
              {(searchTab === 'all' || searchTab === 'services') && unifiedSearch.categories.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-black text-emerald-700 dark:text-emerald-400">الأقسام المطابقة</div>
                  <div className="flex flex-wrap gap-2">
                    {unifiedSearch.categories.slice(0, 6).map(cat => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleOpenCategory(cat.id)}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60 hover:border-emerald-500 text-xs font-black text-emerald-900 dark:text-emerald-200 cursor-pointer"
                      >
                        <CategoryIconBadge category={cat} size="sm" />
                        <span>{cat.nameAr}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Matching Emergency & Trains */}
              {(searchTab === 'all' || searchTab === 'urgent_trains') &&
                (unifiedSearch.emergency.length > 0 || unifiedSearch.trains.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {unifiedSearch.emergency.slice(0, 4).map(em => (
                      <a
                        key={em.id}
                        href={`tel:${em.phone}`}
                        className="rounded-2xl bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 p-3 flex items-center justify-between gap-2 hover:border-rose-500 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-rose-900 dark:text-rose-200 truncate">{em.titleAr}</div>
                          <div className="text-[11px] text-rose-700/80 dark:text-rose-300/80 truncate">{em.descriptionAr}</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-xl bg-rose-600 text-white font-mono text-xs font-black shrink-0" dir="ltr">
                          {em.phone}
                        </span>
                      </a>
                    ))}
                    {unifiedSearch.trains.slice(0, 4).map(t => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => navigateTo({ page: 'trains' })}
                        className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 p-3 flex items-center justify-between gap-2 text-right hover:border-emerald-500 cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                            قطار {t.trainNumber} ({t.fromStation} ← {t.toStation})
                          </div>
                          <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold">
                            قيام {t.departureTime} • {t.trainType}
                          </div>
                        </div>
                        <TrainFront className="w-4 h-4 text-emerald-700 dark:text-amber-300 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

              {/* Matching Listings */}
              {(searchTab === 'all' || searchTab === 'services') && unifiedSearch.listings.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-black text-slate-700 dark:text-slate-300">
                    الأرقام والخدمات ({unifiedSearch.listings.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {unifiedSearch.listings.slice(0, 12).map(listing => (
                      <ListingCard
                        key={listing.id}
                        listing={listing}
                        onOpenDetails={handleSelectWithHistory}
                        onCopyPhone={onCopyPhone}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Matching Market, Real Estate & Jobs */}
              {(searchTab === 'all' || searchTab === 'market') &&
                (unifiedSearch.market.length > 0 || unifiedSearch.realestate.length > 0 || unifiedSearch.jobs.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {unifiedSearch.market.map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => navigateTo({ page: 'marketplace' })}
                        className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 text-right hover:border-amber-400 cursor-pointer"
                      >
                        <div className="text-[10px] font-black text-amber-600">سوق شها</div>
                        <div className="text-xs font-black text-slate-900 dark:text-white truncate">{m.title}</div>
                      </button>
                    ))}
                    {unifiedSearch.realestate.map(r => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => navigateTo({ page: 'realestate' })}
                        className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 text-right hover:border-emerald-400 cursor-pointer"
                      >
                        <div className="text-[10px] font-black text-emerald-600">عقارات شها</div>
                        <div className="text-xs font-black text-slate-900 dark:text-white truncate">{r.title}</div>
                      </button>
                    ))}
                    {unifiedSearch.jobs.map(j => (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => navigateTo({ page: 'jobs' })}
                        className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 text-right hover:border-sky-400 cursor-pointer"
                      >
                        <div className="text-[10px] font-black text-sky-600">وظائف شها</div>
                        <div className="text-xs font-black text-slate-900 dark:text-white truncate">{j.title}</div>
                      </button>
                    ))}
                  </div>
                )}

              {/* Matching News & Sadaqah Memorials */}
              {(searchTab === 'all' || searchTab === 'community') &&
                (unifiedSearch.news.length > 0 || unifiedSearch.memorials.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {unifiedSearch.memorials.slice(0, 4).map(mem => (
                      <button
                        key={mem.id}
                        type="button"
                        onClick={() => navigateTo({ page: 'sadaqah', memorialId: mem.id })}
                        className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 p-3 text-right hover:border-emerald-500 cursor-pointer"
                      >
                        <div className="text-[10px] font-black text-emerald-700 dark:text-amber-300">صدقة جارية</div>
                        <div className="text-xs font-black text-slate-900 dark:text-white truncate">{mem.fullName}</div>
                      </button>
                    ))}
                    {unifiedSearch.news.map(n => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => navigateTo({ page: 'news', articleId: n.id })}
                        className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 text-right hover:border-amber-400 cursor-pointer"
                      >
                        <div className="text-[10px] font-black text-amber-600">أخبار شها</div>
                        <div className="text-xs font-black text-slate-900 dark:text-white truncate">{n.title}</div>
                      </button>
                    ))}
                  </div>
                )}
            </div>
          ) : (
            <div className="py-8 text-center space-y-2">
              <p className="text-slate-600 dark:text-slate-300 text-xs font-bold">
                لا توجد نتائج مطابقة لـ «{searchQuery}» حالياً.
              </p>
              <p className="text-[11px] text-slate-400">
                جرب البحث بكلمة أقصر مثل: دكتور، صيدلية، قطار، إسعاف، أو صدقة جارية.
              </p>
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
