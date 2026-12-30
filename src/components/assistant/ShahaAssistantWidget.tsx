import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
  MessageCircle,
  Trash2,
  AudioLines,
  Brain,
  Heart,
  Bell,
  Check
} from 'lucide-react';
import { useDirectory } from '../../context/DirectoryContext';
import { useCommunityHub } from '../../context/CommunityHubContext';
import { useLiveUpdates } from '../../context/LiveUpdatesContext';
import { useSadaqah } from '../../context/SadaqahContext';
import { navigateTo } from '../../utils/navigation';
import { toggleFavorite } from '../../utils/favorites';
import { addScheduledReminder } from '../../utils/pushNotifications';
import { CustomSelect } from '../common/CustomSelect';
import {
  AssistantActionDescriptor,
  AssistantContextMemory,
  DEFAULT_CONTEXT_MEMORY,
  MAX_ASSISTANT_INPUT_CHARS,
  StoredAssistantMessage,
  WELCOME_ASSISTANT_MESSAGE,
  clearAssistantMemoryStorage,
  generateSmartEgyptianReply,
  loadAssistantMemory,
  pickBestEgyptianVoice,
  sanitizeAssistantInput,
  sanitizeTelPhone,
  saveAssistantMemory,
  splitEgyptianSpeechChunks
} from '../../utils/assistantBrain';

interface ShahaAssistantWidgetProps {
  externalOpen?: boolean;
  onExternalOpenHandled?: () => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const DEFAULT_QUICK_PROMPTS = [
  'مين فاتح دلوقتي؟',
  'مستشفى الطوارئ النهارده',
  'مواقيت الصلاة',
  'القطر الجاي إمتى؟',
  'عايز دكتور أو صيدلية',
  'صدقة جارية والسبحة'
];

export const ShahaAssistantWidget: React.FC<ShahaAssistantWidgetProps> = ({
  externalOpen,
  onExternalOpenHandled,
  onShowToast
}) => {
  const {
    categories,
    listings,
    emergencyNumbers,
    bloodRequests,
    villageNews,
    mansouraSchedule
  } = useDirectory();
  const {
    pharmacyMedicines,
    orders,
    cart,
    marketplaceItems,
    realEstateListings,
    jobPosts,
    questions
  } = useCommunityHub();
  const { trains } = useLiveUpdates();
  const { memorials } = useSadaqah();

  // Hydrate encrypted conversation & memory state once on mount
  const initialMemory = useMemo(() => loadAssistantMemory(), []);

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<StoredAssistantMessage[]>(initialMemory.messages);
  const [contextMemory, setContextMemory] = useState<AssistantContextMemory>(initialMemory.context);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(initialMemory.voiceEnabled);
  const [speechRate, setSpeechRate] = useState<'slow' | 'normal' | 'fast'>(initialMemory.speechRate);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>(initialMemory.selectedVoiceUri);

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [confirmClearArmed, setConfirmClearArmed] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const speechRunIdRef = useRef<number>(0);
  const lastSendTsRef = useRef<number>(0);

  // Persist conversation & context encrypted locally whenever updated
  useEffect(() => {
    saveAssistantMemory({
      messages,
      context: contextMemory,
      voiceEnabled,
      speechRate,
      selectedVoiceUri
    });
  }, [messages, contextMemory, voiceEnabled, speechRate, selectedVoiceUri]);

  useEffect(() => {
    if (externalOpen) {
      setIsOpen(true);
      onExternalOpenHandled?.();
    }
  }, [externalOpen, onExternalOpenHandled]);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Reset 2-tap clear confirmation after 3.5s
  useEffect(() => {
    if (!confirmClearArmed) return;
    const t = window.setTimeout(() => setConfirmClearArmed(false), 3500);
    return () => window.clearTimeout(t);
  }, [confirmClearArmed]);

  // Load browser TTS voices prioritizing Egyptian Arabic (ar-EG)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      const arabic = list.filter((v) => (v.lang || '').toLowerCase().startsWith('ar'));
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

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  const stopSpeaking = useCallback(() => {
    speechRunIdRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    setIsSpeaking(false);
  }, []);

  // Ensure mic & TTS stop cleanly on unmount or Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        stopSpeaking();
        stopListening();
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, stopListening, stopSpeaking]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopListening();
    };
  }, [stopListening, stopSpeaking]);

  /**
   * Chunked Egyptian Speech Synthesizer: speaks long responses clause-by-clause
   * without Chrome/WebView 15-second cutoff bugs.
   */
  const speakEgyptianText = useCallback(
    (rawText: string, force = false) => {
      if ((!voiceEnabled && !force) || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      const chunks = splitEgyptianSpeechChunks(rawText);
      if (chunks.length === 0) return;

      const runId = ++speechRunIdRef.current;
      try {
        window.speechSynthesis.cancel();
      } catch {}

      const chosenVoice =
        voices.find((v) => v.voiceURI === selectedVoiceUri) || pickBestEgyptianVoice(voices);
      const rateVal = speechRate === 'slow' ? 0.86 : speechRate === 'fast' ? 1.12 : 0.97;

      const speakChunkAt = (index: number) => {
        if (speechRunIdRef.current !== runId || index >= chunks.length) {
          if (speechRunIdRef.current === runId) setIsSpeaking(false);
          return;
        }
        try {
          const utter = new SpeechSynthesisUtterance(chunks[index]);
          utter.lang = chosenVoice?.lang || 'ar-EG';
          utter.rate = rateVal;
          utter.pitch = 1.02;
          if (chosenVoice) utter.voice = chosenVoice;

          utter.onstart = () => {
            if (speechRunIdRef.current === runId) setIsSpeaking(true);
          };
          utter.onend = () => {
            if (speechRunIdRef.current === runId) {
              speakChunkAt(index + 1);
            }
          };
          utter.onerror = () => {
            if (speechRunIdRef.current === runId) setIsSpeaking(false);
          };
          window.speechSynthesis.speak(utter);
        } catch {
          setIsSpeaking(false);
        }
      };

      speakChunkAt(0);
    },
    [voiceEnabled, voices, selectedVoiceUri, speechRate]
  );

  // Privacy-safe public medicine summary (never exposes internal stock counts)
  const publicMedicines = useMemo(
    () =>
      pharmacyMedicines.map((m) => ({
        id: m.id,
        medicineName: m.medicineName,
        pharmacyName: m.pharmacyName,
        price: m.price,
        isAvailable: Boolean(m.isAvailable && m.quantity > 0)
      })),
    [pharmacyMedicines]
  );

  const approvedMemorialsCount = useMemo(
    () => memorials.filter((m) => m.status === 'approved').length,
    [memorials]
  );

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  // Active remembered topic label & smart follow-up chips
  const activeMemoryBanner = useMemo(() => {
    if (contextMemory.lastListingId) {
      const found = listings.find((l) => l.id === contextMemory.lastListingId && l.status === 'active');
      if (found) {
        const hasAlternatives = (contextMemory.candidateListingIds?.length || 0) > 1;
        return {
          label: found.name,
          followUps: [
            'رقمه كام؟',
            'عنوانه فين؟',
            'مواعيده إيه؟',
            'ابعتله واتساب',
            'احفظه في المفضلة',
            ...(hasAlternatives ? ['وريني غيره'] : [])
          ]
        };
      }
    }
    if (contextMemory.lastTrainId) {
      const tr = trains.find((t) => t.id === contextMemory.lastTrainId);
      if (tr) {
        return {
          label: `قطار ${tr.trainNumber} (${tr.fromStation} ← ${tr.toStation})`,
          followUps: ['فكرني بيه قبلها', 'القطر الجاي إمتى؟', 'مين فاتح دلوقتي؟']
        };
      }
    }
    if (contextMemory.lastTopicType === 'hospital' && contextMemory.lastHospitalName) {
      return {
        label: contextMemory.lastHospitalName,
        followUps: ['رقم المستشفى كام؟', 'أرقام الطوارئ', 'عايز صيدلية فاتحة دلوقتي']
      };
    }
    return null;
  }, [contextMemory, listings, trains]);

  const executeActionDescriptor = (action: AssistantActionDescriptor) => {
    stopSpeaking();
    if (action.kind === 'navigate') {
      navigateTo(action.route);
      setIsOpen(false);
      return;
    }
    if (action.kind === 'tel') {
      const safe = sanitizeTelPhone(action.phone);
      if (safe) {
        window.location.href = `tel:${safe}`;
      }
      return;
    }
    if (action.kind === 'whatsapp') {
      const cleanDigits = action.phone.replace(/[^0-9]/g, '').slice(0, 16);
      if (cleanDigits.length >= 8) {
        const query = action.message ? `?text=${encodeURIComponent(action.message.slice(0, 240))}` : '';
        window.open(`https://wa.me/${cleanDigits}${query}`, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    if (action.kind === 'favorite') {
      const added = toggleFavorite(action.listingId);
      onShowToast?.(added ? 'تم حفظ الخدمة في المفضلة' : 'تمت إزالة الخدمة من المفضلة', 'info');
      return;
    }
    if (action.kind === 'train_reminder') {
      const tr = trains.find((t) => t.id === action.trainId);
      if (!tr) return;
      const [h, m] = (tr.departureTime || '00:00').split(':').map(Number);
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const depMins = (Number.isNaN(h) ? 0 : h * 60 + (m || 0)) + (tr.status === 'delayed' ? tr.delayMinutes || 0 : 0);
      const diff = depMins >= nowMins ? depMins - nowMins : 24 * 60 - nowMins + depMins;
      const delayMins = Math.max(1, diff - 15);
      const fireAtIso = new Date(Date.now() + delayMins * 60 * 1000).toISOString();
      addScheduledReminder(
        `تذكير قطار ${tr.trainNumber} (${tr.fromStation} ← ${tr.toStation})`,
        `باقي 15 دقيقة على قيام القطار الساعة ${tr.departureTime}.`,
        delayMins,
        fireAtIso
      );
      onShowToast?.(`تم ضبط تذكير قطار ${tr.trainNumber} قبل القيام بـ 15 دقيقة!`, 'success');
    }
  };

  const handleSend = (textOverride?: string) => {
    const nowTs = Date.now();
    if (nowTs - lastSendTsRef.current < 300) return; // Anti-flood guard
    const cleanQuery = sanitizeAssistantInput(textOverride ?? input);
    if (!cleanQuery) return;
    lastSendTsRef.current = nowTs;

    const userMsg: StoredAssistantMessage = {
      id: `u_${nowTs}`,
      sender: 'user',
      text: cleanQuery,
      createdAt: new Date(nowTs).toISOString()
    };

    const outcome = generateSmartEgyptianReply(cleanQuery, contextMemory, {
      categories,
      listings,
      emergencyNumbers,
      bloodRequests,
      villageNews,
      mansouraSchedule,
      trains,
      approvedMemorialsCount,
      publicMedicines,
      marketplaceItems,
      realEstateListings,
      jobPosts,
      questions,
      ordersCount: orders.length,
      cartCount
    });

    setMessages((prev) => [...prev.slice(-34), userMsg, outcome.message]);
    setContextMemory(outcome.nextContext);
    setInput('');
    if (outcome.sideEffectToast) {
      onShowToast?.(outcome.sideEffectToast, 'success');
    }
    speakEgyptianText(outcome.message.spokenText || outcome.message.text);
  };

  const toggleVoiceInput = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      onShowToast?.('متصفحك الحالي لا يدعم الإدخال الصوتي المباشر — يمكنك الكتابة وسأنطق الرد بالمصري.', 'info');
      return;
    }
    if (isListening) {
      stopListening();
      return;
    }
    try {
      stopSpeaking();
      const recognition = new SpeechRec();
      recognitionRef.current = recognition;
      recognition.lang = 'ar-EG';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
      };
      recognition.onerror = () => {
        recognitionRef.current = null;
        setIsListening(false);
      };
      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (typeof transcript === 'string' && transcript.trim()) {
          handleSend(transcript);
        }
      };
      recognition.start();
    } catch {
      stopListening();
    }
  };

  const handleClearConversation = () => {
    if (!confirmClearArmed) {
      setConfirmClearArmed(true);
      return;
    }
    stopSpeaking();
    stopListening();
    clearAssistantMemoryStorage();
    setMessages([{ ...WELCOME_ASSISTANT_MESSAGE, createdAt: new Date().toISOString() }]);
    setContextMemory({ ...DEFAULT_CONTEXT_MEMORY });
    setConfirmClearArmed(false);
    onShowToast?.('تم مسح المحادثة وبدء جلسة جديدة نظيفة.', 'info');
  };

  const quickChips = activeMemoryBanner ? activeMemoryBanner.followUps : DEFAULT_QUICK_PROMPTS;
  const rememberedCount = Math.max(0, messages.length - 1);

  return (
    <>
      {/* Liquid Glass Floating Trigger Button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            key="assistant-trigger"
            type="button"
            initial={{ opacity: 0, scale: 0.88, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: 10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setIsOpen(true)}
            aria-label="المساعد الذكي لشها ون"
            title="المساعد الذكي لشها ون"
            className="fixed bottom-24 right-4 md:bottom-6 md:right-6 z-30 h-12 px-4 rounded-full bg-gradient-to-tr from-[#062823]/95 via-emerald-700/92 to-teal-600/92 backdrop-blur-xl text-white shadow-[0_14px_34px_rgba(6,78,59,0.38),inset_0_1px_1px_rgba(255,255,255,0.45)] border border-amber-300/35 flex items-center gap-2 transition-transform hover:scale-[1.03] active:scale-95 cursor-pointer"
          >
            <span className="relative flex items-center justify-center">
              <Bot className="w-5 h-5 text-amber-300" />
              {rememberedCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-emerald-900" />
              )}
            </span>
            <span className="hidden sm:inline text-xs font-black">مساعد شها الذكي</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Liquid Glass Assistant Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="assistant-drawer"
            role="dialog"
            aria-modal="false"
            aria-label="مساعد شها ون الذكي"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-24 right-3 left-3 sm:left-auto sm:right-6 sm:w-[410px] md:bottom-6 z-50 liquid-glass-panel rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[80dvh] border border-emerald-500/25"
            dir="rtl"
          >
            {/* Header */}
            <div className="p-3.5 bg-gradient-to-l from-[#062823] via-[#0c4a3e] to-emerald-800 text-white flex items-center justify-between gap-2 border-b border-white/15 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-white/15 border border-amber-300/30 flex items-center justify-center shadow-inner shrink-0">
                  {isSpeaking ? (
                    <AudioLines className="w-4 h-4 text-amber-300 animate-pulse" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-amber-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-xs sm:text-sm font-black truncate">مساعد شها ون الذكي</h3>
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 text-[9px] font-black shrink-0">
                      نطق مصري
                    </span>
                  </div>
                  <p className="text-[10px] text-emerald-100/85 truncate">
                    {isSpeaking
                      ? 'بيتكلم دلوقتي باللهجة المصري...'
                      : 'ذاكرة محادثة مشفّرة • بيانات شها الموثقة'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (voiceEnabled) stopSpeaking();
                    setVoiceEnabled((v) => !v);
                  }}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                  title={voiceEnabled ? 'كتم النطق التلقائي' : 'تفعيل النطق المصري'}
                  aria-label={voiceEnabled ? 'كتم النطق التلقائي' : 'تفعيل النطق المصري'}
                >
                  {voiceEnabled ? (
                    <Volume2 className="w-4 h-4 text-amber-200" />
                  ) : (
                    <VolumeX className="w-4 h-4 opacity-70" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleClearConversation}
                  className={`px-2 py-1.5 rounded-xl text-[10px] font-black inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    confirmClearArmed
                      ? 'bg-rose-600 text-white'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                  title={confirmClearArmed ? 'اضغط للتأكيد ومسح الذاكرة' : 'مسح المحادثة وبدء جديد'}
                  aria-label="مسح المحادثة"
                >
                  {confirmClearArmed ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>تأكيد؟</span>
                    </>
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    stopListening();
                    setIsOpen(false);
                  }}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                  aria-label="إغلاق المساعد"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Egyptian Voice & Speed Control Bar */}
            {voiceEnabled && (
              <div className="px-3 py-2 bg-emerald-50/75 dark:bg-slate-900/80 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center gap-2 shrink-0">
                {voices.length > 0 && (
                  <div className="flex-1 min-w-0">
                    <CustomSelect
                      value={selectedVoiceUri}
                      onChange={setSelectedVoiceUri}
                      options={voices.map((v) => ({
                        value: v.voiceURI,
                        label: `${v.name.slice(0, 26)} (${v.lang})`
                      }))}
                      size="sm"
                    />
                  </div>
                )}
                <div className="flex items-center gap-1 shrink-0">
                  {(
                    [
                      { id: 'slow', label: 'هادئ' },
                      { id: 'normal', label: 'طبيعي' },
                      { id: 'fast', label: 'سريع' }
                    ] as const
                  ).map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setSpeechRate(sp.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition-colors ${
                        speechRate === sp.id
                          ? 'bg-emerald-700 text-white'
                          : 'bg-white/85 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Active Conversational Memory Strip */}
            {activeMemoryBanner && (
              <div className="px-3 py-1.5 bg-amber-50/85 dark:bg-amber-950/35 border-b border-amber-200/70 dark:border-amber-800/50 flex items-center justify-between gap-2 text-[11px] shrink-0">
                <div className="flex items-center gap-1.5 min-w-0 text-amber-900 dark:text-amber-200 font-bold">
                  <Brain className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="truncate">متذكر سياقنا: {activeMemoryBanner.label}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setContextMemory((prev) => ({
                      ...prev,
                      lastTopicType: null,
                      lastListingId: undefined,
                      lastTrainId: undefined,
                      lastHospitalName: undefined,
                      candidateListingIds: undefined
                    }))
                  }
                  className="text-[10px] font-black text-amber-700 dark:text-amber-300 hover:underline shrink-0 cursor-pointer"
                >
                  موضوع جديد
                </button>
              </div>
            )}

            {/* Contextual / Quick Suggestion Chips */}
            <div className="px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-100/80 dark:border-slate-800/60 shrink-0">
              {quickChips.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="px-2.5 py-1 rounded-full bg-emerald-50/90 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200 border border-emerald-200/70 dark:border-emerald-800/50 text-[10px] font-black whitespace-nowrap cursor-pointer active:scale-95 transition-all"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                  className={`flex flex-col ${m.sender === 'user' ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      m.sender === 'user'
                        ? 'bg-gradient-to-l from-emerald-700 to-teal-700 text-white font-bold rounded-br-md shadow-xs'
                        : 'bg-white/95 dark:bg-slate-800/95 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/70 rounded-bl-md shadow-2xs'
                    }`}
                  >
                    {m.text}
                    {m.sender === 'assistant' && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                        {m.primaryAction && (
                          <button
                            type="button"
                            onClick={() => executeActionDescriptor(m.primaryAction!)}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-black inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
                          >
                            {m.primaryAction.kind === 'tel' && <PhoneCall className="w-3 h-3" />}
                            {m.primaryAction.kind === 'whatsapp' && <MessageCircle className="w-3 h-3" />}
                            {m.primaryAction.kind === 'favorite' && <Heart className="w-3 h-3" />}
                            {m.primaryAction.kind === 'train_reminder' && <Bell className="w-3 h-3" />}
                            <span>{m.primaryAction.label}</span>
                            {m.primaryAction.kind === 'navigate' && <span>←</span>}
                          </button>
                        )}
                        {m.secondaryAction && (
                          <button
                            type="button"
                            onClick={() => executeActionDescriptor(m.secondaryAction!)}
                            className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
                          >
                            {m.secondaryAction.kind === 'tel' && <PhoneCall className="w-3 h-3" />}
                            {m.secondaryAction.kind === 'whatsapp' && <MessageCircle className="w-3 h-3" />}
                            {m.secondaryAction.kind === 'train_reminder' && <Bell className="w-3 h-3" />}
                            <span>{m.secondaryAction.label}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => speakEgyptianText(m.spokenText || m.text, true)}
                          className="mr-auto p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-700/60 cursor-pointer transition-colors"
                          title="استمع باللهجة المصري"
                          aria-label="استمع للرد باللهجة المصري"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
              <div ref={endRef} />
            </div>

            {/* Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="p-2.5 border-t border-slate-200/70 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl flex items-center gap-1.5 shrink-0"
            >
              <button
                type="button"
                onClick={toggleVoiceInput}
                className={`p-2.5 rounded-xl cursor-pointer transition-all ${
                  isListening
                    ? 'bg-rose-600 text-white ring-4 ring-rose-500/25 animate-pulse'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600'
                }`}
                title={isListening ? 'إيقاف الاستماع' : 'تحدث بالصوت بالمصري'}
                aria-label={isListening ? 'إيقاف الاستماع' : 'تحدث بالصوت بالمصري'}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
              <input
                type="text"
                maxLength={MAX_ASSISTANT_INPUT_CHARS}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={isListening ? 'باسمعك دلوقتي.. اتكلم بالمصري' : 'اسألني بالمصري.. (وبفتكر آخر كلامنا)'}
                className="flex-1 px-3 py-2 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                className="p-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 text-white cursor-pointer active:scale-95 transition-all"
                aria-label="إرسال"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
