import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  X,
  Phone,
  ChevronLeft,
  Globe,
  PhoneCall,
  Newspaper,
  Megaphone,
  Store,
  Building,
  Briefcase,
  HelpCircle,
  Droplet,
  TrainFront,
  Heart
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { useCommunityHub } from '../../context/CommunityHubContext';
import { useLiveUpdates } from '../../context/LiveUpdatesContext';
import { useSadaqah } from '../../context/SadaqahContext';
import { Listing } from '../../types';
import { navigateTo } from '../../utils/navigation';
import { matchesQuery, matchesPhone, scoreSearchMatch } from '../../utils/search';
import { IconicVerifiedBadge } from './IconicVerifiedBadge';

interface SpotlightSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectListing: (listing: Listing) => void;
  onCallListing?: (listing: Listing) => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type SearchTab = 'all' | 'listings' | 'news_ads' | 'market_jobs' | 'emergency_blood' | 'community';

export const SpotlightSearchModal: React.FC<SpotlightSearchModalProps> = ({
  isOpen,
  onClose,
  onSelectListing,
  onCallListing
}) => {
  const {
    listings,
    categories,
    emergencyNumbers,
    communityPages,
    villageNews,
    advertisements,
    bloodRequests
  } = useDirectory();

  const {
    marketplaceItems,
    realEstateListings,
    jobPosts,
    questions
  } = useCommunityHub();

  const { trains } = useLiveUpdates();
  const { memorials } = useSadaqah();

  const [query, setQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<SearchTab>('all');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setSelectedFilter('all');
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const trimmed = query.trim();

  const filteredCategories = useMemo(() => {
    if (!trimmed) return [];
    return categories
      .filter(c => c.isActive !== false)
      .map(c => ({ c, s: scoreSearchMatch([c.nameAr, c.descriptionAr, ...(c.subcategories || [])], trimmed) }))
      .filter(x => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
      .map(x => x.c);
  }, [categories, trimmed]);

  const filteredListings = useMemo(() => {
    if (!trimmed) return listings.filter(l => l.status !== 'hidden').slice(0, 5);
    return listings
      .filter(l => l.status !== 'hidden')
      .map(l => {
        const s =
          Math.max(
            scoreSearchMatch([l.name, l.titleOrSpecialty, l.subcategoryId, l.address, l.description], trimmed),
            matchesPhone(l.phone, trimmed) || matchesPhone(l.whatsapp, trimmed) ? 95 : 0
          ) + (l.isVerified ? 4 : 0);
        return { l, s };
      })
      .filter(x => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 8)
      .map(x => x.l);
  }, [listings, trimmed]);

  const filteredNews = useMemo(() => {
    if (!trimmed) return [];
    return villageNews
      .filter(n => matchesQuery(n.title, trimmed) || matchesQuery(n.summary, trimmed) || matchesQuery(n.content, trimmed))
      .slice(0, 4);
  }, [villageNews, trimmed]);

  const filteredAds = useMemo(() => {
    if (!trimmed) return [];
    return advertisements
      .filter(a => a.isActive && (matchesQuery(a.title, trimmed) || matchesQuery(a.subtitle, trimmed) || matchesQuery(a.description, trimmed)))
      .slice(0, 4);
  }, [advertisements, trimmed]);

  const filteredMarket = useMemo(() => {
    if (!trimmed) return [];
    return marketplaceItems
      .filter(m => m.status === 'active' && (matchesQuery(m.title, trimmed) || matchesQuery(m.description, trimmed)))
      .slice(0, 4);
  }, [marketplaceItems, trimmed]);

  const filteredRealEstate = useMemo(() => {
    if (!trimmed) return [];
    return realEstateListings
      .filter(r => r.status === 'active' && (matchesQuery(r.title, trimmed) || matchesQuery(r.location, trimmed) || matchesQuery(r.description, trimmed)))
      .slice(0, 4);
  }, [realEstateListings, trimmed]);

  const filteredJobs = useMemo(() => {
    if (!trimmed) return [];
    return jobPosts
      .filter(j => j.status === 'active' && (matchesQuery(j.title, trimmed) || matchesQuery(j.companyOrPerson, trimmed) || matchesQuery(j.requirements, trimmed)))
      .slice(0, 4);
  }, [jobPosts, trimmed]);

  const filteredEmergency = useMemo(() => {
    if (!trimmed) return [];
    return emergencyNumbers.filter(
      em => matchesQuery(em.titleAr, trimmed) || matchesPhone(em.phone, trimmed) || matchesQuery(em.descriptionAr, trimmed)
    );
  }, [emergencyNumbers, trimmed]);

  const filteredBlood = useMemo(() => {
    if (!trimmed) return [];
    return bloodRequests.filter(
      b => matchesQuery(b.bloodGroup, trimmed) || matchesQuery(b.hospital, trimmed) || matchesQuery(b.notes, trimmed)
    );
  }, [bloodRequests, trimmed]);

  const filteredTrains = useMemo(() => {
    if (!trimmed) return [];
    return trains
      .filter(t => t.isActive && scoreSearchMatch([`قطار ${t.trainNumber}`, t.fromStation, t.toStation, t.trainType, 'قطارات محطه'], trimmed) > 0)
      .slice(0, 4);
  }, [trains, trimmed]);

  const filteredMemorials = useMemo(() => {
    if (!trimmed) return [];
    return memorials
      .filter(m => m.status === 'approved' && scoreSearchMatch([m.fullName, m.relationNote, m.bio, 'صدقه جاريه متوفي دعاء'], trimmed) > 0)
      .slice(0, 4);
  }, [memorials, trimmed]);

  const filteredQuestions = useMemo(() => {
    if (!trimmed) return [];
    return questions
      .filter(q => q.status !== 'hidden' && (matchesQuery(q.title, trimmed) || matchesQuery(q.details, trimmed)))
      .slice(0, 4);
  }, [questions, trimmed]);

  const filteredPages = useMemo(() => {
    if (!trimmed) return [];
    return communityPages.filter(
      p => p.isActive && (matchesQuery(p.name, trimmed) || matchesQuery(p.description, trimmed))
    );
  }, [communityPages, trimmed]);

  if (!isOpen) return null;

  const showListings = selectedFilter === 'all' || selectedFilter === 'listings';
  const showNewsAds = selectedFilter === 'all' || selectedFilter === 'news_ads';
  const showMarketJobs = selectedFilter === 'all' || selectedFilter === 'market_jobs';
  const showEmergencyBlood = selectedFilter === 'all' || selectedFilter === 'emergency_blood';
  const showCommunity = selectedFilter === 'all' || selectedFilter === 'community';

  const totalResults =
    (showListings ? filteredListings.length + filteredCategories.length : 0) +
    (showNewsAds ? filteredNews.length + filteredAds.length : 0) +
    (showMarketJobs ? filteredMarket.length + filteredRealEstate.length + filteredJobs.length : 0) +
    (showEmergencyBlood ? filteredEmergency.length + filteredBlood.length + filteredTrains.length : 0) +
    (showCommunity ? filteredQuestions.length + filteredPages.length + filteredMemorials.length : 0);

  const tabs: { id: SearchTab; label: string }[] = [
    { id: 'all', label: 'الكل' },
    { id: 'listings', label: 'خدمات وأقسام' },
    { id: 'news_ads', label: 'أخبار وعروض' },
    { id: 'market_jobs', label: 'سوق وعقار ووظائف' },
    { id: 'emergency_blood', label: 'طوارئ وبنك الدم' },
    { id: 'community', label: 'اسأل القرية' }
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-md animate-fade-in"
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] animate-scale-up mt-4 sm:mt-0"
        onClick={e => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="w-10 h-10 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Search className="w-5 h-5" />
          </div>

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="بحث ذكي في شها ون (دكتور/طبيب، صيدلية، عقار، وظيفة، خبر، طوارئ...)"
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base font-bold text-slate-900 dark:text-white placeholder-slate-400 outline-none"
          />

          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1.5 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 cursor-pointer"
              title="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-mono text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedFilter(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                selectedFilter === t.id
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Results Body */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          {showListings && filteredCategories.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-black text-emerald-700 dark:text-emerald-400 px-1">أقسام الخدمات</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredCategories.map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      navigateTo({ page: 'category', categoryId: cat.id });
                      onClose();
                    }}
                    className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-between text-right hover:border-emerald-500 cursor-pointer"
                  >
                    <span className="text-xs font-black text-slate-900 dark:text-white">{cat.nameAr}</span>
                    <ChevronLeft className="w-4 h-4 text-emerald-600 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {showListings && filteredListings.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-black text-slate-500 px-1">
                {trimmed ? 'مقدمو الخدمات والمحلات' : 'خدمات مقترحة'}
              </div>
              <div className="space-y-2">
                {filteredListings.map(item => (
                  <div
                    key={item.id}
                    onClick={() => {
                      onSelectListing(item);
                      onClose();
                    }}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 hover:border-emerald-400 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-black text-slate-900 dark:text-white truncate">{item.name}</span>
                        {item.isVerified && <IconicVerifiedBadge size="xs" />}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.titleOrSpecialty || item.address}
                      </p>
                    </div>
                    {item.phone && (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          onCallListing?.(item);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{item.phone}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {showNewsAds && (filteredNews.length > 0 || filteredAds.length > 0) && (
            <div className="space-y-2">
              <div className="text-[11px] font-black text-slate-500 px-1">الأخبار والعروض</div>
              {filteredNews.map(n => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    navigateTo({ page: 'news', articleId: n.id });
                    onClose();
                  }}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-right gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Newspaper className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{n.title}</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
              {filteredAds.map(a => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    navigateTo({ page: 'ads' });
                    onClose();
                  }}
                  className="w-full p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 flex items-center justify-between text-right gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Megaphone className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{a.title}</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-amber-500 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {showMarketJobs && (filteredMarket.length > 0 || filteredRealEstate.length > 0 || filteredJobs.length > 0) && (
            <div className="space-y-2">
              <div className="text-[11px] font-black text-slate-500 px-1">السوق والعقارات والوظائف</div>
              {filteredMarket.map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    navigateTo({ page: 'marketplace' });
                    onClose();
                  }}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-right gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Store className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-xs font-bold truncate">{m.title}</span>
                  </div>
                  <span className="text-[11px] font-black text-emerald-700 shrink-0">
                    {m.price ? `${m.price} ج.م` : 'استبدال'}
                  </span>
                </button>
              ))}
              {filteredRealEstate.map(r => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    navigateTo({ page: 'realestate' });
                    onClose();
                  }}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-right gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Building className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="text-xs font-bold truncate">{r.title}</span>
                  </div>
                  <span className="text-[11px] font-black text-emerald-700 shrink-0">{r.price.toLocaleString()} ج.م</span>
                </button>
              ))}
              {filteredJobs.map(j => (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => {
                    navigateTo({ page: 'jobs' });
                    onClose();
                  }}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-right gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Briefcase className="w-4 h-4 text-sky-600 shrink-0" />
                    <span className="text-xs font-bold truncate">{j.title}</span>
                  </div>
                  <span className="text-[11px] font-bold text-slate-500 shrink-0">{j.companyOrPerson}</span>
                </button>
              ))}
            </div>
          )}

          {showEmergencyBlood && (filteredEmergency.length > 0 || filteredBlood.length > 0) && (
            <div className="space-y-2">
              <div className="text-[11px] font-black text-rose-600 px-1">أرقام الطوارئ وبنك الدم</div>
              {filteredEmergency.map(em => (
                <a
                  key={em.id}
                  href={`tel:${em.phone}`}
                  className="w-full p-3 rounded-2xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/70 dark:border-red-800/50 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <PhoneCall className="w-4 h-4 text-red-600 shrink-0" />
                    <span className="text-xs font-black text-slate-900 dark:text-white truncate">{em.titleAr}</span>
                  </div>
                  <span className="font-mono font-black text-xs px-2.5 py-1 rounded-lg bg-red-600 text-white shrink-0">
                    {em.phone}
                  </span>
                </a>
              ))}
              {filteredBlood.map(b => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    navigateTo({ page: 'blood' });
                    onClose();
                  }}
                  className="w-full p-3 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/50 flex items-center justify-between text-right gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Droplet className="w-4 h-4 text-rose-600 shrink-0" />
                    <span className="text-xs font-bold truncate">مطلوب فصيلة {b.bloodGroup} — {b.hospital}</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-rose-500 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {showEmergencyBlood && filteredTrains.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-black text-emerald-700 dark:text-emerald-400 px-1">مواعيد القطارات</div>
              {filteredTrains.map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    navigateTo({ page: 'trains' });
                    onClose();
                  }}
                  className="w-full p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800 flex items-center justify-between text-right gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <TrainFront className="w-4 h-4 text-emerald-700 dark:text-amber-300 shrink-0" />
                    <span className="text-xs font-bold truncate">
                      قطار {t.trainNumber} ({t.fromStation} ← {t.toStation})
                    </span>
                  </div>
                  <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-300 shrink-0">
                    قيام {t.departureTime}
                  </span>
                </button>
              ))}
            </div>
          )}

          {showCommunity && (filteredQuestions.length > 0 || filteredPages.length > 0 || filteredMemorials.length > 0) && (
            <div className="space-y-2">
              <div className="text-[11px] font-black text-slate-500 px-1">المجتمع والصدقة الجارية</div>
              {filteredMemorials.map(mem => (
                <button
                  key={mem.id}
                  type="button"
                  onClick={() => {
                    navigateTo({ page: 'sadaqah', memorialId: mem.id });
                    onClose();
                  }}
                  className="w-full p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800 flex items-center justify-between text-right gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Heart className="w-4 h-4 text-emerald-700 dark:text-amber-300 shrink-0" />
                    <span className="text-xs font-bold truncate">{mem.fullName}</span>
                  </div>
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold shrink-0">صدقة جارية</span>
                </button>
              ))}
              {filteredQuestions.map(q => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    navigateTo({ page: 'home' });
                    onClose();
                  }}
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-right gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-xs font-bold truncate">{q.title}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{q.answers.length} إجابة</span>
                </button>
              ))}
              {filteredPages.map(p => (
                <a
                  key={p.id}
                  href={/^https?:\/\//i.test(p.url) ? p.url : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Globe className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="text-xs font-bold truncate">{p.name}</span>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </a>
              ))}
            </div>
          )}

          {trimmed && totalResults === 0 && (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-black text-slate-700 dark:text-slate-200">
                لم نجد نتائج مطابقة لـ «{query}»
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                جرب البحث بكلمات مثل: دكتور، صيدلية، إسعاف، عقار، وظيفة، أو رقم هاتف.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
