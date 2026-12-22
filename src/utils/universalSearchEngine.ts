/**
 * SHAHA ONE — Universal Smart Search Engine
 * Single source of truth for ALL search surfaces (Homepage HeroSearch & SpotlightSearchModal).
 *
 * Performance & Reliability Guarantees:
 * - Precomputed searchable index across all 12 platform domains (built once per corpus version).
 * - LRU Result Cache (max 80 entries) keyed by corpusVersion + normalizedQuery + filters (0ms repeat hits).
 * - Request Deduplication (inFlight Map) so identical concurrent queries execute ONCE.
 * - AbortController cancellation to drop stale searches immediately.
 * - Smart suggestions & transliteration hints ("قصدك...؟").
 */

import {
  Category,
  Listing,
  EmergencyNumber,
  VillageNews,
  Advertisement,
  BloodRequest,
  CommunityFacebookPage
} from '../types';
import {
  MarketplaceItem,
  RealEstateListing,
  JobPost,
  VillageQuestion
} from '../context/CommunityHubContext';
import { TrainScheduleItem } from '../context/LiveUpdatesContext';
import { SadaqahMemorial } from '../context/SadaqahContext';
import { parseWorkingHoursStatus } from './availability';
import {
  normalizeArabicText,
  matchesPhone,
  scoreSearchMatchDetailed,
  getTransliteratedArabicTerms,
  getTransliteratedLatinTerms,
  convertWrongKeyboardToArabic,
  convertWrongKeyboardToLatin,
  hasLatinChars,
  hasArabicChars,
  type MatchReason
} from './search';

export type UniversalDomain =
  | 'category'
  | 'listing'
  | 'emergency'
  | 'train'
  | 'blood'
  | 'sadaqah'
  | 'news'
  | 'ad'
  | 'marketplace'
  | 'realestate'
  | 'job'
  | 'question'
  | 'community_page';

export type SearchScopeFilter =
  | 'all'
  | 'services'
  | 'urgent_trains'
  | 'market_jobs'
  | 'news_ads'
  | 'sadaqah_community';

export type SearchSortMode = 'relevance' | 'rating' | 'verified';

export interface SearchFilterOptions {
  scope: SearchScopeFilter;
  categoryId?: string;
  verifiedOnly?: boolean;
  openNowOnly?: boolean;
  sortBy?: SearchSortMode;
  limit?: number;
}

export interface UniversalSearchResult {
  id: string;
  domain: UniversalDomain;
  scope: Exclude<SearchScopeFilter, 'all'>;
  title: string;
  subtitle: string;
  badge?: string;
  phone?: string;
  isVerified?: boolean;
  isOpenNow?: boolean;
  rating?: number;
  score: number;
  matchReason?: MatchReason;
  // Typed payloads for direct zero-latency navigation
  listing?: Listing;
  categoryId?: string;
  memorialId?: string;
  articleId?: string;
  externalUrl?: string;
}

export interface UniversalSearchCorpus {
  categories: Category[];
  listings: Listing[];
  emergencyNumbers: EmergencyNumber[];
  trains: TrainScheduleItem[];
  bloodRequests: BloodRequest[];
  memorials: SadaqahMemorial[];
  villageNews: VillageNews[];
  advertisements: Advertisement[];
  marketplaceItems: MarketplaceItem[];
  realEstateListings: RealEstateListing[];
  jobPosts: JobPost[];
  questions: VillageQuestion[];
  communityPages: CommunityFacebookPage[];
}

export interface UniversalSearchResponse {
  query: string;
  normalizedQuery: string;
  results: UniversalSearchResult[];
  countsByScope: Record<SearchScopeFilter, number>;
  transliterationHint?: string;
  autocompleteSuggestions: string[];
  didYouMean?: string[];
  fromCache: boolean;
  tookMs: number;
}

interface IndexedEntry {
  id: string;
  domain: UniversalDomain;
  scope: Exclude<SearchScopeFilter, 'all'>;
  title: string;
  subtitle: string;
  badge?: string;
  targets: (string | undefined)[];
  phone?: string;
  whatsapp?: string;
  isVerified?: boolean;
  isOpenNow?: boolean;
  rating?: number;
  boost: number;
  listing?: Listing;
  categoryId?: string;
  memorialId?: string;
  articleId?: string;
  externalUrl?: string;
}

export interface CompiledSearchIndex {
  version: string;
  entries: IndexedEntry[];
  vocabulary: string[];
}

/**
 * Compile all platform collections into a single flat searchable index ONCE per corpus update.
 */
export function buildUniversalSearchIndex(corpus: UniversalSearchCorpus): CompiledSearchIndex {
  const entries: IndexedEntry[] = [];
  const vocabSet = new Set<string>();

  const addVocab = (s?: string) => {
    if (!s) return;
    const trimmed = s.trim();
    if (trimmed.length >= 2 && trimmed.length <= 42) vocabSet.add(trimmed);
  };

  // 1. Categories (15 core sections)
  for (const cat of corpus.categories) {
    if (cat.isActive === false) continue;
    addVocab(cat.nameAr);
    entries.push({
      id: `cat_${cat.id}`,
      domain: 'category',
      scope: 'services',
      title: cat.nameAr,
      subtitle: cat.subcategories?.slice(0, 3).join(' · ') || cat.descriptionAr || 'قسم خدمات شها',
      badge: 'قسم رئيسي',
      targets: [cat.nameAr, cat.descriptionAr, ...(cat.subcategories || [])],
      boost: 8,
      categoryId: cat.id
    });
  }

  // 2. Service Listings (Doctors, Pharmacies, Shops, Craftsmen, etc.)
  for (const item of corpus.listings) {
    if (item.status === 'hidden') continue;
    addVocab(item.name);
    if (item.titleOrSpecialty) addVocab(item.titleOrSpecialty);
    const openNow = parseWorkingHoursStatus(item.workingHours).isAvailableNow;
    entries.push({
      id: `lst_${item.id}`,
      domain: 'listing',
      scope: 'services',
      title: item.name,
      subtitle: [item.titleOrSpecialty, item.address].filter(Boolean).join(' • ') || 'خدمة مسجلة بشها',
      badge: item.isVerified ? 'موثّق' : 'خدمة محلية',
      targets: [item.name, item.titleOrSpecialty, item.subcategoryId, item.address, item.description],
      phone: item.phone,
      whatsapp: item.whatsapp,
      isVerified: Boolean(item.isVerified),
      isOpenNow: openNow,
      rating: Number(item.rating || 0),
      boost: (item.isVerified ? 5 : 0) + (openNow ? 2 : 0),
      categoryId: item.categoryId,
      listing: item
    });
  }

  // 3. Emergency Numbers
  for (const em of corpus.emergencyNumbers) {
    addVocab(em.titleAr);
    entries.push({
      id: `em_${em.id}`,
      domain: 'emergency',
      scope: 'urgent_trains',
      title: em.titleAr,
      subtitle: em.descriptionAr || 'رقم طوارئ معتمد',
      badge: 'طوارئ',
      targets: [em.titleAr, em.descriptionAr, 'طوارئ اسعاف نجده مطافي شرطه مستشفي'],
      phone: em.phone,
      boost: 7
    });
  }

  // 4. Trains Hub + Live Train Schedules
  entries.push({
    id: 'train_hub',
    domain: 'train',
    scope: 'urgent_trains',
    title: 'مواعيد القطارات المباشرة',
    subtitle:
      corpus.trains.length > 0
        ? `${corpus.trains.filter(t => t.isActive).length} رحلة قطار مسجلة حالياً`
        : 'جدول مواعيد قطارات المنصورة وشها والقاهرة',
    badge: 'قطارات',
    targets: ['مواعيد القطارات', 'قطار المنصوره القاهره سكة حديد محطه'],
    boost: 9
  });
  for (const t of corpus.trains) {
    if (!t.isActive) continue;
    entries.push({
      id: `tr_${t.id}`,
      domain: 'train',
      scope: 'urgent_trains',
      title: `قطار ${t.trainNumber} (${t.fromStation} ← ${t.toStation})`,
      subtitle: `قيام ${t.departureTime} • ${t.trainType}${t.notes ? ` • ${t.notes}` : ''}`,
      badge: t.trainType,
      targets: [`قطار ${t.trainNumber}`, t.fromStation, t.toStation, t.trainType, t.notes, 'قطارات محطه'],
      boost: 4
    });
  }

  // 5. Blood Bank Requests
  for (const b of corpus.bloodRequests) {
    entries.push({
      id: `bld_${b.id}`,
      domain: 'blood',
      scope: 'urgent_trains',
      title: `نداء دم عاجل — فصيلة ${b.bloodGroup}`,
      subtitle: `${b.hospital}${b.notes ? ` • ${b.notes}` : ''}`,
      badge: b.status === 'urgent' ? 'عاجل' : 'بنك الدم',
      targets: [b.bloodGroup, b.hospital, b.notes, 'بنك الدم تبرع بالدم فصيله متبرع'],
      boost: b.status === 'urgent' ? 8 : 3
    });
  }

  // 6. Sadaqah Jariyah Memorials + Hub
  entries.push({
    id: 'sadaqah_hub',
    domain: 'sadaqah',
    scope: 'sadaqah_community',
    title: 'صدقة جارية لأهل شها والسبحة الإلكترونية',
    subtitle: 'الدعاء للمتوفين، الأدعية المأثورة، السبحة الإلكترونية، والمصحف الكريم',
    badge: 'صدقة جارية',
    targets: ['صدقه جاريه لاهل شها', 'دعاء متوفين سبحه تسبيح مصحف قران اذكار وفيات'],
    boost: 7
  });
  for (const mem of corpus.memorials) {
    if (mem.status !== 'approved') continue;
    addVocab(mem.fullName);
    entries.push({
      id: `mem_${mem.id}`,
      domain: 'sadaqah',
      scope: 'sadaqah_community',
      title: mem.fullName,
      subtitle: mem.relationNote || 'صفحة صدقة جارية ودعاء للمتوفى',
      badge: 'صفحة تذكارية',
      targets: [mem.fullName, mem.relationNote, mem.bio, 'صدقه جاريه متوفي دعاء'],
      boost: 4,
      memorialId: mem.id
    });
  }

  // 7. Village News
  for (const n of corpus.villageNews) {
    entries.push({
      id: `news_${n.id}`,
      domain: 'news',
      scope: 'news_ads',
      title: n.title,
      subtitle: n.summary || 'أخبار قرية شها',
      badge: 'خبر محلي',
      targets: [n.title, n.summary, n.content, 'اخبار شها'],
      boost: 3,
      articleId: n.id
    });
  }

  // 8. Active Advertisements & Offers
  for (const ad of corpus.advertisements) {
    if (!ad.isActive) continue;
    entries.push({
      id: `ad_${ad.id}`,
      domain: 'ad',
      scope: 'news_ads',
      title: ad.title,
      subtitle: ad.subtitle || ad.description || 'عرض من عروض شها',
      badge: 'عرض مميز',
      targets: [ad.title, ad.subtitle, ad.description, 'عروض خصم اعلانات'],
      boost: 2
    });
  }

  // 9. Marketplace
  for (const m of corpus.marketplaceItems) {
    if (m.status !== 'active') continue;
    entries.push({
      id: `mkt_${m.id}`,
      domain: 'marketplace',
      scope: 'market_jobs',
      title: m.title,
      subtitle: `${m.price ? `${m.price.toLocaleString()} ج.م` : 'للبيع / الاستبدال'} • سوق شها`,
      badge: 'السوق',
      targets: [m.title, m.description, 'سوق بيع شراء استبدال مستعمل'],
      boost: 3
    });
  }

  // 10. Real Estate
  for (const r of corpus.realEstateListings) {
    if (r.status !== 'active') continue;
    entries.push({
      id: `re_${r.id}`,
      domain: 'realestate',
      scope: 'market_jobs',
      title: r.title,
      subtitle: `${r.location || 'قرية شها'}${r.price ? ` • ${r.price.toLocaleString()} ج.م` : ''}`,
      badge: 'عقارات',
      targets: [r.title, r.location, r.description, 'عقار شقه بيت ايجار تمليك ارض'],
      boost: 3
    });
  }

  // 11. Jobs
  for (const j of corpus.jobPosts) {
    if (j.status !== 'active') continue;
    entries.push({
      id: `job_${j.id}`,
      domain: 'job',
      scope: 'market_jobs',
      title: j.title,
      subtitle: j.companyOrPerson || 'فرصة عمل في شها',
      badge: 'وظائف',
      targets: [j.title, j.companyOrPerson, j.requirements, 'وظيفه وظائف شغل عمل'],
      boost: 3
    });
  }

  // 12. Ask the Village (Community Q&A) & Facebook Pages
  for (const q of corpus.questions) {
    if (q.status === 'hidden') continue;
    entries.push({
      id: `qa_${q.id}`,
      domain: 'question',
      scope: 'sadaqah_community',
      title: q.title,
      subtitle: `اسأل القرية • ${q.answers.length} إجابة`,
      badge: 'اسأل القرية',
      targets: [q.title, q.details, 'اسال القريه سؤال استفسار'],
      boost: 2
    });
  }

  for (const p of corpus.communityPages) {
    if (!p.isActive) continue;
    entries.push({
      id: `pg_${p.id}`,
      domain: 'community_page',
      scope: 'sadaqah_community',
      title: p.name,
      subtitle: p.description || 'صفحة مجتمعية لقرية شها',
      badge: 'صفحة مجتمعية',
      targets: [p.name, p.description, 'فيسبوك صفحات شها'],
      boost: 2,
      externalUrl: p.url
    });
  }

  const version = [
    corpus.categories.length,
    corpus.listings.length,
    corpus.emergencyNumbers.length,
    corpus.trains.length,
    corpus.bloodRequests.length,
    corpus.memorials.length,
    corpus.villageNews.length,
    corpus.advertisements.length,
    corpus.marketplaceItems.length,
    corpus.realEstateListings.length,
    corpus.jobPosts.length,
    corpus.questions.length,
    corpus.communityPages.length
  ].join(':');

  return {
    version,
    entries,
    vocabulary: Array.from(vocabSet)
  };
}

// ==================== LRU CACHE + IN-FLIGHT DEDUPLICATION ====================
const MAX_CACHE_ENTRIES = 80;
const resultCache = new Map<string, UniversalSearchResponse>();
const inFlightRequests = new Map<string, Promise<UniversalSearchResponse>>();

export function clearUniversalSearchCache(): void {
  resultCache.clear();
  inFlightRequests.clear();
}

function buildCacheKey(version: string, normQuery: string, options: SearchFilterOptions): string {
  return `${version}|${normQuery}|${options.scope}|${options.categoryId || ''}|${options.verifiedOnly ? 1 : 0}|${options.openNowOnly ? 1 : 0}|${options.sortBy || 'relevance'}|${options.limit || 40}`;
}

function setLruCache(key: string, val: UniversalSearchResponse): void {
  if (resultCache.has(key)) {
    resultCache.delete(key);
  } else if (resultCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = resultCache.keys().next().value;
    if (oldestKey) resultCache.delete(oldestKey);
  }
  resultCache.set(key, val);
}

/**
 * Synchronous core execution over the precompiled index.
 */
export function runUniversalSearchSync(
  index: CompiledSearchIndex,
  rawQuery: string,
  options: SearchFilterOptions = { scope: 'all' }
): UniversalSearchResponse {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const trimmed = rawQuery.trim();
  const normQuery = normalizeArabicText(trimmed);

  const emptyCounts: Record<SearchScopeFilter, number> = {
    all: 0,
    services: 0,
    urgent_trains: 0,
    market_jobs: 0,
    news_ads: 0,
    sadaqah_community: 0
  };

  if (!normQuery) {
    return {
      query: rawQuery,
      normalizedQuery: '',
      results: [],
      countsByScope: emptyCounts,
      autocompleteSuggestions: [],
      fromCache: false,
      tookMs: 0
    };
  }

  const cacheKey = buildCacheKey(index.version, normQuery, options);
  const cached = resultCache.get(cacheKey);
  if (cached) {
    // Refresh LRU position
    setLruCache(cacheKey, cached);
    return { ...cached, fromCache: true };
  }

  const allMatches: UniversalSearchResult[] = [];
  const counts: Record<SearchScopeFilter, number> = { ...emptyCounts };

  for (const entry of index.entries) {
    // Apply listing-specific refinement filters cleanly
    if (options.verifiedOnly && !entry.isVerified) continue;
    if (options.openNowOnly && !entry.isOpenNow) continue;
    if (options.categoryId && entry.categoryId !== options.categoryId) continue;

    const textRes = scoreSearchMatchDetailed(entry.targets, trimmed);
    const phoneHit = matchesPhone(entry.phone, trimmed) || matchesPhone(entry.whatsapp, trimmed);

    let score = textRes.score;
    let reason = textRes.reason;

    if (phoneHit && 95 > score) {
      score = 95;
      reason = 'phone';
    }

    if (score <= 0) continue;

    const finalScore = score + entry.boost;
    counts.all++;
    counts[entry.scope]++;

    if (options.scope !== 'all' && entry.scope !== options.scope) continue;

    allMatches.push({
      id: entry.id,
      domain: entry.domain,
      scope: entry.scope,
      title: entry.title,
      subtitle: entry.subtitle,
      badge: entry.badge,
      phone: entry.phone,
      isVerified: entry.isVerified,
      isOpenNow: entry.isOpenNow,
      rating: entry.rating,
      score: finalScore,
      matchReason: reason,
      listing: entry.listing,
      categoryId: entry.categoryId,
      memorialId: entry.memorialId,
      articleId: entry.articleId,
      externalUrl: entry.externalUrl
    });
  }

  // Sort results
  const sortBy = options.sortBy || 'relevance';
  allMatches.sort((a, b) => {
    if (sortBy === 'rating') {
      const dr = (b.rating || 0) - (a.rating || 0);
      if (dr !== 0) return dr;
    } else if (sortBy === 'verified') {
      const dv = (b.isVerified ? 1 : 0) - (a.isVerified ? 1 : 0);
      if (dv !== 0) return dv;
    }
    return b.score - a.score;
  });

  // Detect 2-way transliteration or bidirectional keyboard recovery hint for clear UX feedback
  let transliterationHint: string | undefined;
  if (hasLatinChars(trimmed)) {
    const bridged = getTransliteratedArabicTerms(trimmed);
    const recovered = convertWrongKeyboardToArabic(trimmed);
    if (bridged.length > 0) {
      transliterationHint = bridged[0];
    } else if (recovered && allMatches.some(m => m.matchReason === 'keyboard')) {
      transliterationHint = recovered;
    }
  } else if (hasArabicChars(trimmed)) {
    if (allMatches.some(m => m.matchReason === 'keyboard')) {
      const recLatin = convertWrongKeyboardToLatin(trimmed);
      if (recLatin) transliterationHint = recLatin;
    } else if (allMatches.some(m => m.matchReason === 'transliteration')) {
      const latinBridged = getTransliteratedLatinTerms(trimmed);
      if (latinBridged.length > 0) {
        transliterationHint = latinBridged[0];
      }
    }
  }

  // Live corpus autocomplete completions (strictly real indexed terms, zero fake suggestions)
  const autocompleteSuggestions: string[] = [];
  if (normQuery.length >= 2 && index.vocabulary.length > 0) {
    const scoredVocab = index.vocabulary
      .filter(v => normalizeArabicText(v) !== normQuery)
      .map(v => ({ v, s: scoreSearchMatchDetailed([v], trimmed).score }))
      .filter(x => x.s >= 55)
      .sort((a, b) => b.s - a.s)
      .slice(0, 5);
    for (const item of scoredVocab) {
      autocompleteSuggestions.push(item.v);
    }
  }

  // Smart "Did you mean?" suggestions from live corpus when zero results
  let didYouMean: string[] | undefined;
  if (allMatches.length === 0 && normQuery.length >= 2) {
    didYouMean = index.vocabulary
      .map(v => ({ v, s: scoreSearchMatchDetailed([v], trimmed.slice(0, Math.max(2, trimmed.length - 1))).score }))
      .filter(x => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
      .map(x => x.v);
  }

  const limit = options.limit || 40;
  const tookMs = Math.max(0.1, Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 10) / 10);

  const response: UniversalSearchResponse = {
    query: rawQuery,
    normalizedQuery: normQuery,
    results: allMatches.slice(0, limit),
    countsByScope: counts,
    transliterationHint,
    autocompleteSuggestions,
    didYouMean,
    fromCache: false,
    tookMs
  };

  setLruCache(cacheKey, response);
  return response;
}

/**
 * Deduplicated, AbortController-aware async search executor.
 * Prevents duplicate concurrent execution of identical queries and cancels stale requests.
 */
export function executeDeduplicatedSearch(
  index: CompiledSearchIndex,
  rawQuery: string,
  options: SearchFilterOptions,
  signal?: AbortSignal
): Promise<UniversalSearchResponse> {
  const normQuery = normalizeArabicText(rawQuery.trim());
  const cacheKey = buildCacheKey(index.version, normQuery, options);

  // 1. Instant LRU Cache hit
  const cached = resultCache.get(cacheKey);
  if (cached) {
    return Promise.resolve({ ...cached, fromCache: true });
  }

  // 2. Request Deduplication — reuse in-flight Promise for identical query
  const existing = inFlightRequests.get(cacheKey);
  if (existing) {
    return existing;
  }

  const promise = new Promise<UniversalSearchResponse>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Search aborted', 'AbortError'));
      return;
    }

    const onAbort = () => {
      inFlightRequests.delete(cacheKey);
      reject(new DOMException('Search aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    // Schedule microtask so React input stays 60fps responsive
    queueMicrotask(() => {
      if (signal?.aborted) {
        inFlightRequests.delete(cacheKey);
        return;
      }
      try {
        const res = runUniversalSearchSync(index, rawQuery, options);
        signal?.removeEventListener('abort', onAbort);
        inFlightRequests.delete(cacheKey);
        resolve(res);
      } catch (err) {
        signal?.removeEventListener('abort', onAbort);
        inFlightRequests.delete(cacheKey);
        reject(err);
      }
    });
  });

  inFlightRequests.set(cacheKey, promise);
  return promise;
}
