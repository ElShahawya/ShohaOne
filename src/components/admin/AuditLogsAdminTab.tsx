import React, { useMemo, useState } from 'react';
import {
  History,
  RefreshCw,
  Search,
  Download,
  ShieldAlert,
  KeyRound,
  FolderTree,
  Settings,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Users
} from 'lucide-react';
import { AuditRecord } from '../../types';

interface AuditLogsAdminTabProps {
  auditLogs: AuditRecord[];
  onRefresh: () => void;
  onSuccessToast?: (msg: string) => void;
}

type AuditCategory = 'all' | 'access' | 'security' | 'content' | 'system';

function classifyAuditAction(action: string): Exclude<AuditCategory, 'all'> {
  const upper = (action || '').toUpperCase();
  if (
    upper.includes('ACCESS_') ||
    upper.includes('GRANT') ||
    upper.includes('UNAUTHORIZED_') ||
    upper.includes('WORKSPACE')
  ) {
    return 'access';
  }
  if (
    upper.includes('BAN') ||
    upper.includes('LOGIN') ||
    upper.includes('PASSWORD') ||
    upper.includes('SECURITY') ||
    upper.includes('ADMIN') ||
    upper.includes('REVOKE')
  ) {
    return 'security';
  }
  if (
    upper.includes('LISTING') ||
    upper.includes('CATEGORY') ||
    upper.includes('AD') ||
    upper.includes('NEWS') ||
    upper.includes('CLAIM') ||
    upper.includes('REVIEW') ||
    upper.includes('SADAQAH') ||
    upper.includes('TRAIN') ||
    upper.includes('REQUEST')
  ) {
    return 'content';
  }
  return 'system';
}

function getActionBadgeStyle(action: string): {
  badgeClass: string;
  Icon: React.FC<{ className?: string }>;
} {
  const upper = (action || '').toUpperCase();
  if (upper.includes('UNAUTHORIZED') || upper.includes('BLOCKED') || upper.includes('BAN') || upper.includes('REJECT')) {
    return {
      badgeClass:
        'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      Icon: XCircle
    };
  }
  if (upper.includes('REVOKE') || upper.includes('DELETE') || upper.includes('PASSWORD')) {
    return {
      badgeClass:
        'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      Icon: AlertTriangle
    };
  }
  if (upper.includes('APPROV') || upper.includes('GRANT') || upper.includes('CREATE') || upper.includes('VERIFY')) {
    return {
      badgeClass:
        'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      Icon: CheckCircle2
    };
  }
  return {
    badgeClass:
      'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800',
    Icon: History
  };
}

function csvEscape(value: string): string {
  const safe = String(value ?? '').replace(/"/g, '""');
  return `"${safe}"`;
}

export const AuditLogsAdminTab: React.FC<AuditLogsAdminTabProps> = ({
  auditLogs,
  onRefresh,
  onSuccessToast
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<AuditCategory>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const stats = useMemo(() => {
    let accessCount = 0;
    let securityCount = 0;
    let contentCount = 0;
    let systemCount = 0;
    const actors = new Set<string>();

    for (const log of auditLogs) {
      if (log.adminUser) actors.add(log.adminUser);
      const cat = classifyAuditAction(log.action);
      if (cat === 'access') accessCount += 1;
      else if (cat === 'security') securityCount += 1;
      else if (cat === 'content') contentCount += 1;
      else systemCount += 1;
    }

    return {
      total: auditLogs.length,
      accessCount,
      securityCount,
      contentCount,
      systemCount,
      uniqueActors: actors.size,
      latestTimestamp: auditLogs[0]?.timestamp || null
    };
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (category !== 'all' && classifyAuditAction(log.action) !== category) {
        return false;
      }
      if (!q) return true;
      return (
        (log.action || '').toLowerCase().includes(q) ||
        (log.adminUser || '').toLowerCase().includes(q) ||
        (log.target || '').toLowerCase().includes(q) ||
        (log.details || '').toLowerCase().includes(q)
      );
    });
  }, [auditLogs, category, searchQuery]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    onRefresh();
    window.setTimeout(() => setIsRefreshing(false), 450);
  };

  const handleExportCsv = () => {
    if (filteredLogs.length === 0) return;
    const header = ['المعرف', 'الإجراء', 'التصنيف', 'المستخدم / المشرف', 'الهدف', 'التفاصيل', 'التوقيت'];
    const rows = filteredLogs.map((log) => [
      csvEscape(log.id),
      csvEscape(log.action),
      csvEscape(classifyAuditAction(log.action)),
      csvEscape(log.adminUser),
      csvEscape(log.target || ''),
      csvEscape(log.details || ''),
      csvEscape(log.timestamp)
    ]);
    // UTF-8 BOM ensures Arabic text opens cleanly in Microsoft Excel
    const csvContent = '\uFEFF' + [header.map(csvEscape).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `shaha-one-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onSuccessToast?.(`تم تصدير ${filteredLogs.length} سجل عمليات بنجاح بصيغة CSV.`);
  };

  return (
    <div className="space-y-4">
      {/* Executive Security & Audit KPI Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-slate-900 via-emerald-950 to-slate-950 text-white p-5 sm:p-6 shadow-lg border border-emerald-500/20 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-display text-base sm:text-lg font-black flex items-center gap-2">
              <History className="w-5 h-5 text-amber-300" />
              <span>سجل العمليات والمراقبة الأمنية (Audit Intelligence)</span>
            </h3>
            <p className="text-xs text-emerald-100/80">
              سجل غير قابل للتعديل أو الحذف من الواجهة لتوثيق كل قرار إداري أو صلاحية أو محاولة وصول محظورة.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير CSV</span>
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all"
              title="تحديث السجل"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-right">
          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 p-3">
            <div className="text-[11px] text-emerald-100/80 font-bold">إجمالي السجلات</div>
            <div className="text-xl font-black text-white tabular-nums mt-0.5">{stats.total}</div>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 p-3">
            <div className="text-[11px] text-amber-200 font-bold">أحداث الصلاحيات</div>
            <div className="text-xl font-black text-amber-300 tabular-nums mt-0.5">{stats.accessCount}</div>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 p-3">
            <div className="text-[11px] text-rose-200 font-bold">أحداث الأمان والحظر</div>
            <div className="text-xl font-black text-rose-300 tabular-nums mt-0.5">{stats.securityCount}</div>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 p-3">
            <div className="text-[11px] text-emerald-100/80 font-bold inline-flex items-center gap-1">
              <Users className="w-3 h-3" />
              <span>المشرفون المسجلون</span>
            </div>
            <div className="text-xl font-black text-emerald-300 tabular-nums mt-0.5">{stats.uniqueActors}</div>
          </div>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `الكل (${stats.total})`, Icon: History },
                { id: 'access', label: `الصلاحيات (${stats.accessCount})`, Icon: KeyRound },
                { id: 'security', label: `الأمان والحظر (${stats.securityCount})`, Icon: ShieldAlert },
                { id: 'content', label: `الدليل والمحتوى (${stats.contentCount})`, Icon: FolderTree },
                { id: 'system', label: `النظام (${stats.systemCount})`, Icon: Settings }
              ] as const
            ).map((tab) => {
              const Icon = tab.Icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`px-3 py-2 rounded-2xl text-xs font-black inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    category === tab.id
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالإجراء، المشرف، الهدف، أو التفاصيل..."
              className="w-full pl-3.5 pr-9 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-emerald-500"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Filtered Logs List */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        {filteredLogs.length > 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {filteredLogs.map((log) => {
              const { badgeClass, Icon } = getActionBadgeStyle(log.action);
              return (
                <div
                  key={log.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black border ${badgeClass}`}
                      >
                        <Icon className="w-3 h-3 shrink-0" />
                        <span>{log.action}</span>
                      </span>
                      {log.target && (
                        <span className="text-slate-800 dark:text-slate-200 font-bold truncate">
                          • {log.target}
                        </span>
                      )}
                    </div>
                    {log.details && (
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{log.details}</p>
                    )}
                  </div>
                  <div className="sm:text-left shrink-0 text-[11px] text-slate-400 flex sm:flex-col items-center sm:items-end justify-between gap-1">
                    <span className="tabular-nums">{new Date(log.timestamp).toLocaleString('ar-EG')}</span>
                    <span className="text-slate-700 dark:text-slate-300 font-bold" dir="ltr">
                      {log.adminUser}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-10 text-center space-y-1.5">
            <History className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-black text-slate-700 dark:text-slate-200">
              {auditLogs.length === 0 ? 'لا توجد سجلات عمليات بعد' : 'لا توجد سجلات مطابقة للبحث أو التصنيف المحدد'}
            </p>
            <p className="text-xs text-slate-400">
              تُحفظ هنا جميع التعديلات الإدارية وموافقات الصلاحيات وتنبيهات الأمان تلقائياً.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
