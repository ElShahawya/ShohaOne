import React, { useMemo, useState } from 'react';
import {
  Stethoscope,
  FlaskConical,
  Play,
  CheckCircle2,
  Printer,
  MessageCircle,
  ShieldCheck,
  Plus,
  Trash2,
  ArrowLeft,
  FileText
} from 'lucide-react';
import { useWorkspace, type LabSampleStage, type WorkspaceRecord } from '../../context/WorkspaceContext';
import { buildWhatsAppLink } from '../../utils/workspaceSpecialties';
import { escapeHtml } from '../../lib/security';
import { CustomSelect } from '../common/CustomSelect';

interface MedicalProPanelProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const LAB_STAGES: { id: LabSampleStage; label: string; next?: LabSampleStage; nextLabel?: string }[] = [
  { id: 'registered', label: 'تم التسجيل', next: 'collected', nextLabel: 'تم سحب العينة' },
  { id: 'collected', label: 'سحب العينة', next: 'testing', nextLabel: 'بدء التحليل' },
  { id: 'testing', label: 'قيد التحليل', next: 'ready', nextLabel: 'النتيجة جاهزة' },
  { id: 'ready', label: 'النتيجة جاهزة', next: 'delivered', nextLabel: 'تم التسليم' },
  { id: 'delivered', label: 'تم التسليم' }
];

interface RxMedicineLine {
  id: string;
  drug: string;
  dosage: string;
}

export const MedicalProPanel: React.FC<MedicalProPanelProps> = ({ onShowToast }) => {
  const {
    workspace,
    activityConfig,
    upsertWorkspaceRecord,
    advanceClinicQueue,
    advanceLabSampleStage
  } = useWorkspace();

  const isDoctor = workspace.activityType === 'doctor';
  const todayStr = new Date().toISOString().slice(0, 10);

  // Doctor Rx Builder State
  const [rxPatient, setRxPatient] = useState('');
  const [rxDiagnosis, setRxDiagnosis] = useState('');
  const [rxFollowUp, setRxFollowUp] = useState('');
  const [rxPharmacy, setRxPharmacy] = useState('');
  const [rxDrugInput, setRxDrugInput] = useState('');
  const [rxDosageInput, setRxDosageInput] = useState('');
  const [rxLines, setRxLines] = useState<RxMedicineLine[]>([]);

  // Lab quick result draft per record
  const [labResultDrafts, setLabResultDrafts] = useState<Record<string, string>>({});

  // Doctor live queue for today
  const todayAppointments = useMemo(() => {
    return workspace.records
      .filter(r => r.kind === 'appointment' && r.date === todayStr && r.status !== 'cancelled')
      .sort((a, b) => (a.queueNumber ?? 999) - (b.queueNumber ?? 999));
  }, [workspace.records, todayStr]);

  const activePatient = todayAppointments.find(r => r.status === 'in_progress');
  const waitingQueue = todayAppointments.filter(r => r.status === 'pending');

  const clientOptions = useMemo(
    () => [
      { value: '', label: 'اختر من ملفات المرضى أو اكتب الاسم...' },
      ...workspace.clients.map(c => ({ value: c.name, label: `${c.name}${c.phone ? ` (${c.phone})` : ''}` }))
    ],
    [workspace.clients]
  );

  // Lab active samples
  const labSamples = useMemo(
    () => workspace.records.filter(r => r.kind === 'lab_test' && r.status !== 'cancelled'),
    [workspace.records]
  );

  const addRxLine = () => {
    if (!rxDrugInput.trim()) return;
    setRxLines(prev => [
      ...prev,
      { id: `rx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, drug: rxDrugInput.trim(), dosage: rxDosageInput.trim() || 'حسب إرشادات الطبيب' }
    ]);
    setRxDrugInput('');
    setRxDosageInput('');
  };

  const printMedicalDoc = (titleHeading: string, patientName: string, bodyHtml: string) => {
    const biz = workspace.businessName || activityConfig.workspaceTitleAr;
    const html = `<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${escapeHtml(
      biz
    )}</title><style>body{font-family:Cairo,system-ui,sans-serif;padding:28px;color:#0f172a;max-width:680px;margin:0 auto}.sheet{border:2px solid #065f46;border-radius:18px;padding:24px}.hdr{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:12px;margin-bottom:16px}h1{margin:0;color:#065f46;font-size:20px}.meta{font-size:12px;color:#475569}.sec{margin:12px 0;font-size:14px}.rx-item{padding:8px 12px;background:#f8fafc;border-right:4px solid #065f46;border-radius:8px;margin-bottom:8px}.priv{margin-top:20px;padding-top:10px;border-top:1px dashed #cbd5e1;font-size:11px;color:#64748b;text-align:center}</style></head><body><div class="sheet"><div class="hdr"><div><h1>${escapeHtml(
      biz
    )}</h1><div class="meta">${escapeHtml(titleHeading)}</div></div><div class="meta">${escapeHtml(
      todayStr
    )}</div></div><div class="sec"><strong>اسم المريض:</strong> ${escapeHtml(patientName || '—')}</div>${bodyHtml}<div class="priv">مستند طبي سري وخاص بالمريض فقط — صادر من مساحة العمل المعزولة في شها ون</div></div><script>window.onload=()=>setTimeout(()=>window.print(),200);</script></body></html>`;
    const win = window.open('', '_blank', 'width=760,height=720');
    if (win) {
      win.opener = null;
      win.document.write(html);
      win.document.close();
    }
  };

  const handleSaveAndPrintRx = (shouldPrint: boolean) => {
    if (!rxPatient.trim() || rxLines.length === 0) {
      onShowToast?.('اختر اسم المريض وأضف دواءً واحداً على الأقل للروشتة.', 'error');
      return;
    }
    const matchedClient = workspace.clients.find(c => c.name.trim() === rxPatient.trim());
    const rxSummary = rxLines.map(l => `${l.drug} (${l.dosage})`).join(' | ');
    const detailsParts = [
      rxDiagnosis.trim() ? `التشخيص: ${rxDiagnosis.trim()}` : '',
      rxFollowUp ? `موعد الإعادة: ${rxFollowUp}` : ''
    ]
      .filter(Boolean)
      .join(' · ');

    upsertWorkspaceRecord({
      kind: 'prescription',
      title: `روشتة طبية: ${rxLines.map(l => l.drug).slice(0, 3).join('، ')}`,
      clientName: rxPatient.trim(),
      clientPhone: matchedClient?.phone,
      date: todayStr,
      targetPharmacy: rxPharmacy.trim() || undefined,
      details: [detailsParts, rxSummary].filter(Boolean).join('\n'),
      status: 'completed'
    });

    if (shouldPrint) {
      const rxHtml = `${
        rxDiagnosis.trim() ? `<div class="sec"><strong>التشخيص / الملاحظة السريرية:</strong> ${escapeHtml(rxDiagnosis.trim())}</div>` : ''
      }<div class="sec"><strong>℞ العلاج الموصوف:</strong></div>${rxLines
        .map(l => `<div class="rx-item"><strong>${escapeHtml(l.drug)}</strong><div style="font-size:12px;color:#475569">${escapeHtml(l.dosage)}</div></div>`)
        .join('')}${
        rxFollowUp ? `<div class="sec"><strong>موعد المتابعة / الإعادة:</strong> ${escapeHtml(rxFollowUp)}</div>` : ''
      }${rxPharmacy.trim() ? `<div class="sec"><strong>الصيدلية المختارة:</strong> ${escapeHtml(rxPharmacy.trim())}</div>` : ''}`;
      printMedicalDoc('روشتة طبية معتمدة', rxPatient.trim(), rxHtml);
    }

    setRxLines([]);
    setRxDiagnosis('');
    setRxFollowUp('');
    setRxPharmacy('');
    onShowToast?.('تم حفظ الروشتة الطبية بسرية تامة في سجل العيادة.', 'success');
  };

  const printLabReport = (rec: WorkspaceRecord) => {
    const matchedCatalog = workspace.items.find(
      it => it.name.trim().toLowerCase() === rec.title.trim().toLowerCase()
    );
    const bodyHtml = `<div class="sec"><strong>التحليل المطلوب:</strong> ${escapeHtml(rec.title)}</div><div class="sec"><strong>النتيجة المخبرية:</strong> <span style="color:#065f46;font-weight:900">${escapeHtml(
      rec.resultSummary || 'قيد المراجعة'
    )}</span></div>${
      matchedCatalog?.normalRange
        ? `<div class="sec"><strong>المعدل الطبيعي المرجعي:</strong> ${escapeHtml(matchedCatalog.normalRange)}</div>`
        : ''
    }${rec.details ? `<div class="sec"><strong>ملاحظات الكيميائي:</strong> ${escapeHtml(rec.details)}</div>` : ''}`;
    printMedicalDoc('تقرير نتائج تحاليل طبية', rec.clientName || '', bodyHtml);
  };

  if (isDoctor) {
    return (
      <div className="space-y-4">
        {/* Live Clinic Queue Control Board */}
        <div className="card-luxe p-4 sm:p-5 space-y-3.5 border-emerald-300/60 dark:border-emerald-800/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-emerald-600" /> لوحة طابور العيادة اليوم ({todayStr})
            </h3>
            <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> بيانات طبية خاصة ومعزولة
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Currently In Consultation */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-800 to-teal-900 text-white space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-emerald-200 font-bold">
                <span>داخل الكشف الآن</span>
                <span>في الانتظار: {waitingQueue.length}</span>
              </div>
              {activePatient ? (
                <>
                  <div className="text-lg font-black flex items-center gap-2">
                    {activePatient.queueNumber && (
                      <span className="px-2.5 py-0.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-black">
                        دور #{activePatient.queueNumber}
                      </span>
                    )}
                    <span className="truncate">{activePatient.clientName || activePatient.title}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRxPatient(activePatient.clientName || '');
                        onShowToast?.(`تم تجهيز الروشتة لـ ${activePatient.clientName || 'المريض'}.`, 'info');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> كتابة روشتة
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        advanceClinicQueue(activePatient.id, 'completed');
                        onShowToast?.('تم إنهاء الكشف بنجاح.', 'success');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> إنهاء الكشف
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-2 text-xs text-emerald-100/80">
                  لا يوجد مريض داخل غرفة الكشف حالياً.
                </div>
              )}
            </div>

            {/* Next In Line */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-800 dark:text-white">قائمة الانتظار اليوم</span>
                {waitingQueue.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = waitingQueue[0];
                      advanceClinicQueue(next.id, 'in_progress');
                      setRxPatient(next.clientName || '');
                      onShowToast?.(`تم استدعاء ${next.clientName || next.title} (دور #${next.queueNumber || 1}) للكشف.`, 'success');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3" /> استدعاء التالي
                  </button>
                )}
              </div>
              {waitingQueue.length > 0 ? (
                <div className="space-y-1.5 max-h-28 overflow-y-auto pl-1">
                  {waitingQueue.map(w => (
                    <div key={w.id} className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900">
                      <span className="font-bold truncate">
                        #{w.queueNumber || '—'} · {w.clientName || w.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          advanceClinicQueue(w.id, 'in_progress');
                          setRxPatient(w.clientName || '');
                        }}
                        className="text-[10.5px] font-black text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        دخول الآن
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-500 py-3">
                  لا توجد حجوزات منتظرة لليوم — سجّل حجزاً جديداً من تبويب «الحجوزات والطابور».
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Structured Digital Prescription Builder */}
        <div className="card-luxe p-4 sm:p-5 space-y-3">
          <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-600" /> منشئ الروشتة الرقمية السريع (℞)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {workspace.clients.length > 0 ? (
              <CustomSelect
                options={clientOptions}
                value={workspace.clients.some(c => c.name === rxPatient) ? rxPatient : ''}
                onChange={v => v && setRxPatient(v)}
                searchable
                size="sm"
              />
            ) : null}
            <input
              value={rxPatient}
              onChange={e => setRxPatient(e.target.value)}
              placeholder="اسم المريض *"
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            />
            <input
              value={rxDiagnosis}
              onChange={e => setRxDiagnosis(e.target.value)}
              placeholder="التشخيص / الملاحظة السريرية (اختياري)"
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              value={rxDrugInput}
              onChange={e => setRxDrugInput(e.target.value)}
              placeholder="اسم الدواء والتركيز (مثال: Augmentin 1g)"
              className="flex-1 min-w-[170px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            />
            <input
              value={rxDosageInput}
              onChange={e => setRxDosageInput(e.target.value)}
              placeholder="الجرعة (مثال: قرص كل 12 ساعة بعد الأكل)"
              className="flex-1 min-w-[170px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <button
              type="button"
              onClick={addRxLine}
              className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> إضافة دواء
            </button>
          </div>

          {rxLines.length > 0 && (
            <div className="space-y-1.5">
              {rxLines.map((l, idx) => (
                <div key={l.id} className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-black text-emerald-800 dark:text-emerald-200">{idx + 1}. {l.drug}</span>
                    <span className="text-slate-600 dark:text-slate-300 mr-2">— {l.dosage}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRxLines(prev => prev.filter(x => x.id !== l.id))}
                    className="p-1 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="date"
              value={rxFollowUp}
              onChange={e => setRxFollowUp(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <input
              value={rxPharmacy}
              onChange={e => setRxPharmacy(e.target.value)}
              placeholder="الصيدلية المختارة من المريض (اختياري)"
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!rxPatient.trim() || rxLines.length === 0}
              onClick={() => handleSaveAndPrintRx(false)}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black disabled:opacity-50 cursor-pointer"
            >
              حفظ الروشتة في السجل
            </button>
            <button
              type="button"
              disabled={!rxPatient.trim() || rxLines.length === 0}
              onClick={() => handleSaveAndPrintRx(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> حفظ وطباعة الروشتة
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── LAB SAMPLE PIPELINE MODE ──────────────────────────────────────────
  return (
    <div className="card-luxe p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm sm:text-base font-black flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-emerald-600" /> خط سير العينات والنتائج المخبرية (5 مراحل)
          </h3>
          <p className="text-[11px] text-slate-500">
            تتبع سريع لحالة كل عينة مع مقارنة المعدل الطبيعي وإشعار المريض بالاستلام دون كشف أي بيانات طبية
          </p>
        </div>
      </div>

      {/* 5-Stage Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {LAB_STAGES.map(st => {
          const count = labSamples.filter(s => (s.sampleStage || 'registered') === st.id).length;
          return (
            <div key={st.id} className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-center">
              <div className="text-[10.5px] font-bold text-slate-500">{st.label}</div>
              <div className="text-lg font-black text-emerald-700 dark:text-emerald-400 tabular-nums">{count}</div>
            </div>
          );
        })}
      </div>

      {labSamples.length > 0 ? (
        <div className="space-y-2.5 max-h-96 overflow-y-auto pl-1">
          {labSamples.map(sample => {
            const stageObj = LAB_STAGES.find(s => s.id === (sample.sampleStage || 'registered')) || LAB_STAGES[0];
            const catalogRef = workspace.items.find(
              it => it.name.trim().toLowerCase() === sample.title.trim().toLowerCase()
            );
            const draftVal = labResultDrafts[sample.id] ?? sample.resultSummary ?? '';
            // Privacy-safe WhatsApp pickup alert (NEVER exposes medical diagnosis or test value in URL!)
            const pickupWa =
              (sample.sampleStage === 'ready' || sample.sampleStage === 'delivered') && sample.clientPhone
                ? buildWhatsAppLink(
                    sample.clientPhone,
                    `السلام عليكم ${sample.clientName || ''}، نتيجة التحليل الخاص بكم في ${
                      workspace.businessName || 'المعمل'
                    } جاهزة للاستلام من الاستقبال مع إحضار كارت المتابعة السري.`
                  )
                : null;

            return (
              <div
                key={sample.id}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-black text-sm text-slate-900 dark:text-white">{sample.title}</span>
                    {sample.clientName && <span className="text-slate-500 mr-2">· {sample.clientName}</span>}
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10.5px] font-black">
                    {stageObj.label}
                  </span>
                </div>

                {catalogRef?.normalRange && (
                  <div className="text-[11px] text-sky-700 dark:text-sky-400 font-bold">
                    المعدل الطبيعي المرجعي: {catalogRef.normalRange}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={draftVal}
                    onChange={e => setLabResultDrafts(prev => ({ ...prev, [sample.id]: e.target.value }))}
                    placeholder="سجّل النتيجة المخبرية هنا (تظل سرية داخل المعمل)..."
                    className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  {stageObj.next && (
                    <button
                      type="button"
                      onClick={() => {
                        advanceLabSampleStage(sample.id, stageObj.next!, draftVal);
                        onShowToast?.(`تم نقل العينة إلى مرحلة «${stageObj.nextLabel}».`, 'success');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{stageObj.nextLabel}</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => printLabReport({ ...sample, resultSummary: draftVal })}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> طباعة التقرير
                  </button>
                  {pickupWa && (
                    <a
                      href={pickupWa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> إشعار جاهزية
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-6 text-center text-xs text-slate-500">
          لا توجد عينات قيد المتابعة حالياً — أضف أول طلب تحليل من تبويب «العينات والنتائج».
        </div>
      )}
    </div>
  );
};
