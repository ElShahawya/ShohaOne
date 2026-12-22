/**
 * SHAHA ONE — Ultra-Smart Arabic Search Engine
 * Features:
 * - Full Arabic normalization: diacritics (التشكيل), tatweel, Alef variants (أ/إ/آ/ٱ),
 *   Taa Marbuta (ة -> ه), Alef Maqsura (ى -> ي), Hamza forms (ؤ/ئ -> و/ي),
 *   Persian/Urdu Kaf & Yaa (ک/ی -> ك/ي), Arabic-Indic digits (٠-٩ -> 0-9),
 *   and Egyptian honorific prefixes (د. / أ. / م. / حاج).
 * - Multi-word tokenized matching + "ال" definite article stripping.
 * - Rich Egyptian/Shaha community synonym expansion (طبيب <-> دكتور، قطار <-> سكة حديد، صدقة <-> متوفى...).
 * - Typo-tolerant fuzzy matching (bounded Levenshtein distance <= 1 for words >= 4 chars).
 * - Relevance scoring (exact > startsWith > token-all > synonym > fuzzy).
 * - Persistent recent search history helper.
 */

const ARABIC_DIGITS_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9'
};

export function normalizeArabicText(text: string): string {
  if (!text) return '';

  let normalized = text.trim().toLowerCase();

  // Convert Arabic-Indic & Persian digits to standard 0-9
  normalized = normalized.replace(/[٠-٩۰-۹]/g, ch => ARABIC_DIGITS_MAP[ch] ?? ch);

  // Remove all Arabic diacritics (tashkeel), Quranic annotation marks, and tatweel
  normalized = normalized.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');

  // Normalize Alef variants
  normalized = normalized.replace(/[أإآٱٲٳ]/g, 'ا');

  // Normalize Taa Marbuta & Persian Heh
  normalized = normalized.replace(/[ةۀ]/g, 'ه');

  // Normalize Alef Maqsura & Persian/Farsi Yaa
  normalized = normalized.replace(/[ىيیئ]/g, 'ي');

  // Normalize Waw with hamza
  normalized = normalized.replace(/ؤ/g, 'و');

  // Normalize Persian Kaf
  normalized = normalized.replace(/ک/g, 'ك');

  // Normalize common punctuation/separators to spaces (keeps + for blood types like A+)
  normalized = normalized.replace(/[.,،؛:؟?!()[\]{}"'\/\\\-_]+/g, ' ');

  // Collapse exaggerated repeated letters (e.g. دكتووور -> دكتور)
  normalized = normalized.replace(/(.)\1{2,}/g, '$1');

  // Collapse multiple spaces
  normalized = normalized.replace(/\s+/g, ' ').trim();

  return normalized;
}

export function stripDefiniteArticle(word: string): string {
  if (word.startsWith('وال') && word.length > 4) return word.slice(3);
  if (word.startsWith('بال') && word.length > 4) return word.slice(3);
  if (word.startsWith('لل') && word.length > 3) return word.slice(2);
  if (word.startsWith('ال') && word.length > 3) return word.slice(2);
  return word;
}

const ARABIC_SYNONYM_GROUPS: string[][] = [
  ['طبيب', 'دكتور', 'دكتوره', 'د', 'عياده', 'كشف', 'اطباء', 'دكاتره', 'علاج'],
  ['صيدليه', 'صيدلي', 'دواء', 'علاج', 'ادويه', 'روشته', 'صيدليات'],
  ['مدرس', 'معلم', 'استاذ', 'دروس', 'مستر', 'مس', 'مدرسين', 'سنتر', 'تعليم'],
  ['مدرسه', 'مدارس', 'حضانه', 'ابتدائي', 'اعدادي', 'ثانوي'],
  ['بقاله', 'سوبر ماركت', 'سوبرماركت', 'ماركت', 'تموين', 'محل', 'محلات', 'خضار', 'فكهاني'],
  ['مطعم', 'مطاعم', 'اكل', 'مشويات', 'بيتزا', 'كشري', 'كافيه', 'كريب', 'شاورما', 'فول', 'طعميه'],
  ['سواق', 'سائق', 'سواقين', 'تاكسي', 'مشوار', 'مواصلات', 'نقل', 'عربيه', 'توك توك', 'تكتك'],
  ['قطار', 'قطارات', 'سكة حديد', 'محطه', 'المنصوره', 'القاهره', 'مواعيد القطار'],
  ['دليفري', 'توصيل', 'مندوب', 'طلبات', 'طيار'],
  ['صنايعي', 'سباك', 'كهربائي', 'نجار', 'نقاش', 'فني', 'مهن حره', 'حرفي', 'حداد', 'ميكانيكي', 'تكييف', 'صيانه', 'ورشه'],
  ['محامي', 'محامون', 'قانون', 'استشارات قانونيه', 'مكتب محاماه', 'قضايا'],
  ['معمل', 'معامل', 'تحاليل', 'اشعه', 'سونار', 'مختبر'],
  ['مكتبه', 'مكتبات', 'قرطاسيه', 'تصوير', 'طباعه', 'كتب', 'ادوات مدرسيه'],
  ['مسجد', 'مساجد', 'جامع', 'صلاه', 'مواقيت الصلاه'],
  ['شقه', 'بيت', 'منزل', 'عقار', 'عقارات', 'ايجار', 'تمليك', 'ارض', 'محل للبيع'],
  ['شغل', 'وظيفه', 'وظائف', 'عمل', 'توظيف', 'فرصه عمل'],
  ['سوق', 'بيع', 'شراء', 'استبدال', 'مستعمل', 'موبايل', 'اجهزه'],
  ['دم', 'متبرع', 'فصيله', 'بنك الدم', 'تبرع بالدم'],
  ['اسعاف', 'طوارئ', 'مستشفي', 'نجده', 'مطافي', 'شرطه', 'حريق', 'استقبال'],
  ['صدقه', 'صدقه جاريه', 'متوفي', 'متوفين', 'دعاء', 'رحمه', 'قران', 'تسبيح', 'وفيات'],
  ['خيري', 'تبرع', 'مساعده', 'مبادره', 'تواصل', 'زكاه', 'كفاله'],
  ['خبر', 'اخبار', 'تنويه', 'اعلان', 'عروض', 'خصم', 'تخفيض']
];

const SYNONYM_LOOKUP = new Map<string, string[]>();
for (const group of ARABIC_SYNONYM_GROUPS) {
  const normGroup = group.map(normalizeArabicText).filter(Boolean);
  for (const term of normGroup) {
    const existing = SYNONYM_LOOKUP.get(term) || [];
    SYNONYM_LOOKUP.set(term, Array.from(new Set([...existing, ...normGroup])));
    const stripped = stripDefiniteArticle(term);
    if (stripped !== term) {
      const existingStripped = SYNONYM_LOOKUP.get(stripped) || [];
      SYNONYM_LOOKUP.set(stripped, Array.from(new Set([...existingStripped, ...normGroup])));
    }
  }
}

export function expandArabicQueryTerms(query: string): string[] {
  const norm = normalizeArabicText(query);
  if (!norm) return [];
  const terms = new Set<string>([norm]);
  const strippedFull = stripDefiniteArticle(norm);
  if (strippedFull !== norm) terms.add(strippedFull);

  const words = norm.split(' ').filter(Boolean);
  for (const w of words) {
    const cleanWord = stripDefiniteArticle(w);
    terms.add(cleanWord);
    const group = SYNONYM_LOOKUP.get(w) || SYNONYM_LOOKUP.get(cleanWord);
    if (group) {
      for (const syn of group) terms.add(syn);
    }
  }
  return Array.from(terms);
}

/**
 * Fast bounded Levenshtein distance (returns true if edit distance <= maxDist)
 * Used for 1-letter Arabic typo tolerance (e.g., صبدليه -> صيدليه).
 */
function isWithinEditDistance(a: string, b: string, maxDist = 1): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > maxDist) return false;
  if (a.length < 4 || b.length < 4) return false;

  let i = 0;
  let j = 0;
  let edits = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    edits++;
    if (edits > maxDist) return false;
    if (a.length > b.length) {
      i++;
    } else if (b.length > a.length) {
      j++;
    } else {
      i++;
      j++;
    }
  }
  if (i < a.length || j < b.length) edits++;
  return edits <= maxDist;
}

/**
 * Normalizes phone numbers (removes +2, 002, spaces, dashes, converts Arabic digits)
 */
export function normalizePhoneNumber(phone: string): string {
  if (!phone) return '';
  let cleaned = phone.replace(/[٠-٩۰-۹]/g, ch => ARABIC_DIGITS_MAP[ch] ?? ch);
  cleaned = cleaned.replace(/[^0-9]/g, '');

  if (cleaned.startsWith('0020') && cleaned.length > 11) {
    cleaned = '0' + cleaned.substring(4);
  } else if (cleaned.startsWith('20') && cleaned.length > 10) {
    cleaned = '0' + cleaned.substring(2);
  }

  return cleaned;
}

/**
 * Computes a smart relevance score (0 = no match, higher = better match)
 * across one or more target fields.
 */
export function scoreSearchMatch(targets: (string | undefined)[], query: string): number {
  const normQuery = normalizeArabicText(query);
  if (!normQuery) return 0;

  const combinedRaw = targets.filter(Boolean).join(' ');
  const normTarget = normalizeArabicText(combinedRaw);
  if (!normTarget) return 0;

  const primaryNorm = normalizeArabicText(targets[0] || '');
  const strippedQuery = stripDefiniteArticle(normQuery);

  // 1. Exact or prefix match on primary title/name
  if (primaryNorm === normQuery || stripDefiniteArticle(primaryNorm) === strippedQuery) return 100;
  if (primaryNorm.startsWith(normQuery) || stripDefiniteArticle(primaryNorm).startsWith(strippedQuery)) return 85;

  // 2. Direct substring match on primary or combined fields
  if (primaryNorm.includes(normQuery) || (strippedQuery.length >= 2 && primaryNorm.includes(strippedQuery))) return 75;
  if (normTarget.includes(normQuery) || (strippedQuery.length >= 2 && normTarget.includes(strippedQuery))) return 60;

  const targetWords = normTarget.split(' ').filter(Boolean);
  const targetStrippedWords = targetWords.map(stripDefiniteArticle);
  const queryTokens = normQuery.split(' ').filter(Boolean);

  // 3. Multi-word tokenized match (every query token matches a target token, its stripped form, synonym, or 1-typo fuzzy)
  if (queryTokens.length > 1) {
    let matchedCount = 0;
    for (const tok of queryTokens) {
      const cleanTok = stripDefiniteArticle(tok);
      const synList = SYNONYM_LOOKUP.get(tok) || SYNONYM_LOOKUP.get(cleanTok) || [cleanTok];
      const tokMatched =
        normTarget.includes(cleanTok) ||
        synList.some(s => normTarget.includes(s)) ||
        (cleanTok.length >= 4 && targetStrippedWords.some(tw => isWithinEditDistance(cleanTok, tw, 1)));
      if (tokMatched) matchedCount++;
    }
    if (matchedCount === queryTokens.length) return 55;
    if (matchedCount > 0 && matchedCount >= queryTokens.length - 1 && queryTokens.length >= 3) return 30;
  }

  // 4. Synonym match
  const expanded = expandArabicQueryTerms(normQuery);
  for (const term of expanded) {
    if (term.length >= 2 && normTarget.includes(term)) {
      return primaryNorm.includes(term) ? 50 : 40;
    }
  }

  // 5. Single-word typo-tolerant fuzzy match (Levenshtein <= 1)
  if (queryTokens.length === 1 && strippedQuery.length >= 4) {
    if (targetStrippedWords.some(tw => isWithinEditDistance(strippedQuery, tw, 1))) {
      return 25;
    }
  }

  return 0;
}

/**
 * Checks if search query matches target text (Arabic normalization + diacritics + synonyms + typo tolerance)
 */
export function matchesQuery(target: string | undefined, query: string): boolean {
  if (!target || !query) return false;
  return scoreSearchMatch([target], query) > 0;
}

/**
 * Checks if query matches phone number (supports Arabic digits & +20 / 0020 prefixes)
 */
export function matchesPhone(phone: string | undefined, query: string): boolean {
  if (!phone || !query) return false;
  const cleanPhone = normalizePhoneNumber(phone);
  const cleanQuery = normalizePhoneNumber(query);
  if (cleanQuery.length < 3) return false;
  return cleanPhone.includes(cleanQuery);
}

// Recent search history helpers (local-only, privacy-safe)
const RECENT_SEARCHES_KEY = 'shaha_recent_searches_v1';

export function getRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(s => typeof s === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function saveRecentSearch(term: string): string[] {
  const clean = term.trim();
  if (clean.length < 2 || typeof window === 'undefined') return getRecentSearches();
  const prev = getRecentSearches().filter(s => normalizeArabicText(s) !== normalizeArabicText(clean));
  const next = [clean, ...prev].slice(0, 6);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function clearRecentSearches(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {}
}
