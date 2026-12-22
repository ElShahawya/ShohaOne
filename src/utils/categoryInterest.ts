import { Category } from '../types';

const STORAGE_KEY = 'shaha_cat_interest_v1';

interface InterestEntry {
  clicks: number;
  lastVisited: number;
}

type InterestMap = Record<string, InterestEntry>;

export function getCategoryInterestMap(): InterestMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function recordCategoryInterest(categoryId: string, weight = 1): void {
  if (typeof window === 'undefined' || !categoryId) return;
  try {
    const map = getCategoryInterestMap();
    const prev = map[categoryId] || { clicks: 0, lastVisited: 0 };
    map[categoryId] = {
      clicks: prev.clicks + weight,
      lastVisited: Date.now()
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function hasPersonalizedInterests(): boolean {
  const map = getCategoryInterestMap();
  return Object.values(map).some(v => v.clicks > 0);
}

/**
 * Ranks categories dynamically:
 * 1. User's personal interest score (decays slightly over weeks so recent interests rise)
 * 2. Most popular categories by active listing count
 * 3. Featured / core priority categories
 * 4. Admin-configured order
 */
export function sortCategoriesSmartly(
  categories: Category[],
  categoryCounts: Record<string, number>
): { sorted: Category[]; isPersonalized: boolean } {
  const interest = getCategoryInterestMap();
  const isPersonalized = Object.values(interest).some(v => v.clicks > 0);
  const now = Date.now();

  const scoreOf = (cat: Category): number => {
    const entry = interest[cat.id];
    let personalScore = 0;
    if (entry && entry.clicks > 0) {
      const daysSince = Math.max(0, (now - entry.lastVisited) / (1000 * 60 * 60 * 24));
      const recencyBoost = Math.max(0.4, 1 - daysSince / 45);
      personalScore = entry.clicks * 25 * recencyBoost;
    }
    const popularityScore = (categoryCounts[cat.id] || 0) * 3;
    const featuredScore = cat.featured ? 8 : 0;
    const orderTieBreak = Math.max(0, 20 - (cat.order || 99)) * 0.1;
    return personalScore + popularityScore + featuredScore + orderTieBreak;
  };

  const sorted = [...categories].sort((a, b) => scoreOf(b) - scoreOf(a));
  return { sorted, isPersonalized };
}
