import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Eye,
  EyeOff,
  Copy,
  RefreshCw,
  Printer,
  ShieldCheck,
  ShieldOff,
  Check,
  KeyRound,
  Share2
} from 'lucide-react';
import { WorkspaceClient, ActivityTypeConfig } from '../../context/WorkspaceContext';
import { escapeHtml } from '../../lib/security';
import { ModalPortal } from '../common/ModalPortal';

interface MemberPassCardModalProps {
  client: WorkspaceClient;
  businessName: string;
  activityConfig: ActivityTypeConfig;
  onClose: () => void;
  onRegeneratePin: (clientId: string, customPin?: string) => void;
  onToggleActive: (clientId: string) => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const MemberPassCardModal: React.FC<MemberPassCardModalProps> = ({
  client,
  businessName,
  activityConfig,
  onClose,
  onRegeneratePin,
  onToggleActive,
  onShowToast
}) => {
  const [showPin, setShowPin] = useState(true);
  const [customPin, setCustomPin] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const cardTitle = activityConfig.entityLabels.passCardTitle || 'الكارنيه الرقمي';
  const memberLabel = activityConfig.entityLabels.client;
  const code = client.passCode || 'ID-0000';
  const pin = client.passPin || '0000';
  const isActive = client.passActive !== false;
  const orgTitle = businessName || activityConfig.workspaceTitleAr;

  useEffect(() => {
    const payload = `SHAHA-PASS:${code}:${pin}`;
    QRCode.toDataURL(payload, {
      width: 180,
      margin: 1,
      color: { dark: '#064e3b', light: '#ffffff' }
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [code, pin]);

  const handleCopyCredentials = () => {
    const text = `${cardTitle} — ${orgTitle}\nالاسم: ${client.name}\nرقم الكارنيه: ${code}\nكلمة المرور (PIN): ${pin}`;
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    onShowToast?.('تم نسخ بيانات الكارنيه وكلمة المرور بنجاح!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `${cardTitle} — ${orgTitle}\nالاسم: ${client.name}\nرقم الكارنيه: ${code}\nكلمة المرور (PIN): ${pin}\n\nاستخدم الكود وكلمة المرور لتسجيل الحضور.`
    );
    const digits = (client.phone || client.guardianPhone || '').replace(/\D/g, '');
    const waPhone = digits.startsWith('0') ? `2${digits}` : digits;
    const url = waPhone ? `https://wa.me/${waPhone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handlePrintCard = () => {
    const w = window.open('', '_blank', 'width=480,height=640');
    if (!w) return;
    w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${escapeHtml(cardTitle)} - ${escapeHtml(client.name)}</title>
      <style>
        body{font-family:Cairo,Tahoma,sans-serif;background:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px;}
        .card{width:340px;border-radius:24px;overflow:hidden;border:2px solid #065f46;background:#fff;box-shadow:0 16px 40px rgba(0,0,0,.12);}
        .head{background:linear-gradient(135deg,#064e3b,#0f766e);color:#fff;padding:18px 20px;}
        .badge{display:inline-block;background:rgba(251,191,36,.22);color:#fde68a;font-size:11px;font-weight:700;padding:3px 10px;border-radius:99px;}
        .org{font-size:16px;font-weight:900;margin-top:6px;}
        .body{padding:18px 20px;text-align:center;}
        .name{font-size:18px;font-weight:900;color:#0f172a;margin:0 0 4px;}
        .sub{font-size:12px;color:#64748b;margin:0 0 14px;}
        .qr{width:140px;height:140px;margin:0 auto 14px;border:1px solid #e2e8f0;border-radius:14px;padding:6px;}
        .creds{display:flex;gap:8px;justify-content:center;}
        .box{flex:1;background:#f1f5f9;border-radius:12px;padding:8px;}
        .lbl{font-size:10px;color:#64748b;}
        .val{font-size:16px;font-weight:900;color:#065f46;letter-spacing:1px;direction:ltr;}
        .foot{font-size:10px;color:#94a3b8;padding:10px;border-top:1px dashed #e2e8f0;text-align:center;}
      </style></head><body>
      <div class="card">
        <div class="head">
          <div class="badge">${escapeHtml(cardTitle)}</div>
          <div class="org">${escapeHtml(orgTitle)}</div>
        </div>
        <div class="body">
          <div class="name">${escapeHtml(client.name)}</div>
          <div class="sub">${escapeHtml(client.groupOrTag || memberLabel)}</div>
          ${qrDataUrl ? `<img class="qr" src="${qrDataUrl}" alt="QR" />` : ''}
          <div class="creds">
            <div class="box"><div class="lbl">رقم الكارنيه</div><div class="val">${escapeHtml(code)}</div></div>
            <div class="box"><div class="lbl">كلمة المرور</div><div class="val">${escapeHtml(pin)}</div></div>
          </div>
        </div>
        <div class="foot">SHAHA ONE | شها ون — بطاقة حضور رقمية خاصة</div>
      </div>
      <script>window.onload=function(){window.print();}</script>
    </body></html>`);
    w.document.close();
  };

  return (
    <ModalPortal isOpen={true} onClose={onClose} zIndexClass="z-[115]">
    <div className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in" dir="rtl" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Top Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-black text-slate-900 dark:text-white">{cardTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Premium Visual ID Card */}
          <div
            className={`relative rounded-3xl overflow-hidden p-5 text-white shadow-xl ${
              isActive
                ? 'bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900'
                : 'bg-gradient-to-br from-slate-700 to-slate-800 opacity-85'
            }`}
          >
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <span className="inline-block text-[10px] font-black px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30">
                  {cardTitle}
                </span>
                <p className="text-xs font-bold text-emerald-100/90 mt-1">{orgTitle}</p>
              </div>
              <span
                className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                  isActive ? 'bg-emerald-400/25 text-emerald-100' : 'bg-rose-500/30 text-rose-100'
                }`}
              >
                {isActive ? 'بطاقة مفعّلة ✓' : 'موقوفة مؤقتًا'}
              </span>
            </div>

            <div className="flex items-center gap-4">
              {qrDataUrl && (
                <div className="w-24 h-24 rounded-2xl bg-white p-1.5 shadow-md shrink-0">
                  <img src={qrDataUrl} alt="QR الكارنيه" className="w-full h-full object-contain" />
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1.5">
                <h4 className="text-base font-black text-white truncate">{client.name}</h4>
                {client.groupOrTag && (
                  <p className="text-[11px] font-bold text-amber-200 truncate">{client.groupOrTag}</p>
                )}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="rounded-xl bg-white/10 backdrop-blur-sm px-2.5 py-1.5 border border-white/15">
                    <div className="text-[9.5px] text-emerald-200">رقم الكارنيه</div>
                    <div className="text-xs font-black tracking-wider tabular-nums" dir="ltr">
                      {code}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/10 backdrop-blur-sm px-2.5 py-1.5 border border-white/15">
                    <div className="text-[9.5px] text-emerald-200 flex items-center justify-between">
                      <span>كلمة المرور</span>
                      <button
                        type="button"
                        onClick={() => setShowPin(v => !v)}
                        className="text-emerald-100 hover:text-white cursor-pointer"
                        title={showPin ? 'إخفاء' : 'إظهار'}
                      >
                        {showPin ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </button>
                    </div>
                    <div className="text-xs font-black tracking-widest tabular-nums" dir="ltr">
                      {showPin ? pin : '••••'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleCopyCredentials}
              className="py-2.5 px-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
            </button>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="py-2.5 px-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>واتساب</span>
            </button>
            <button
              type="button"
              onClick={handlePrintCard}
              className="py-2.5 px-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-100 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة</span>
            </button>
          </div>

          {/* Update PIN / Freeze Card Controls */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 p-3.5 space-y-2.5">
            <div className="text-[11px] font-black text-slate-700 dark:text-slate-200">
              تغيير كلمة المرور (PIN) أو حالة البطاقة
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customPin}
                onChange={e => setCustomPin(e.target.value)}
                placeholder="باسورد مخصص (4 أرقام فأكثر)"
                dir="ltr"
                className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => {
                  onRegeneratePin(client.id, customPin.trim() || undefined);
                  setCustomPin('');
                  onShowToast?.('تم تحديث كلمة مرور الكارنيه بنجاح.', 'success');
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{customPin.trim().length >= 4 ? 'حفظ' : 'توليد جديد'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onToggleActive(client.id);
                onShowToast?.(isActive ? 'تم إيقاف البطاقة مؤقتًا.' : 'تم تفعيل البطاقة بنجاح.', 'info');
              }}
              className={`w-full py-2 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/50'
                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70'
              }`}
            >
              {isActive ? <ShieldOff className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>{isActive ? 'إيقاف الكارنيه مؤقتًا' : 'إعادة تفعيل الكارنيه'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
