import React, { useState, useMemo } from 'react';
import { MessageSquarePlus, ThumbsUp, Send, HelpCircle, MessageCircle, X } from 'lucide-react';
import { useCommunityHub, VillageQuestion } from '../../context/CommunityHubContext';
import { useDirectory } from '../../context/DirectoryContext';

interface AskVillageSectionProps {
  compact?: boolean;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const TOPICS: { id: VillageQuestion['topic'] | 'all'; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'services', label: 'خدمات وصنايعية' },
  { id: 'health', label: 'صحة وأطباء' },
  { id: 'education', label: 'تعليم ودروس' },
  { id: 'transport', label: 'مواصلات ومشاوير' },
  { id: 'general', label: 'استفسارات عامة' }
];

export const AskVillageSection: React.FC<AskVillageSectionProps> = ({
  compact = false,
  onShowToast
}) => {
  const { questions, addQuestion, addAnswer, upvoteAnswer } = useCommunityHub();
  const { currentUser, isAdmin } = useDirectory();

  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [showAskForm, setShowAskForm] = useState(false);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [topic, setTopic] = useState<VillageQuestion['topic']>('general');
  const [authorName, setAuthorName] = useState(currentUser?.displayName || '');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const visibleQuestions = useMemo(() => {
    const filtered = questions.filter(
      q => q.status !== 'hidden' && (selectedTopic === 'all' || q.topic === selectedTopic)
    );
    return compact ? filtered.slice(0, 3) : filtered;
  }, [questions, selectedTopic, compact]);

  const handleSubmitQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addQuestion({
      title: title.trim(),
      details: details.trim(),
      topic,
      authorName: authorName.trim() || currentUser?.displayName || 'أحد أهالي شها',
      authorId: currentUser?.uid
    });
    setTitle('');
    setDetails('');
    setShowAskForm(false);
    onShowToast?.('تم نشر سؤالك في «اسأل القرية» بنجاح!', 'success');
  };

  const handleSubmitAnswer = (qId: string) => {
    const body = (replyDrafts[qId] || '').trim();
    if (!body) return;
    addAnswer(qId, {
      authorName: currentUser?.displayName || (isAdmin ? 'إدارة شها ون' : 'أحد أهالي شها'),
      authorId: currentUser?.uid,
      body,
      isOfficial: isAdmin
    });
    setReplyDrafts(prev => ({ ...prev, [qId]: '' }));
    onShowToast?.('تمت إضافة إجابتك بنجاح، جزاك الله خيراً!', 'success');
  };

  return (
    <section className="card-luxe p-4 sm:p-6 space-y-4" aria-label="اسأل القرية">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 border border-amber-200/70 dark:border-amber-800/50">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              اسأل القرية
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              مساحة مجتمعية لتبادل الاستفسارات والخبرات بين أهالي شها بإشراف إداري
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAskForm(prev => !prev)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black shadow-sm transition-colors cursor-pointer"
        >
          {showAskForm ? <X className="w-4 h-4" /> : <MessageSquarePlus className="w-4 h-4" />}
          <span>{showAskForm ? 'إغلاق' : 'اطرح سؤالاً'}</span>
        </button>
      </div>

      {/* Topic Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
        {TOPICS.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSelectedTopic(t.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer ${
              selectedTopic === t.id
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Ask Form */}
      {showAskForm && (
        <form
          onSubmit={handleSubmitQuestion}
          className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="اكتب سؤالك باختصار (مثلاً: أفضل فني تكييف في شها؟)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold focus:outline-none focus:border-emerald-500"
            />
            <select
              value={topic}
              onChange={e => setTopic(e.target.value as VillageQuestion['topic'])}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold focus:outline-none focus:border-emerald-500"
            >
              {TOPICS.filter(t => t.id !== 'all').map(t => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>
          <textarea
            rows={2}
            value={details}
            onChange={e => setDetails(e.target.value)}
            placeholder="تفاصيل إضافية (اختياري)..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:border-emerald-500"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={authorName}
              onChange={e => setAuthorName(e.target.value)}
              placeholder="اسمك (اختياري)"
              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold w-48"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
            >
              نشر السؤال الآن
            </button>
          </div>
        </form>
      )}

      {/* Questions List or Empty State */}
      {visibleQuestions.length > 0 ? (
        <div className="space-y-3">
          {visibleQuestions.map(q => (
            <div
              key={q.id}
              className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      {TOPICS.find(t => t.id === q.topic)?.label || 'عام'}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      بواسطة {q.authorName}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    {q.title}
                  </h3>
                  {q.details && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {q.details}
                    </p>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 shrink-0">
                  <MessageCircle className="w-3.5 h-3.5" />
                  {q.answers.length}
                </span>
              </div>

              {/* Answers */}
              {q.answers.length > 0 && (
                <div className="space-y-2 pr-3 border-r-2 border-emerald-500/40">
                  {q.answers.map(ans => (
                    <div
                      key={ans.id}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-700/70 flex items-start justify-between gap-2"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-black text-slate-800 dark:text-slate-200">
                            {ans.authorName}
                          </span>
                          {ans.isOfficial && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                              رد رسمي
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {ans.body}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => upvoteAnswer(q.id, ans.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950 text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0 cursor-pointer"
                        title="إجابة مفيدة"
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>{ans.upvotes}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Reply Input */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyDrafts[q.id] || ''}
                  onChange={e => setReplyDrafts(prev => ({ ...prev, [q.id]: e.target.value }))}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSubmitAnswer(q.id);
                    }
                  }}
                  placeholder="أضف إجابة أو تجربة مفيدة لأهل شها..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => handleSubmitAnswer(q.id)}
                  className="p-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer shrink-0"
                  title="إرسال الإجابة"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-6 text-center space-y-2">
          <p className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
            لا توجد أسئلة مطروحة في هذا التصنيف حتى الآن
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            كن أول من يطرح سؤالاً أو استفساراً ليشاركك أهالي شها خبرتهم.
          </p>
        </div>
      )}
    </section>
  );
};
