import React, { useState, useMemo, useEffect } from 'react';
import { useDirectory } from '../context/DirectoryContext';
import { Breadcrumbs } from '../components/common/Breadcrumbs';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { Pagination } from '../components/common/Pagination';
import { ListingCard } from '../components/listings/ListingCard';
import { CategoryIconBadge } from '../components/common/CategoryIcon';
import { Listing } from '../types';
import { navigateTo, updateSeoMeta } from '../utils/navigation';
import { buildUniversalSearchIndex, runUniversalSearchSync } from '../utils/universalSearchEngine';
import { getAvailabilityStatus } from '../utils/availability';
import {
  Sparkles,
  TrendingUp,
  Clock,
  ShieldCheck,
  Search,
  PlusCircle,
  Share2,
  X,
  MessageCircle,
  RotateCcw,
  Scale
} from 'lucide-react';
import { FeedAdCard } from '../components/ads/FeedAdCard';
import { HorizontalScrollStrip } from '../components/common/HorizontalScrollStrip';
import { ServiceComparisonDrawer } from '../components/common/ServiceComparisonDrawer';

interface CategoryPageProps {
  categoryId: string;
  initialSubcategory?: string;
  onSelectListing: (listing: Listing) => void;
  onOpenAddService: (defaultCategoryId?: string) => void;
  onCopyPhone: (phone: string) => void;
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const CategoryPage: React.FC<CategoryPageProps> = ({
  categoryId,
  initialSubcategory,
  onSelectListing,
  onOpenAddService,
  onCopyPhone,
  onShowToast
}) => {
  const { categories, listings, isAdmin, advertisements, isAdActiveNow } = useDirectory();

  // Find Category object
  const category = useMemo(() => {
    return categories.find(c => c.id === categoryId) || categories[0];
  }, [categories, categoryId]);

  // Find active promo ad targeted for this category or general feed
  const categoryAd = useMemo(() => {
    return advertisements.find(
      ad => (ad.targetCategory === category.id || ad.placement === 'feed_interstitial' || ad.placement === 'category_page') && isAdActiveNow(ad)
    );
  }, [advertisements, category.id, isAdActiveNow]);

  // Filters & State
  const [selectedSub, setSelectedSub] = useState<string | null>(initialSubcategory || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isOpenNowOnly, setIsOpenNowOnly] = useState(false);
  const [hasWhatsappOnly, setHasWhatsappOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'all' | 'popular' | 'latest' | 'verified'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [compareItems, setCompareItems] = useState<Listing[]>([]);
  const [isCompareOpen, setIsCompareOpen] = useState(false);

  const handleToggleCompare = (listing: Listing) => {
    setCompareItems((prev) => {
      if (prev.some((i) => i.id === listing.id)) {
        return prev.filter((i) => i.id !== listing.id);
      }
      if (prev.length >= 3) {
        onShowToast('يمكنك مقارنة 3 خدمات كحد أقصى في المرة الواحدة.', 'info');
        return prev;
      }
      onShowToast(`تمت إضافة «${listing.name}» للمقارنة الذكية.`, 'success');
      return [...prev, listing];
    });
  };

  const PAGE_SIZE = 12;

  // Sync initialSubcategory if changed from route
  useEffect(() => {
    if (initialSubcategory !== undefined) {
      setSelectedSub(initialSubcategory || null);
      setCurrentPage(1);
    }
  }, [initialSubcategory]);

  // Update SEO Meta dynamically
  useEffect(() => {
    if (category) {
      updateSeoMeta(category.nameAr, category.descriptionAr);
    }
  }, [category]);

  // Category-scoped listings & compiled smart search index
  const categoryListings = useMemo(() => {
    return listings.filter(item => {
      if (item.categoryId !== category.id) return false;
      if (item.status === 'hidden' && !isAdmin) return false;
      return true;
    });
  }, [listings, category.id, isAdmin]);

  const categorySearchIndex = useMemo(() => {
    return buildUniversalSearchIndex({
      categories: [category],
      listings: categoryListings,
      emergencyNumbers: [],
      trains: [],
      bloodRequests: [],
      memorials: [],
      villageNews: [],
      advertisements: [],
      marketplaceItems: [],
      realEstateListings: [],
      jobPosts: [],
      questions: [],
      communityPages: []
    });
  }, [categoryListings, category]);

  const openNowCount = useMemo(() => {
    return categoryListings.filter(item => getAvailabilityStatus(item.workingHours).isOpen).length;
  }, [categoryListings]);

  // Reset page number on filter changes
  const handleSubChange = (sub: string | null) => {
    setSelectedSub(sub);
    setCurrentPage(1);
    navigateTo({ page: 'category', categoryId: category.id, subcategory: sub || undefined }, true);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  };

  const handleSortChange = (sort: 'all' | 'popular' | 'latest' | 'verified') => {
    setSortBy(sort);
    setCurrentPage(1);
  };

  const hasActiveFilters = Boolean(
    selectedSub || searchQuery.trim() || isOpenNowOnly || hasWhatsappOnly || sortBy !== 'all'
  );

  const handleResetFilters = () => {
    setSelectedSub(null);
    setSearchQuery('');
    setIsOpenNowOnly(false);
    setHasWhatsappOnly(false);
    setSortBy('all');
    setCurrentPage(1);
    navigateTo({ page: 'category', categoryId: category.id }, true);
  };

  // Filter & rank listings (with Universal Smart Search for Arabic/English/fuzzy queries)
  const filteredListings = useMemo(() => {
    let base: Listing[] = categoryListings;
    const trimmed = searchQuery.trim();

    if (trimmed) {
      const response = runUniversalSearchSync(
        categorySearchIndex,
        trimmed,
        { scope: 'services', categoryId: category.id, limit: 200 }
      );
      base = response.results
        .filter(r => r.domain === 'listing' && r.listing)
        .map(r => r.listing as Listing);
    }

    const filtered = base.filter(item => {
      if (selectedSub && item.subcategoryId !== selectedSub) return false;
      if (sortBy === 'verified' && !item.isVerified) return false;
      if (hasWhatsappOnly && !item.whatsapp) return false;
      if (isOpenNowOnly && !getAvailabilityStatus(item.workingHours).isOpen) return false;
      return true;
    });

    if (trimmed && sortBy === 'all') {
      // Preserve smart relevance order when searching
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      if (sortBy === 'popular') {
        return (b.viewsCount || 0) + (b.callsCount || 0) * 2 - ((a.viewsCount || 0) + (a.callsCount || 0) * 2);
      }
      if (sortBy === 'latest') {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
    });
  }, [categoryListings, categorySearchIndex, selectedSub, searchQuery, sortBy, isOpenNowOnly, hasWhatsappOnly]);

  // Paginated slice
  const paginatedListings = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredListings.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredListings, currentPage]);

  const handleShareCategory = () => {
    if (navigator.share) {
      navigator.share({
        title: `${category.nameAr} - SHAHA ONE - شها ون`,
        text: `تصفح أرقام وخدمات ${category.nameAr} في شها ون:`,
        url: window.location.href
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      onShowToast('تم نسخ رابط هذا القسم لمشاركته بنجاح!', 'success');
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {/* 1. Native Top Bar with Back Button */}
      <NativeTopBar
        title={category.nameAr}
        subtitle={category.descriptionAr}
        backLabel="أقسام الدليل"
        backRoute={{ page: 'categories' }}
        category={category}
        badgeText={`${filteredListings.length} مسجل`}
        badgeVariant="emerald"
        onShare={handleShareCategory}
      />

      {/* 2. Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: 'أقسام الدليل', route: { page: 'categories' as const } },
          { label: category.nameAr, route: selectedSub ? { page: 'category' as const, categoryId: category.id } : undefined },
          ...(selectedSub ? [{ label: selectedSub }] : [])
        ]}
      />

      {/* 3. Category Header Card (Liquid Glass) */}
      <div className="card-luxe rounded-3xl p-5 sm:p-7 relative overflow-hidden">
        <div className="absolute inset-0 brand-pattern opacity-[0.04] pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <CategoryIconBadge category={category} size="xl" variant="gradient" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {category.nameAr}
                </h1>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50">
                  {filteredListings.length} مسجل
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                {category.descriptionAr}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleShareCategory}
              className="min-h-[44px] min-w-[44px] px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0 active:scale-95 touch-manipulation"
              title="مشاركة رابط القسم"
            >
              <Share2 className="w-4 h-4" />
              <span className="hidden sm:inline">مشاركة القسم</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAddService(category.id)}
              className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black shadow-sm active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
            >
              <PlusCircle className="w-4 h-4" />
              <span>إضافة رقم هنا</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Smart Search & Filter Bar */}
      <div className="card-luxe p-4 sm:p-5 rounded-3xl space-y-4">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={`ابحث بالاسم أو التخصص أو الرقم في ${category.nameAr}...`}
            className="w-full pl-10 pr-11 py-3.5 rounded-2xl text-xs sm:text-sm bg-slate-50/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-slate-900 dark:text-white min-h-[48px]"
          />
          <Search className="w-4 h-4 text-emerald-700/70 dark:text-emerald-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          {searchQuery && (
            <button
              type="button"
              onClick={() => handleSearchChange('')}
              aria-label="مسح البحث"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 absolute left-2 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {category.subcategories && category.subcategories.length > 0 && (
          <HorizontalScrollStrip contentClassName="flex items-center gap-2 pb-1.5" ariaLabel="التخصصات الفرعية">
            <button
              type="button"
              onClick={() => handleSubChange(null)}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-black shrink-0 transition-all inline-flex items-center justify-center cursor-pointer active:scale-95 touch-manipulation ${
                selectedSub === null
                  ? 'bg-emerald-700 text-white shadow-sm shadow-emerald-700/25'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
              }`}
            >
              كل التخصصات ({categoryListings.length})
            </button>
            {category.subcategories.map((sub, idx) => {
              const count = categoryListings.filter(l => l.subcategoryId === sub).length;
              const isSelected = selectedSub === sub;
              return (
                <button
                  type="button"
                  key={idx}
                  onClick={() => handleSubChange(isSelected ? null : sub)}
                  className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs font-bold shrink-0 transition-all inline-flex items-center justify-center cursor-pointer active:scale-95 touch-manipulation ${
                    isSelected
                      ? 'bg-emerald-700 text-white shadow-sm shadow-emerald-700/25 font-black'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                  }`}
                >
                  {sub} {count > 0 && `(${count})`}
                </button>
              );
            })}
          </HorizontalScrollStrip>
        )}

        {/* Sorting & Quick Filter Chips */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800 overflow-x-auto">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'all', label: 'الكل', icon: Sparkles },
              { id: 'popular', label: 'الأكثر طلباً', icon: TrendingUp },
              { id: 'latest', label: 'الأحدث', icon: Clock },
              { id: 'verified', label: 'الموثقة فقط', icon: ShieldCheck }
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = sortBy === tab.id;
              return (
                <button
                  type="button"
                  key={tab.id}
                  onClick={() => handleSortChange(tab.id as 'all' | 'popular' | 'latest' | 'verified')}
                  className={`min-h-[40px] flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer active:scale-95 touch-manipulation ${
                    isActive
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100/70 dark:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}

            {/* Open Now Instant Filter Toggle */}
            <button
              type="button"
              onClick={() => {
                setIsOpenNowOnly(v => !v);
                setCurrentPage(1);
              }}
              className={`min-h-[40px] flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer active:scale-95 touch-manipulation border ${
                isOpenNowOnly
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                  : 'text-emerald-800 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800/60 hover:bg-emerald-100/80'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isOpenNowOnly ? 'bg-white' : 'bg-emerald-500 animate-pulse'}`} />
              <span>مفتوح الآن</span>
              {openNowCount > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black tabular-nums ${isOpenNowOnly ? 'bg-white/20 text-white' : 'bg-emerald-200/70 dark:bg-emerald-900/80'}`}>
                  {openNowCount}
                </span>
              )}
            </button>

            {/* WhatsApp Available Instant Filter */}
            <button
              type="button"
              onClick={() => {
                setHasWhatsappOnly(v => !v);
                setCurrentPage(1);
              }}
              className={`min-h-[40px] flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer active:scale-95 touch-manipulation border ${
                hasWhatsappOnly
                  ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                  : 'text-teal-800 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/40 border-teal-200/70 dark:border-teal-800/60 hover:bg-teal-100/70'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>واتساب</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[40px] flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold shrink-0 text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/60 hover:bg-rose-100/70 cursor-pointer active:scale-95 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>مسح</span>
              </button>
            )}
          </div>

          <div className="text-xs font-bold text-slate-400 shrink-0 tabular-nums">
            {filteredListings.length} نتيجة
          </div>
        </div>
      </div>

      {/* 5. Listings Cards Grid or Empty State */}
      {paginatedListings.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {categoryAd && currentPage === 1 && <FeedAdCard ad={categoryAd} />}
            {paginatedListings.map(listing => (
              <ListingCard
                key={listing.id}
                listing={listing}
                onOpenDetails={(item) => onSelectListing(item)}
                onCopyPhone={onCopyPhone}
                isCompared={compareItems.some(c => c.id === listing.id)}
                onToggleCompare={handleToggleCompare}
              />
            ))}
          </div>

          {/* 6. Pagination Bar */}
          <Pagination
            currentPage={currentPage}
            totalItems={filteredListings.length}
            pageSize={PAGE_SIZE}
            onPageChange={(page) => setCurrentPage(page)}
          />
        </>
      ) : (
        <div className="text-center py-14 card-luxe rounded-3xl p-8">
          <Search className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-1">
            لم نجد أرقاماً مسجلة تطابق هذا الفلتر
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mb-6">
            جرّب مسح الفلاتر أو أضف الرقم أو الخدمة مباشرة لتظهر لأهالي شها.
          </p>
          <div className="flex items-center justify-center gap-2.5 flex-wrap">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs active:scale-95 transition-all inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>عرض الكل</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenAddService(category.id)}
              className="px-5 py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-md shadow-emerald-700/20 active:scale-95 transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>إضافة رقم في قسم {category.nameAr}</span>
            </button>
          </div>
        </div>
      )}

      {/* Floating Smart Comparison Bar (Free Premium Feature) */}
      {compareItems.length > 0 && (
        <div className="fixed bottom-20 md:bottom-6 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-[95] max-w-xl mx-auto">
          <div className="rounded-2xl bg-emerald-950/95 backdrop-blur-xl text-white border border-amber-400/40 shadow-2xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
                <Scale className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-black truncate">
                  المقارنة الذكية ({compareItems.length}/3)
                </div>
                <div className="text-[10px] text-emerald-100/80 truncate">
                  {compareItems.map(i => i.name).join(' · ')}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsCompareOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer active:scale-95 transition-all"
              >
                قارن الآن
              </button>
              <button
                type="button"
                onClick={() => setCompareItems([])}
                aria-label="إلغاء المقارنة"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <ServiceComparisonDrawer
        items={compareItems}
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        onRemoveItem={(id) => setCompareItems((prev) => prev.filter((item) => item.id !== id))}
        onClearAll={() => {
          setCompareItems([]);
          setIsCompareOpen(false);
        }}
        onSelectListing={onSelectListing}
      />
    </div>
  );
};
