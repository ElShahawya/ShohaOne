import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  X,
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  PhoneCall,
  Trash2,
  AudioLines
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { useLiveUpdates } from '../../context/LiveUpdatesContext';
import { useSadaqah } from '../../context/SadaqahContext';
import { getShahaPrayerTimes } from '../../utils/prayerTimes';
import { matchesQuery, normalizeArabicText, scoreSearchMatch } from '../../utils/search';
import { parseWorkingHoursStatus } from '../../utils/availability';
import { navigateTo } from '../../utils/navigation';
import { CustomSelect } from '../common/CustomSelect';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  spokenText?: string;
  action?: { label: string; onClick: () => void };
  secondaryAction?: { label: string; onClick: () => void };
}

interface ShahaAssistantWidgetProps {
  externalOpen?: boolean;
  onExternalOpenHandled?: () => void;
}

const QUICK_PROMPTS = [
  'مواقيت الصلاة النهاردة',
  'مواعيد القطارات',
  'مين فاتح دلوقتي؟',
  'أرقام الطوارئ',
  'دكتور أو صيدلية',
  'صدقة جارية والسبحة'
];

/**
 * Clean & optimize Arabic text so browser TTS pronounces it naturally in Egyptian Arabic
 * (removes emojis, bullets, pipes, formats numbers cleanly, and adds gentle pauses).
 */
function prepareTextForEgyptianSpeech(raw: string): string {
  return raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[•·|«»#*_~`]/g, '، ')
    .replace(/SHAHA ONE/gi, 'شها ون')
    .replace(/\n+/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function pickBestEgyptianVoice(allVoices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const rank = (v: SpeechSynthesisVoice): number => {
    const lang = (v.lang || '').toLowerCase();
    const name = (v.name || '').toLowerCase();
    if (lang === 'ar-eg' && (name.includes('google') || name.includes('salma') || name.includes('shakir'))) return 100;
    if (lang === 'ar-eg') return 90;
    if (lang.startsWith('ar') && (name.includes('egypt') || name.includes('مصر') || name.includes('salma') || name.includes('shakir'))) return 85;
    if (lang.startsWith('ar') && name.includes('google')) return 75;
    if (lang === 'ar-sa' || lang === 'ar-ae') return 65;
    if (lang.startsWith('ar')) return 55;
    return 0;
  };
  return [...allVoices].sort((a, b) => rank(b) - rank(a))[0];
}

export const ShahaAssistantWidget: React.FC<ShahaAssistantWidgetProps> = ({
  externalOpen,
  onExternalOpenHandled
}) => {
  const { categories, listings, emergencyNumbers, bloodRequests, villageNews } = useDirectory();
  const { trains } = useLiveUpdates();
  const { memorials } = useSadaqah();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speechRate, setSpeechRate] = useState<'slow' | 'normal' | 'fast'>('normal');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState('');
  const lastTopicRef = useRef<{ type: string; id?: string; phone?: string; name?: string } | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'أهلاً بيك يا غالي في مساعد شها ون الذكي! 🌿\nاسألني باللهجة المصري عادي عن أي حاجة في البلد: مواعيد القطارات، مواقيت الصلاة، دكتور أو صيدلية، مين فاتح دلوقتي، الطوارئ، بنك الدم، السوق، العقارات، الوظائف، أو الصدقة الجارية والسبحة.',
      spokenText: 'أهلاً بيك في مساعد شها ون الذكي. اسألني باللهجة المصري عن أي خدمة في قرية شها، زي مواعيد القطارات، مواقيت الصلاة، الأطباء، الصيدليات، الطوارئ، أو الصدقة الجارية.'
    }
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (externalOpen) {
      setIsOpen(true);
      onExternalOpenHandled?.();
    }
  }, [externalOpen, onExternalOpenHandled]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  // Load browser TTS voices prioritizing Egyptian Arabic (ar-EG)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      const arabic = list.filter(v => (v.lang || '').toLowerCase().startsWith('ar'));
      const pool = arabic.length > 0 ? arabic : list.slice(0, 8);
      setVoices(pool);
      if (pool.length > 0 && !selectedVoiceUri) {
        const best = pickBestEgyptianVoice(pool);
        if (best) setSelectedVoiceUri(best.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, [selectedVoiceUri]);

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    setIsSpeaking(false);
  };

  const speakText = (text: string, force = false) => {
    if ((!voiceEnabled && !force) || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const clean = prepareTextForEgyptianSpeech(text);
    if (!clean) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'ar-EG';
      utter.rate = speechRate === 'slow' ? 0.85 : speechRate === 'fast' ? 1.12 : 0.96;
      utter.pitch = 1.02;
      const chosen = voices.find(v => v.voiceURI === selectedVoiceUri) || pickBestEgyptianVoice(voices);
      if (chosen) utter.voice = chosen;
      utter.onstart = () => setIsSpeaking(true);
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utter);
    } catch {
      setIsSpeaking(false);
    }
  };

  // Deeply trained Egyptian-Arabic grounded response engine (strictly verified SHAHA ONE data)
  const buildGroundedReply = (rawQuery: string): ChatMessage => {
    const q = rawQuery.trim();
    const norm = normalizeArabicText(q);
    const id = `a_${Date.now()}`;
    const hasAny = (keywords: string[]) => keywords.some(k => matchesQuery(q, k) || norm.includes(normalizeArabicText(k)));

    // 0. Greetings, identity & polite Egyptian conversation
    if (
      norm.length <= 28 &&
      hasAny(['السلام عليكم', 'اهلا', 'ازيك', 'عامل ايه', 'اخبارك', 'صباح الخير', 'مساء الخير', 'مساء النور', 'مرحبا', 'هاي', 'الو'])
    ) {
      return {
        id,
        sender: 'assistant',
        text: 'وعليكم السلام وأهلاً بيك يا فندم! نورت شها ون 🌿\nتحت أمرك، قولي محتاج إيه دلوقتي؟ (دكتور، صيدلية، ميعاد قطر، مواقيت الصلاة، طوارئ، أو أي خدمة في البلد).',
        spokenText: 'وعليكم السلام وأهلاً بيك يا فندم، نورت شها ون. تحت أمرك، قولي محتاج إيه دلوقتي؟'
      };
    }

    if (hasAny(['شكرا', 'تسلم', 'متشكر', 'جزاك الله', 'ربنا يخليك', 'يعطيك العافيه'])) {
      return {
        id,
        sender: 'assistant',
        text: 'العفو يا غالي، تحت أمرك في أي وقت! لو احتجت أي خدمة تانية في شها كلمني على طول.',
        spokenText: 'العفو يا غالي، تحت أمرك في أي وقت.'
      };
    }

    if (hasAny(['انت مين', 'بتعمل ايه', 'تقدر تساعدني', 'مين عملك', 'ايه شها ون'])) {
      return {
        id,
        sender: 'assistant',
        text: 'أنا مساعد «شها ون» الذكي — متدرب على كل خدمات ومعلومات قرية شها المسجلة في المنصة:\n• الأطباء والصيدليات والمحلات والمطاعم والمهن (15 قسم)\n• مواعيد القطارات ومواقيت الصلاة والطوارئ ومستشفيات المنصورة\n• الصدقة الجارية والسبحة والمصحف\n• السوق والعقارات والوظائف وبنك الدم والأخبار.\nومش بألّف أي معلومة مش موثقة!',
        spokenText: 'أنا مساعد شها ون الذكي، متدرب على كل خدمات ومعلومات قرية شها المسجلة في المنصة، من الأطباء والصيدليات ومواعيد القطارات ومواقيت الصلاة والطوارئ والصدقة الجارية.'
      };
    }

    // Follow-up question about last discussed listing ("هات رقمه", "رقمه كام", "اتصل بيه")
    if (lastTopicRef.current?.phone && hasAny(['رقمه', 'التليفون', 'اتصل', 'موبايله', 'الرقم'])) {
      const last = lastTopicRef.current;
      const phoneStr = last.phone || '';
      return {
        id,
        sender: 'assistant',
        text: `رقم تليفون ${last.name}: ${phoneStr}`,
        spokenText: `رقم تليفون ${last.name} هو ${phoneStr.split('').join(' ')}`,
        action: {
          label: `اتصال بـ ${last.name}`,
          onClick: () => {
            window.location.href = `tel:${phoneStr}`;
          }
        }
      };
    }

    // 1. Prayer times (supports asking for a specific prayer!)
    if (hasAny(['صلاة', 'صلاه', 'مواقيت', 'فجر', 'ظهر', 'ضهر', 'عصر', 'مغرب', 'عشاء', 'عشا', 'اذان', 'ادان'])) {
      const schedule = getShahaPrayerTimes();
      const specificMap: Array<{ keys: string[]; name: string }> = [
        { keys: ['فجر'], name: 'الفجر' },
        { keys: ['ظهر', 'ضهر'], name: 'الظهر' },
        { keys: ['عصر'], name: 'العصر' },
        { keys: ['مغرب'], name: 'المغرب' },
        { keys: ['عشاء', 'عشا'], name: 'العشاء' }
      ];
      const asked = specificMap.find(item => hasAny(item.keys));
      if (asked) {
        const p = schedule.prayers.find(pr => pr.nameAr.includes(asked.name));
        if (p) {
          return {
            id,
            sender: 'assistant',
            text: `ميعاد صلاة ${p.nameAr} النهاردة في قرية شها: الساعة ${p.time12}.\nوالصلاة اللي جاية دلوقتي هي ${schedule.nextPrayer.nameAr} (${schedule.countdownLabel}).`,
            spokenText: `ميعاد صلاة ${p.nameAr} النهاردة في شها الساعة ${p.time12}. والصلاة اللي جاية دلوقتي هي ${schedule.nextPrayer.nameAr}.`
          };
        }
      }
      const summary = schedule.prayers.map(p => `${p.nameAr}: ${p.time12}`).join(' · ');
      return {
        id,
        sender: 'assistant',
        text: `مواقيت الصلاة النهاردة في قرية شها:\n${summary}\nالصلاة الجاية: ${schedule.nextPrayer.nameAr} (${schedule.countdownLabel}).`,
        spokenText: `الصلاة الجاية في شها هي ${schedule.nextPrayer.nameAr} الساعة ${schedule.nextPrayer.time12}، ${schedule.countdownLabel}.`
      };
    }

    // 2. Live Train Schedules
    if (hasAny(['قطار', 'قطر', 'قطارات', 'قطرات', 'سكة حديد', 'محطة', 'محطه', 'القطر الجاي'])) {
      const activeTrains = trains.filter(t => t.isActive);
      if (activeTrains.length === 0) {
        return {
          id,
          sender: 'assistant',
          text: 'مفيش مواعيد قطارات مضافة حالياً من الإدارة. تقدر تفتح صفحة القطارات لمتابعة أي تحديثات فورية أول ما تنزل.',
          spokenText: 'مفيش مواعيد قطارات مضافة حالياً من الإدارة. تقدر تفتح صفحة القطارات لمتابعة التحديثات.',
          action: { label: 'فتح صفحة القطارات', onClick: () => { navigateTo({ page: 'trains' }); setIsOpen(false); } }
        };
      }
      const top = activeTrains.slice(0, 4);
      const lines = top.map(
        t => `• ${t.trainNumber ? `قطار ${t.trainNumber} — ` : ''}${t.fromStation} ← ${t.toStation}: قيام ${t.departureTime}${t.notes ? ` (${t.notes})` : ''}`
      );
      return {
        id,
        sender: 'assistant',
        text: `دي أحدث مواعيد القطارات المسجلة دلوقتي (${activeTrains.length} رحلة):\n${lines.join('\n')}`,
        spokenText: `عندك ${activeTrains.length} مواعيد قطارات مسجلة دلوقتي. أولهم من ${top[0].fromStation} إلى ${top[0].toStation} الساعة ${top[0].departureTime}.`,
        action: { label: 'عرض كل مواعيد القطارات', onClick: () => { navigateTo({ page: 'trains' }); setIsOpen(false); } }
      };
    }

    // 3. Sadaqah Jariyah, Tasbeeh, Duas & Quran
    if (hasAny(['صدقة', 'صدقه', 'جارية', 'جاريه', 'متوفي', 'متوفى', 'ميت', 'سبحة', 'سبحه', 'تسبيح', 'اذكار', 'دعاء', 'ادعية', 'مصحف', 'قران', 'قرآن'])) {
      const approvedCount = memorials.filter(m => m.status === 'approved').length;
      return {
        id,
        sender: 'assistant',
        text: `قسم «صدقة جارية لأهل شها» فيه دلوقتي ${approvedCount} صفحة تذكارية، ومعاه الأدعية المأثورة، والسبحة الإلكترونية (وتقدر تضيف فيها تسبيح خاص بيك على جهازك)، والمصحف الإلكتروني.`,
        spokenText: `قسم صدقة جارية لأهل شها جاهز ليك، فيه الصفحات التذكارية والأدعية المأثورة والسبحة الإلكترونية والمصحف الكريم.`,
        action: { label: 'فتح قسم الصدقة الجارية والسبحة', onClick: () => { navigateTo({ page: 'sadaqah' }); setIsOpen(false); } }
      };
    }

    // 4. Emergency numbers & Mansoura hospitals
    if (hasAny(['طوارئ', 'طواري', 'اسعاف', 'شرطة', 'شرطه', 'نجدة', 'نجده', 'مطافي', 'حريق', 'كهرباء', 'مياه', 'ميه', 'غاز', 'مستشفى', 'مستشفي', 'استقبال'])) {
      const top = emergencyNumbers.slice(0, 6).map(e => `${e.titleAr}: ${e.phone}`).join(' | ');
      return {
        id,
        sender: 'assistant',
        text: `أرقام الطوارئ الأساسية:\nالإسعاف: 123 | الشرطة: 122 | المطافئ: 180\n${top ? `أرقام إضافية: ${top}\n` : ''}وخلي بالك إن شها مفيهاش مستشفى، والاعتماد على جدول استقبال مستشفيات المنصورة.`,
        spokenText: 'أرقام الطوارئ الأساسية: الإسعاف 1 2 3، الشرطة 1 2 2، المطافئ 1 8 0. وتقدر تفتح صفحة الطوارئ عشان تشوف جدول استقبال مستشفيات المنصورة النهاردة.',
        action: { label: 'فتح الطوارئ وجدول المستشفيات', onClick: () => { navigateTo({ page: 'emergency' }); setIsOpen(false); } }
      };
    }

    // 5. Blood bank
    if (hasAny(['دم', 'متبرع', 'فصيلة', 'فصيله', 'بنك الدم', 'تبرع'])) {
      const urgent = bloodRequests.filter(r => r.status === 'urgent').length;
      return {
        id,
        sender: 'assistant',
        text: urgent > 0
          ? `فيه دلوقتي ${urgent} نداء تبرع بالدم عاجل في بنك الدم بشها. أرقام المتبرعين محمية افتراضياً والتواصل بيكون عن طريق الإدارة حفاظاً على الخصوصية.`
          : 'مفيش نداءات دم عاجلة مسجلة حالياً في بنك الدم بشها، وتقدر تسجل كمتبرع أو تبحث عن الفصائل المتاحة من صفحة بنك الدم.',
        spokenText: urgent > 0
          ? `فيه دلوقتي ${urgent} نداء تبرع بالدم عاجل في بنك الدم بشها. افتح صفحة بنك الدم للتفاصيل.`
          : 'مفيش نداءات دم عاجلة دلوقتي، وتقدر تدخل صفحة بنك الدم للتسجيل أو البحث.',
        action: { label: 'فتح بنك الدم', onClick: () => { navigateTo({ page: 'blood' }); setIsOpen(false); } }
      };
    }

    // 6. "Who is open now?" (مين فاتح دلوقتي؟)
    if (hasAny(['فاتح دلوقتي', 'مفتوح دلوقتي', 'مين فاتح', 'مين فتح', 'شغال دلوقتي'])) {
      const openList = listings.filter(l => l.status === 'active' && parseWorkingHoursStatus(l.workingHours).isAvailableNow);
      if (openList.length > 0) {
        const top = openList.slice(0, 4);
        lastTopicRef.current = { type: 'listing', id: top[0].id, phone: top[0].phone, name: top[0].name };
        return {
          id,
          sender: 'assistant',
          text: `فيه ${openList.length} مكان وخدمة فاتحين دلوقتي في شها، منهم:\n${top.map(l => `• ${l.name}${l.phone ? ` (${l.phone})` : ''}`).join('\n')}`,
          spokenText: `فيه ${openList.length} خدمة فاتحين دلوقتي في شها، منهم ${top.slice(0, 2).map(l => l.name).join('، و')}.`,
          action: { label: `عرض ${top[0].name}`, onClick: () => { navigateTo({ page: 'listing', listingId: top[0].id }); setIsOpen(false); } }
        };
      }
      return {
        id,
        sender: 'assistant',
        text: 'مفيش خدمات مسجلة بساعات عمل مفتوحة في اللحظة دي، بس تقدر تفتح الأقسام وتتواصل مباشرة مع مقدمي الخدمة.',
        spokenText: 'مفيش خدمات مسجلة بمواعيد مفتوحة في اللحظة دي، تقدر تفتح الأقسام للتواصل المباشر.',
        action: { label: 'تصفح الأقسام', onClick: () => { navigateTo({ page: 'categories' }); setIsOpen(false); } }
      };
    }

    // 7. Marketplace / Real Estate / Jobs / Orders / Wallet / Workspace / News / Offers
    if (hasAny(['سوق', 'بيع', 'شراء', 'استبدال', 'مستعمل', 'موبايل مستعمل'])) {
      return {
        id,
        sender: 'assistant',
        text: 'سوق شها مفتوح للبيع والشراء والاستبدال بين أهالي القرية بدون أي عمولات.',
        spokenText: 'سوق شها مفتوح للبيع والشراء والاستبدال بين أهالي القرية بدون أي عمولات.',
        action: { label: 'فتح سوق شها', onClick: () => { navigateTo({ page: 'marketplace' }); setIsOpen(false); } }
      };
    }
    if (hasAny(['عقار', 'عقارات', 'شقة', 'شقه', 'بيت', 'منزل', 'ايجار', 'تمليك', 'ارض', 'محل للايجار'])) {
      return {
        id,
        sender: 'assistant',
        text: 'قسم العقارات فيه الشقق والبيوت والمحلات والأراضي المعروضة للبيع أو الإيجار في شها.',
        spokenText: 'تقدر تشوف كل الشقق والبيوت والمحلات والأراضي المتاحة في قسم العقارات.',
        action: { label: 'فتح قسم العقارات', onClick: () => { navigateTo({ page: 'realestate' }); setIsOpen(false); } }
      };
    }
    if (hasAny(['وظيفة', 'وظيفه', 'وظائف', 'شغل', 'عمل', 'توظيف', 'فرصة عمل'])) {
      return {
        id,
        sender: 'assistant',
        text: 'قسم الوظائف بيجمع فرص الشغل المتاحة والباحثين عن عمل في شها والمنصورة.',
        spokenText: 'قسم الوظائف بيجمع فرص الشغل المتاحة في شها والمنصورة.',
        action: { label: 'فتح قسم الوظائف', onClick: () => { navigateTo({ page: 'jobs' }); setIsOpen(false); } }
      };
    }
    if (hasAny(['محفظة', 'محفظه', 'مصروف', 'ميزانية', 'ميزانيه'])) {
      return {
        id,
        sender: 'assistant',
        text: 'المحفظة الشخصية أداة خاصة بيك لتنظيم دخلك ومصروفاتك اليومية (بياناتك مشفرة على جهازك ومفيش دفع إلكتروني).',
        spokenText: 'المحفظة الشخصية بتساعدك تنظم مصروفاتك اليومية وبياناتك محفوظة بخصوصية تامة.',
        action: { label: 'فتح المحفظة الشخصية', onClick: () => { navigateTo({ page: 'wallet' }); setIsOpen(false); } }
      };
    }
    if (hasAny(['مساحة العمل', 'مساحه العمل', 'مشروعي', 'ادارة محلي', 'عيادتي', 'صيدليتي'])) {
      return {
        id,
        sender: 'assistant',
        text: 'مساحة العمل المستقلة مخصصة لأصحاب المحلات والصيدليات والعيادات والمدرسين والحرفيين بعد اعتماد الإدارة لطلب الصلاحية، لإدارة الشغل اليومي بخصوصية كاملة وحتى بدون نت.',
        spokenText: 'مساحة العمل المستقلة متاحة لأصحاب الأنشطة بعد موافقة الإدارة على طلب الصلاحية من صفحة حسابي.',
        action: { label: 'طلب / فتح مساحة العمل', onClick: () => { navigateTo({ page: 'workspace' }); setIsOpen(false); } }
      };
    }
    if (hasAny(['اخبار', 'خبر', 'تنويهات', 'ايه الجديد', 'حصل ايه'])) {
      return {
        id,
        sender: 'assistant',
        text: villageNews.length > 0
          ? `أحدث خبر منشور في شها: «${villageNews[0].title}» (إجمالي الأخبار: ${villageNews.length}).`
          : 'مفيش أخبار جديدة منشورة حالياً. تقدر تتابع صفحة أخبار شها لأي مستجدات.',
        spokenText: villageNews.length > 0 ? `أحدث خبر في شها هو: ${villageNews[0].title}` : 'مفيش أخبار جديدة منشورة حالياً.',
        action: { label: 'فتح أخبار شها', onClick: () => { navigateTo({ page: 'news' }); setIsOpen(false); } }
      };
    }
    if (hasAny(['عروض', 'خصم', 'تخفيض', 'اعلانات'])) {
      return {
        id,
        sender: 'assistant',
        text: 'تقدر تشوف أحدث العروض والتخفيضات من محلات ومطاعم شها في صفحة العروض والإعلانات.',
        spokenText: 'تقدر تشوف أحدث العروض والتخفيضات في صفحة عروض شها.',
        action: { label: 'فتح العروض والإعلانات', onClick: () => { navigateTo({ page: 'ads' }); setIsOpen(false); } }
      };
    }
    if (hasAny(['اشعار', 'اشعارات', 'تنبيه', 'تذكير'])) {
      return {
        id,
        sender: 'assistant',
        text: 'تقدر تفعّل إشعارات الجهاز الفورية وتظبط التذكيرات (حتى لو المتصفح مقفول) من صفحة حسابي > الإشعارات.',
        spokenText: 'تقدر تفعّل إشعارات الجهاز الفورية وتظبط التذكيرات من صفحة حسابي.',
        action: { label: 'ضبط الإشعارات والتذكيرات', onClick: () => { navigateTo({ page: 'account', tab: 'notifications' }); setIsOpen(false); } }
      };
    }

    // 8. Ranked Smart Search across ALL active listings (handles Egyptian synonyms + typos!)
    const rankedListings = listings
      .filter(l => l.status === 'active')
      .map(l => ({
        listing: l,
        score: scoreSearchMatch(
          [l.name, l.titleOrSpecialty, l.subcategoryId, l.description, l.address, l.phone],
          q
        )
      }))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score);

    if (rankedListings.length > 0) {
      const top = rankedListings.slice(0, 3).map(r => r.listing);
      lastTopicRef.current = { type: 'listing', id: top[0].id, phone: top[0].phone, name: top[0].name };
      return {
        id,
        sender: 'assistant',
        text: `لقيتلك ${rankedListings.length} نتيجة مسجلة في شها ون:\n${top
          .map(l => `• ${l.name}${l.titleOrSpecialty ? ` (${l.titleOrSpecialty})` : ''}${l.phone ? ` — ${l.phone}` : ''}`)
          .join('\n')}`,
        spokenText: `لقيتلك ${rankedListings.length} نتيجة، أقربهم ${top[0].name}${top[0].titleOrSpecialty ? `، ${top[0].titleOrSpecialty}` : ''}.`,
        action: { label: `عرض ${top[0].name}`, onClick: () => { navigateTo({ page: 'listing', listingId: top[0].id }); setIsOpen(false); } },
        secondaryAction: top[0].phone
          ? {
              label: 'اتصال مباشر',
              onClick: () => {
                window.location.href = `tel:${top[0].phone}`;
              }
            }
          : undefined
      };
    }

    // 9. Ranked Smart Search across Categories
    const rankedCats = categories
      .filter(c => c.isActive)
      .map(c => ({ cat: c, score: scoreSearchMatch([c.nameAr, c.descriptionAr, c.id], q) }))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score);

    if (rankedCats.length > 0) {
      const bestCat = rankedCats[0].cat;
      return {
        id,
        sender: 'assistant',
        text: `تقدر تدخل مباشرة على قسم «${bestCat.nameAr}» وهتلاقي فيه كل مقدمي الخدمة المسجلين وأرقامهم ومواعيدهم.`,
        spokenText: `تقدر تدخل مباشرة على قسم ${bestCat.nameAr} عشان تشوف كل الخدمات المسجلة.`,
        action: { label: `فتح قسم ${bestCat.nameAr}`, onClick: () => { navigateTo({ page: 'category', categoryId: bestCat.id }); setIsOpen(false); } }
      };
    }

    // Honest Egyptian fallback — never fabricates village info
    return {
      id,
      sender: 'assistant',
      text: 'ملقيتش بيانات مسجلة مطابقة للسؤال ده في شها ون حالياً، ومش بحب أختلق أي معلومة مش متأكد منها.\nجرب تكتب اسم الخدمة أو التخصص بشكل أوضح، أو اسأل أهالي القرية في قسم «اسأل القرية».',
      spokenText: 'ملقيتش بيانات مسجلة مطابقة للسؤال ده حالياً. جرب تكتب اسم الخدمة أو التخصص بشكل أوضح.',
      action: { label: 'تصفح كل الأقسام (15)', onClick: () => { navigateTo({ page: 'categories' }); setIsOpen(false); } }
    };
  };

  const handleSend = (textOverride?: string) => {
    const queryText = (textOverride ?? input).trim();
    if (!queryText) return;
    const userMsg: ChatMessage = { id: `u_${Date.now()}`, sender: 'user', text: queryText };
    const reply = buildGroundedReply(queryText);
    setMessages(prev => [...prev, userMsg, reply]);
    setInput('');
    speakText(reply.spokenText || reply.text);
  };

  const toggleVoiceInput = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;
    if (isListening) {
      setIsListening(false);
      return;
    }
    try {
      stopSpeaking();
      const recognition = new SpeechRec();
      recognition.lang = 'ar-EG';
      recognition.interimResults = false;
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) handleSend(transcript);
      };
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  return (
    <>
      {/* Liquid Glass Floating Trigger Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="المساعد الذكي لشها ون"
          title="المساعد الذكي لشها ون"
          className="fixed bottom-24 right-4 md:bottom-6 md:right-6 z-30 h-12 px-4 rounded-full bg-gradient-to-tr from-emerald-700/92 via-teal-600/90 to-emerald-500/90 backdrop-blur-xl text-white shadow-[0_12px_32px_rgba(6,78,59,0.35),inset_0_1px_1px_rgba(255,255,255,0.45)] border border-white/30 flex items-center gap-2 transition-all hover:scale-[1.03] active:scale-95 cursor-pointer"
        >
          <Bot className="w-5 h-5" />
          <span className="hidden sm:inline text-xs font-black">مساعد شها الذكي</span>
        </button>
      )}

      {/* Liquid Glass Assistant Drawer */}
      {isOpen && (
        <div
          className="fixed bottom-24 right-3 left-3 sm:left-auto sm:right-6 sm:w-[395px] md:bottom-6 z-50 liquid-glass-panel rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[78vh]"
          dir="rtl"
        >
          {/* Header */}
          <div className="p-3.5 bg-gradient-to-l from-[#062a23]/95 via-[#0c4a3e]/95 to-emerald-800/95 backdrop-blur-xl text-white flex items-center justify-between gap-2 border-b border-white/15">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shadow-inner">
                {isSpeaking ? (
                  <AudioLines className="w-4 h-4 text-amber-300 animate-pulse" />
                ) : (
                  <Sparkles className="w-4 h-4 text-amber-300" />
                )}
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-black">مساعد شها ون الذكي</h3>
                <p className="text-[10px] text-emerald-100/90">يفهم اللهجة المصري • بيانات شها الموثقة</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (voiceEnabled) stopSpeaking();
                  setVoiceEnabled(v => !v);
                }}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
                title={voiceEnabled ? 'كتم النطق التلقائي' : 'تفعيل النطق المصري'}
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4 text-amber-200" /> : <VolumeX className="w-4 h-4 opacity-70" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setMessages(prev => prev.slice(0, 1));
                  lastTopicRef.current = null;
                }}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
                title="محادثة جديدة"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setIsOpen(false);
                }}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
                aria-label="إغلاق المساعد"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Egyptian Voice & Speed Control Bar */}
          {voiceEnabled && (
            <div className="px-3 py-2 bg-emerald-50/70 dark:bg-slate-900/75 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center gap-2">
              {voices.length > 0 && (
                <div className="flex-1 min-w-0">
                  <CustomSelect
                    value={selectedVoiceUri}
                    onChange={setSelectedVoiceUri}
                    options={voices.map(v => ({
                      value: v.voiceURI,
                      label: `${v.name.slice(0, 26)} (${v.lang})`
                    }))}
                    size="sm"
                  />
                </div>
              )}
              <div className="flex items-center gap-1 shrink-0">
                {([
                  { id: 'slow', label: 'بطيء' },
                  { id: 'normal', label: 'عادي' },
                  { id: 'fast', label: 'سريع' }
                ] as const).map(sp => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSpeechRate(sp.id)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                      speechRate === sp.id
                        ? 'bg-emerald-700 text-white'
                        : 'bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick Suggestion Chips */}
          <div className="px-3 pt-2.5 pb-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-100/80 dark:border-slate-800/60">
            {QUICK_PROMPTS.map(prompt => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSend(prompt)}
                className="px-2.5 py-1 rounded-full bg-emerald-50/90 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 border border-emerald-200/70 dark:border-emerald-800/50 text-[10px] font-black whitespace-nowrap cursor-pointer transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {messages.map(m => (
              <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-start' : 'items-end'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.sender === 'user'
                      ? 'bg-emerald-700 text-white font-bold rounded-br-md shadow-xs'
                      : 'bg-white/90 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/70 rounded-bl-md shadow-2xs'
                  }`}
                >
                  {m.text}
                  {m.sender === 'assistant' && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                      {m.action && (
                        <button
                          type="button"
                          onClick={m.action.onClick}
                          className="px-2.5 py-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-black cursor-pointer"
                        >
                          {m.action.label} ←
                        </button>
                      )}
                      {m.secondaryAction && (
                        <button
                          type="button"
                          onClick={m.secondaryAction.onClick}
                          className="px-2.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
                        >
                          <PhoneCall className="w-3 h-3" />
                          <span>{m.secondaryAction.label}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => speakText(m.spokenText || m.text, true)}
                        className="mr-auto p-1 rounded-lg text-slate-400 hover:text-emerald-600 cursor-pointer"
                        title="استمع باللهجة المصري"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={e => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2.5 border-t border-slate-200/70 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl flex items-center gap-1.5"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`p-2.5 rounded-xl cursor-pointer transition-colors ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600'
              }`}
              title="تحدث بالصوت بالمصري"
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={isListening ? 'باتسمعلك دلوقتي...' : 'اسألني بالمصري عن أي خدمة في شها...'}
              className="flex-1 px-3 py-2 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <button
              type="submit"
              className="p-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer active:scale-95 transition-all"
              aria-label="إرسال"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
