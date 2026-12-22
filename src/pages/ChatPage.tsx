import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, Send, ShieldCheck, CheckCheck, Plus, User } from 'lucide-react';
import { useDirectory } from '../context/DirectoryContext';
import { readCache, scheduleCacheWrite } from '../utils/storage';
import { fetchUserChatThreads, sendCloudChatMessage } from '../lib/communityCloudSync';
import { NativeTopBar } from '../components/common/NativeTopBar';
import { goBack } from '../utils/navigation';

interface DirectMsg {
  id: string;
  sender: 'me' | 'partner';
  text: string;
  createdAt: string;
  isRead: boolean;
}

interface ChatThread {
  id: string;
  partnerName: string;
  partnerType: 'admin' | 'provider';
  messages: DirectMsg[];
  updatedAt: string;
}

interface ChatPageProps {
  initialPartnerId?: string;
  initialPartnerName?: string;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const DEFAULT_THREADS: ChatThread[] = [
  {
    id: 'admin_support',
    partnerName: 'إدارة منصة شها ون (دعم وشكاوى خاصة)',
    partnerType: 'admin',
    updatedAt: new Date().toISOString(),
    messages: [
      {
        id: 'm_welcome',
        sender: 'partner',
        text: 'مرحباً بك في المحادثة الخاصة مع إدارة شها ون. رسائلك هنا سرية تماماً ولا يطلع عليها إلا المسؤولون المصرح لهم.',
        createdAt: new Date().toISOString(),
        isRead: true
      }
    ]
  }
];

export const ChatPage: React.FC<ChatPageProps> = ({
  initialPartnerId,
  initialPartnerName,
  onShowToast
}) => {
  const { currentUser, listings, sendAdminMessage } = useDirectory();
  const [threads, setThreads] = useState<ChatThread[]>(() =>
    readCache<ChatThread[]>('shaha_chat_threads_v1', DEFAULT_THREADS)
  );
  const [activeThreadId, setActiveThreadId] = useState<string>(initialPartnerId || 'admin_support');
  const [draft, setDraft] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [newPartnerName, setNewPartnerName] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  // Auto-open partner thread if navigated from a provider page
  useEffect(() => {
    if (!initialPartnerId || !initialPartnerName) return;
    setThreads(prev => {
      if (prev.some(t => t.id === initialPartnerId)) return prev;
      const created: ChatThread = {
        id: initialPartnerId,
        partnerName: initialPartnerName,
        partnerType: 'provider',
        updatedAt: new Date().toISOString(),
        messages: []
      };
      const next = [created, ...prev];
      scheduleCacheWrite('shaha_chat_threads_v1', next);
      return next;
    });
    setActiveThreadId(initialPartnerId);
  }, [initialPartnerId, initialPartnerName]);

  // Hydrate private chat threads from Firestore for signed-in users
  useEffect(() => {
    if (!currentUser?.uid) return;
    let cancelled = false;
    fetchUserChatThreads().then(remote => {
      if (cancelled || !remote || remote.length === 0) return;
      setThreads(prev => {
        const map = new Map<string, ChatThread>();
        prev.forEach(t => map.set(t.id, t));
        remote.forEach(rt => {
          map.set(rt.id, {
            id: rt.id,
            partnerName: rt.partnerName,
            partnerType: rt.partnerType,
            updatedAt: rt.updatedAt,
            messages: rt.messages.map(m => ({
              id: m.id,
              sender: m.senderId === currentUser.uid ? 'me' : 'partner',
              text: m.text,
              createdAt: m.createdAt,
              isRead: m.isRead
            }))
          });
        });
        const next = Array.from(map.values());
        scheduleCacheWrite('shaha_chat_threads_v1', next);
        return next;
      });
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUser?.uid]);

  const activeThread = threads.find(t => t.id === activeThreadId) || threads[0];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, activeThreadId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !activeThread) return;

    const msg: DirectMsg = {
      id: `msg_${Date.now()}`,
      sender: 'me',
      text,
      createdAt: new Date().toISOString(),
      isRead: true
    };

    setThreads(prev => {
      const next = prev.map(t =>
        t.id === activeThread.id
          ? { ...t, messages: [...t.messages, msg], updatedAt: msg.createdAt }
          : t
      );
      scheduleCacheWrite('shaha_chat_threads_v1', next);
      return next;
    });
    setDraft('');

    // Sync private chat message to Firestore when signed in
    if (currentUser?.uid) {
      void sendCloudChatMessage({
        threadId: activeThread.id,
        partnerName: activeThread.partnerName,
        partnerType: activeThread.partnerType,
        messageId: msg.id,
        text,
        senderName: currentUser.displayName || 'مستخدم شها ون'
      });
    }

    // Forward admin support messages directly to the real admin inbox
    if (activeThread.partnerType === 'admin') {
      await sendAdminMessage({
        senderName: currentUser?.displayName || 'مستخدم شها ون',
        senderPhone: currentUser?.email || 'محادثة داخلية',
        topic: 'inquiry',
        subject: 'رسالة من المحادثات الخاصة',
        message: text
      }).catch(() => {});
      onShowToast?.('تم إرسال رسالتك بسرية إلى إدارة شها ون.', 'success');
    }
  };

  const handleCreateThread = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartnerName.trim()) return;
    const id = `prov_${Date.now()}`;
    const created: ChatThread = {
      id,
      partnerName: newPartnerName.trim(),
      partnerType: 'provider',
      updatedAt: new Date().toISOString(),
      messages: []
    };
    setThreads(prev => {
      const next = [created, ...prev];
      scheduleCacheWrite('shaha_chat_threads_v1', next);
      return next;
    });
    setActiveThreadId(id);
    setNewPartnerName('');
    setShowNewChat(false);
  };

  return (
    <div className="space-y-4 pb-6">
      <NativeTopBar
        title="المحادثات الخاصة"
        subtitle="تواصل مباشر وآمن مع مقدمي الخدمات والإدارة"
        onBack={() => goBack()}
      />

      <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-200">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>جميع المحادثات خاصة بين طرفي المحادثة فقط ولا تظهر للعامة.</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-[60vh]">
        {/* Threads Sidebar */}
        <div className="card-luxe p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-black">المحادثات ({threads.length})</h2>
            <button
              type="button"
              onClick={() => setShowNewChat(v => !v)}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> محادثة جديدة
            </button>
          </div>

          {showNewChat && (
            <form onSubmit={handleCreateThread} className="space-y-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70">
              <input
                required
                list="chat-providers-list"
                value={newPartnerName}
                onChange={e => setNewPartnerName(e.target.value)}
                placeholder="اسم مقدم الخدمة أو المحل..."
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
              />
              <datalist id="chat-providers-list">
                {listings.filter(l => l.status === 'active').map(l => <option key={l.id} value={l.name} />)}
              </datalist>
              <button type="submit" className="w-full py-2 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer">
                بدء المحادثة
              </button>
            </form>
          )}

          <div className="space-y-1.5">
            {threads.map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveThreadId(t.id)}
                className={`w-full p-3 rounded-2xl text-right flex items-center gap-2.5 transition-all cursor-pointer ${
                  activeThread?.id === t.id
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800'
                    : 'bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                }`}
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-700/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  {t.partnerType === 'admin' ? <ShieldCheck className="w-4 h-4" /> : <User className="w-4 h-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-slate-900 dark:text-white truncate">{t.partnerName}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {t.messages[t.messages.length - 1]?.text || 'ابدأ المحادثة الآن...'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Active Conversation Panel */}
        <div className="lg:col-span-2 card-luxe flex flex-col overflow-hidden min-h-[420px]">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2.5 bg-slate-50/70 dark:bg-slate-900/50">
            <MessageCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="min-w-0">
              <h3 className="font-display text-sm font-black truncate">{activeThread?.partnerName}</h3>
              <p className="text-[11px] text-slate-500">
                {activeThread?.partnerType === 'admin' ? 'قناة تواصل مباشرة وسرية مع الإدارة' : 'محادثة خاصة مع مقدم الخدمة'}
              </p>
            </div>
          </div>

          <div className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-[52vh]">
            {activeThread && activeThread.messages.length > 0 ? (
              activeThread.messages.map(m => (
                <div key={m.id} className={`flex flex-col ${m.sender === 'me' ? 'items-start' : 'items-end'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                      m.sender === 'me'
                        ? 'bg-emerald-700 text-white font-semibold'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium'
                    }`}
                  >
                    {m.text}
                  </div>
                  <span className="mt-1 text-[10px] text-slate-400 inline-flex items-center gap-1">
                    {new Date(m.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                    {m.sender === 'me' && <CheckCheck className="w-3 h-3 text-emerald-600" />}
                  </span>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-xs text-slate-500">
                اكتب رسالتك الأولى أدناه لبدء المحادثة.
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={handleSend} className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={e => setDraft(e.target.value)}
              placeholder="اكتب رسالتك هنا..."
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>إرسال</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
