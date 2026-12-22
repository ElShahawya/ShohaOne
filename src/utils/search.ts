/**
 * SHAHA ONE — Universal Bilingual Smart Search Core
 * Supports:
 * - Full Arabic normalization (tashkeel/diacritics, tatweel, Alef/Yaa/Taa Marbuta/Hamza, digits, repeated letters)
 * - English <-> Arabic Transliteration & Franco-Arab (e.g. ahmed <-> أحمد, elshahawy <-> الشهاوي, saydalya <-> صيدلية, mat3am <-> مطعم)
 * - Wrong keyboard layout recovery (English keys typed when Arabic intended, e.g. hpl] -> احمد)
 * - Full name, partial name, family name, and 2+ char prefix/substring matching
 * - Damerau-Levenshtein typo-tolerant Fuzzy Search (1 edit for 4-6 chars, 2 edits for 7+ chars + adjacent transpositions)
 * - Bilingual Egyptian/Shaha domain synonym expansion
 * - Relevance scoring + match reason classification + query highlighting
 */

const ARABIC_DIGITS_MAP: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9'
};

// Standard Windows/Mac Arabic 101 keyboard mapping (Latin key -> Arabic char)
const EN_TO_AR_KEYBOARD: Record<string, string> = {
  q: 'ض', w: 'ص', e: 'ث', r: 'ق', t: 'ف', y: 'غ', u: 'ع', i: 'ه', o: 'خ', p: 'ح', '[': 'ج', ']': 'د',
  a: 'ش', s: 'س', d: 'ي', f: 'ب', g: 'ل', h: 'ا', j: 'ت', k: 'ن', l: 'م', ';': 'ك', "'": 'ط',
  z: 'ئ', x: 'ء', c: 'ؤ', v: 'ر', b: 'لا', n: 'ى', m: 'ة', ',': 'و', '.': 'ز', '/': 'ظ', '`': 'ذ'
};

// Direct Arabic letter -> canonical Latin phonetic mapping
const AR_TO_LATIN_MAP: Record<string, string> = {
  ا: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'g', ح: 'h', خ: 'kh', د: 'd', ذ: 'z',
  ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a',
  غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w',
  ي: 'y', ء: 'a'
};

export type MatchReason =
  | 'exact'
  | 'prefix'
  | 'partial'
  | 'phone'
  | 'transliteration'
  | 'synonym'
  | 'fuzzy'
  | 'keyboard';

export function hasArabicChars(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

export function hasLatinChars(text: string): boolean {
  return /[a-zA-Z]/.test(text);
}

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

  // Normalize punctuation/separators to spaces (keeps + for blood groups like A+)
  normalized = normalized.replace(/[.,،؛:؟?!()[\]{}"'\/\\\-_]+/g, ' ');

  // Collapse exaggerated repeated letters (e.g. دكتووور -> دكتور, ahmeeed -> ahmed)
  normalized = normalized.replace(/(.)\1{2,}/g, '$1');

  // Collapse multiple spaces
  normalized = normalized.replace(/\s+/g, ' ').trim();

  return normalized;
}

export function stripDefiniteArticle(word: string): string {
  if (!word) return '';
  if (word.startsWith('وال') && word.length > 4) return word.slice(3);
  if (word.startsWith('بال') && word.length > 4) return word.slice(3);
  if (word.startsWith('لل') && word.length > 3) return word.slice(2);
  if (word.startsWith('ال') && word.length > 3) return word.slice(2);
  if ((word.startsWith('el') || word.startsWith('al')) && word.length > 4) return word.slice(2);
  return word;
}

/**
 * Convert normalized Arabic text into a compact Latin phonetic skeleton for cross-script matching.
 * Example: "أحمد الشهاوي" -> "ahmd alshhawy" | "صيدلية النور" -> "sydlyh alnwr"
 */
export function arabicToLatinPhonetic(text: string): string {
  const norm = normalizeArabicText(text);
  if (!norm) return '';
  let out = '';
  for (const ch of norm) {
    out += AR_TO_LATIN_MAP[ch] ?? ch;
  }
  return normalizeLatinPhonetic(out);
}

/**
 * Fold English / Franco-Arab / transliterated Latin into a canonical consonant-friendly phonetic key
 * so "mohamed", "mohammed", "muhammad", "m7md" all map to the SAME canonical representation!
 */
export function normalizeLatinPhonetic(text: string): string {
  if (!text) return '';
  let s = text
    .toLowerCase()
    .trim()
    .replace(/[.,،؛:؟?!()[\]{}"'\/\\\-_]+/g, ' ');

  // Normalize Franco-Arab numerals inside words (avoid breaking pure phone numbers)
  if (/[a-z]/.test(s)) {
    s = s
      .replace(/3'/g, 'gh')
      .replace(/3/g, 'a')
      .replace(/7/g, 'h')
      .replace(/5/g, 'kh')
      .replace(/2/g, 'a')
      .replace(/9/g, 's')
      .replace(/6/g, 't')
      .replace(/8/g, 'gh');
  }

  // Normalize common Arabic transliteration spelling variations
  s = s
    .replace(/\bel[\s\-]?/g, 'al')
    .replace(/ph/g, 'f')
    .replace(/ch/g, 'sh')
    .replace(/ck/g, 'k')
    .replace(/qu|q/g, 'k')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/j/g, 'g')
    .replace(/v/g, 'f')
    .replace(/p/g, 'b')
    .replace(/x/g, 'ks')
    .replace(/ou|oo|uw|uu/g, 'w')
    .replace(/ee|ei|ie|ii/g, 'y')
    .replace(/i/g, 'y')
    .replace(/o|u/g, 'w')
    .replace(/e/g, 'a')
    .replace(/(.)\1+/g, '$1');

  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Consonant-only phonetic skeleton (strips internal vowels a/y/w after first letter)
 * so "ahmed"=="ahmd", "mohamed"=="mhmd", "shahawy"=="shhwy", "saydalya"=="sdly"!
 */
export function toPhoneticSkeleton(text: string): string {
  const latin = hasArabicChars(text) ? arabicToLatinPhonetic(text) : normalizeLatinPhonetic(text);
  return latin
    .split(' ')
    .filter(Boolean)
    .map(tok => {
      const stripped = stripDefiniteArticle(tok);
      if (stripped.length <= 2) return stripped;
      const first = stripped[0];
      const rest = stripped.slice(1).replace(/[aywh]/g, '');
      return (first + rest).replace(/(.)\1+/g, '$1');
    })
    .join(' ');
}

/**
 * Recover Arabic text if the user accidentally typed on an English keyboard layout
 * (e.g., "hpl]" -> "احمد", "wd]gdm" -> "صيدليه", "];j,v" -> "دكتور").
 */
export function convertWrongKeyboardToArabic(raw: string): string | null {
  if (!raw || hasArabicChars(raw)) return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length < 3) return null;
  // Must contain at least one non-letter Arabic-mapped punctuation or look non-English
  let converted = '';
  let mappedCount = 0;
  for (const ch of trimmed) {
    if (EN_TO_AR_KEYBOARD[ch]) {
      converted += EN_TO_AR_KEYBOARD[ch];
      mappedCount++;
    } else if (ch === ' ') {
      converted += ' ';
    } else {
      converted += ch;
    }
  }
  if (mappedCount < 3) return null;
  const norm = normalizeArabicText(converted);
  return hasArabicChars(norm) ? norm : null;
}

// Direct English/Franco -> Arabic high-confidence vocabulary bridge
const TRANSLITERATION_BRIDGE: Record<string, string[]> = {
  // Common Egyptian names & local Shaha terms
  shaha: ['شها'],
  shoha: ['شها'],
  shahawy: ['الشهاوي', 'شهاوي'],
  elshahawy: ['الشهاوي', 'شهاوي'],
  mansoura: ['المنصوره', 'منصوره'],
  mansura: ['المنصوره', 'منصوره'],
  dakahlia: ['الدقهليه'],
  cairo: ['القاهره'],
  ahmed: ['احمد'],
  ahmad: ['احمد'],
  a7med: ['احمد'],
  mohamed: ['محمد'],
  mohammed: ['محمد'],
  muhammad: ['محمد'],
  muhammed: ['محمد'],
  mohamad: ['محمد'],
  mohammad: ['محمد'],
  m7md: ['محمد'],
  mahmoud: ['محمود'],
  mahmod: ['محمود'],
  ma7moud: ['محمود'],
  mostafa: ['مصطفي'],
  mustafa: ['مصطفي'],
  ibrahim: ['ابراهيم'],
  ebrahim: ['ابراهيم'],
  ibrahem: ['ابراهيم'],
  hassan: ['حسن'],
  hasan: ['حسن'],
  hussein: ['حسين'],
  hussien: ['حسين'],
  hossam: ['حسام'],
  hosam: ['حسام'],
  ali: ['علي'],
  aly: ['علي'],
  omar: ['عمر'],
  amr: ['عمرو'],
  amro: ['عمرو'],
  youssef: ['يوسف'],
  yousef: ['يوسف'],
  yousif: ['يوسف'],
  khaled: ['خالد'],
  khalid: ['خالد'],
  tarek: ['طارق'],
  tariq: ['طارق'],
  tamer: ['تامر'],
  karim: ['كريم'],
  kareem: ['كريم'],
  sayed: ['سيد'],
  elsayed: ['السيد', 'سيد'],
  saad: ['سعد'],
  saeed: ['سعيد'],
  saied: ['سعيد'],
  adel: ['عادل'],
  ayman: ['ايمن'],
  aiman: ['ايمن'],
  eyman: ['ايمن'],
  ashraf: ['اشرف'],
  islam: ['اسلام'],
  eslam: ['اسلام'],
  hatem: ['حاتم'],
  walid: ['وليد'],
  waleed: ['وليد'],
  hesham: ['هشام'],
  hisham: ['هشام'],
  sherif: ['شريف'],
  shereef: ['شريف'],
  ramadan: ['رمضان'],
  shaaban: ['شعبان'],
  gaber: ['جابر'],
  gamal: ['جمال'],
  osama: ['اسامه'],
  ossama: ['اسامه'],
  hany: ['هاني'],
  hani: ['هاني'],
  ramy: ['رامي'],
  rami: ['رامي'],
  samy: ['سامي'],
  sami: ['سامي'],
  shady: ['شادي'],
  fady: ['فادي'],
  emad: ['عماد'],
  imad: ['عماد'],
  essam: ['عصام'],
  esam: ['عصام'],
  sameh: ['سامح'],
  salah: ['صلاح'],
  nasser: ['ناصر'],
  naser: ['ناصر'],
  wael: ['وائل'],
  yasser: ['ياسر'],
  yaser: ['ياسر'],
  magdy: ['مجدي'],
  maged: ['ماجد'],
  maher: ['ماهر'],
  medhat: ['مدحت'],
  reda: ['رضا'],
  hamdy: ['حمدي'],
  hamdi: ['حمدي'],
  elbadawy: ['البدوي', 'بدوي'],
  badawy: ['البدوي', 'بدوي'],
  elmasry: ['المصري', 'مصري'],
  masry: ['المصري', 'مصري'],
  elsheikh: ['الشيخ', 'شيخ'],
  sheikh: ['الشيخ', 'شيخ'],
  abdelrahman: ['عبدالرحمن', 'عبد الرحمن'],
  abdulrahman: ['عبدالرحمن', 'عبد الرحمن'],
  abdallah: ['عبدالله', 'عبد الله'],
  abdullah: ['عبدالله', 'عبد الله'],
  abdo: ['عبده'],
  ziad: ['زياد'],
  zyad: ['زياد'],
  eyad: ['اياد'],
  iyad: ['اياد'],
  mazen: ['مازن'],
  marwan: ['مروان'],
  seif: ['سيف'],
  saif: ['سيف'],
  adam: ['ادم'],
  bilal: ['بلال'],
  belal: ['بلال'],
  hamza: ['حمزه'],
  fatma: ['فاطمه'],
  fatima: ['فاطمه'],
  mona: ['مني'],
  sara: ['ساره'],
  sarah: ['ساره'],
  marwa: ['مروه'],
  aya: ['ايه'],
  nour: ['نور'],
  noor: ['نور'],
  heba: ['هبه'],
  hiba: ['هبه'],
  dina: ['دينا'],
  nada: ['ندي'],
  salma: ['سلمي'],
  mariam: ['مريم'],
  maryam: ['مريم'],
  yasmin: ['ياسمين'],
  yasmine: ['ياسمين'],
  eman: ['ايمان'],
  iman: ['ايمان'],
  amira: ['اميره'],
  esraa: ['اسراء'],
  israa: ['اسراء'],
  menna: ['منه'],
  doaa: ['دعاء'],
  alaa: ['الاء', 'علاء'],
  hoda: ['هدي'],
  huda: ['هدي'],
  zeinab: ['زينب'],
  zainab: ['زينب'],

  // Platform Domains & Services (English & Franco-Arab)
  doctor: ['طبيب', 'دكتور', 'عياده', 'اطباء'],
  doctors: ['اطباء', 'دكتور', 'عياده'],
  dr: ['دكتور', 'طبيب'],
  doktor: ['دكتور', 'طبيب'],
  clinic: ['عياده', 'طبيب', 'دكتور'],
  dentist: ['اسنان', 'طبيب', 'دكتور'],
  pharmacy: ['صيدليه', 'صيدليات', 'دواء'],
  pharmacies: ['صيدليات', 'صيدليه'],
  medicine: ['دواء', 'ادويه', 'صيدليه'],
  saydalya: ['صيدليه', 'صيدليات'],
  saidalia: ['صيدليه', 'صيدليات'],
  teacher: ['مدرس', 'مدرسين', 'دروس'],
  tutor: ['مدرس', 'دروس'],
  modares: ['مدرس', 'مدرسين'],
  school: ['مدرسه', 'مدارس'],
  schools: ['مدارس', 'مدرسه'],
  madrasa: ['مدرسه', 'مدارس'],
  grocery: ['بقاله', 'سوبر ماركت', 'محل'],
  market: ['سوق', 'سوبر ماركت', 'بقاله'],
  supermarket: ['سوبر ماركت', 'بقاله'],
  shop: ['محل', 'محلات', 'بقاله'],
  restaurant: ['مطعم', 'مطاعم', 'اكل'],
  restaurants: ['مطاعم', 'مطعم'],
  food: ['مطعم', 'اكل', 'مشويات'],
  cafe: ['كافيه', 'مطعم'],
  pizza: ['بيتزا', 'مطعم'],
  matam: ['مطعم', 'مطاعم'],
  lab: ['معمل', 'معامل', 'تحاليل'],
  labs: ['معامل', 'معمل', 'تحاليل'],
  analysis: ['تحاليل', 'معمل'],
  lawyer: ['محامي', 'محامون', 'قانون'],
  law: ['محامي', 'قانون'],
  library: ['مكتبه', 'مكتبات', 'طباعه'],
  bookshop: ['مكتبه', 'مكتبات'],
  maktaba: ['مكتبه', 'مكتبات'],
  mosque: ['مسجد', 'مساجد', 'جامع'],
  masged: ['مسجد', 'مساجد'],
  prayer: ['صلاه', 'مواقيت الصلاه', 'مسجد'],
  driver: ['سائق', 'سواق', 'نقل', 'تاكسي'],
  taxi: ['تاكسي', 'سواق', 'نقل'],
  transport: ['نقل', 'سواق', 'مواصلات'],
  delivery: ['توصيل', 'دليفري', 'طلبات'],
  train: ['قطار', 'قطارات', 'مواعيد القطار'],
  trains: ['قطارات', 'قطار', 'مواعيد القطار'],
  qatar: ['قطار', 'قطارات'],
  katar: ['قطار', 'قطارات'],
  blood: ['دم', 'بنك الدم', 'متبرع', 'فصيله'],
  donor: ['متبرع', 'بنك الدم'],
  charity: ['خيري', 'صدقه', 'تواصل', 'مبادره'],
  sadaqah: ['صدقه', 'صدقه جاريه', 'متوفي', 'دعاء'],
  sadaqa: ['صدقه', 'صدقه جاريه', 'متوفي', 'دعاء'],
  sadaka: ['صدقه', 'صدقه جاريه', 'متوفي', 'دعاء'],
  tasbeeh: ['تسبيح', 'سبحه', 'اذكار', 'صدقه جاريه'],
  quran: ['قران', 'مصحف', 'صدقه جاريه'],
  dua: ['دعاء', 'ادعيه', 'صدقه جاريه'],
  plumber: ['سباك', 'مهن حره', 'صنايعي'],
  electrician: ['كهربائي', 'مهن حره', 'صنايعي'],
  carpenter: ['نجار', 'مهن حره', 'صنايعي'],
  mechanic: ['ميكانيكي', 'مهن حره', 'ورشه'],
  ac: ['تكييف', 'صيانه', 'مهن حره'],
  emergency: ['طوارئ', 'اسعاف', 'شرطه', 'مطافي'],
  ambulance: ['اسعاف', 'طوارئ', '123'],
  police: ['شرطه', 'نجده', '122'],
  fire: ['مطافي', 'حريق', '180'],
  hospital: ['مستشفي', 'طوارئ', 'استقبال'],
  news: ['اخبار', 'خبر', 'تنويه'],
  akhbar: ['اخبار', 'خبر'],
  offers: ['عروض', 'خصم', 'اعلانات'],
  ads: ['اعلانات', 'عروض'],
  job: ['وظيفه', 'وظائف', 'شغل'],
  jobs: ['وظائف', 'وظيفه', 'شغل'],
  work: ['شغل', 'وظائف', 'عمل'],
  realestate: ['عقار', 'عقارات', 'شقه', 'بيت'],
  apartment: ['شقه', 'عقار', 'ايجار'],
  house: ['بيت', 'منزل', 'عقار'],
  rent: ['ايجار', 'شقه', 'عقار'],
  sale: ['بيع', 'سوق', 'تمليك'],
  wallet: ['محفظه', 'ميزانيه'],
  orders: ['طلبات', 'سله'],
  workspace: ['مساحه العمل']
};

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
  ['صدقه', 'صدقه جاريه', 'متوفي', 'متوفين', 'دعاء', 'رحمه', 'قران', 'تسبيح', 'سبحه', 'مصحف', 'وفيات'],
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

// Auto-built reverse dictionary: Arabic normalized term -> all English/Franco spellings
const ARABIC_TO_LATIN_BRIDGE = new Map<string, string[]>();
for (const [latinKey, arList] of Object.entries(TRANSLITERATION_BRIDGE)) {
  const normLatin = latinKey.toLowerCase().trim();
  for (const arRaw of arList) {
    const normAr = normalizeArabicText(arRaw);
    if (!normAr) continue;
    const prev = ARABIC_TO_LATIN_BRIDGE.get(normAr) || [];
    if (!prev.includes(normLatin)) ARABIC_TO_LATIN_BRIDGE.set(normAr, [...prev, normLatin]);
    const stripped = stripDefiniteArticle(normAr);
    if (stripped !== normAr) {
      const prevS = ARABIC_TO_LATIN_BRIDGE.get(stripped) || [];
      if (!prevS.includes(normLatin)) ARABIC_TO_LATIN_BRIDGE.set(stripped, [...prevS, normLatin]);
    }
  }
}

export function getTransliteratedArabicTerms(query: string): string[] {
  const norm = normalizeArabicText(query);
  if (!norm) return [];
  const results = new Set<string>();
  const words = norm.split(' ').filter(Boolean);

  for (const w of words) {
    const direct = TRANSLITERATION_BRIDGE[w] || TRANSLITERATION_BRIDGE[stripDefiniteArticle(w)];
    if (direct) {
      direct.forEach(t => results.add(normalizeArabicText(t)));
    }
    const folded = normalizeLatinPhonetic(w);
    if (folded !== w && TRANSLITERATION_BRIDGE[folded]) {
      TRANSLITERATION_BRIDGE[folded].forEach(t => results.add(normalizeArabicText(t)));
    }
  }

  return Array.from(results);
}

export function getTransliteratedLatinTerms(query: string): string[] {
  const norm = normalizeArabicText(query);
  if (!norm) return [];
  const results = new Set<string>();
  const words = norm.split(' ').filter(Boolean);

  for (const w of words) {
    const clean = stripDefiniteArticle(w);
    const list = ARABIC_TO_LATIN_BRIDGE.get(w) || ARABIC_TO_LATIN_BRIDGE.get(clean);
    if (list) {
      list.forEach(l => results.add(l));
    }
  }
  return Array.from(results);
}

export function expandArabicQueryTerms(query: string): string[] {
  const norm = normalizeArabicText(query);
  if (!norm) return [];
  const terms = new Set<string>([norm]);
  const strippedFull = stripDefiniteArticle(norm);
  if (strippedFull !== norm) terms.add(strippedFull);

  // Add English/Franco -> Arabic transliterated bridge terms
  for (const bridged of getTransliteratedArabicTerms(norm)) {
    terms.add(bridged);
    const syn = SYNONYM_LOOKUP.get(bridged);
    if (syn) syn.forEach(s => terms.add(s));
  }

  // Add Arabic -> English transliterated bridge terms
  for (const latin of getTransliteratedLatinTerms(norm)) {
    terms.add(latin);
  }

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
 * Damerau-Levenshtein bounded edit distance (handles substitutions, insertions,
 * deletions, AND adjacent character transpositions like "صديليه" -> "صيدليه").
 */
export function damerauLevenshteinWithin(a: string, b: string, maxDist: number): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return false;
  if (la < 3 || lb < 3) return false;

  const dp: number[][] = Array.from({ length: la + 1 }, () => new Array<number>(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return false;
  }

  return dp[la][lb] <= maxDist;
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

export interface DetailedMatchScore {
  score: number;
  reason?: MatchReason;
}

/**
 * Computes a calibrated relevance score + match reason across target fields.
 * Handles true 2-way Arabic <-> English/Franco transliteration, phonetic skeletons
 * (Mohamed/Mohammed <-> محمد, Ayman <-> ايمن), wrong keyboard layout,
 * family-name & partial-token matching, synonyms, and Damerau-Levenshtein fuzzy typos.
 */
export function scoreSearchMatchDetailed(targets: (string | undefined)[], query: string): DetailedMatchScore {
  const normQuery = normalizeArabicText(query);
  if (!normQuery) return { score: 0 };

  const combinedRaw = targets.filter(Boolean).join(' ');
  const normTarget = normalizeArabicText(combinedRaw);
  if (!normTarget) return { score: 0 };

  const primaryNorm = normalizeArabicText(targets[0] || '');
  const strippedQuery = stripDefiniteArticle(normQuery);

  // 1. Exact or prefix match on primary title/name
  if (primaryNorm === normQuery || stripDefiniteArticle(primaryNorm) === strippedQuery) {
    return { score: 100, reason: 'exact' };
  }
  if (primaryNorm.startsWith(normQuery) || stripDefiniteArticle(primaryNorm).startsWith(strippedQuery)) {
    return { score: 90, reason: 'prefix' };
  }

  // 2. Token-start match in primary title (great for family names like "الشهاوي" or "Ayman")
  const primaryTokens = primaryNorm.split(' ').filter(Boolean);
  const primaryStrippedTokens = primaryTokens.map(stripDefiniteArticle);
  if (
    strippedQuery.length >= 2 &&
    primaryStrippedTokens.some(t => t === strippedQuery || t.startsWith(strippedQuery))
  ) {
    return { score: 84, reason: 'prefix' };
  }

  // 3. Direct substring match on primary or combined fields (even 2-3 chars)
  if (primaryNorm.includes(normQuery) || (strippedQuery.length >= 2 && primaryNorm.includes(strippedQuery))) {
    return { score: 78, reason: 'partial' };
  }
  if (normTarget.includes(normQuery) || (strippedQuery.length >= 2 && normTarget.includes(strippedQuery))) {
    return { score: 66, reason: 'partial' };
  }

  const targetWords = normTarget.split(' ').filter(Boolean);
  const targetStrippedWords = targetWords.map(stripDefiniteArticle);
  const queryTokens = normQuery.split(' ').filter(Boolean);

  // Precompute phonetic skeletons once for cross-script & spelling-variant matching
  const primarySkelTokens = toPhoneticSkeleton(primaryNorm).split(' ').filter(Boolean);
  const targetSkelTokens = toPhoneticSkeleton(normTarget).split(' ').filter(Boolean);

  // 4. Multi-word tokenized match (supports mixed Arabic + English queries like "دكتور Ahmed" or "Dr محمد")
  if (queryTokens.length > 1) {
    let matchedCount = 0;
    for (const tok of queryTokens) {
      const cleanTok = stripDefiniteArticle(tok);
      const synList = SYNONYM_LOOKUP.get(tok) || SYNONYM_LOOKUP.get(cleanTok) || [cleanTok];
      const arBridge = getTransliteratedArabicTerms(tok);
      const enBridge = getTransliteratedLatinTerms(tok);
      const tokSkel = toPhoneticSkeleton(tok);
      const maxEdits = cleanTok.length >= 7 ? 2 : 1;
      const tokMatched =
        normTarget.includes(cleanTok) ||
        synList.some(s => normTarget.includes(s)) ||
        arBridge.some(b => normTarget.includes(b)) ||
        enBridge.some(b => normTarget.includes(b)) ||
        (tokSkel.length >= 3 &&
          targetSkelTokens.some(
            ts => ts === tokSkel || ts.startsWith(tokSkel) || (tokSkel.length >= 4 && damerauLevenshteinWithin(tokSkel, ts, 1))
          )) ||
        (cleanTok.length >= 4 && targetStrippedWords.some(tw => damerauLevenshteinWithin(cleanTok, tw, maxEdits)));
      if (tokMatched) matchedCount++;
    }
    if (matchedCount === queryTokens.length) return { score: 76, reason: 'transliteration' };
    if (matchedCount > 0 && matchedCount >= queryTokens.length - 1 && queryTokens.length >= 3) {
      return { score: 44, reason: 'partial' };
    }
  }

  // 5. True 2-Way Bidirectional Transliteration & Phonetic Match:
  //    - English/Franco query -> Arabic target (Mohamed/Mohammed -> محمد, Ayman -> ايمن)
  //    - Arabic query -> English target (محمد -> Mohamed/Mohammed, ايمن -> Ayman)
  //    - English variant -> English target (Mohamed -> Mohammed / Muhammad)
  const queryHasLatin = hasLatinChars(normQuery);
  const queryHasArabic = hasArabicChars(normQuery);
  const targetHasLatin = hasLatinChars(normTarget);
  const targetHasArabic = hasArabicChars(normTarget);

  if ((queryHasLatin && (targetHasArabic || targetHasLatin)) || (queryHasArabic && targetHasLatin)) {
    // 5a. Direct bidirectional dictionary bridge
    const bridgedTerms = queryHasLatin
      ? getTransliteratedArabicTerms(normQuery)
      : getTransliteratedLatinTerms(normQuery);
    for (const bt of bridgedTerms) {
      if (bt.length >= 2 && primaryNorm.includes(bt)) return { score: 80, reason: 'transliteration' };
      if (bt.length >= 2 && normTarget.includes(bt)) return { score: 68, reason: 'transliteration' };
    }

    // 5b. Algorithmic Latin phonetic match (both Arabic & Latin normalized to canonical Latin)
    const queryLatin = queryHasArabic ? arabicToLatinPhonetic(normQuery) : normalizeLatinPhonetic(normQuery);
    const primaryLatin = hasArabicChars(primaryNorm) ? arabicToLatinPhonetic(primaryNorm) : normalizeLatinPhonetic(primaryNorm);
    const targetLatin = targetHasArabic ? arabicToLatinPhonetic(normTarget) : normalizeLatinPhonetic(normTarget);

    if (queryLatin.length >= 2) {
      if (primaryLatin.includes(queryLatin)) return { score: 76, reason: 'transliteration' };
      if (targetLatin.includes(queryLatin)) return { score: 62, reason: 'transliteration' };
    }

    // 5c. Consonant-skeleton phonetic match (works for ANY unseen Arabic <-> English name!)
    //     e.g. "ايمن" -> "amn" == "Ayman" -> "amn" | "محمد" -> "mhmd" == "Mohammed" -> "mhmd"
    const querySkeleton = toPhoneticSkeleton(normQuery);
    if (querySkeleton.length >= 3) {
      const qSkelTokens = querySkeleton.split(' ').filter(Boolean);
      const primaryHit = qSkelTokens.every(qt =>
        primarySkelTokens.some(
          pt => pt === qt || pt.startsWith(qt) || pt.includes(qt) || (qt.length >= 4 && damerauLevenshteinWithin(qt, pt, 1))
        )
      );
      if (primaryHit) return { score: 72, reason: 'transliteration' };

      const targetHit = qSkelTokens.every(qt =>
        targetSkelTokens.some(
          tt => tt === qt || tt.startsWith(qt) || tt.includes(qt) || (qt.length >= 4 && damerauLevenshteinWithin(qt, tt, 1))
        )
      );
      if (targetHit) return { score: 58, reason: 'transliteration' };
    }

    // 5d. Wrong keyboard layout recovery (e.g., hpl] -> احمد)
    if (queryHasLatin) {
      const recoveredAr = convertWrongKeyboardToArabic(query);
      if (recoveredAr && recoveredAr.length >= 3) {
        if (primaryNorm.includes(recoveredAr)) return { score: 70, reason: 'keyboard' };
        if (normTarget.includes(recoveredAr)) return { score: 56, reason: 'keyboard' };
      }
    }
  }

  // 6. Arabic & Bilingual Synonym Expansion
  const expanded = expandArabicQueryTerms(normQuery);
  for (const term of expanded) {
    if (term.length >= 2 && normTarget.includes(term)) {
      return { score: primaryNorm.includes(term) ? 55 : 44, reason: 'synonym' };
    }
  }

  // 7. Single-word typo-tolerant fuzzy match (Damerau-Levenshtein <= 1 for 4-6 chars, <= 2 for 7+ chars)
  if (queryTokens.length === 1 && strippedQuery.length >= 4) {
    const maxEdits = strippedQuery.length >= 7 ? 2 : 1;
    if (primaryStrippedTokens.some(tw => damerauLevenshteinWithin(strippedQuery, tw, maxEdits))) {
      return { score: 38, reason: 'fuzzy' };
    }
    if (targetStrippedWords.some(tw => damerauLevenshteinWithin(strippedQuery, tw, maxEdits))) {
      return { score: 28, reason: 'fuzzy' };
    }
  }

  return { score: 0 };
}

/**
 * Backward-compatible relevance score helper.
 */
export function scoreSearchMatch(targets: (string | undefined)[], query: string): number {
  return scoreSearchMatchDetailed(targets, query).score;
}

/**
 * Checks if search query matches target text (Arabic/English/Transliteration/Synonyms/Fuzzy).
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
