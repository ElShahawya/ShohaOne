import {
  Category,
  Listing,
  EmergencyNumber,
  BloodRequest,
  EmergencyHospitalSchedule
} from '../types';
import type {
  MarketplaceItem,
  RealEstateListing,
  JobPost,
  VillageQuestion
} from '../context/CommunityHubContext';
import { TrainScheduleItem } from '../context/LiveUpdatesContext';
import { getShahaPrayerTimes } from './prayerTimes';
import { getAvailabilityStatus } from './availability';
import { matchesQuery, normalizeArabicText, scoreSearchMatch } from './search';
import { buildUniversalSearchIndex, runUniversalSearchSync } from './universalSearchEngine';
import { encryptLocalString, decryptLocalString } from './clientCrypto';
import { isFavorite, toggleFavorite } from './favorites';
import { addScheduledReminder } from './pushNotifications';
import { AppRoute } from './navigation';

// ── Security & Storage Constants ──────────────────────────────────────
export const MAX_ASSISTANT_INPUT_CHARS = 320;
const MAX_STORED_MESSAGES = 36;
const MEMORY_STORAGE_KEY = 'shaha_assistant_memory_v2';

export type AssistantActionDescriptor =
  | { kind: 'navigate'; label: string; route: AppRoute }
  | { kind: 'tel'; label: string; phone: string }
  | { kind: 'whatsapp'; label: string; phone: string; message?: string }
  | { kind: 'favorite'; label: string; listingId: string }
  | { kind: 'train_reminder'; label: string; trainId: string };

export interface StoredAssistantMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  spokenText?: string;
  createdAt: string;
  primaryAction?: AssistantActionDescriptor;
  secondaryAction?: AssistantActionDescriptor;
}

export interface AssistantContextMemory {
  lastTopicType: 'listing' | 'category' | 'train' | 'hospital' | 'prayer' | 'medicine' | 'general' | null;
  lastListingId?: string;
  candidateListingIds?: string[];
  candidateCursor?: number;
  lastCategoryId?: string;
  lastTrainId?: string;
  lastHospitalName?: string;
  lastHospitalPhone?: string;
  lastQuery?: string;
  recentQueries: string[];
}

export interface PersistedAssistantState {
  messages: StoredAssistantMessage[];
  context: AssistantContextMemory;
  voiceEnabled: boolean;
  speechRate: 'slow' | 'normal' | 'fast';
  selectedVoiceUri: string;
}

export const WELCOME_ASSISTANT_MESSAGE: StoredAssistantMessage = {
  id: 'welcome',
  sender: 'assistant',
  text: 'أهلاً بيك يا غالي في مساعد شها ون الذكي! 🌿\nكلّمني بالمصري عادي وبفتكر كلامنا مع بعض — اسألني مثلاً:\n• «عايز دكتور أطفال فاتح دلوقتي» وبعدها «طب رقمه كام؟» أو «ابعتله واتساب»\n• «القطر الجاي إمتى؟» وبعدها «فكّرني بيه قبلها»\n• «مستشفى الطوارئ المستلمة النهارده إيه؟» أو «باقي قد إيه على الصلاة؟»',
  spokenText:
    'أهلاً بيك يا غالي في مساعد شها ون الذكي. كَلِّمْنِي باللهجة المصري عادي وأنا فَاكِر كَلامنا مع بعض. اسألني عن أي دكتور أو صيدلية فاتحة دِلْوَقْتِي، أو مِيعَاد القَطْر الجاي، أو مستشفى الطوارئ النَّهَارْدَه.',
  createdAt: new Date().toISOString()
};

export const DEFAULT_CONTEXT_MEMORY: AssistantContextMemory = {
  lastTopicType: null,
  recentQueries: []
};

// ── Security Sanitization Helpers ─────────────────────────────────────

/**
 * Sanitize user input against control characters, HTML tags, script payloads, and length DoS.
 */
export function sanitizeAssistantInput(raw: string): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/<[^>]*>/g, ' ')
    // Normalize microphone STT transcription of spoken village name back to canonical written «شها»
    .replace(/(^|\s)(ل|ب|و|ف|ك)?ش\u0648ها(?=\s|[،.؟!:«»)"'-]|$)/g, '$1$2شها')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_ASSISTANT_INPUT_CHARS);
}

/**
 * Strictly sanitize phone numbers for `tel:` URI so zero protocol or parameter injection is possible.
 */
export function sanitizeTelPhone(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^0-9]/g, '').slice(0, 16);
  if (digits.length < 3) return '';
  return hasPlus ? `+${digits}` : digits;
}

/**
 * Convert Egyptian local number to international WhatsApp `wa.me` digits safely.
 */
export function toSafeWhatsAppDigits(raw?: string): string {
  const clean = sanitizeTelPhone(raw).replace(/^\+/, '');
  if (clean.length < 8) return '';
  if (clean.startsWith('0')) return `20${clean.slice(1)}`;
  if (clean.startsWith('20')) return clean;
  return `20${clean}`;
}

// ── Encrypted Persistent Memory (Zero Plaintext Chat Leak) ────────────

export function loadAssistantMemory(): PersistedAssistantState {
  const fallback: PersistedAssistantState = {
    messages: [WELCOME_ASSISTANT_MESSAGE],
    context: { ...DEFAULT_CONTEXT_MEMORY },
    voiceEnabled: true,
    speechRate: 'normal',
    selectedVoiceUri: ''
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!raw) return fallback;
    const decrypted = decryptLocalString(raw);
    if (!decrypted) return fallback;
    const parsed = JSON.parse(decrypted) as Partial<PersistedAssistantState>;
    const validMessages = Array.isArray(parsed.messages)
      ? parsed.messages
          .filter(
            (m) =>
              m &&
              (m.sender === 'assistant' || m.sender === 'user') &&
              typeof m.text === 'string' &&
              m.text.length > 0 &&
              m.text.length <= 2500
          )
          .slice(-MAX_STORED_MESSAGES)
      : [WELCOME_ASSISTANT_MESSAGE];

    return {
      messages: validMessages.length > 0 ? validMessages : [WELCOME_ASSISTANT_MESSAGE],
      context: {
        ...DEFAULT_CONTEXT_MEMORY,
        ...(parsed.context && typeof parsed.context === 'object' ? parsed.context : {}),
        recentQueries: Array.isArray(parsed.context?.recentQueries)
          ? parsed.context!.recentQueries.filter((q) => typeof q === 'string').slice(0, 6)
          : []
      },
      voiceEnabled: typeof parsed.voiceEnabled === 'boolean' ? parsed.voiceEnabled : true,
      speechRate:
        parsed.speechRate === 'slow' || parsed.speechRate === 'normal' || parsed.speechRate === 'fast'
          ? parsed.speechRate
          : 'normal',
      selectedVoiceUri: typeof parsed.selectedVoiceUri === 'string' ? parsed.selectedVoiceUri : ''
    };
  } catch {
    return fallback;
  }
}

export function saveAssistantMemory(state: PersistedAssistantState): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PersistedAssistantState = {
      ...state,
      messages: state.messages.slice(-MAX_STORED_MESSAGES),
      context: {
        ...state.context,
        recentQueries: (state.context.recentQueries || []).slice(0, 6)
      }
    };
    const encrypted = encryptLocalString(JSON.stringify(payload));
    localStorage.setItem(MEMORY_STORAGE_KEY, encrypted);
  } catch {
    // Ignore storage quota issues
  }
}

export function clearAssistantMemoryStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(MEMORY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

// ── Authentic Egyptian Arabic Pronunciation & Prosody Engine ──────────

export function formatPhoneForEgyptianSpeech(phone?: string): string {
  const digits = sanitizeTelPhone(phone).replace(/^\+20/, '0').replace(/^\+/, '');
  if (!digits) return '';
  if (digits.length <= 4) {
    return digits.split('').join(' ');
  }
  // Group Egyptian mobile numbers cleanly: 010 123 456 78
  if (digits.length === 11 && digits.startsWith('01')) {
    return `${digits.slice(0, 3).split('').join(' ')}، ${digits.slice(3, 6).split('').join(' ')}، ${digits.slice(6, 9).split('').join(' ')}، ${digits.slice(9).split('').join(' ')}`;
  }
  return digits.replace(/(\d{3})(?=\d)/g, '$1، ').split('').join(' ').replace(/\s*،\s*/g, '، ');
}

export function formatTimeForEgyptianSpeech(hhmm?: string): string {
  if (!hhmm) return '';
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return hhmm;
  const h24 = Number(match[1]);
  const mins = Number(match[2]);
  if (Number.isNaN(h24) || Number.isNaN(mins)) return hhmm;

  const h12 = h24 % 12 || 12;
  const period =
    h24 < 5 ? 'الفجر' : h24 < 12 ? 'الصبح' : h24 < 17 ? 'الضهر' : 'بالليل';

  if (mins === 0) return `${h12} ${period}`;
  if (mins === 30) return `${h12} ونُص ${period}`;
  if (mins === 15) return `${h12} ورُبع ${period}`;
  if (mins === 45) {
    const nextH = (h12 % 12) + 1;
    return `${nextH} إلا رُبع ${period}`;
  }
  return `${h12} و ${mins} دقيقة ${period}`;
}

/**
 * Transforms display Arabic text into rich, natural Egyptian-accented spoken text
 * with phonetic diacritics so TTS voices pronounce Egyptian words accurately.
 */
export function prepareTextForEgyptianSpeech(raw: string): string {
  if (!raw) return '';
  let s = raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    // Village name TTS pronunciation rule (audio-only, never alters UI text):
    // Written always as «شها», pronounced «شُها (شوها)» — Damma on Sheen, Fatha on Haa, elongated Alif
    .replace(/\bSH[AO]HA\s*ONE\b/gi, 'شُوهَا وَن')
    .replace(/\bSH[AO]HA\b/gi, 'شُوهَا')
    .replace(/(^|[\s،.؟!:«»("'ـ-])ش[\u064E\u064F]?ه[\u064E]?ا\s*ون(?=[\s،.؟!:«»)"'ـ-]|$)/g, '$1شُوهَا وَن')
    .replace(/\b24\/7\b/g, 'أربعة وعشرين ساعة')
    .replace(/ج\.م|EGP/gi, 'جِنِيه')
    .replace(/(^|\s)د\.\s*/g, '$1دُكْتُور ')
    .replace(/(^|\s)م\.\s*/g, '$1مُهَنْدِس ')
    .replace(/(^|\s)أ\.\s*/g, '$1أُسْتَاذ ')
    // Format embedded 24h times like 17:30 into natural Egyptian speech
    .replace(/\b(\d{1,2}:\d{2})\b/g, (_, t) => formatTimeForEgyptianSpeech(t))
    // Format embedded 10-11 digit phone numbers so TTS doesn't read them as billions
    .replace(/\b(01[0125]\d{8}|050\d{7})\b/g, (_, p) => formatPhoneForEgyptianSpeech(p))
    // Egyptian phonetic vowelization dictionary for crisp dialect pronunciation
    .replace(/(^|[\s،.؟!:«»("'ـ-])لش[\u064E\u064F]?ه[\u064E]?ا(?=[\s،.؟!:«»)"'ـ-]|$)/g, '$1لِشُوهَا')
    .replace(/(^|[\s،.؟!:«»("'ـ-])بش[\u064E\u064F]?ه[\u064E]?ا(?=[\s،.؟!:«»)"'ـ-]|$)/g, '$1بِشُوهَا')
    .replace(/(^|[\s،.؟!:«»("'ـ-])وش[\u064E\u064F]?ه[\u064E]?ا(?=[\s،.؟!:«»)"'ـ-]|$)/g, '$1وَشُوهَا')
    .replace(/(^|[\s،.؟!:«»("'ـ-])فش[\u064E\u064F]?ه[\u064E]?ا(?=[\s،.؟!:«»)"'ـ-]|$)/g, '$1فَشُوهَا')
    .replace(/(^|[\s،.؟!:«»("'ـ-])كش[\u064E\u064F]?ه[\u064E]?ا(?=[\s،.؟!:«»)"'ـ-]|$)/g, '$1كَشُوهَا')
    .replace(/(^|[\s،.؟!:«»("'ـ-])ش[\u064E\u064F]?ه[\u064E]?ا(?=[\s،.؟!:«»)"'ـ-]|$)/g, '$1شُوهَا')
    .replace(/ازيك|إزيك/g, 'إِزَّيَّك')
    .replace(/دلوقتي/g, 'دِلْوَقْتِي')
    .replace(/النهاردة|النهارده/g, 'النَّهَارْدَه')
    .replace(/ميعاد/g, 'مِيعَاد')
    .replace(/القطر/g, 'القَطْر')
    .replace(/(^|\s)قطر(?=\s|$)/g, '$1قَطْر')
    .replace(/فاتحين/g, 'فَاتْحِين')
    .replace(/فاتح/g, 'فَاتِح')
    .replace(/قافل/g, 'قَافِل')
    .replace(/مفيش/g, 'مَفِيش')
    .replace(/إيه(?=\s|[؟.!]|$)/g, 'إِيه')
    .replace(/كام(?=\s|[؟.!]|$)/g, 'كَام')
    .replace(/فين(?=\s|[؟.!]|$)/g, 'فِين')
    .replace(/بص يا سيدي/g, 'بُص يَا سِيدِي')
    .replace(/يا غالي/g, 'يَا غَالِي')
    .replace(/[•·|«»#*_~`←→]/g, '، ')
    .replace(/\n+/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return s;
}

/**
 * Splits spoken text into natural clauses <= 165 chars so Chrome/Android SpeechSynthesis
 * never truncates multi-sentence Egyptian responses.
 */
export function splitEgyptianSpeechChunks(text: string): string[] {
  const clean = prepareTextForEgyptianSpeech(text);
  if (!clean) return [];
  if (clean.length <= 165) return [clean];

  const rawParts = clean.split(/(?<=[.؟!،])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const part of rawParts) {
    if (!part) continue;
    if ((current + ' ' + part).trim().length <= 165) {
      current = (current + ' ' + part).trim();
    } else {
      if (current) chunks.push(current);
      if (part.length <= 165) {
        current = part;
      } else {
        for (let i = 0; i < part.length; i += 150) {
          chunks.push(part.slice(i, i + 150));
        }
        current = '';
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function pickBestEgyptianVoice(allVoices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const rank = (v: SpeechSynthesisVoice): number => {
    const lang = (v.lang || '').toLowerCase();
    const name = (v.name || '').toLowerCase();
    if (lang === 'ar-eg' && (name.includes('salma') || name.includes('shakir') || name.includes('natural'))) return 110;
    if (lang === 'ar-eg' && name.includes('google')) return 105;
    if (lang === 'ar-eg') return 95;
    if (lang.startsWith('ar') && (name.includes('egypt') || name.includes('مصر') || name.includes('salma') || name.includes('shakir'))) return 90;
    if (lang.startsWith('ar') && (name.includes('natural') || name.includes('google'))) return 78;
    if (lang === 'ar-sa' || lang === 'ar-ae') return 65;
    if (lang.startsWith('ar')) return 55;
    return 0;
  };
  return [...allVoices].sort((a, b) => rank(b) - rank(a))[0];
}

// ── Deep Egyptian NLU & Conversational Brain ──────────────────────────

const EGYPTIAN_FILLER_WORDS = [
  'معلش', 'لو سمحت', 'بعد اذنك', 'يا باشا', 'يا غالي', 'يا ريس', 'يا نجم', 'بص',
  'عايز', 'عاوز', 'عايزة', 'عاوزه', 'محتاج', 'محتاجه', 'بدور على', 'بدور علي',
  'ابحث عن', 'دور على', 'دورلي على', 'شوفلي', 'هاتلي', 'وريني', 'قولي', 'عرفني',
  'ممكن', 'فين', 'هل في', 'هل فيه', 'عندكم', 'عندك', 'في شها', 'بشها', 'هنا',
  'شاطر', 'شاطرة', 'كويس', 'كويسة', 'ممتاز', 'مضمون', 'قريب', 'قريبة', 'دلوقتي',
  'فاتح', 'فاتحة', 'مفتوح', 'شغال', 'شغالة', 'النهارده', 'النهاردة'
];

const DIALECT_CATEGORY_HINTS: Array<{ keywords: string[]; categoryId: string; labelAr: string }> = [
  { keywords: ['دكتور', 'طبيب', 'عيادة', 'عياده', 'اطباء', 'كشف', 'استشاري', 'اخصائي', 'سنان', 'اسنان', 'اطفال', 'باطنة', 'باطنه', 'عظام', 'عضم', 'عيون', 'رمد', 'جلدية', 'نسا'], categoryId: 'doctors', labelAr: 'الأطباء والعيادات' },
  { keywords: ['صيدلية', 'صيدليه', 'اجزخانة', 'اجزخانه', 'دوا', 'دواء', 'علاج', 'برشام', 'حقن', 'روشتة', 'روشته'], categoryId: 'pharmacies', labelAr: 'الصيدليات' },
  { keywords: ['معمل', 'تحاليل', 'تحليل', 'اشعة', 'اشعه', 'سونار'], categoryId: 'labs', labelAr: 'المعامل والتحاليل' },
  { keywords: ['مطعم', 'اكل', 'كشري', 'مشويات', 'بيتزا', 'كريب', 'سندوتشات', 'فول', 'طعمية', 'شاورما'], categoryId: 'restaurants', labelAr: 'المطاعم' },
  { keywords: ['بقالة', 'بقاله', 'سوبر ماركت', 'ماركت', 'تموين', 'خضار', 'فاكهة', 'جزار', 'مخبز', 'فرن', 'محل'], categoryId: 'groceries', labelAr: 'البقالة والمحلات' },
  { keywords: ['مدرس', 'مدرسة', 'دروس', 'درس خصوصي', 'سنتر', 'تحفيظ'], categoryId: 'teachers', labelAr: 'المدرسون والدروس' },
  { keywords: ['محامي', 'محامى', 'قانوني', 'قضية', 'استشارة قانونية'], categoryId: 'lawyers', labelAr: 'المحامون' },
  { keywords: ['مكتبة', 'مكتبه', 'تصوير ورق', 'طباعة', 'طباعه', 'كشاكيل', 'ادوات مدرسية'], categoryId: 'libraries', labelAr: 'المكتبات' },
  { keywords: ['مسجد', 'جامع'], categoryId: 'mosques', labelAr: 'المساجد' },
  { keywords: ['سواق', 'سائق', 'توك توك', 'توكتوك', 'ميكروباص', 'عربية', 'مواصلات', 'مشوار'], categoryId: 'drivers', labelAr: 'السائقون والنقل' },
  { keywords: ['دليفري', 'توصيل طلبات', 'مندوب توصيل'], categoryId: 'delivery', labelAr: 'توصيل الطلبات' },
  { keywords: ['سباك', 'كهربائي', 'نجار', 'نقاش', 'حداد', 'صنايعي', 'حرفي', 'فني', 'صيانة', 'تكييف', 'ميكانيكي', 'ورشة'], categoryId: 'craftsmen', labelAr: 'المهن الحرة والحرفيون' }
];

function extractCoreSearchTerms(rawQuery: string): string {
  let cleaned = normalizeArabicText(rawQuery);
  for (const filler of EGYPTIAN_FILLER_WORDS) {
    const normFiller = normalizeArabicText(filler);
    cleaned = cleaned.replace(new RegExp(`(^|\\s)${normFiller}(?=\\s|$)`, 'g'), ' ');
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

function stripArabicStopwords(rawQuery: string, domainStopwords: string[]): string {
  const stopSet = new Set(
    [
      'في', 'من', 'على', 'علي', 'عن', 'الى', 'الي', 'حد', 'فيه', 'فيها', 'هل',
      'ايه', 'اي', 'او', 'شها', 'بشها', 'لشها', 'قرية', 'قريه', 'المنصورة', 'المنصوره',
      'معروض', 'متاح', 'موجود',
      ...domainStopwords
    ].map((w) => normalizeArabicText(w))
  );
  return extractCoreSearchTerms(rawQuery)
    .split(/\s+/)
    .filter((tok) => tok && !stopSet.has(tok) && !stopSet.has(tok.replace(/^ال/, '')) && !stopSet.has(tok.replace(/^لل/, '')))
    .join(' ')
    .trim();
}

function getTodayMansouraHospital(schedules?: EmergencyHospitalSchedule[]): {
  dayName: string;
  hospitalName: string;
  phone: string;
  notes?: string;
} {
  const defaultDays = [
    { dayKey: 'sunday', dayName: 'الأحد', hospitalName: 'مستشفى طوارئ جامعة المنصورة', phone: '0502265472', notes: 'شارع جيهان - العيادات المجمعة' },
    { dayKey: 'monday', dayName: 'الاثنين', hospitalName: 'مستشفى المنصورة التخصصي', phone: '0502222854', notes: 'العام القديم - قناة السويس' },
    { dayKey: 'tuesday', dayName: 'الثلاثاء', hospitalName: 'مستشفى طوارئ جامعة المنصورة', phone: '0502265472', notes: 'استقبال الحالات الحرجة' },
    { dayKey: 'wednesday', dayName: 'الأربعاء', hospitalName: 'مستشفى المنصورة الدولي', phone: '0502222854', notes: 'استقبال الجراحة والباطنة' },
    { dayKey: 'thursday', dayName: 'الخميس', hospitalName: 'مستشفى طوارئ جامعة المنصورة', phone: '0502265472', notes: 'شارع جيهان' },
    { dayKey: 'friday', dayName: 'الجمعة', hospitalName: 'مستشفى المنصورة الدولي', phone: '0502222854', notes: 'طوارئ نهاية الأسبوع' },
    { dayKey: 'saturday', dayName: 'السبت', hospitalName: 'مستشفى المنصورة الدولي', phone: '0502222854', notes: 'قسم الاستقبال الرئيسي' }
  ];

  let dayIdx = new Date().getDay();
  try {
    const cairoDate = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Cairo' }));
    dayIdx = cairoDate.getDay();
  } catch {}
  const keys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
  const todayKey = keys[dayIdx] || 'sunday';

  const activeSchedule = schedules?.find((s) => s.isActive !== false && Array.isArray(s.days) && s.days.length > 0);
  const daysPool = activeSchedule?.days || defaultDays;
  const found = daysPool.find((d) => d.dayKey === todayKey) || defaultDays[dayIdx];
  return {
    dayName: found.dayName,
    hospitalName: found.hospitalName,
    phone: found.phone,
    notes: found.notes
  };
}

export interface AssistantKnowledgeInputs {
  categories: Category[];
  listings: Listing[];
  emergencyNumbers?: EmergencyNumber[];
  bloodRequests?: BloodRequest[];
  villageNews?: { id: string; title: string }[];
  mansouraSchedule?: EmergencyHospitalSchedule[];
  trains: TrainScheduleItem[];
  approvedMemorialsCount: number;
  publicMedicines?: Array<{ id: string; medicineName: string; pharmacyName: string; price: number; isAvailable: boolean }>;
  marketplaceItems?: MarketplaceItem[];
  realEstateListings?: RealEstateListing[];
  jobPosts?: JobPost[];
  questions?: VillageQuestion[];
  ordersCount: number;
  cartCount: number;
}

export interface AssistantReplyOutcome {
  message: StoredAssistantMessage;
  nextContext: AssistantContextMemory;
  sideEffectToast?: string;
}

export function generateSmartEgyptianReply(
  rawInput: string,
  prevContext: AssistantContextMemory,
  kb: AssistantKnowledgeInputs
): AssistantReplyOutcome {
  const q = sanitizeAssistantInput(rawInput);
  const norm = normalizeArabicText(q);
  const id = `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();

  const activeListings = (kb.listings || []).filter((l) => l.status === 'active');
  const activeCategories = (kb.categories || []).filter((c) => c.isActive !== false);
  const activeTrains = (kb.trains || [])
    .filter((t) => t.isActive !== false)
    .sort((a, b) => (a.departureTime || '').localeCompare(b.departureTime || ''));

  const normTokens = norm.split(/\s+/).filter(Boolean);
  const hasAny = (keywords: string[]) =>
    keywords.some((k) => {
      const nk = normalizeArabicText(k);
      if (!nk) return false;
      if (nk.includes(' ')) {
        return norm.includes(nk);
      }
      if (nk.length <= 3) {
        return normTokens.some(
          (tok) =>
            tok === nk ||
            tok === `ال${nk}` ||
            tok === `و${nk}` ||
            tok === `وال${nk}` ||
            tok === `ب${nk}` ||
            tok === `بال${nk}` ||
            tok === `ل${nk}` ||
            tok === `لل${nk}`
        );
      }
      return norm.includes(nk);
    });

  const nextQueries = q
    ? [q, ...(prevContext.recentQueries || []).filter((item) => item !== q)].slice(0, 6)
    : prevContext.recentQueries || [];

  const baseNextContext: AssistantContextMemory = {
    ...prevContext,
    lastQuery: q,
    recentQueries: nextQueries
  };

  const lastListing = prevContext.lastListingId
    ? activeListings.find((l) => l.id === prevContext.lastListingId)
    : undefined;
  const lastTrain = prevContext.lastTrainId
    ? activeTrains.find((t) => t.id === prevContext.lastTrainId)
    : undefined;

  // ── 0. Memory Recall ("كنا بنتكلم في إيه؟" / "فاكر آخر حاجة سألتك عنها؟") ──
  if (
    hasAny([
      'كنا بنتكلم في ايه',
      'بنتكلم عن ايه',
      'اخر حاجة سالتك',
      'اخر حاجه سالتك',
      'فاكر سالتك',
      'انت فاكر',
      'ذاكرتك'
    ])
  ) {
    if (lastListing) {
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: `أكيد فاكر يا غالي! آخر خدمة اتكلمنا عنها هي «${lastListing.name}»${lastListing.titleOrSpecialty ? ` (${lastListing.titleOrSpecialty})` : ''}.\nتحب أجيبلك رقمه، عنوانه، مواعيده، ولا نفتح صفحته؟`,
          spokenText: `أكيد فاكر يا غالي! آخر خدمة اتكلمنا عنها هي ${lastListing.name}. تحب أجيبلك رقمه أو عنوانه أو مواعيده؟`,
          primaryAction: { kind: 'navigate', label: `فتح ${lastListing.name}`, route: { page: 'listing', listingId: lastListing.id } },
          secondaryAction: sanitizeTelPhone(lastListing.phone)
            ? { kind: 'tel', label: 'اتصال مباشر', phone: sanitizeTelPhone(lastListing.phone) }
            : undefined
        },
        nextContext: prevContext
      };
    }
    if (lastTrain) {
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: `كنا بنتكلم عن قطار ${lastTrain.trainNumber} (${lastTrain.fromStation} ← ${lastTrain.toStation}) قيام الساعة ${lastTrain.departureTime}. تحب أظبطلك تذكير قبلها بـ 15 دقيقة؟`,
          spokenText: `كنا بنتكلم عن قَطْر ${lastTrain.trainNumber} من ${lastTrain.fromStation} إلى ${lastTrain.toStation} الساعة ${lastTrain.departureTime}.`,
          primaryAction: { kind: 'train_reminder', label: 'تذكير قبل القيام بـ 15 د', trainId: lastTrain.id }
        },
        nextContext: prevContext
      };
    }
    if ((prevContext.recentQueries || []).length > 0) {
      const recentList = prevContext.recentQueries.slice(0, 3).join('، و');
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: `آخر حاجات سألتني عنها هي: «${recentList}». تحب نكمل في أي موضوع فيهم؟`,
          spokenText: `آخر حاجات سألتني عنها هي: ${recentList}. تحب نكمل في أي موضوع فيهم؟`
        },
        nextContext: prevContext
      };
    }
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: 'لسه بادئين كلامنا يا غالي! اسألني عن أي دكتور، صيدلية، قطر، أو خدمة في شها وهفضل فاكر كل تفصيلة معاك.',
        spokenText: 'لسه بادئين كلامنا يا غالي! اسألني عن أي خدمة في شها وهفضل فاكر معاك.'
      },
      nextContext: prevContext
    };
  }

  // ── 1. Multi-Turn Contextual Follow-Ups on Last Discussed Entity ────
  const isShortFollowUp = norm.split(' ').length <= 7;

  // 1A. "وريني غيره" / "اللي بعده" / "في حد تاني؟"
  if (
    prevContext.candidateListingIds &&
    prevContext.candidateListingIds.length > 1 &&
    hasAny(['غيره', 'تاني غيره', 'حد تاني', 'اللي بعده', 'الى بعده', 'بديل', 'واحد تاني', 'مكان تاني'])
  ) {
    const nextCursor = ((prevContext.candidateCursor || 0) + 1) % prevContext.candidateListingIds.length;
    const nextId = prevContext.candidateListingIds[nextCursor];
    const alt = activeListings.find((l) => l.id === nextId);
    if (alt) {
      const avail = getAvailabilityStatus(alt.workingHours);
      const safePhone = sanitizeTelPhone(alt.phone);
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: `تمام، عندك كمان «${alt.name}»${alt.titleOrSpecialty ? ` — ${alt.titleOrSpecialty}` : ''} (${nextCursor + 1} من ${prevContext.candidateListingIds.length}):\n• الحالة: ${avail.isOpen ? 'فاتح دلوقتي ✅' : avail.statusText || 'مواعيد غير محددة'}\n• العنوان: ${alt.address || 'قرية شها'}${safePhone ? `\n• التليفون: ${safePhone}` : ''}`,
          spokenText: `تمام، عندك كمان ${alt.name}${alt.titleOrSpecialty ? `، ${alt.titleOrSpecialty}` : ''}. ${avail.isOpen ? 'وهو فاتح دلوقتي.' : ''} وعنوانه ${alt.address || 'في قرية شها'}.`,
          primaryAction: { kind: 'navigate', label: `عرض ${alt.name}`, route: { page: 'listing', listingId: alt.id } },
          secondaryAction: safePhone ? { kind: 'tel', label: 'اتصال مباشر', phone: safePhone } : undefined
        },
        nextContext: {
          ...baseNextContext,
          lastTopicType: 'listing',
          lastListingId: alt.id,
          candidateCursor: nextCursor
        }
      };
    }
  }

  // 1B. Follow-up on Last Listing: Phone / WhatsApp / Address / Working Hours / Favorite
  if (lastListing && isShortFollowUp) {
    const safePhone = sanitizeTelPhone(lastListing.phone);
    const waDigits = toSafeWhatsAppDigits(lastListing.whatsapp || lastListing.phone);

    if (hasAny(['واتس', 'واتساب', 'ابعتله رساله', 'كلمه واتس'])) {
      if (waDigits) {
        return {
          message: {
            id,
            sender: 'assistant',
            createdAt: nowIso,
            text: `تقدر تبعت رسالة واتساب مباشرة لـ «${lastListing.name}» على الرقم ${lastListing.whatsapp || lastListing.phone} من الزرار ده:`,
            spokenText: `تقدر تبعت رسالة واتساب مباشرة لـ ${lastListing.name} من الزرار اللي قدامك.`,
            primaryAction: {
              kind: 'whatsapp',
              label: `واتساب ${lastListing.name}`,
              phone: waDigits,
              message: `السلام عليكم، بتواصل مع حضرتك من منصة شها ون بخصوص ${lastListing.name}`
            },
            secondaryAction: safePhone ? { kind: 'tel', label: 'اتصال عادي', phone: safePhone } : undefined
          },
          nextContext: baseNextContext
        };
      }
    }

    if (hasAny(['رقمه', 'رقمها', 'التليفون', 'تليفونه', 'موبايله', 'الرقم كام', 'اتصل بيه', 'اكلمه'])) {
      if (safePhone) {
        return {
          message: {
            id,
            sender: 'assistant',
            createdAt: nowIso,
            text: `رقم تليفون «${lastListing.name}»: ${safePhone}${lastListing.secondaryPhone ? `\nورقم إضافي: ${sanitizeTelPhone(lastListing.secondaryPhone)}` : ''}`,
            spokenText: `رقم تليفون ${lastListing.name} هو ${formatPhoneForEgyptianSpeech(safePhone)}.`,
            primaryAction: { kind: 'tel', label: `اتصال بـ ${lastListing.name}`, phone: safePhone },
            secondaryAction: waDigits
              ? { kind: 'whatsapp', label: 'محادثة واتساب', phone: waDigits }
              : undefined
          },
          nextContext: baseNextContext
        };
      }
    }

    if (hasAny(['عنوانه', 'عنوانها', 'مكانه', 'مكانها', 'فين بالظبط', 'العنوان', 'اروحله ازاي', 'لوكيشن'])) {
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: `عنوان «${lastListing.name}»:\n📍 ${lastListing.address || 'قرية شها — التفاصيل داخل الصفحة'}`,
          spokenText: `عنوان ${lastListing.name}: ${lastListing.address || 'في قرية شها'}.`,
          primaryAction: { kind: 'navigate', label: `فتح صفحة وخريطة ${lastListing.name}`, route: { page: 'listing', listingId: lastListing.id } },
          secondaryAction: safePhone ? { kind: 'tel', label: 'اتصال للاستفسار', phone: safePhone } : undefined
        },
        nextContext: baseNextContext
      };
    }

    if (hasAny(['مواعيده', 'مواعيدها', 'بيفتح امتى', 'بيقفل امتى', 'فاتح ولا قافل', 'شغال دلوقتي', 'ساعات العمل'])) {
      const avail = getAvailabilityStatus(lastListing.workingHours);
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: `مواعيد «${lastListing.name}»:\n🕒 ${lastListing.workingHours || 'غير مسجلة بالتفصيل'}\n• الحالة دلوقتي: ${avail.isOpen ? 'فاتح دلوقتي ✅' : avail.statusText || 'يرجى الاتصال للتأكد'}`,
          spokenText: `${lastListing.name} ${avail.isOpen ? 'فاتح دلوقتي' : avail.statusText || ''}. ومواعيده ${lastListing.workingHours || 'غير مسجلة، تقدر تتصل للتأكد'}.`,
          primaryAction: safePhone
            ? { kind: 'tel', label: `اتصال بـ ${lastListing.name}`, phone: safePhone }
            : { kind: 'navigate', label: `عرض ${lastListing.name}`, route: { page: 'listing', listingId: lastListing.id } }
        },
        nextContext: baseNextContext
      };
    }

    if (hasAny(['احفظه', 'احفظها', 'المفضلة', 'المفضله', 'سجله عندي'])) {
      const already = isFavorite(lastListing.id);
      if (!already) {
        toggleFavorite(lastListing.id);
      }
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: already
            ? `«${lastListing.name}» محفوظ فعلاً في مفضلتك يا غالي! ❤️`
            : `تم حفظ «${lastListing.name}» في مفضلتك بنجاح! تقدر ترجعله في أي وقت من صفحة حسابي.`,
          spokenText: already
            ? `${lastListing.name} محفوظ فعلاً في مفضلتك.`
            : `حفظتلك ${lastListing.name} في المفضلة بنجاح.`,
          primaryAction: { kind: 'navigate', label: 'فتح حسابي والمفضلة', route: { page: 'account' } }
        },
        nextContext: baseNextContext,
        sideEffectToast: already ? undefined : `تم حفظ «${lastListing.name}» في المفضلة`
      };
    }
  }

  // 1C. Follow-up on Last Hospital ("رقمه كام" after asking about Mansoura emergency hospital)
  if (
    prevContext.lastTopicType === 'hospital' &&
    prevContext.lastHospitalPhone &&
    isShortFollowUp &&
    hasAny(['رقمه', 'رقمها', 'رقم المستشفى', 'التليفون', 'اتصل'])
  ) {
    const safeHospPhone = sanitizeTelPhone(prevContext.lastHospitalPhone);
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: `رقم ${prevContext.lastHospitalName}: ${safeHospPhone} (وللإسعاف الفوري اتصل بـ 123).`,
        spokenText: `رقم ${prevContext.lastHospitalName} هو ${formatPhoneForEgyptianSpeech(safeHospPhone)}، وللإسعاف اتصل على 1 2 3.`,
        primaryAction: { kind: 'tel', label: `اتصال بـ ${prevContext.lastHospitalName}`, phone: safeHospPhone },
        secondaryAction: { kind: 'tel', label: 'الإسعاف 123', phone: '123' }
      },
      nextContext: baseNextContext
    };
  }

  // 1D. Follow-up on Last Train ("فكرني بيه" / "اظبط تذكير للقطر")
  if (
    lastTrain &&
    hasAny(['فكرني بيه', 'فكرني قبلها', 'ذكرني', 'تذكير بالقطر', 'منبه للقطر', 'فكرني بالقطر'])
  ) {
    const [h, m] = (lastTrain.departureTime || '00:00').split(':').map(Number);
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const depMins = (Number.isNaN(h) ? 0 : h * 60 + (m || 0)) + (lastTrain.status === 'delayed' ? lastTrain.delayMinutes || 0 : 0);
    const diff = depMins >= nowMins ? depMins - nowMins : 24 * 60 - nowMins + depMins;
    const delayMins = Math.max(1, diff - 15);
    const fireAtIso = new Date(Date.now() + delayMins * 60 * 1000).toISOString();

    addScheduledReminder(
      `تذكير قطار ${lastTrain.trainNumber} (${lastTrain.fromStation} ← ${lastTrain.toStation})`,
      `باقي 15 دقيقة على قيام القطار الساعة ${lastTrain.departureTime}.`,
      delayMins,
      fireAtIso
    );

    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: `ظبطتلك تذكير ذكي لقطار ${lastTrain.trainNumber} (${lastTrain.fromStation} ← ${lastTrain.toStation}) قبل ميعاده بـ 15 دقيقة! 🔔`,
        spokenText: `تمام يا غالي، ظبطتلك تذكير لقطر ${lastTrain.trainNumber} قبل ميعاده بخمستاشر دقيقة.`,
        primaryAction: { kind: 'navigate', label: 'مراجعة التذكيرات', route: { page: 'account', tab: 'notifications' } }
      },
      nextContext: baseNextContext,
      sideEffectToast: `تم ضبط تذكير قطار ${lastTrain.trainNumber} قبل القيام بـ 15 د`
    };
  }

  // ── 2. Warm Egyptian Greetings, Courtesy & Identity ─────────────────
  if (
    norm.length <= 32 &&
    hasAny(['السلام عليكم', 'سلام عليكم', 'اهلا', 'ازيك', 'اخبارك', 'عامل ايه', 'صباح الخير', 'صباح الفل', 'مساء الخير', 'مساء الفل', 'مساء النور', 'مرحبا', 'هاي', 'الو'])
  ) {
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: 'وعليكم السلام يا غالي، أهلاً بيك في شها ون! 🌿\nنورتني، قولي محتاج إيه دلوقتي وأنا تحت أمرك (دكتور، صيدلية، دوا معين، قطر، صلاة، مستشفى الطوارئ النهارده، أو أي خدمة في البلد).',
        spokenText: 'وعليكم السلام يا غالي، أهلاً بيك في شها ون! نورتني، قولي محتاج إيه دلوقتي وأنا تحت أمرك.'
      },
      nextContext: baseNextContext
    };
  }

  if (norm.length <= 35 && hasAny(['شكرا', 'تسلم', 'متشكر', 'الف شكر', 'جزاك الله', 'ربنا يخليك', 'حبيبي تسلم', 'عاش'])) {
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: 'العفو يا غالي، على راسي! لو احتجت أي حاجة تانية في شها أنا موجود معاك على طول.',
        spokenText: 'العفو يا غالي، على راسي! لو احتجت أي حاجة تانية في شها أنا معاك على طول.'
      },
      nextContext: baseNextContext
    };
  }

  if (hasAny(['انت مين', 'بتعمل ايه', 'تقدر تساعدني في ايه', 'ممكن تساعدني', 'ايه شها ون'])) {
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: 'أنا مساعد «شها ون» الذكي — بفهم اللهجة المصري والفرانكو وبفتكر حوارنا مع بعض:\n• بدوّرلك في الـ 15 قسم (أطباء، صيدليات، أدوية متوفرة، مطاعم، محلات، صنايعية، مواصلات)\n• بعرفك مين فاتح دلوقتي، ومواعيد القطارات، ومواقيت الصلاة، ومستشفى طوارئ المنصورة النهارده\n• وبساعدك توصل للصدقة الجارية والسوق والعقارات والوظائف بدون ما أختلق أي معلومة مش موثقة!',
        spokenText: 'أنا مساعد شها ون الذكي، بفهم اللهجة المصري وبفتكر كلامنا مع بعض، وبساعدك توصل لأي دكتور أو صيدلية أو ميعاد قطر أو مستشفى طوارئ في ثواني.'
      },
      nextContext: baseNextContext
    };
  }

  // ── 3. Direct App Navigation & Quick Personal Actions ───────────────
  if (hasAny(['طلبي', 'طلباتي', 'السلة', 'السله', 'كاش باك'])) {
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: `عندك حالياً ${kb.ordersCount} طلب مسجل و${kb.cartCount} عنصر في السلة. تحب تفتح صفحة الطلبات والسلة دلوقتي؟`,
        spokenText: `عندك حالياً ${kb.ordersCount} طلب مسجل، و${kb.cartCount} عنصر في السلة. تقدر تفتح صفحة الطلبات من هنا.`,
        primaryAction: { kind: 'navigate', label: 'فتح الطلبات والسلة', route: { page: 'orders' } }
      },
      nextContext: baseNextContext
    };
  }

  if (hasAny(['افتح حسابي', 'صفحة حسابي', 'اعدادات الحساب', 'مفضلتي', 'الخدمات المحفوظة'])) {
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: 'تقدر من صفحة «حسابي» تراجع المفضلة، بطاقة الطوارئ الطبية الشخصية (ICE)، الإشعارات، الجلسات النشطة، وطلبات الصلاحيات الخاصة.',
        spokenText: 'اتفضل، تقدر تفتح صفحة حسابي لمراجعة المفضلة والإشعارات وإعدادات الأمان.',
        primaryAction: { kind: 'navigate', label: 'فتح صفحة حسابي', route: { page: 'account' } }
      },
      nextContext: baseNextContext
    };
  }

  // ── 4. Prayer Times & Countdown ─────────────────────────────────────
  if (hasAny(['صلاة', 'صلاه', 'مواقيت', 'الفجر', 'الظهر', 'الضهر', 'العصر', 'المغرب', 'العشاء', 'العشا', 'الاذان', 'الادان', 'هياذن امتى'])) {
    const schedule = getShahaPrayerTimes();
    const specificMap: Array<{ keys: string[]; name: string }> = [
      { keys: ['فجر'], name: 'الفجر' },
      { keys: ['ظهر', 'ضهر'], name: 'الظهر' },
      { keys: ['عصر'], name: 'العصر' },
      { keys: ['مغرب'], name: 'المغرب' },
      { keys: ['عشاء', 'عشا'], name: 'العشاء' }
    ];
    const asked = specificMap.find((item) => hasAny(item.keys));
    if (asked) {
      const p = schedule.prayers.find((pr) => pr.nameAr.includes(asked.name));
      if (p) {
        return {
          message: {
            id,
            sender: 'assistant',
            createdAt: nowIso,
            text: `ميعاد أذان ${p.nameAr} النهارده في قرية شها: الساعة ${p.time12}.\nوالصلاة الجاية دلوقتي: ${schedule.nextPrayer.nameAr} (${schedule.countdownLabel}).`,
            spokenText: `ميعاد أذان ${p.nameAr} النهارده في شها الساعة ${p.time12}. والصلاة الجاية هي ${schedule.nextPrayer.nameAr}، ${schedule.countdownLabel}.`
          },
          nextContext: { ...baseNextContext, lastTopicType: 'prayer' }
        };
      }
    }
    const summary = schedule.prayers.map((p) => `${p.nameAr}: ${p.time12}`).join(' · ');
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: `مواقيت الصلاة النهارده في شها:\n${summary}\n🕌 الصلاة الجاية: ${schedule.nextPrayer.nameAr} (${schedule.countdownLabel}).`,
        spokenText: `الصلاة الجاية في شها هي ${schedule.nextPrayer.nameAr} الساعة ${schedule.nextPrayer.time12}، ${schedule.countdownLabel}.`
      },
      nextContext: { ...baseNextContext, lastTopicType: 'prayer' }
    };
  }

  // ── 5. Live Train Schedules (with Next Train calculation & reminder memory!) ──
  if (hasAny(['قطار', 'قطر', 'قطارات', 'قطرات', 'سكة حديد', 'محطة القطر', 'القطر الجاي'])) {
    if (activeTrains.length === 0) {
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: 'مفيش مواعيد قطارات مضافة حالياً من الإدارة عشان مبنحطش مواعيد غير موثقة. أول ما الإدارة تضيفها هتظهرلك فوراً هنا وفي صفحة القطارات.',
          spokenText: 'مفيش مواعيد قطارات مضافة حالياً من الإدارة. تقدر تتابع صفحة القطارات لأي تحديث فوري.',
          primaryAction: { kind: 'navigate', label: 'فتح صفحة القطارات', route: { page: 'trains' } }
        },
        nextContext: { ...baseNextContext, lastTopicType: 'train' }
      };
    }

    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const nonCancelled = activeTrains.filter((t) => t.status !== 'cancelled');
    let nextTrain = activeTrains[0];
    let bestDiff = Infinity;
    for (const tr of nonCancelled) {
      const [h, m] = (tr.departureTime || '00:00').split(':').map(Number);
      const dep = (Number.isNaN(h) ? 0 : h * 60 + (m || 0)) + (tr.status === 'delayed' ? tr.delayMinutes || 0 : 0);
      const diff = dep >= nowMins ? dep - nowMins : 24 * 60 - nowMins + dep;
      if (diff < bestDiff) {
        bestDiff = diff;
        nextTrain = tr;
      }
    }

    const top = activeTrains.slice(0, 4);
    const lines = top.map(
      (t) =>
        `• قطار ${t.trainNumber}: ${t.fromStation} ← ${t.toStation} (${t.departureTime})${
          t.status === 'delayed' ? ` [متأخر ${t.delayMinutes || 15} د]` : t.status === 'cancelled' ? ' [ملغي]' : ''
        }`
    );

    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: `أقرب قطار جاي هو قطار ${nextTrain.trainNumber} (${nextTrain.fromStation} ← ${nextTrain.toStation}) قيام ${nextTrain.departureTime}.\n\nأبرز الرحلات المسجلة (${activeTrains.length}):\n${lines.join('\n')}\n💡 تقدر تقولي «فكرني بيه» وهظبطلك تنبيه قبل قيامه بـ 15 دقيقة!`,
        spokenText: `أقرب قطر جاي هو قطر رقم ${nextTrain.trainNumber} من ${nextTrain.fromStation} إلى ${nextTrain.toStation} الساعة ${formatTimeForEgyptianSpeech(nextTrain.departureTime)}. لو تحب أظبطلك منبه قبلها بربع ساعة قولي فكرني بيه.`,
        primaryAction: { kind: 'navigate', label: 'كل مواعيد القطارات', route: { page: 'trains' } },
        secondaryAction:
          nextTrain.status !== 'cancelled'
            ? { kind: 'train_reminder', label: 'ذكّرني قبل 15 د', trainId: nextTrain.id }
            : undefined
      },
      nextContext: {
        ...baseNextContext,
        lastTopicType: 'train',
        lastTrainId: nextTrain.id
      }
    };
  }

  // ── 6. Today's Mansoura Receiving Hospital & Emergency Numbers ──────
  if (hasAny(['مستشفى الطوارئ', 'المستشفى المستلم', 'مستشفى النهارده', 'مستشفي النهارده', 'استقبال المنصورة', 'طوارئ المنصورة', 'مستشفى', 'مستشفي'])) {
    const todayHosp = getTodayMansouraHospital(kb.mansouraSchedule);
    const safeHospPhone = sanitizeTelPhone(todayHosp.phone);
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: `مستشفى استقبال الطوارئ النهارده (${todayHosp.dayName}) لأهالي شها والمنصورة:\n🏥 ${todayHosp.hospitalName}\n📞 التليفون: ${todayHosp.phone}${todayHosp.notes ? `\n📌 ملاحظة: ${todayHosp.notes}` : ''}\n(توضيح مهم: قرية شها نفسها مفيهاش مستشفى، وللإسعاف الفوري اتصل بـ 123).`,
        spokenText: `مستشفى استقبال الطوارئ النهارده يوم ${todayHosp.dayName} هي ${todayHosp.hospitalName}. وللإسعاف الفوري اتصل على واحد اتنين تلاتة.`,
        primaryAction: { kind: 'navigate', label: 'جدول مستشفيات الطوارئ كامل', route: { page: 'emergency' } },
        secondaryAction: safeHospPhone
          ? { kind: 'tel', label: 'اتصال بالمستشفى', phone: safeHospPhone }
          : { kind: 'tel', label: 'الإسعاف 123', phone: '123' }
      },
      nextContext: {
        ...baseNextContext,
        lastTopicType: 'hospital',
        lastHospitalName: todayHosp.hospitalName,
        lastHospitalPhone: safeHospPhone
      }
    };
  }

  if (hasAny(['طوارئ', 'طواري', 'اسعاف', 'شرطة', 'شرطه', 'نجدة', 'نجده', 'مطافي', 'حريق', 'اعطال الكهرباء', 'طوارئ المياه', 'طوارئ الغاز', 'كهرباء طوارئ'])) {
    const todayHosp = getTodayMansouraHospital(kb.mansouraSchedule);
    const emergencyList = kb.emergencyNumbers || [];
    const specificMatch = emergencyList.find(
      (e) => matchesQuery(e.titleAr, q) || (e.descriptionAr && matchesQuery(e.descriptionAr, q))
    );
    const extra = emergencyList
      .slice(0, 4)
      .map((e) => `${e.titleAr}: ${sanitizeTelPhone(e.phone)}`)
      .join(' · ');
    const specificSafePhone = specificMatch ? sanitizeTelPhone(specificMatch.phone) : '';

    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: specificMatch
          ? `لقيتلك رقم «${specificMatch.titleAr}»: ${specificSafePhone}${
              specificMatch.descriptionAr ? ` (${specificMatch.descriptionAr})` : ''
            }\n🚑 الإسعاف: 123 · 🚓 النجدة: 122 · 🚒 المطافئ: 180\n🏥 مستشفى الطوارئ النهارده (${todayHosp.dayName}): ${todayHosp.hospitalName}`
          : `أرقام الطوارئ المعتمدة فوراً:\n🚑 الإسعاف: 123 · 🚓 النجدة: 122 · 🚒 المطافئ: 180\n🏥 مستشفى الطوارئ النهارده (${todayHosp.dayName}): ${todayHosp.hospitalName}${extra ? `\nأرقام المرافق: ${extra}` : ''}`,
        spokenText: specificMatch
          ? `رقم ${specificMatch.titleAr} هو ${formatPhoneForEgyptianSpeech(specificSafePhone)}. وللإسعاف اتصل على واحد اتنين تلاتة.`
          : `أرقام الطوارئ الفورية: الإسعاف واحد اتنين تلاتة، النجدة واحد اتنين اتنين، والمطافئ واحد تمنية صفر. ومستشفى الطوارئ النهارده هي ${todayHosp.hospitalName}.`,
        primaryAction: { kind: 'navigate', label: 'صفحة الطوارئ وأرقام المرافق', route: { page: 'emergency' } },
        secondaryAction: specificSafePhone
          ? { kind: 'tel', label: `اتصال بـ ${specificMatch?.titleAr}`, phone: specificSafePhone }
          : { kind: 'tel', label: 'اتصال بالإسعاف 123', phone: '123' }
      },
      nextContext: {
        ...baseNextContext,
        lastTopicType: 'hospital',
        lastHospitalName: todayHosp.hospitalName,
        lastHospitalPhone: sanitizeTelPhone(todayHosp.phone)
      }
    };
  }

  // ── 7. Public Medicine Availability Lookup (Privacy-Safe: NEVER leaks internal stock counts!) ──
  const publicMeds = kb.publicMedicines || [];
  if (publicMeds.length > 0 && hasAny(['دوا ', 'دواء ', 'برشام', 'حقنة', 'حقنه', 'شراب', 'متوفر في صيدلية', 'الاقي دوا'])) {
    const coreMed = stripArabicStopwords(q, [
      'دوا', 'دواء', 'علاج', 'برشام', 'حقنة', 'حقنه', 'شراب', 'صيدلية', 'صيدليه', 'متوفر', 'الاقي'
    ]);
    if (coreMed.length >= 2) {
      const matchedMeds = publicMeds.filter(
        (m) => m.isAvailable && (matchesQuery(m.medicineName, coreMed) || scoreSearchMatch([m.medicineName], coreMed) > 35)
      );
      if (matchedMeds.length > 0) {
        const topMeds = matchedMeds.slice(0, 3);
        return {
          message: {
            id,
            sender: 'assistant',
            createdAt: nowIso,
            text: `لقيت الصنف متوفر حالياً في صيدليات شها:\n${topMeds
              .map((m) => `• ${m.medicineName} — متوفر في «${m.pharmacyName}» (${m.price} ج.م)`)
              .join('\n')}`,
            spokenText: `لقيت ${topMeds[0].medicineName} متوفر في ${topMeds[0].pharmacyName} بسعر ${topMeds[0].price} جنيه.`,
            primaryAction: { kind: 'navigate', label: 'فتح قسم الصيدليات', route: { page: 'category', categoryId: 'pharmacies' } }
          },
          nextContext: { ...baseNextContext, lastTopicType: 'medicine' }
        };
      }
    }
  }

  // ── 8. Sadaqah, Blood Bank, Live Marketplace, Live Real Estate, Live Jobs, Ask the Village, Wallet, Workspace, News, Offers ──
  if (hasAny(['صدقة', 'صدقه', 'جارية', 'جاريه', 'متوفي', 'متوفى', 'سبحة', 'سبحه', 'تسبيح', 'اذكار', 'ادعية', 'مصحف', 'قران', 'قرآن'])) {
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: `قسم «صدقة جارية لأهل شها» بيضم ${kb.approvedMemorialsCount} صفحة تذكارية معتمدة للدعاء، ومعاه السبحة الإلكترونية (بتسبيح خاص على جهازك) والأدعية المأثورة والمصحف الكريم.`,
        spokenText: 'قسم صدقة جارية لأهل شها جاهز ليك، وفيه الصفحات التذكارية والسبحة الإلكترونية والأدعية والمصحف الكريم.',
        primaryAction: { kind: 'navigate', label: 'فتح الصدقة الجارية والسبحة', route: { page: 'sadaqah' } }
      },
      nextContext: baseNextContext
    };
  }

  if (hasAny(['دم', 'متبرع', 'فصيلة', 'فصيله', 'بنك الدم', 'تبرع بالدم'])) {
    const urgentCount = (kb.bloodRequests || []).filter((r) => r.status === 'urgent').length;
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text:
          urgentCount > 0
            ? `فيه حالياً ${urgentCount} نداء تبرع بالدم عاجل في بنك الدم بشها! (أرقام المتبرعين محمية افتراضياً والتواصل بيتم بأمان عن طريق الإدارة إلا لو المتبرع اختار إظهار رقمه).`
            : 'مفيش نداءات دم عاجلة في اللحظة دي ولله الحمد. تقدر تسجل كمتبرع أو تبحث بالفصيلة في صفحة بنك الدم.',
        spokenText:
          urgentCount > 0
            ? `فيه دلوقتي ${urgentCount} نداء تبرع بالدم عاجل في بنك الدم بشها. افتح الصفحة للتفاصيل.`
            : 'مفيش نداءات دم عاجلة دلوقتي، وتقدر تفتح بنك الدم للتسجيل أو البحث بالفصيلة.',
        primaryAction: { kind: 'navigate', label: 'فتح بنك الدم', route: { page: 'blood' } }
      },
      nextContext: baseNextContext
    };
  }

  if (hasAny(['سوق', 'استبدال', 'مستعمل', 'عارض للبيع', 'منتج للبيع'])) {
    const activeMkt = (kb.marketplaceItems || []).filter((m) => m.status === 'active');
    const mktTerm = stripArabicStopwords(q, [
      'سوق', 'بيع', 'شراء', 'استبدال', 'مستعمل', 'عارض', 'منتج', 'منتجات'
    ]);
    const matchedMkt =
      mktTerm.length >= 2
        ? activeMkt.filter(
            (m) =>
              matchesQuery(m.title, mktTerm) ||
              matchesQuery(m.description, mktTerm) ||
              Boolean(m.swapFor && matchesQuery(m.swapFor, mktTerm))
          )
        : activeMkt;

    if (matchedMkt.length > 0) {
      const topMkt = matchedMkt.slice(0, 3);
      const firstPhone = sanitizeTelPhone(topMkt[0].sellerPhone);
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: `لقيت في سوق شها (${matchedMkt.length} إعلان متاح):\n${topMkt
            .map(
              (m) =>
                `• ${m.title}${m.price ? ` — ${m.price.toLocaleString()} ج.م` : ''}${
                  m.swapFor ? ` (بدل بـ ${m.swapFor})` : ''
                } · ${m.location}`
            )
            .join('\n')}`,
          spokenText: `لقيت في سوق شها ${matchedMkt.length} إعلان متاح، أولهم ${topMkt[0].title}${
            topMkt[0].price ? ` بسعر ${topMkt[0].price} جنيه` : ''
          }.`,
          primaryAction: { kind: 'navigate', label: 'فتح سوق شها', route: { page: 'marketplace' } },
          secondaryAction: firstPhone
            ? { kind: 'tel', label: `اتصال بالبائع (${topMkt[0].sellerName})`, phone: firstPhone }
            : undefined
        },
        nextContext: baseNextContext
      };
    }

    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text:
          activeMkt.length > 0
            ? `ملقيتش منتج مطابق لـ «${mktTerm}» حالياً، لكن فيه ${activeMkt.length} منتج معروض في سوق شها للبيع والاستبدال مجاناً بدون أي عمولات.`
            : 'سوق شها متاح لأهالي القرية لعرض المنتجات للبيع أو الاستبدال مجاناً وبدون أي عمولات — تقدر تكون أول من يعرض منتجه الآن.',
        spokenText: 'سوق شها متاح للبيع والشراء والاستبدال بين أهالي القرية مجاناً وبدون أي عمولات.',
        primaryAction: { kind: 'navigate', label: 'فتح سوق شها', route: { page: 'marketplace' } }
      },
      nextContext: baseNextContext
    };
  }

  if (hasAny(['عقار', 'عقارات', 'شقة', 'شقه', 'شقق', 'بيت للبيع', 'ايجار', 'للايجار', 'تمليك', 'ارض للبيع', 'محل للايجار'])) {
    const activeRe = (kb.realEstateListings || []).filter((r) => r.status === 'active');
    const wantsRent = hasAny(['ايجار', 'للايجار', 'تاجير']);
    const wantsSale = hasAny(['تمليك', 'للبيع', 'شراء شقة', 'ارض للبيع', 'بيت للبيع']);
    const filteredRe = activeRe.filter((r) => {
      if (wantsRent && !wantsSale && r.transactionType !== 'rent') return false;
      if (wantsSale && !wantsRent && r.transactionType !== 'sale') return false;
      if (hasAny(['محل']) && r.propertyType !== 'shop') return false;
      if (hasAny(['ارض']) && r.propertyType !== 'land') return false;
      if (hasAny(['شقة', 'شقه', 'شقق']) && r.propertyType !== 'apartment') return false;
      return true;
    });

    const listToShow = filteredRe.length > 0 ? filteredRe : activeRe;
    if (listToShow.length > 0) {
      const topRe = listToShow.slice(0, 3);
      const firstPhone = sanitizeTelPhone(topRe[0].ownerPhone);
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: `العقارات المتاحة حالياً في شها (${listToShow.length} إعلان):\n${topRe
            .map(
              (r) =>
                `• ${r.title} (${r.transactionType === 'sale' ? 'للبيع' : 'للإيجار'}) — ${r.price.toLocaleString()} ج.م · ${
                  r.areaSqm
                } م²${r.rooms ? ` · ${r.rooms} غرف` : ''} · ${r.location}`
            )
            .join('\n')}`,
          spokenText: `لقيت ${listToShow.length} عقار متاح في شها، أولهم ${topRe[0].title} بسعر ${topRe[0].price} جنيه.`,
          primaryAction: { kind: 'navigate', label: 'فتح قسم العقارات', route: { page: 'realestate' } },
          secondaryAction: firstPhone
            ? { kind: 'tel', label: `اتصال بالمعلن (${topRe[0].ownerName})`, phone: firstPhone }
            : undefined
        },
        nextContext: baseNextContext
      };
    }

    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: 'مفيش عقارات معروضة حالياً بالمواصفات دي في قسم عقارات شها — تقدر تفتح القسم لإضافة شقة أو محل أو أرض للبيع أو الإيجار مجاناً بدون وسطاء.',
        spokenText: 'قسم العقارات بيعرض كل الشقق والبيوت والمحلات والأراضي المتاحة للبيع أو الإيجار في شها.',
        primaryAction: { kind: 'navigate', label: 'فتح قسم العقارات', route: { page: 'realestate' } }
      },
      nextContext: baseNextContext
    };
  }

  if (hasAny(['وظيفة', 'وظيفه', 'وظائف', 'فرصة عمل', 'فرص عمل', 'فرص شغل', 'بدور على شغل', 'عايز شغل', 'مطلوب عمال', 'توظيف'])) {
    const activeJobs = (kb.jobPosts || []).filter((j) => j.status === 'active');
    const hiringJobs = activeJobs.filter((j) => j.postType === 'hiring');
    const seekingJobs = activeJobs.filter((j) => j.postType === 'seeking');
    const jobTerm = stripArabicStopwords(q, [
      'وظيفة', 'وظيفه', 'وظائف', 'فرصة', 'فرص', 'عمل', 'شغل', 'مطلوب', 'توظيف'
    ]);
    const matchedJobs =
      jobTerm.length >= 2
        ? activeJobs.filter(
            (j) =>
              matchesQuery(j.title, jobTerm) ||
              matchesQuery(j.companyOrPerson, jobTerm) ||
              matchesQuery(j.requirements, jobTerm)
          )
        : hiringJobs.length > 0
        ? hiringJobs
        : activeJobs;

    if (matchedJobs.length > 0) {
      const topJobs = matchedJobs.slice(0, 3);
      const firstPhone = sanitizeTelPhone(topJobs[0].contactPhone);
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: `لقيت في بوابة وظائف شها (${hiringJobs.length} فرصة عمل، و${seekingJobs.length} باحث عن عمل):\n${topJobs
            .map(
              (j) =>
                `• ${j.title} — ${j.companyOrPerson} (${j.location})${j.salaryText ? ` · ${j.salaryText}` : ''}`
            )
            .join('\n')}`,
          spokenText: `لقيت في وظائف شها ${matchedJobs.length} إعلان، أولهم ${topJobs[0].title} لدى ${topJobs[0].companyOrPerson}.`,
          primaryAction: { kind: 'navigate', label: 'فتح قسم الوظائف', route: { page: 'jobs' } },
          secondaryAction: firstPhone
            ? { kind: 'tel', label: 'اتصال للتقديم', phone: firstPhone }
            : undefined
        },
        nextContext: baseNextContext
      };
    }

    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: 'مفيش وظائف معلنة في اللحظة دي في بوابة توظيف شها — تقدر تعلن عن وظيفة أو تنشر مهاراتك مجاناً ليصل إليك أصحاب الأعمال.',
        spokenText: 'قسم الوظائف بيجمع فرص الشغل المتاحة والباحثين عن عمل في شها والمنصورة.',
        primaryAction: { kind: 'navigate', label: 'فتح قسم الوظائف', route: { page: 'jobs' } }
      },
      nextContext: baseNextContext
    };
  }

  if (hasAny(['اسال القرية', 'اسأل القرية', 'اسال البلد', 'اسئلة الاهالي', 'نقاشات القرية'])) {
    const publicQs = (kb.questions || []).filter((vq) => vq.status !== 'hidden');
    const latestQ = publicQs[0];
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text:
          publicQs.length > 0 && latestQ
            ? `قسم «اسأل القرية» فيه ${publicQs.length} سؤال ونقاش بين أهالي شها. أحدث سؤال: «${latestQ.title}» (${latestQ.answers.length} إجابات).`
            : 'مساحة «اسأل القرية» في الصفحة الرئيسية بتسمحلك تطرح أي سؤال لأهالي شها وتلاقي إجابات معتمدة.',
        spokenText:
          publicQs.length > 0 && latestQ
            ? `قسم اسأل القرية فيه ${publicQs.length} سؤال، وأحدث سؤال هو: ${latestQ.title}.`
            : 'تقدر تطرح سؤالك لأهالي شها في قسم اسأل القرية بالصفحة الرئيسية.',
        primaryAction: { kind: 'navigate', label: 'الذهاب للرئيسية (اسأل القرية)', route: { page: 'home' } }
      },
      nextContext: baseNextContext
    };
  }

  if (hasAny(['محفظة', 'محفظه', 'مصروفي', 'ميزانية', 'ميزانيه'])) {
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: 'المحفظة الشخصية أداة مجانية لتنظيم دخلك ومصروفاتك وتقسيم الميزانية حسب البنود مع تصدير CSV (بياناتها مشفرة على جهازك ومفيش أي دفع إلكتروني في المنصة).',
        spokenText: 'المحفظة الشخصية بتساعدك تنظم مصروفاتك وميزانية البيت بخصوصية كاملة على جهازك.',
        primaryAction: { kind: 'navigate', label: 'فتح المحفظة الشخصية', route: { page: 'wallet' } }
      },
      nextContext: baseNextContext
    };
  }

  if (hasAny(['مساحة العمل', 'مساحه العمل', 'ادارة محلي', 'ادارة عيادتي', 'ادارة صيدليتي', 'سيستم المحل'])) {
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: 'مساحة العمل المهنية نظام إدارة كامل ومعزول للمحلات والصيدليات والعيادات والمعامل والمدرسين، وبيشتغل حتى بدون إنترنت بعد موافقة الإدارة على طلب الصلاحية مجاناً.',
        spokenText: 'مساحة العمل المهنية نظام إدارة متكامل لنشاطك وبيشتغل حتى بدون إنترنت بعد موافقة الإدارة على طلب الصلاحية.',
        primaryAction: { kind: 'navigate', label: 'طلب أو فتح مساحة العمل', route: { page: 'workspace' } }
      },
      nextContext: baseNextContext
    };
  }

  const newsList = kb.villageNews || [];
  if (hasAny(['اخبار', 'خبر', 'ايه الجديد في شها', 'حصل ايه في البلد'])) {
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text:
          newsList.length > 0
            ? `أحدث خبر في شها ون: «${newsList[0].title}» (إجمالي الأخبار المنشورة: ${newsList.length}).`
            : 'مفيش أخبار جديدة منشورة في اللحظة دي. تابع صفحة أخبار شها لأي تنويهات جديدة.',
        spokenText:
          newsList.length > 0
            ? `أحدث خبر في شها هو: ${newsList[0].title}.`
            : 'مفيش أخبار جديدة منشورة حالياً.',
        primaryAction: { kind: 'navigate', label: 'فتح أخبار شها', route: { page: 'news' } }
      },
      nextContext: baseNextContext
    };
  }

  if (hasAny(['عروض', 'خصومات', 'تخفيضات'])) {
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: 'تقدر تتصفح كل العروض والتخفيضات الحالية من محلات ومطاعم شها في صفحة العروض.',
        spokenText: 'تقدر تتصفح أحدث العروض والتخفيضات في صفحة عروض شها.',
        primaryAction: { kind: 'navigate', label: 'فتح العروض والإعلانات', route: { page: 'ads' } }
      },
      nextContext: baseNextContext
    };
  }

  // ── 9. Smart Universal Entity & Open-Now Search (Supports Franco, English, Typos & Modifiers!) ──
  const wantsOpenNow = hasAny(['فاتح دلوقتي', 'مفتوح دلوقتي', 'مين فاتح', 'مين فتح', 'شغال دلوقتي', 'فاتحة دلوقتي']);
  const coreTerms = extractCoreSearchTerms(q);
  const hintedCat = DIALECT_CATEGORY_HINTS.find((h) => hasAny(h.keywords));

  // Case 9A: Pure "مين فاتح دلوقتي؟" without a specific service name
  if (wantsOpenNow && !hintedCat && coreTerms.length <= 2) {
    const openListings = activeListings.filter((l) => getAvailabilityStatus(l.workingHours).isOpen);
    if (openListings.length > 0) {
      const top = openListings.slice(0, 4);
      const safePhone = sanitizeTelPhone(top[0].phone);
      return {
        message: {
          id,
          sender: 'assistant',
          createdAt: nowIso,
          text: `بص يا سيدي، فيه دلوقتي ${openListings.length} خدمة ومكان فاتحين في شها، أبرزهم:\n${top
            .map((l) => `• ${l.name}${l.titleOrSpecialty ? ` (${l.titleOrSpecialty})` : ''}${l.phone ? ` — ${sanitizeTelPhone(l.phone)}` : ''}`)
            .join('\n')}\n💡 تقدر تسألني «رقمه كام؟» أو «عنوانه فين؟» أو «وريني غيره».`,
          spokenText: `فيه دلوقتي ${openListings.length} خدمة فاتحين في شها، منهم ${top
            .slice(0, 2)
            .map((l) => l.name)
            .join('، و')}.`,
          primaryAction: { kind: 'navigate', label: `عرض ${top[0].name}`, route: { page: 'listing', listingId: top[0].id } },
          secondaryAction: safePhone ? { kind: 'tel', label: 'اتصال مباشر', phone: safePhone } : undefined
        },
        nextContext: {
          ...baseNextContext,
          lastTopicType: 'listing',
          lastListingId: top[0].id,
          candidateListingIds: openListings.slice(0, 8).map((l) => l.id),
          candidateCursor: 0
        }
      };
    }
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: 'مفيش خدمات مسجلة بساعات عمل مفتوحة في اللحظة دي بالتحديد، لكن تقدر تفتح الأقسام وتتصل مباشرة للتأكد.',
        spokenText: 'مفيش خدمات مسجلة بمواعيد مفتوحة في اللحظة دي، تقدر تفتح الأقسام وتتواصل مباشرة.',
        primaryAction: { kind: 'navigate', label: 'تصفح الأقسام', route: { page: 'categories' } }
      },
      nextContext: baseNextContext
    };
  }

  // Case 9B: Universal Smart Search (handles Arabic, English/Franco transliteration like "Mohamed" -> "محمد", fuzzy typos, and open-now filter)
  const searchIndex = buildUniversalSearchIndex({
    categories: activeCategories,
    listings: activeListings,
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

  const effectiveQuery = coreTerms.length >= 2 ? coreTerms : q;
  const uniRes = runUniversalSearchSync(searchIndex, effectiveQuery, {
    scope: 'services',
    categoryId: hintedCat?.categoryId,
    limit: 15
  });

  let matchedListings = uniRes.results
    .filter((r) => r.domain === 'listing' && r.listing)
    .map((r) => r.listing as Listing);

  // Fallback to category-scoped active listings if user asked generally e.g. "عايز دكتور فاتح دلوقتي"
  if (matchedListings.length === 0 && hintedCat) {
    matchedListings = activeListings.filter((l) => l.categoryId === hintedCat.categoryId);
  }

  if (wantsOpenNow && matchedListings.length > 0) {
    const openFiltered = matchedListings.filter((l) => getAvailabilityStatus(l.workingHours).isOpen);
    if (openFiltered.length > 0) {
      matchedListings = openFiltered;
    }
  }

  if (matchedListings.length > 0) {
    const top = matchedListings.slice(0, 3);
    const first = top[0];
    const firstAvail = getAvailabilityStatus(first.workingHours);
    const safePhone = sanitizeTelPhone(first.phone);
    const waDigits = toSafeWhatsAppDigits(first.whatsapp || first.phone);

    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: `لقيتلك ${matchedListings.length} نتيجة مسجلة في شها ون${wantsOpenNow ? ':' : ':'}\n${top
          .map((l) => {
            const av = getAvailabilityStatus(l.workingHours);
            return `• ${l.name}${l.titleOrSpecialty ? ` (${l.titleOrSpecialty})` : ''}${av.isOpen ? ' · فاتح دلوقتي ✅' : ''}${
              l.phone ? ` — ${sanitizeTelPhone(l.phone)}` : ''
            }`;
          })
          .join('\n')}${
          matchedListings.length > 1 ? '\n💡 قولي «عنوانه فين؟»، «ابعتله واتساب»، أو «وريني غيره» للتالي.' : ''
        }`,
        spokenText: `لقيتلك ${matchedListings.length} نتيجة، أولهم ${first.name}${
          first.titleOrSpecialty ? `، ${first.titleOrSpecialty}` : ''
        }${firstAvail.isOpen ? '، وهو فاتح دلوقتي' : ''}.`,
        primaryAction: { kind: 'navigate', label: `عرض ${first.name}`, route: { page: 'listing', listingId: first.id } },
        secondaryAction: safePhone
          ? { kind: 'tel', label: 'اتصال مباشر', phone: safePhone }
          : waDigits
            ? { kind: 'whatsapp', label: 'واتساب', phone: waDigits }
            : undefined
      },
      nextContext: {
        ...baseNextContext,
        lastTopicType: 'listing',
        lastListingId: first.id,
        candidateListingIds: matchedListings.slice(0, 8).map((l) => l.id),
        candidateCursor: 0,
        lastCategoryId: first.categoryId
      }
    };
  }

  // Case 9C: Category Match (even if 0 listings exist yet in that category — zero fake data!)
  const matchedCat =
    (hintedCat && activeCategories.find((c) => c.id === hintedCat.categoryId)) ||
    activeCategories
      .map((c) => ({ cat: c, score: scoreSearchMatch([c.nameAr, c.descriptionAr, c.id], effectiveQuery) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)[0]?.cat;

  if (matchedCat) {
    return {
      message: {
        id,
        sender: 'assistant',
        createdAt: nowIso,
        text: `قسم «${matchedCat.nameAr}» موجود في شها ون، وحالياً مفيش خدمة مسجلة مطابقة بالاسم ده جواه (إحنا مبنحطش أي بيانات وهمية). تقدر تفتح القسم أو تضيف خدمة حقيقية تفيد أهل البلد!`,
        spokenText: `قسم ${matchedCat.nameAr} موجود في شها ون، وتقدر تفتحه دلوقتي لمتابعة الخدمات المسجلة.`,
        primaryAction: { kind: 'navigate', label: `فتح قسم ${matchedCat.nameAr}`, route: { page: 'category', categoryId: matchedCat.id } }
      },
      nextContext: {
        ...baseNextContext,
        lastTopicType: 'category',
        lastCategoryId: matchedCat.id
      }
    };
  }

  // ── 10. Honest Grounded Fallback ────────────────────────────────────
  return {
    message: {
      id,
      sender: 'assistant',
      createdAt: nowIso,
      text: 'ملقيتش خدمة مسجلة بالاسم ده في شها ون دلوقتي، وعشان الأمانة مش بألّف أي رقم أو معلومة مش موثقة.\nجرّب تكتب التخصص أو اسم المكان بكلمة تانية، أو اطرح سؤالك لأهل البلد في «اسأل القرية».',
      spokenText: 'ملقيتش خدمة مسجلة بالاسم ده في شها ون دلوقتي. جرب تكتب التخصص أو اسم المكان بطريقة تانية، أو افتح أقسام الدليل.',
      primaryAction: { kind: 'navigate', label: 'تصفح أقسام شها ون (15)', route: { page: 'categories' } }
    },
    nextContext: baseNextContext
  };
}
