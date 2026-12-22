/**
 * Smart Arabic text normalization & synonym-aware matching:
 * - Unifies Alef variants (أ, إ, آ, ٱ -> ا)
 * - Unifies Taa Marbuta and Haa (ة -> ه)
 * - Unifies Yaa and Alef Maqsura (ى -> ي)
 * - Strips Arabic diacritics (tashkeel) and tatweel
 * - Converts Arabic-Indic digits (٠-٩) to standard (0-9)
 * - Expands common Egyptian/Arabic community synonyms (طبيب <-> دكتور, صيدلية <-> دواء, etc.)
 */

export function normalizeArabicText(text: string): string {
  if (!text) return '';

  let normalized = text.trim().toLowerCase();

  // Convert Arabic-Indic digits to Latin digits
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  for (let i = 0; i < 10; i++) {
    normalized = normalized.replaceAll(arabicDigits[i], i.toString());
  }

  // Remove diacritics (tashkeel)
  normalized = normalized.replace(/[\u064B-\u065F\u0670]/g, '');

  // Normalize Alef forms
  normalized = normalized.replace(/[أإآٱ]/g, 'ا');

  // Normalize Taa Marbuta to Haa
  normalized = normalized.replace(/ة/g, 'ه');

  // Normalize Alef Maqsura to Yaa
  normalized = normalized.replace(/ى/g, 'ي');

  // Remove Tatweel (Kashida)
  normalized = normalized.replace(/ـ/g, '');

  // Replace multiple spaces with single space
  normalized = normalized.replace(/\s+/g, ' ');

  return normalized;
}

const ARABIC_SYNONYM_GROUPS: string[][] = [
  ['طبيب', 'دكتور', 'دكتوره', 'عياده', 'كشف', 'اطباء'],
  ['صيدليه', 'صيدلي', 'دواء', 'علاج', 'ادويه', 'روشته'],
  ['مدرس', 'معلم', 'استاذ', 'دروس', 'مستر', 'مس'],
  ['بقاله', 'سوبر ماركت', 'سوبرماركت', 'ماركت', 'تموين'],
  ['مطعم', 'اكل', 'مشويات', 'بيتزا', 'كشري', 'كافيه'],
  ['سواق', 'سائق', 'تاكسي', 'مشوار', 'مواصلات', 'نقل', 'عربيه'],
  ['دليفري', 'توصيل', 'مندوب', 'طلبات'],
  ['صنايعي', 'سباك', 'كهربائي', 'نجار', 'نقاش', 'فني', 'مهن حره'],
  ['محامي', 'قانون', 'استشارات قانونيه', 'مكتب محاماه'],
  ['معمل', 'تحاليل', 'اشعه', 'سونار'],
  ['شقه', 'بيت', 'منزل', 'عقار', 'عقارات', 'ايجار', 'تمليك'],
  ['شغل', 'وظيفه', 'وظائف', 'عمل', 'توظيف'],
  ['دم', 'متبرع', 'فصيله', 'بنك الدم'],
  ['اسعاف', 'طوارئ', 'مستشفي', 'نجده', 'مطافي']
];

const SYNONYM_LOOKUP = new Map<string, string[]>();
for (const group of ARABIC_SYNONYM_GROUPS) {
  const normGroup = group.map(normalizeArabicText);
  for (const term of normGroup) {
    SYNONYM_LOOKUP.set(term, normGroup);
  }
}

export function expandArabicQueryTerms(query: string): string[] {
  const norm = normalizeArabicText(query);
  if (!norm) return [];
  const terms = new Set<string>([norm]);
  const words = norm.split(' ').filter(Boolean);
  for (const w of words) {
    const cleanWord = w.startsWith('ال') && w.length > 3 ? w.slice(2) : w;
    const group = SYNONYM_LOOKUP.get(w) || SYNONYM_LOOKUP.get(cleanWord);
    if (group) {
      for (const syn of group) terms.add(syn);
    }
  }
  return Array.from(terms);
}

/**
 * Normalizes phone numbers (removes +2, 002, spaces, dashes)
 */
export function normalizePhoneNumber(phone: string): string {
  if (!phone) return '';
  let cleaned = phone.replace(/[^0-9٠-٩]/g, '');

  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  for (let i = 0; i < 10; i++) {
    cleaned = cleaned.replaceAll(arabicDigits[i], i.toString());
  }

  if (cleaned.startsWith('20') && cleaned.length > 10) {
    cleaned = '0' + cleaned.substring(2);
  }

  return cleaned;
}

/**
 * Checks if search query matches target text (with Arabic normalization + synonym intelligence)
 */
export function matchesQuery(target: string | undefined, query: string): boolean {
  if (!target || !query) return false;
  const normalizedTarget = normalizeArabicText(target);
  const normalizedQuery = normalizeArabicText(query);
  if (!normalizedQuery) return false;
  if (normalizedTarget.includes(normalizedQuery)) return true;

  // Check synonym expansion when single-word or short phrase
  const expanded = expandArabicQueryTerms(normalizedQuery);
  return expanded.some(term => normalizedTarget.includes(term));
}

/**
 * Checks if query matches phone number
 */
export function matchesPhone(phone: string | undefined, query: string): boolean {
  if (!phone || !query) return false;
  const cleanPhone = normalizePhoneNumber(phone);
  const cleanQuery = normalizePhoneNumber(query);
  if (!cleanQuery) return false;
  return cleanPhone.includes(cleanQuery);
}
