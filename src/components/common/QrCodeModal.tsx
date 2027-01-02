import React, { useState, useEffect } from 'react';
import { ModalPortal } from './ModalPortal';
import QRCode from 'qrcode';
import {
  X,
  Download,
  Copy,
  Check,
  Share2,
  QrCode,
  Palette,
  ShieldCheck,
  Printer,
  MessageCircle,
  Sparkles
} from 'lucide-react';
import { Listing } from '../../types';
import { useDirectory } from '../../context/DirectoryContext';
import { escapeHtml } from '../../lib/security';

interface QrCodeModalProps {
  listing: Listing | null;
  isOpen: boolean;
  onClose: () => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const QR_COLOR_PRESETS = [
  { id: 'emerald', label: 'زمرد شها الأصيل', dark: '#065f46', light: '#ffffff' },
  { id: 'royal_dark', label: 'ليلي ملكي فاخر', dark: '#0b1c18', light: '#ffffff' },
  { id: 'amber_gold', label: 'ذهبي التميز', dark: '#b45309', light: '#ffffff' },
  { id: 'teal', label: 'فيروزي الدلتا', dark: '#0f766e', light: '#ffffff' }
];

export const QrCodeModal: React.FC<QrCodeModalProps> = ({
  listing,
  isOpen,
  onClose,
  onShowToast
}) => {
  const { recordListingShare } = useDirectory();
  const [selectedColor, setSelectedColor] = useState(QR_COLOR_PRESETS[0]);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const permalink = listing
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}${typeof window !== 'undefined' ? window.location.pathname : ''}?listing=${encodeURIComponent(listing.id)}`
    : '';

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !listing || !permalink) return;

    let isSubscribed = true;
    setIsGenerating(true);

    QRCode.toDataURL(permalink, {
      width: 420,
      margin: 2,
      color: {
        dark: selectedColor.dark,
        light: selectedColor.light
      },
      errorCorrectionLevel: 'H'
    })
      .then(url => {
        if (isSubscribed) {
          setQrDataUrl(url);
          setIsGenerating(false);
        }
      })
      .catch(err => {
        console.error('Failed to generate QR code', err);
        if (isSubscribed) setIsGenerating(false);
      });

    return () => {
      isSubscribed = false;
    };
  }, [isOpen, listing?.id, permalink, selectedColor]);

  if (!isOpen || !listing) return null;

  const buildBusinessCardMessage = (): string => {
    const lines = [
      `✨ *${listing.name}*${listing.isVerified ? ' ✅' : ''}`,
      listing.titleOrSpecialty ? `📌 ${listing.titleOrSpecialty}` : '',
      listing.phone ? `📞 الهاتف: ${listing.phone}` : '',
      listing.address ? `📍 العنوان: ${listing.address}` : '',
      listing.workingHours ? `🕒 المواعيد: ${listing.workingHours}` : '',
      '',
      `🔗 صفحة الخدمة على *شها ون | SHAHA ONE*:`,
      permalink
    ].filter(Boolean);
    return lines.join('\n');
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(permalink);
    setCopiedLink(true);
    recordListingShare(listing.id);
    onShowToast?.(`تم نسخ الرابط الدائم لـ «${listing.name}» بنجاح`, 'success');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleShare = () => {
    recordListingShare(listing.id);
    if (navigator.share) {
      navigator
        .share({
          title: `${listing.name} | SHAHA ONE - شها ون`,
          text: `تواصل مع ${listing.name}${listing.titleOrSpecialty ? ` (${listing.titleOrSpecialty})` : ''} - هاتف: ${listing.phone} - شها، مركز المنصورة`,
          url: permalink
        })
        .catch(() => {});
    } else {
      handleCopy();
    }
  };

  const handleWhatsAppShare = () => {
    recordListingShare(listing.id);
    const msg = encodeURIComponent(buildBusinessCardMessage());
    window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  // Download high-resolution Emerald & Gold SHAHA ONE branded printable card
  const handleDownloadCard = () => {
    if (!qrDataUrl) return;
    const cardCanvas = document.createElement('canvas');
    cardCanvas.width = 840;
    cardCanvas.height = 1100;
    const ctx = cardCanvas.getContext('2d');
    if (!ctx) return;

    // Deep Emerald Royal Gradient
    const bgGradient = ctx.createLinearGradient(0, 0, 840, 1100);
    bgGradient.addColorStop(0, '#041f1a');
    bgGradient.addColorStop(0.48, '#064e3b');
    bgGradient.addColorStop(1, '#041a16');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, 840, 1100);

    // Gold Luxury Top Accent Bar
    const goldGrad = ctx.createLinearGradient(0, 0, 840, 0);
    goldGrad.addColorStop(0, '#d97706');
    goldGrad.addColorStop(0.5, '#fbbf24');
    goldGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = goldGrad;
    ctx.fillRect(0, 0, 840, 18);

    // Subtle Emerald Glow Ring
    const radial = ctx.createRadialGradient(420, 420, 80, 420, 420, 420);
    radial.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
    radial.addColorStop(1, 'rgba(4, 31, 26, 0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 80, 840, 740);

    // Platform Brand Header
    ctx.font = '900 30px Cairo, Tajawal, sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.textAlign = 'center';
    ctx.fillText('SHAHA ONE | شها ون', 420, 88);

    ctx.font = 'bold 19px Cairo, Tajawal, sans-serif';
    ctx.fillStyle = '#a7f3d0';
    ctx.fillText('شها كلها.. في مكان واحد', 420, 124);

    // White Rounded Card Frame for QR with Gold Border
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(150, 168, 540, 540, 38);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.stroke();

    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.drawImage(qrImg, 190, 208, 460, 460);

      // Listing Name & Specialty
      ctx.font = '900 38px Cairo, Tajawal, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(listing.name.slice(0, 40), 420, 774);

      if (listing.titleOrSpecialty) {
        ctx.font = 'bold 23px Cairo, Tajawal, sans-serif';
        ctx.fillStyle = '#fcd34d';
        ctx.fillText(listing.titleOrSpecialty.slice(0, 54), 420, 816);
      }

      // Phone & Location
      ctx.font = 'bold 25px Cairo, Tajawal, sans-serif';
      ctx.fillStyle = '#ecfdf5';
      ctx.fillText(
        `هاتف: ${listing.phone}${listing.whatsapp ? ' · واتساب متاح' : ''}`,
        420,
        868
      );

      if (listing.address) {
        ctx.font = 'normal 20px Cairo, Tajawal, sans-serif';
        ctx.fillStyle = '#a7f3d0';
        ctx.fillText(listing.address.slice(0, 62), 420, 910);
      }

      // Divider line
      ctx.strokeStyle = 'rgba(167, 243, 208, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(140, 954);
      ctx.lineTo(700, 954);
      ctx.stroke();

      // Footer Call to Action
      ctx.font = 'bold 18px Cairo, Tajawal, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('امسح الباركود بكاميرا هاتفك لفتح صفحة الخدمة والاتصال المباشر', 420, 996);

      ctx.font = 'normal 15px Cairo, Tajawal, sans-serif';
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText('منصة شها ون المجتمعية · قرية شها - مركز المنصورة', 420, 1038);

      const link = document.createElement('a');
      link.download = `shaha_one_qr_${listing.name.replace(/\s+/g, '_')}.png`;
      link.href = cardCanvas.toDataURL('image/png');
      link.click();

      recordListingShare(listing.id);
      onShowToast?.('تم تحميل بطاقة الـ QR الزمردية عالية الدقة بنجاح', 'success');
    };
    qrImg.src = qrDataUrl;
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.opener = null;
    const safeQrSrc = qrDataUrl.startsWith('data:image/') ? qrDataUrl : '';

    printWindow.document.write(`
      <html dir="rtl" lang="ar">
        <head>
          <title>بطاقة باركود شها ون: ${escapeHtml(listing.name)}</title>
          <style>
            body { font-family: 'Cairo', system-ui, sans-serif; text-align: center; padding: 36px; margin: 0; background: #fff; color: #0b1c18; }
            .card { max-width: 480px; margin: 0 auto; border: 3px solid #047857; border-radius: 28px; padding: 32px 28px; box-shadow: 0 12px 32px rgba(4,120,87,0.12); position: relative; overflow: hidden; }
            .top-bar { height: 8px; background: linear-gradient(90deg, #047857, #fbbf24, #047857); border-radius: 999px; margin-bottom: 18px; }
            .brand { color: #047857; font-weight: 900; font-size: 16px; letter-spacing: 0.02em; }
            .slogan { color: #64748b; font-size: 12px; margin-top: 2px; margin-bottom: 12px; }
            h1 { margin: 8px 0 4px; font-size: 26px; color: #062823; font-weight: 900; }
            h2 { margin: 0 0 14px; font-size: 15px; color: #b45309; font-weight: 700; }
            .qr-wrap { background: #f8fafc; border: 1.5px solid #d1fae5; border-radius: 20px; padding: 16px; display: inline-block; margin: 12px 0; }
            .info { font-size: 16px; font-weight: 700; margin: 7px 0; color: #1e293b; }
            .footer { font-size: 12.5px; color: #475569; margin-top: 18px; border-top: 1px solid #e2e8f0; padding-top: 14px; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="top-bar"></div>
            <div class="brand">SHAHA ONE | شها ون</div>
            <div class="slogan">شها كلها.. في مكان واحد</div>
            <h1>${escapeHtml(listing.name)}</h1>
            ${listing.titleOrSpecialty ? `<h2>${escapeHtml(listing.titleOrSpecialty)}</h2>` : ''}
            <div class="qr-wrap">
              <img src="${safeQrSrc}" width="256" height="256" alt="QR" />
            </div>
            <div class="info">الهاتف: ${escapeHtml(listing.phone)}</div>
            <div class="info">العنوان: ${escapeHtml(listing.address)}</div>
            <div class="footer">امسح الباركود بكاميرا الهاتف لفتح صفحة الخدمة على شها ون والاتصال المباشر</div>
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <ModalPortal isOpen={isOpen} onClose={onClose}>
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-md animate-fade-in"
      onClick={onClose}
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shaha-qr-modal-title"
    >
      <div
        className="relative bg-white/95 dark:bg-[#0b1715]/95 backdrop-blur-2xl border border-emerald-500/20 dark:border-emerald-400/20 rounded-3xl max-w-md w-full overflow-hidden shadow-[0_28px_70px_-16px_rgba(4,47,40,0.65)] p-5 sm:p-6 space-y-4 animate-scale-up"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Emerald-Gold Liquid Accent */}
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l from-emerald-600 via-amber-400 to-emerald-600" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-emerald-900/10 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white shadow-md shadow-emerald-900/25 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="shaha-qr-modal-title"
                className="text-base font-black text-slate-900 dark:text-white flex items-center gap-1.5"
              >
                <span>بطاقة التعريف الرقمية (QR)</span>
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                شارك أو اطبع بطاقة النشاط الرسمية على شها ون
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="إغلاق نافذة الباركود"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* QR Display Card */}
        <div className="relative p-5 rounded-3xl bg-gradient-to-b from-emerald-50/80 via-white to-amber-50/40 dark:from-emerald-950/40 dark:via-[#10211e] dark:to-amber-950/15 border border-emerald-200/70 dark:border-emerald-500/20 text-center flex flex-col items-center justify-center">
          <div className="bg-white p-3.5 rounded-2xl shadow-lg shadow-emerald-950/10 ring-1 ring-emerald-500/15">
            {isGenerating ? (
              <div className="w-48 h-48 flex items-center justify-center text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                جاري تجهيز الباركود...
              </div>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`رمز QR لـ ${listing.name}`}
                width={208}
                height={208}
                className="w-48 h-48 sm:w-52 sm:h-52 object-contain rounded-lg"
              />
            ) : null}
          </div>

          {/* Listing Info Below QR */}
          <div className="mt-3.5 space-y-1">
            <div className="inline-flex items-center justify-center gap-1.5">
              <h4 className="text-base font-black text-slate-900 dark:text-white">
                {listing.name}
              </h4>
              {listing.isVerified && (
                <span
                  title="موثق من إدارة شها ون"
                  className="inline-flex items-center text-emerald-600 dark:text-emerald-400"
                >
                  <ShieldCheck className="w-4 h-4" />
                </span>
              )}
            </div>
            {listing.titleOrSpecialty && (
              <p className="text-xs font-bold text-emerald-700 dark:text-amber-300">
                {listing.titleOrSpecialty}
              </p>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
              {listing.phone}
            </p>
          </div>
        </div>

        {/* Color Palette Switcher */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>طابع الباركود:</span>
            </span>
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              {selectedColor.label}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {QR_COLOR_PRESETS.map(preset => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setSelectedColor(preset)}
                className={`min-h-[38px] py-1.5 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  selectedColor.id === preset.id
                    ? 'border-emerald-600 ring-2 ring-emerald-500/25 bg-emerald-50/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:border-emerald-400/50'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0 ring-1 ring-black/10"
                  style={{ backgroundColor: preset.dark }}
                />
                <span className="text-[11px] truncate">{preset.label.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-1">
          {/* Primary WhatsApp Rich Business Card Share */}
          <button
            type="button"
            onClick={handleWhatsAppShare}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-2xl bg-gradient-to-l from-emerald-600 via-emerald-700 to-teal-700 hover:brightness-105 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/25 active:scale-[0.98] transition-all cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>مشاركة بطاقة النشاط عبر واتساب</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownloadCard}
              className="min-h-[42px] py-2 px-3 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 dark:bg-amber-400/15 dark:hover:bg-amber-400/25 border border-amber-500/35 text-amber-900 dark:text-amber-200 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>تحميل بوستر PNG</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[42px] py-2 px-3 rounded-2xl bg-slate-100 dark:bg-white/8 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer border border-slate-200 dark:border-white/10"
            >
              <Printer className="w-4 h-4 text-slate-500 dark:text-slate-300" />
              <span>طباعة الملصق</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className={`min-h-[42px] py-2 px-3 rounded-2xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                copiedLink
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
              }`}
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4 text-slate-400" />
              )}
              <span>{copiedLink ? 'تم نسخ الرابط' : 'نسخ الرابط'}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="min-h-[42px] py-2 px-3 rounded-2xl bg-emerald-950/90 dark:bg-emerald-500/20 hover:opacity-95 border border-emerald-400/25 text-white dark:text-emerald-200 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>مشاركة سريعة</span>
            </button>
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
};
