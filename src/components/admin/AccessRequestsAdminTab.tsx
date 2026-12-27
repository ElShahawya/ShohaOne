import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Ban,
  Search,
  Phone,
  Mail,
  Briefcase,
  UserCheck,
  AlertTriangle
} from 'lucide-react';
import {
  RESTRICTED_FEATURES,
  reviewAccessRequestAdmin,
  watchAllAccessRequestsAdmin,
  type AccessRequest,
  type AccessRequestStatus
} from '../../utils/accessControl';
import { useDirectory } from '../../context/DirectoryContext';

interface AccessRequestsAdminTabProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const STATUS_META: Record<
  AccessRequestStatus,
  { label: string; badgeClass: string; icon: React.FC<{ className?: string }> }
> = {
  pending: {
    label: 'قيد المراجعة',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    icon: Clock
  },
  approved: {
    label: 'مفعّلة ومعتمدة',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    icon: CheckCircle2
  },
  rejected: {
    label: 'مرفوضة',
    badgeClass:
      'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    icon: XCircle
  },
  revoked: {
    label: 'تم إلغاء الصلاحية',
    badgeClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    icon: Ban
  }
};

export const AccessRequestsAdminTab: React.FC<AccessRequestsAdminTabProps> = ({ onShowToast }) => {
  const { currentUser, adminSession } = useDirectory();
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [filterStatus, setFilterStatus] = useState<'all' | AccessRequestStatus>('pending');
  const [searchTerm, setSearchTerm] = useState('');
  const [noteByReqId, setNoteByReqId] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    return watchAllAccessRequestsAdmin(setRequests);
  }, []);

  const counts = useMemo(() => {
    const out = { all: requests.length, pending: 0, approved: 0, rejected: 0, revoked: 0 };
    for (const r of requests) {
      if (r.status in out) out[r.status] += 1;
    }
    return out;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return requests.filter((r) => {
      if (filterStatus !== 'all' && r.status !== filterStatus) return false;
      if (!q) return true;
      const featureTitle = RESTRICTED_FEATURES[r.featureKey]?.titleAr || r.featureKey;
      return (
        r.userName.toLowerCase().includes(q) ||
        r.userEmail.toLowerCase().includes(q) ||
        r.businessOrActivity.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        featureTitle.toLowerCase().includes(q)
      );
    });
  }, [requests, filterStatus, searchTerm]);

  const handleDecision = async (req: AccessRequest, decision: 'approve' | 'reject' | 'revoke') => {
    setBusyId(req.id);
    try {
      const adminLabel =
        adminSession?.email || currentUser?.email || adminSession?.name || 'Admin';
      const note = (noteByReqId[req.id] || '').trim();
      const res = await reviewAccessRequestAdmin({
        request: req,
        decision,
        adminUser: adminLabel,
        reviewNote: note
      });
      if (res.success) {
        const msgMap = {
          approve: `تمت الموافقة ومنح صلاحية «${RESTRICTED_FEATURES[req.featureKey]?.shortTitleAr || req.featureKey}» للمستخدم وتسجيل العملية في Audit Logs.`,
          reject: 'تم رفض طلب الصلاحية وتوثيق القرار في سجل العمليات.',
          revoke: 'تم إلغاء الصلاحية فوراً ومنع الوصول من الخادم وقاعدة البيانات وتوثيق القرار.'
        };
        onShowToast?.(msgMap[decision], decision === 'approve' ? 'success' : 'info');
      } else {
        onShowToast?.(res.error || 'تعذر تنفيذ قرار المراجعة.', 'error');
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="rounded-3xl bg-gradient-to-l from-emerald-950 via-teal-900 to-slate-900 text-white p-5 sm:p-6 shadow-lg border border-emerald-500/20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 text-[11px] font-black">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>تحكم كامل ومُؤمَّن من الخادم وقاعدة البيانات</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-black">
              إدارة صلاحيات وطلبات الوصول الخاصة
            </h2>
            <p className="text-xs text-emerald-100/80 max-w-2xl leading-relaxed">
              لا تظهر مساحات العمل أو بوابة مقدمي الخدمات أو صلاحيات النشر لأي مستخدم تلقائياً إلا بعد موافقتك هنا. كل موافقة أو رفض أو إلغاء تُسجَّل تلقائياً في سجل العمليات (Audit Logs).
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
              <div className="text-lg font-black text-amber-300 tabular-nums">{counts.pending}</div>
              <div className="text-[10px] font-bold text-white/80">قيد المراجعة</div>
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
              <div className="text-lg font-black text-emerald-300 tabular-nums">{counts.approved}</div>
              <div className="text-[10px] font-bold text-white/80">مفعّلة</div>
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
              <div className="text-lg font-black text-rose-300 tabular-nums">{counts.rejected}</div>
              <div className="text-[10px] font-bold text-white/80">مرفوضة</div>
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
              <div className="text-lg font-black text-slate-300 tabular-nums">{counts.revoked}</div>
              <div className="text-[10px] font-bold text-white/80">ملغاة</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'pending', label: `قيد المراجعة (${counts.pending})` },
                { id: 'approved', label: `المفعّلة (${counts.approved})` },
                { id: 'rejected', label: `المرفوضة (${counts.rejected})` },
                { id: 'revoked', label: `الملغاة (${counts.revoked})` },
                { id: 'all', label: `الكل (${counts.all})` }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`px-3.5 py-2 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                  filterStatus === tab.id
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث بالاسم، البريد، الهاتف، أو النشاط..."
              className="w-full pl-3.5 pr-9 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-emerald-500"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Requests List */}
      {filteredRequests.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <UserCheck className="w-10 h-10 text-emerald-500/60 mx-auto" />
          <p className="text-sm font-black text-slate-900 dark:text-white">
            لا توجد طلبات صلاحيات في هذا التصنيف حالياً
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            عندما يطلب أي مستخدم صلاحية مساحة عمل أو بوابة مقدم خدمات ستظهر هنا للمراجعة والاعتماد الفوري.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredRequests.map((req) => {
            const featureMeta = RESTRICTED_FEATURES[req.featureKey];
            const statusMeta = STATUS_META[req.status] || STATUS_META.pending;
            const StatusIcon = statusMeta.icon;
            const isBusy = busyId === req.id;

            return (
              <article
                key={req.id}
                className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white">
                        {req.userName}
                      </h3>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <Briefcase className="w-3 h-3" />
                        <span>{featureMeta?.shortTitleAr || req.featureKey}</span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black border ${statusMeta.badgeClass}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        <span>{statusMeta.label}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        النشاط: {req.businessOrActivity}
                      </span>
                      {req.userEmail && (
                        <span className="inline-flex items-center gap-1" dir="ltr">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          {req.userEmail}
                        </span>
                      )}
                      {req.phone && (
                        <a
                          href={`tel:${req.phone}`}
                          className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold"
                          dir="ltr"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {req.phone}
                        </a>
                      )}
                    </div>
                  </div>

                  <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                    {new Date(req.createdAt).toLocaleString('ar-EG')}
                  </span>
                </div>

                <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 p-3 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  <span className="font-black text-slate-900 dark:text-white">سبب الطلب: </span>
                  {req.reason}
                </div>

                {req.reviewedBy && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    <span>
                      آخر مراجعة بواسطة <strong className="text-slate-700 dark:text-slate-200">{req.reviewedBy}</strong>
                      {req.reviewedAt ? ` في ${new Date(req.reviewedAt).toLocaleString('ar-EG')}` : ''}
                      {req.reviewNote ? ` — ملاحظة: ${req.reviewNote}` : ''}
                    </span>
                  </div>
                )}

                {/* Decision Controls */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    value={noteByReqId[req.id] ?? req.reviewNote ?? ''}
                    onChange={(e) =>
                      setNoteByReqId((prev) => ({ ...prev, [req.id]: e.target.value }))
                    }
                    placeholder="ملاحظة إدارية اختيارية (سبب القبول، الرفض، أو الإلغاء)..."
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-emerald-500"
                  />

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {req.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDecision(req, 'approve')}
                        className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{req.status === 'revoked' ? 'إعادة التفعيل' : 'موافقة ومنح'}</span>
                      </button>
                    )}

                    {req.status === 'pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDecision(req, 'reject')}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>رفض</span>
                      </button>
                    )}

                    {req.status === 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDecision(req, 'revoke')}
                        className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>إلغاء الصلاحية</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
