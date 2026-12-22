/**
 * Authentic, verified Quranic & Prophetic supplications, Adhkar, Quran passages,
 * and default Mushaf resources for «صدقة جارية لأهل شها».
 */

export type DuaCategory = 'deceased' | 'parents' | 'general' | 'admin';

export interface AuthenticDua {
  id: string;
  text: string;
  source: string;
  category: DuaCategory;
  isActive?: boolean;
  isAdminAdded?: boolean;
}

export interface AuthenticDhikr {
  id: string;
  shortLabel?: string;
  text: string;
  virtue: string;
  suggestedTarget: number;
  isActive?: boolean;
  isAdminAdded?: boolean;
  isLocalOnly?: boolean;
}

export interface QuranShortPassage {
  id: string;
  title: string;
  surahMeta: string;
  verses: string;
  isActive?: boolean;
  isAdminAdded?: boolean;
}

export type MushafLinkType = 'mushaf' | 'audio' | 'tafsir' | 'other';

export interface MushafResourceLink {
  id: string;
  title: string;
  description: string;
  url: string;
  type: MushafLinkType;
  isActive: boolean;
}

export type SadaqahBlockKind = 'text' | 'link' | 'reminder' | 'charity';

export interface SadaqahCustomBlock {
  id: string;
  title: string;
  content: string;
  kind: SadaqahBlockKind;
  linkUrl?: string;
  linkLabel?: string;
  isActive: boolean;
  createdAt: string;
}

export interface SadaqahCmsConfig {
  heroVerse: string;
  heroTitle: string;
  heroSubtitle: string;
  hiddenDefaultDuaIds: string[];
  hiddenDefaultDhikrIds: string[];
  hiddenDefaultPassageIds: string[];
  customDuas: AuthenticDua[];
  customAdhkar: AuthenticDhikr[];
  customPassages: QuranShortPassage[];
  mushafLinks: MushafResourceLink[];
  customBlocks: SadaqahCustomBlock[];
  charityPresets: string[];
  updatedAt?: string;
}

export const AUTHENTIC_DECEASED_DUAS: AuthenticDua[] = [
  {
    id: 'dua_muslim_1',
    text: 'اللَّهُمَّ اغْفِرْ لَهُ وَارْحَمْهُ، وَعَافِهِ وَاعْفُ عَنْهُ، وَأَكْرِمْ نُزُلَهُ، وَوَسِّعْ مُدْخَلَهُ، وَاغْسِلْهُ بِالْمَاءِ وَالثَّلْجِ وَالْبَرَدِ، وَنَقِّهِ مِنَ الْخَطَايَا كَمَا نَقَّيْتَ الثَّوْبَ الأَبْيَضَ مِنَ الدَّنَسِ، وَأَبْدِلْهُ دَارًا خَيْرًا مِنْ دَارِهِ، وَأَهْلًا خَيْرًا مِنْ أَهْلِهِ، وَأَدْخِلْهُ الْجَنَّةَ، وَأَعِذْهُ مِنْ عَذَابِ الْقَبْرِ وَمِنْ عَذَابِ النَّارِ.',
    source: 'رواه مسلم',
    category: 'deceased'
  },
  {
    id: 'dua_abudawud_2',
    text: 'اللَّهُمَّ اغْفِرْ لِحَيِّنَا وَمَيِّتِنَا، وَشَاهِدِنَا وَغَائِبِنَا، وَصَغِيرِنَا وَكَبِيرِنَا، وَذَكَرِنَا وَأُنْثَانَا، اللَّهُمَّ مَنْ أَحْيَيْتَهُ مِنَّا فَأَحْيِهِ عَلَى الإِسْلَامِ، وَمَنْ تَوَفَّيْتَهُ مِنَّا فَتَوَفَّهُ عَلَى الإِيمَانِ.',
    source: 'رواه أبو داود والترمذي',
    category: 'deceased'
  },
  {
    id: 'dua_abudawud_3',
    text: 'اللَّهُمَّ إِنَّهُ فِي ذِمَّتِكَ وَحَبْلِ جِوَارِكَ، فَقِهِ فِتْنَةَ الْقَبْرِ وَعَذَابَ النَّارِ، وَأَنْتَ أَهْلُ الْوَفَاءِ وَالْحَقِّ، فَاغْفِرْ لَهُ وَارْحَمْهُ إِنَّكَ أَنْتَ الْغَفُورُ الرَّحِيمُ.',
    source: 'رواه أبو داود وابن ماجه',
    category: 'deceased'
  },
  {
    id: 'dua_hashr_4',
    text: 'رَبَّنَا اغْفِرْ لَنَا وَلِإِخْوَانِنَا الَّذِينَ سَبَقُونَا بِالْإِيمَانِ وَلَا تَجْعَلْ فِي قُلُوبِنَا غِلًّا لِلَّذِينَ آمَنُوا رَبَّنَا إِنَّكَ رَءُوفٌ رَحِيمٌ.',
    source: 'سورة الحشر: آية 10',
    category: 'general'
  },
  {
    id: 'dua_isra_5',
    text: 'رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا.',
    source: 'سورة الإسراء: آية 24',
    category: 'parents'
  },
  {
    id: 'dua_ibrahim_6',
    text: 'رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ.',
    source: 'سورة إبراهيم: آية 41',
    category: 'parents'
  },
  {
    id: 'dua_baqarah_7',
    text: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.',
    source: 'سورة البقرة: آية 201',
    category: 'general'
  },
  {
    id: 'dua_muslim_8',
    text: 'اللَّهُمَّ عَبْدُكَ وَابْنُ أَمَتِكَ احْتَاجَ إِلَى رَحْمَتِكَ، وَأَنْتَ غَنِيٌّ عَنْ عَذَابِهِ، إِنْ كَانَ مُحْسِنًا فَزِدْ فِي حَسَنَاتِهِ، وَإِنْ كَانَ مُسِيئًا فَتَجَاوَزْ عَنْهُ.',
    source: 'رواه الحاكم وصححه الألباني',
    category: 'deceased'
  }
];

export const AUTHENTIC_ADHKAR: AuthenticDhikr[] = [
  {
    id: 'dhikr_1',
    shortLabel: 'سبحان الله وبحمده',
    text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
    virtue: 'كلمتان خفيفتان على اللسان، ثقيلتان في الميزان (متفق عليه)',
    suggestedTarget: 33
  },
  {
    id: 'dhikr_2',
    shortLabel: 'أستغفر الله العظيم',
    text: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ',
    virtue: 'الاستغفار والتوبة من أعظم القربات',
    suggestedTarget: 33
  },
  {
    id: 'dhikr_3',
    shortLabel: 'الباقيات الصالحات',
    text: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ',
    virtue: 'أحب الكلام إلى الله (رواه مسلم)',
    suggestedTarget: 33
  },
  {
    id: 'dhikr_4',
    shortLabel: 'لا إله إلا الله وحده',
    text: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    virtue: 'من أفضل الذكر (متفق عليه)',
    suggestedTarget: 10
  },
  {
    id: 'dhikr_5',
    shortLabel: 'الصلاة على النبي ﷺ',
    text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    virtue: 'من صلى عليَّ واحدة صلى الله عليه بها عشراً (رواه مسلم)',
    suggestedTarget: 10
  },
  {
    id: 'dhikr_6',
    shortLabel: 'لا حول ولا قوة إلا بالله',
    text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ',
    virtue: 'كنز من كنوز الجنة (متفق عليه)',
    suggestedTarget: 33
  }
];

export const QURAN_PASSAGES: QuranShortPassage[] = [
  {
    id: 'surah_fatiha',
    title: 'سورة الفاتحة',
    surahMeta: 'مكية • 7 آيات',
    verses:
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ۝ الرَّحْمَٰنِ الرَّحِيمِ ۝ مَالِكِ يَوْمِ الدِّينِ ۝ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ ۝ اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ۝ صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ'
  },
  {
    id: 'surah_ikhlas',
    title: 'سورة الإخلاص',
    surahMeta: 'مكية • 4 آيات',
    verses:
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ'
  },
  {
    id: 'ayat_kursi',
    title: 'آية الكرسي',
    surahMeta: 'سورة البقرة • آية 255',
    verses:
      'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ'
  }
];

export const DEFAULT_MUSHAF_LINKS: MushafResourceLink[] = [
  {
    id: 'mushaf_quran_com',
    title: 'المصحف الإلكتروني الكامل (Quran.com)',
    description: 'تصفح القرآن الكريم كاملًا بالرسم العثماني مع التفسير والاستماع لمشاهير القراء.',
    url: 'https://quran.com/ar',
    type: 'mushaf',
    isActive: true
  },
  {
    id: 'mushaf_ksu',
    title: 'المصحف الإلكتروني — جامعة الملك سعود',
    description: 'نسخة مصورة واضحة من مصحف المدينة المنورة مع التلاوات والتفسير الميسر.',
    url: 'https://quran.ksu.edu.sa/',
    type: 'mushaf',
    isActive: true
  },
  {
    id: 'mushaf_mp3quran',
    title: 'تلاوات قرآنية خاشعة (MP3Quran)',
    description: 'استمع للقرآن الكريم بأصوات كبار القراء المصريين والعالم الإسلامي.',
    url: 'https://mp3quran.net/ar',
    type: 'audio',
    isActive: true
  }
];

export const CHARITY_DEED_PRESETS = [
  'إطعام مسكين أو أسرة محتاجة بنية الصدقة الجارية',
  'سقيا ماء أو المساهمة في براد/وصلة مياه',
  'المساهمة في دواء أو علاج مريض غير قادر',
  'التصدق بمصحف أو دعم حلقة تحفيظ قرآن',
  'إدخال السرور على يتيم أو كفالة طالب علم'
];

export const DEFAULT_SADAQAH_CMS: SadaqahCmsConfig = {
  heroVerse: '«رَبَّنَا اغْفِرْ لَنَا وَلِإِخْوَانِنَا الَّذِينَ سَبَقُونَا بِالْإِيمَانِ»',
  heroTitle: 'صدقة جارية لأهل شها',
  heroSubtitle:
    'مساحة هادئة ومكرّمة لأهالي قرية شها للدعاء لأحبابنا المتوفين، والمشاركة بالأدعية المأثورة والسبحة الإلكترونية وقراءة القرآن والأعمال الخيرية بنية الصدقة الجارية.',
  hiddenDefaultDuaIds: [],
  hiddenDefaultDhikrIds: [],
  hiddenDefaultPassageIds: [],
  customDuas: [],
  customAdhkar: [],
  customPassages: [],
  mushafLinks: DEFAULT_MUSHAF_LINKS,
  customBlocks: [],
  charityPresets: CHARITY_DEED_PRESETS
};
