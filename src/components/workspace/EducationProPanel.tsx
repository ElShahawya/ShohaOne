import React, { useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Award,
  Coins,
  MessageCircle,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  QrCode
} from 'lucide-react';
import { useWorkspace, type AttendanceState } from '../../context/WorkspaceContext';
import { buildWhatsAppLink, computeStudentReportMetrics } from '../../utils/workspaceSpecialties';

interface EducationProPanelProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onOpenCheckInKiosk?: () => void;
}

type EduStudioMode = 'attendance' | 'exam' | 'tuition' | 'reports';

export const EducationProPanel: React.FC<EducationProPanelProps> = ({ onShowToast, onOpenCheckInKiosk }) => {
  const {
    workspace,
    activityConfig,
    recordBulkAttendance,
    recordBulkExamScores,
    generateMonthlyTuitionDues
  } = useWorkspace();

  const isCenter = workspace.activityType === 'edu_center';
  const learnerWord = activityConfig.entityLabels.client; // طالب or متدرب
  const learnersWord = activityConfig.entityLabels.clientsPlural;

  const [mode, setMode] = useState<EduStudioMode>('attendance');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Bulk Attendance state (clientId -> status)
  const [attendanceMap, setAttendanceMap] = useState<Record<string, AttendanceState>>({});

  // Bulk Exam state
  const [examTitle, setExamTitle] = useState('');
  const [examMax, setExamMax] = useState('50');
  const [examScores, setExamScores] = useState<Record<string, string>>({});

  // Monthly Tuition generator state
  const [monthLabel, setMonthLabel] = useState(() =>
    new Date().toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })
  );
  const [tuitionAmount, setTuitionAmount] = useState('');
  const [tuitionDueDate, setTuitionDueDate] = useState('');

  const groups = useMemo(() => {
    const set = new Set<string>();
    workspace.items.forEach(it => {
      if (it.name.trim()) set.add(it.name.trim());
    });
    workspace.clients.forEach(c => {
      if (c.groupOrTag?.trim()) set.add(c.groupOrTag.trim());
    });
    return Array.from(set);
  }, [workspace.items, workspace.clients]);

  const visibleStudents = useMemo(() => {
    if (selectedGroup === 'all') return workspace.clients;
    return workspace.clients.filter(c => (c.groupOrTag || '').trim() === selectedGroup);
  }, [workspace.clients, selectedGroup]);

  const getStudentStatus = (clientId: string): AttendanceState => attendanceMap[clientId] || 'present';

  const handleSaveBulkAttendance = () => {
    if (visibleStudents.length === 0) return;
    const count = recordBulkAttendance(
      date,
      selectedGroup === 'all' ? (isCenter ? 'جميع الدورات' : 'جميع المجموعات') : selectedGroup,
      visibleStudents.map(s => ({
        clientName: s.name,
        clientPhone: s.guardianPhone || s.phone,
        status: getStudentStatus(s.id)
      }))
    );
    onShowToast?.(`تم حفظ تحضير ${count} ${learnerWord} بنجاح لتاريخ ${date}.`, 'success');
  };

  const handleSaveBulkExams = () => {
    if (!examTitle.trim()) {
      onShowToast?.('اكتب عنوان الامتحان أو الاختبار أولاً.', 'error');
      return;
    }
    const entries = visibleStudents
      .filter(s => examScores[s.id] !== undefined && examScores[s.id].trim() !== '')
      .map(s => ({
        clientName: s.name,
        clientPhone: s.guardianPhone || s.phone,
        score: Number(examScores[s.id])
      }));
    if (entries.length === 0) {
      onShowToast?.('أدخل درجة واحدة على الأقل قبل الحفظ.', 'info');
      return;
    }
    const count = recordBulkExamScores(date, examTitle.trim(), Number(examMax) || 100, entries);
    setExamScores({});
    setExamTitle('');
    onShowToast?.(`تم رصد درجات الامتحان لـ ${count} ${learnerWord} بنجاح!`, 'success');
  };

  const handleGenerateTuition = () => {
    const amount = Number(tuitionAmount);
    if (!monthLabel.trim() || !amount || amount <= 0) {
      onShowToast?.('أدخل اسم الشهر وقيمة الاشتراك الشهري.', 'error');
      return;
    }
    const added = generateMonthlyTuitionDues(
      monthLabel.trim(),
      amount,
      selectedGroup === 'all' ? undefined : selectedGroup,
      tuitionDueDate || undefined
    );
    if (added === 0) {
      onShowToast?.('تم تسجيل مصروفات هذا الشهر مسبقاً لجميع المسجلين في هذا النطاق (بدون تكرار).', 'info');
    } else {
      onShowToast?.(`تم إنشاء مصروفات "${monthLabel}" لـ ${added} ${learnerWord} في تبويب المصروفات والأقساط.`, 'success');
    }
  };

  return (
    <div className="card-luxe p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-600" />
            <span>{isCenter ? 'غرفة إدارة الدورات والمتدربين السريعة' : 'أدوات المدرس الذكية للمجموعات والطلاب'}</span>
          </h3>
          <p className="text-[11px] text-slate-500">
            تحضير جماعي بضغطة واحدة، رصد امتحانات، توليد مصروفات الشهر، وتقارير أولياء الأمور عبر واتساب
          </p>
        </div>

        {onOpenCheckInKiosk && (
          <button
            type="button"
            onClick={onOpenCheckInKiosk}
            className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <QrCode className="w-4 h-4" />
            <span>بوابة حضور الكارنيه بالباسورد</span>
          </button>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(
          [
            { id: 'attendance', label: 'تحضير مجموعة سريع', icon: ClipboardCheck },
            { id: 'exam', label: 'رصد درجات امتحان', icon: Award },
            { id: 'tuition', label: 'توليد مصروفات الشهر', icon: Coins },
            { id: 'reports', label: 'تقارير أولياء الأمور', icon: MessageCircle }
          ] as const
        ).map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMode(tab.id)}
            className={`p-2.5 rounded-2xl text-xs font-black border inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mode === tab.id
                ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Group Filter Pills */}
      {groups.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
          <button
            type="button"
            onClick={() => setSelectedGroup('all')}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 cursor-pointer ${
              selectedGroup === 'all'
                ? 'bg-slate-900 dark:bg-emerald-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            الكل ({workspace.clients.length})
          </button>
          {groups.map(grp => (
            <button
              key={grp}
              type="button"
              onClick={() => setSelectedGroup(grp)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 cursor-pointer ${
                selectedGroup === grp
                  ? 'bg-slate-900 dark:bg-emerald-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {grp}
            </button>
          ))}
        </div>
      )}

      {visibleStudents.length === 0 ? (
        <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500">
          لا يوجد {learnersWord} في هذا النطاق بعد — أضف {learnerWord} جديداً من تبويب «{learnersWord}» للبدء.
        </div>
      ) : (
        <>
          {/* MODE 1: BULK ATTENDANCE */}
          {mode === 'attendance' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-500">تاريخ الحصة:</label>
                  <input
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      const allPresent: Record<string, AttendanceState> = {};
                      visibleStudents.forEach(s => (allPresent[s.id] = 'present'));
                      setAttendanceMap(allPresent);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-black cursor-pointer"
                  >
                    الكل حاضر
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const allAbsent: Record<string, AttendanceState> = {};
                      visibleStudents.forEach(s => (allAbsent[s.id] = 'absent'));
                      setAttendanceMap(allAbsent);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-black cursor-pointer"
                  >
                    الكل غائب
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto pl-1">
                {visibleStudents.map(student => {
                  const st = getStudentStatus(student.id);
                  return (
                    <div
                      key={student.id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-black text-slate-900 dark:text-white">{student.name}</div>
                        <div className="text-[10.5px] text-slate-500">
                          {student.groupOrTag || 'بدون مجموعة'}{student.passCode ? ` · ${student.passCode}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {(
                          [
                            { id: 'present', label: 'حاضر', icon: CheckCircle2, activeCls: 'bg-emerald-700 text-white' },
                            { id: 'late', label: 'متأخر', icon: Clock, activeCls: 'bg-amber-500 text-slate-950' },
                            { id: 'absent', label: 'غائب', icon: XCircle, activeCls: 'bg-rose-600 text-white' }
                          ] as const
                        ).map(opt => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setAttendanceMap(prev => ({ ...prev, [student.id]: opt.id }))}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition-all ${
                              st === opt.id
                                ? opt.activeCls
                                : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <opt.icon className="w-3.5 h-3.5" />
                            <span>{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleSaveBulkAttendance}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
              >
                حفظ تحضير المجموعة بالكامل ({visibleStudents.length})
              </button>
            </div>
          )}

          {/* MODE 2: BULK EXAM GRADING */}
          {mode === 'exam' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={examTitle}
                  onChange={e => setExamTitle(e.target.value)}
                  placeholder="اسم الامتحان (مثال: اختبار الوحدة الأولى) *"
                  className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                />
                <input
                  type="number"
                  min="1"
                  value={examMax}
                  onChange={e => setExamMax(e.target.value)}
                  placeholder="الدرجة العظمى (مثال: 50)"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pl-1">
                {visibleStudents.map(student => (
                  <div
                    key={student.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-black truncate">{student.name}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min="0"
                        max={examMax}
                        value={examScores[student.id] || ''}
                        onChange={e => setExamScores(prev => ({ ...prev, [student.id]: e.target.value }))}
                        placeholder="الدرجة"
                        className="w-20 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black text-center"
                      />
                      <span className="text-[11px] text-slate-400 font-bold">/ {examMax || 100}</span>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleSaveBulkExams}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
              >
                حفظ درجات الامتحان للمجموعة
              </button>
            </div>
          )}

          {/* MODE 3: MONTHLY TUITION DUES GENERATOR */}
          {mode === 'tuition' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                أنشئ استحقاقات الشهر تلقائياً لكل {learnersWord} في النطاق المحدد ({visibleStudents.length}) مع منع التكرار لمن سُجّل له هذا الشهر بالفعل.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  value={monthLabel}
                  onChange={e => setMonthLabel(e.target.value)}
                  placeholder="الشهر (مثال: يناير 2027) *"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                />
                <input
                  type="number"
                  min="1"
                  value={tuitionAmount}
                  onChange={e => setTuitionAmount(e.target.value)}
                  placeholder="قيمة الاشتراك الشهري (ج.م) *"
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black"
                />
                <input
                  type="date"
                  value={tuitionDueDate}
                  onChange={e => setTuitionDueDate(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={handleGenerateTuition}
                className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
              >
                توليد مصروفات الشهر لـ {visibleStudents.length} {learnerWord}
              </button>
            </div>
          )}

          {/* MODE 4: GUARDIAN PERFORMANCE REPORTS */}
          {mode === 'reports' && (
            <div className="space-y-2 max-h-80 overflow-y-auto pl-1">
              {visibleStudents.map(student => {
                const metrics = computeStudentReportMetrics(
                  student,
                  workspace.records,
                  workspace.debts,
                  workspace.businessName || activityConfig.workspaceTitleAr
                );
                const targetPhone = student.guardianPhone || student.phone;
                const waUrl = buildWhatsAppLink(targetPhone, metrics.whatsappText);
                return (
                  <div
                    key={student.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                        <span>{student.name}</span>
                        {student.groupOrTag && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                            {student.groupOrTag}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-3 flex-wrap">
                        <span>الحضور: {metrics.presentCount} · غياب: {metrics.absentCount} ({metrics.attendanceRate}%)</span>
                        <span>
                          الامتحانات: {metrics.averageExamPercent !== null ? `${metrics.averageExamPercent}% (${metrics.examCount})` : '—'}
                        </span>
                        <span className={metrics.remainingTuition > 0 ? 'text-rose-600 font-black' : 'text-emerald-700 font-bold'}>
                          {metrics.remainingTuition > 0 ? `متبقي: ${metrics.remainingTuition.toLocaleString()} ج.م` : 'مسدد'}
                        </span>
                      </div>
                    </div>

                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black inline-flex items-center gap-1.5 shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>إرسال التقرير لولي الأمر</span>
                      </a>
                    ) : (
                      <span className="text-[10.5px] text-slate-400 font-bold">أضف رقم ولي الأمر للإرسال</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
