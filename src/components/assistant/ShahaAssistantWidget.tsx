import React, { useState, useEffect, useRef } from 'react';
import { Bot, X, Send, Mic, MicOff, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { getShahaPrayerTimes } from '../../utils/prayerTimes';
import { matchesQuery } from '../../utils/search';
import { navigateTo } from '../../utils/navigation';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  action?: { label: string; onClick: () => void };
}

interface ShahaAssistantWidgetProps {
  externalOpen?: boolean;
  onExternalOpenHandled?: () => void;
}

export const ShahaAssistantWidget: React.FC<ShahaAssistantWidgetProps> = ({
  externalOpen,
  onExternalOpenHandled
}) => {
  const { categories, listings, emergencyNumbers, bloodRequests, villageNews } = useDirectory();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'أهلاً بك في مساعد شها ون الذكي! اسألني عن مواقيت الصلاة، أرقام الطوارئ، الأقسام الـ 15، بنك الدم، أو أي خدمة مسجلة داخل المنصة.'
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

  // Load available browser TTS voices (preferring Arabic voices)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      const arabic = list.filter(v => v.lang.toLowerCase().startsWith('ar'));
      const pool = arabic.length > 0 ? arabic : list.slice(0, 6);
      setVoices(pool);
      if (pool.length > 0 && !selectedVoiceUri) {
        setSelectedVoiceUri(pool[0].voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, [selectedVoiceUri]);

  const speakText = (text: string) => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'ar-EG';
      const chosen = voices.find(v => v.voiceURI === selectedVoiceUri);
      if (chosen) utter.voice = chosen;
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  // Grounded response engine — strictly uses live SHAHA ONE data, NEVER fabricates village facts
  const buildGroundedReply = (rawQuery: string): ChatMessage => {
    const q = rawQuery.trim();
    const id = `a_${Date.now()}`;
    const hasKeyword = (keywords: string[]) => keywords.some(k => matchesQuery(q, k));

    // 1. Prayer times
    if (hasKeyword(['صلاة', 'مواقيت', 'فجر', 'ظهر', 'عصر', 'مغرب', 'عشاء', 'أذان'])) {
      const schedule = getShahaPrayerTimes();
      const summary = schedule.prayers.map(p => `${p.nameAr}: ${p.time12}`).join(' · ');
      return {
        id,
        sender: 'assistant',
        text: `مواقيت الصلاة اليوم في قرية شها (توقيت مصر):\n${summary}\nالصلاة القادمة: ${schedule.nextPrayer.nameAr} (${schedule.countdownLabel}).`
      };
    }

    // 2. Emergency numbers
    if (hasKeyword(['طوارئ', 'إسعاف', 'شرطة', 'نجدة', 'مطافئ', 'كهرباء', 'مياه', 'غاز', 'مستشفى'])) {
      const top = emergencyNumbers.slice(0, 6).map(e => `${e.titleAr}: ${e.phone}`).join(' | ');
      return {
        id,
        sender: 'assistant',
        text: `أرقام الطوارئ المرجعية المتاحة:\n${top}\nعلماً بأن قرية شها لا يوجد بها مستشفى، وتعتمد على جدول استقبال مستشفيات المنصورة.`,
        action: { label: 'فتح صفحة الطوارئ والجدول', onClick: () => { navigateTo({ page: 'emergency' }); setIsOpen(false); } }
      };
    }

    // 3. Blood bank
    if (hasKeyword(['دم', 'متبرع', 'فصيلة', 'بنك الدم'])) {
      const urgent = bloodRequests.filter(r => r.status === 'urgent').length;
      return {
        id,
        sender: 'assistant',
        text: `يوجد حالياً ${urgent} نداء دم عاجل في بنك الدم التطوعي بشها. أرقام المتبرعين محمية افتراضياً ويكون التواصل عبر الإدارة حفاظاً على الخصوصية.`,
        action: { label: 'الانتقال لبنك الدم', onClick: () => { navigateTo({ page: 'blood' }); setIsOpen(false); } }
      };
    }

    // 4. Marketplace / Real Estate / Jobs / Orders / Wallet
    if (hasKeyword(['سوق', 'بيع', 'استبدال', 'مستعمل'])) {
      return {
        id,
        sender: 'assistant',
        text: 'يمكنك تصفح أو عرض المنتجات للبيع والاستبدال داخل شها بدون عمولات من قسم السوق.',
        action: { label: 'فتح سوق شها', onClick: () => { navigateTo({ page: 'marketplace' }); setIsOpen(false); } }
      };
    }
    if (hasKeyword(['عقار', 'شقة', 'بيت', 'إيجار', 'تمليك', 'أرض'])) {
      return {
        id,
        sender: 'assistant',
        text: 'يمكنك البحث عن شقق وبيوت ومحلات وأراضي للبيع أو الإيجار في شها من قسم العقارات.',
        action: { label: 'فتح قسم العقارات', onClick: () => { navigateTo({ page: 'realestate' }); setIsOpen(false); } }
      };
    }
    if (hasKeyword(['وظيفة', 'وظائف', 'شغل', 'عمل', 'توظيف'])) {
      return {
        id,
        sender: 'assistant',
        text: 'قسم الوظائف يجمع فرص العمل المتاحة والباحثين عن عمل داخل شها والمنصورة.',
        action: { label: 'فتح قسم الوظائف', onClick: () => { navigateTo({ page: 'jobs' }); setIsOpen(false); } }
      };
    }

    // 5. News
    if (hasKeyword(['أخبار', 'خبر', 'تنويهات'])) {
      return {
        id,
        sender: 'assistant',
        text: villageNews.length > 0
          ? `أحدث خبر في شها: «${villageNews[0].title}» (إجمالي الأخبار المنشورة: ${villageNews.length}).`
          : 'لا توجد أخبار محلية منشورة حالياً. يمكنك متابعة صفحة الأخبار لأي مستجدات رسمية.',
        action: { label: 'فتح أخبار شها', onClick: () => { navigateTo({ page: 'news' }); setIsOpen(false); } }
      };
    }

    // 6. Match registered listings
    const matchedListings = listings.filter(
      l => l.status === 'active' && (matchesQuery(l.name, q) || matchesQuery(l.titleOrSpecialty, q) || matchesQuery(l.subcategoryId, q))
    );
    if (matchedListings.length > 0) {
      const top = matchedListings.slice(0, 3);
      return {
        id,
        sender: 'assistant',
        text: `وجدت ${matchedListings.length} خدمة مسجلة مطابقة:\n${top.map(l => `• ${l.name}${l.phone ? ` (${l.phone})` : ''}`).join('\n')}`,
        action: { label: `عرض ${top[0].name}`, onClick: () => { navigateTo({ page: 'listing', listingId: top[0].id }); setIsOpen(false); } }
      };
    }

    // 7. Match categories
    const matchedCat = categories.find(c => matchesQuery(c.nameAr, q) || matchesQuery(c.descriptionAr, q));
    if (matchedCat) {
      return {
        id,
        sender: 'assistant',
        text: `يمكنك الوصول مباشرة إلى قسم «${matchedCat.nameAr}» لتصفح مقدمي الخدمة المسجلين والفلاتر المتاحة.`,
        action: { label: `فتح قسم ${matchedCat.nameAr}`, onClick: () => { navigateTo({ page: 'category', categoryId: matchedCat.id }); setIsOpen(false); } }
      };
    }

    // Fallback — honest, never fabricates village info
    return {
      id,
      sender: 'assistant',
      text: 'لم أجد بيانات مسجلة مطابقة لهذا السؤال داخل منصة شها ون حالياً. لا أختلق معلومات غير موثقة — يمكنك استخدام البحث الشامل أو طرح السؤال في «اسأل القرية».',
      action: { label: 'تصفح جميع الأقسام (15)', onClick: () => { navigateTo({ page: 'categories' }); setIsOpen(false); } }
    };
  };

  const handleSend = (textOverride?: string) => {
    const queryText = (textOverride ?? input).trim();
    if (!queryText) return;
    const userMsg: ChatMessage = { id: `u_${Date.now()}`, sender: 'user', text: queryText };
    const reply = buildGroundedReply(queryText);
    setMessages(prev => [...prev, userMsg, reply]);
    setInput('');
    speakText(reply.text);
  };

  const toggleVoiceInput = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;
    if (isListening) {
      setIsListening(false);
      return;
    }
    try {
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
      {/* Floating Trigger Button (positioned neatly on right side, above mobile bottom nav) */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="المساعد الذكي لشها ون"
          title="المساعد الذكي لشها ون"
          className="fixed bottom-24 right-4 md:bottom-6 md:right-6 z-30 h-12 px-3.5 rounded-2xl bg-gradient-to-tr from-emerald-700 to-teal-600 hover:from-emerald-800 hover:to-teal-700 text-white shadow-xl shadow-emerald-950/30 border border-white/20 flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
        >
          <Bot className="w-5 h-5" />
          <span className="hidden sm:inline text-xs font-black">مساعد شها</span>
        </button>
      )}

      {/* Assistant Drawer */}
      {isOpen && (
        <div
          className="fixed bottom-24 right-3 left-3 sm:left-auto sm:right-6 sm:w-[370px] md:bottom-6 z-50 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[75vh]"
          dir="rtl"
        >
          {/* Header */}
          <div className="p-3.5 bg-gradient-to-r from-emerald-800 to-teal-700 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-amber-300" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-black">مساعد شها ون الذكي</h3>
                <p className="text-[10px] text-emerald-100">معلومات موثقة من داخل المنصة فقط</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setVoiceEnabled(v => !v)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
                title={voiceEnabled ? 'إيقاف القراءة الصوتية' : 'تفعيل القراءة الصوتية'}
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
                aria-label="إغلاق المساعد"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Optional Voice Selector when voice output is enabled */}
          {voiceEnabled && voices.length > 0 && (
            <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-500 shrink-0">الصوت:</span>
              <select
                value={selectedVoiceUri}
                onChange={e => setSelectedVoiceUri(e.target.value)}
                className="flex-1 text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1"
              >
                {voices.map(v => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Quick Suggestion Chips */}
          <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {['مواقيت الصلاة', 'أرقام الطوارئ', 'بنك الدم', 'أطباء', 'صيدليات'].map(chip => (
              <button
                key={chip}
                type="button"
                onClick={() => handleSend(chip)}
                className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold shrink-0 cursor-pointer hover:bg-emerald-100"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="p-3.5 space-y-2.5 overflow-y-auto flex-1">
            {messages.map(m => (
              <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-start' : 'items-end'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.sender === 'user'
                      ? 'bg-emerald-700 text-white font-semibold'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium'
                  }`}
                >
                  {m.text}
                </div>
                {m.action && (
                  <button
                    type="button"
                    onClick={m.action.onClick}
                    className="mt-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-black cursor-pointer"
                  >
                    {m.action.label} ←
                  </button>
                )}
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
            className="p-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`p-2 rounded-xl cursor-pointer shrink-0 ${
                isListening ? 'bg-rose-600 text-white animate-pulse' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
              title="التحدث بالصوت"
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="اكتب سؤالك عن شها ون..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer shrink-0"
              title="إرسال"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
