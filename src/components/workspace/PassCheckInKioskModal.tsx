import React, { useState, useMemo } from 'react';
import { X, CheckCircle2, AlertCircle, QrCode, KeyRound, Clock, Users } from 'lucide-react';
import {
  ActivityTypeConfig,
  PassCheckInResult,
  WorkspaceRecord
} from '../../context/WorkspaceContext';
import { ModalPortal } from '../common/ModalPortal';

interface PassCheckInKioskModalProps {
  activityConfig: ActivityTypeConfig;
  businessName: string;
  records: WorkspaceRecord[];
  onCheckIn: (codeOrPhone: string, pin: string) => PassCheckInResult;
  onClose: () => void;
}

export const PassCheckInKioskModal: React.FC<PassCheckInKioskModalProps> = ({
  activityConfig,
  businessName,
  records,
  onCheckIn,
  onClose
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [lastResult, setLastResult] = useState<PassCheckInResult | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCheckIns = useMemo(
    () =>
      records.filter(
        r =>
          r.date === todayStr &&
          (r.kind === 'attendance' || r.kind === 'appointment') &&
          r.attendanceStatus === 'present'
      ),
    [records, todayStr]
  );

  const handleCodeChange = (val: string) => {
    // Support instant paste/scan of QR payload: SHAHA-PASS:ST-4821:1234
    if (val.trim().toUpperCase().startsWith('SHAHA-PASS:')) {
      const parts = val.trim().split(':');
      if (parts.length >= 3) {
        const scannedCode = parts[1];
        const scannedPin = parts[2];
        setCodeInput(scannedCode);
        setPinInput(scannedPin);
        const res = onCheckIn(scannedCode, scannedPin);
        setLastResult(res);
        if (res.ok) {
          setCodeInput('');
          setPinInput('');
        }
        return;
      }
    }
    setCodeInput(val);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onCheckIn(codeInput, pinInput);
    setLastResult(res);
    if (res.ok) {
      setCodeInput('');
      setPinInput('');
    }
  };

  const title = activityConfig.entityLabels.checkInLabel || 'بوابة تسجيل الحضور';
  const memberWord = activityConfig.entityLabels.client;

  return (
    <ModalPortal isOpen={true} onClose={onClose} zIndexClass="z-[115]">
    <div className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-fade-in" dir="rtl" onClick={onClose}>
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-emerald-500/25 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-l from-emerald-900 via-emerald-800 to-teal-800 text-white flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10.5px] font-black px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 mb-1">
              <QrCode className="w-3 h-3" />
              <span>تسجيل حضور فوري بالكارنيه</span>
            </div>
            <h3 className="text-base font-black">{title}</h3>
            {businessName && <p className="text-[11px] text-emerald-100/90">{businessName}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Check-in Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-black text-slate-600 dark:text-slate-300 mb-1">
                  رقم الكارنيه أو الهاتف
                </label>
                <input
                  type="text"
                  value={codeInput}
                  onChange={e => handleCodeChange(e.target.value)}
                  placeholder={`مثال: ${activityConfig.entityLabels.passCodePrefix || 'ST'}-4821`}
                  dir="ltr"
                  autoFocus
                  className="w-full px-3.5 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-black text-slate-900 dark:text-white outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-600 dark:text-slate-300 mb-1">
                  كلمة المرور (PIN)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  value={pinInput}
                  onChange={e => setPinInput(e.target.value)}
                  placeholder="••••"
                  dir="ltr"
                  className="w-full px-3.5 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-black tracking-widest text-slate-900 dark:text-white outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-gradient-to-l from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 text-white text-sm font-black inline-flex items-center justify-center gap-2 shadow-md active:scale-[0.99] transition-all cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>تأكيد حضور {memberWord} الآن</span>
            </button>
          </form>

          {/* Instant Feedback Banner */}
          {lastResult && (
            <div
              role="status"
              className={`p-3.5 rounded-2xl border flex items-start gap-2.5 text-xs font-bold ${
                lastResult.ok && !lastResult.alreadyCheckedIn
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                  : lastResult.alreadyCheckedIn
                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                  : 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200'
              }`}
            >
              {lastResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{lastResult.message}</span>
            </div>
          )}

          {/* Today's Live Attendance Roster */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs font-black text-slate-700 dark:text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-600" />
                <span>سجل حضور اليوم</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[11px] tabular-nums">
                {todayCheckIns.length}
              </span>
            </div>

            {todayCheckIns.length === 0 ? (
              <div className="py-5 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500">
                لم يسجّل أي {memberWord} حضوره اليوم بعد.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {todayCheckIns.map(rec => (
                  <div
                    key={rec.id}
                    className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {rec.clientName}
                      </div>
                      <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                        {rec.title}
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-700 dark:text-emerald-300 shrink-0 tabular-nums">
                      <Clock className="w-3 h-3" />
                      <span>{rec.timeSlot || 'الآن'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
