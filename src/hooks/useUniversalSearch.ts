import { useState, useEffect, useMemo, useRef } from 'react';
import { useDirectory } from '../context/DirectoryContext';
import { useCommunityHub } from '../context/CommunityHubContext';
import { useLiveUpdates } from '../context/LiveUpdatesContext';
import { useSadaqah } from '../context/SadaqahContext';
import {
  buildUniversalSearchIndex,
  executeDeduplicatedSearch,
  type SearchFilterOptions,
  type SearchScopeFilter,
  type SearchSortMode,
  type UniversalSearchResponse
} from '../utils/universalSearchEngine';

const EMPTY_RESPONSE: UniversalSearchResponse = {
  query: '',
  normalizedQuery: '',
  results: [],
  countsByScope: {
    all: 0,
    services: 0,
    urgent_trains: 0,
    market_jobs: 0,
    news_ads: 0,
    sadaqah_community: 0
  },
  autocompleteSuggestions: [],
  fromCache: false,
  tookMs: 0
};

export interface UseUniversalSearchOptions {
  debounceMs?: number;
  initialScope?: SearchScopeFilter;
  limit?: number;
}

/**
 * Unified React hook for SHAHA ONE Universal Smart Search.
 * Features:
 * - Precompiled corpus index (rebuilt ONLY when underlying data changes)
 * - Debounced typing (160ms default, instant clear on empty query)
 * - LRU caching + in-flight request deduplication + AbortController stale-request cancellation
 */
export function useUniversalSearch(
  rawQuery: string,
  { debounceMs = 160, initialScope = 'all', limit = 40 }: UseUniversalSearchOptions = {}
) {
  const {
    categories,
    listings,
    emergencyNumbers,
    villageNews,
    advertisements,
    bloodRequests,
    communityPages
  } = useDirectory();
  const { marketplaceItems, realEstateListings, jobPosts, questions } = useCommunityHub();
  const { trains } = useLiveUpdates();
  const { memorials } = useSadaqah();

  const [scope, setScope] = useState<SearchScopeFilter>(initialScope);
  const [categoryId, setCategoryId] = useState<string>('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SearchSortMode>('relevance');
  const [isSearching, setIsSearching] = useState(false);
  const [response, setResponse] = useState<UniversalSearchResponse>(EMPTY_RESPONSE);

  const abortRef = useRef<AbortController | null>(null);

  // Compile unified multi-domain search index ONCE per data update
  const compiledIndex = useMemo(
    () =>
      buildUniversalSearchIndex({
        categories,
        listings,
        emergencyNumbers,
        trains,
        bloodRequests,
        memorials,
        villageNews,
        advertisements,
        marketplaceItems,
        realEstateListings,
        jobPosts,
        questions,
        communityPages
      }),
    [
      categories,
      listings,
      emergencyNumbers,
      trains,
      bloodRequests,
      memorials,
      villageNews,
      advertisements,
      marketplaceItems,
      realEstateListings,
      jobPosts,
      questions,
      communityPages
    ]
  );

  // Debounced + Deduplicated + Cancellable search execution
  useEffect(() => {
    const trimmed = rawQuery.trim();

    if (!trimmed) {
      abortRef.current?.abort();
      setIsSearching(false);
      setResponse(EMPTY_RESPONSE);
      return;
    }

    setIsSearching(true);

    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const filterOptions: SearchFilterOptions = {
        scope,
        categoryId: categoryId || undefined,
        verifiedOnly,
        openNowOnly,
        sortBy,
        limit
      };

      executeDeduplicatedSearch(compiledIndex, trimmed, filterOptions, controller.signal)
        .then(res => {
          if (!controller.signal.aborted) {
            setResponse(res);
            setIsSearching(false);
          }
        })
        .catch(err => {
          if (err?.name !== 'AbortError') {
            setIsSearching(false);
          }
        });
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [rawQuery, scope, categoryId, verifiedOnly, openNowOnly, sortBy, limit, debounceMs, compiledIndex]);

  const resetFilters = () => {
    setScope('all');
    setCategoryId('');
    setVerifiedOnly(false);
    setOpenNowOnly(false);
    setSortBy('relevance');
  };

  return {
    response,
    isSearching,
    categories: categories.filter(c => c.isActive !== false),
    scope,
    setScope,
    categoryId,
    setCategoryId,
    verifiedOnly,
    setVerifiedOnly,
    openNowOnly,
    setOpenNowOnly,
    sortBy,
    setSortBy,
    resetFilters
  };
}
