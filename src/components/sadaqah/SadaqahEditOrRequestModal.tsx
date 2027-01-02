import React, { useState } from 'react';
import {
  X,
  Save,
  Send,
  Upload,
  Users,
  ShieldCheck,
  Calendar,
  FileEdit
} from 'lucide-react';
import { ModalPortal } from '../common/ModalPortal';
import { optimizeProfileImage } from '../../utils/imageOptimizer';
import type { SadaqahMemorial } from '../../context/SadaqahContext';

interface SadaqahEditOrRequestModalProps {
  isOpen: boolean;
  mode: 'owner_edit' | 'request_edit';
  memorial: SadaqahMemorial;
  requesterName: string;
  onClose: () => void;
  onSaveOwnerEdit: (patch: Partial<SadaqahMemorial>) => Promise<boolean>;
  onSubmitEditRequest: (payload: {
    reason: string;
    proposedFullName?: string;
    proposedFamilyGroupName?: string;
    proposedRelationNote?: string;
    proposedDeathDate?: string;
    proposedBio?: string;
  }) => Promise<boolean>;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const SadaqahEditOrRequestModal: React.FC<SadaqahEditOrRequestModalProps> = ({
  isOpen,
  mode,
  memorial,
  requesterName,
  onClose,
  onSaveOwnerEdit,
  onSubmitEditRequest,
  onShowToast
}) => {
  const [fullName, setFullName] = useState(memorial.fullName || '');
  const [familyGroupName, setFamilyGroupName] = useState(memorial.familyGroupName || '');
  const [relationNote, setRelationNote] = useState(memorial.relationNote || '');
  const [deathDate, setDeathDate] = useState(memorial.deathDate || '');
  const [bio, setBio] = useState(memorial.bio || '');
  const [photoUrl, setPhotoUrl] = useState(memorial.photoUrl || '');
  const [allowFamilyContributions, setAllowFamilyContributions] = useState(
    Boolean(memorial.allowFamilyContributions)
  );
  const [reason, setReason] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const isOwnerEdit = mode === 'owner_edit';

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const optimized = await optimizeProfileImage(file, 'avatar');
      setPhotoUrl(optimized.dataUrl);
      onShowToast?.('تم تجهيز الصورة الجديدة بنجاح', 'success');
    } catch (err) {
      onShowToast?.(err instanceof Error ? err.message : 'تعذر معالجة الصورة', 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      onShowToast?.('يرجى كتابة اسم المتوفى بشكل واضح (حرفان على الأقل)', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isOwnerEdit) {
        const ok = await onSaveOwnerEdit({
          fullName: fullName.trim(),
          familyGroupName: familyGroupName.trim(),
          relationNote: relationNote.trim(),
          deathDate: deathDate.trim(),
          bio: bio.trim(),
          photoUrl: photoUrl.trim(),
          allowFamilyContributions
        });
        if (ok) {
          onShowToast?.('تم تحديث بيانات الصفحة التذكارية بنجاح', 'success');
          onClose();
        } else {
          onShowToast?.('تعذر حفظ التعديلات — تأكد من تسجيل الدخول بنفس الحساب المنشئ للصفحة', 'error');
        }
      } else {
        if (reason.trim().length < 3) {
          onShowToast?.('يرجى توضيح سبب التعديل (3 أحرف على الأقل) لتتمكن الإدارة من المراجعة', 'error');
          setIsSubmitting(false);
          return;
        }
        const changed: {
          reason: string;
          proposedFullName?: string;
          proposedFamilyGroupName?: string;
          proposedRelationNote?: string;
          proposedDeathDate?: string;
          proposedBio?: string;
        } = { reason: reason.trim() };

        if (fullName.trim() !== (memorial.fullName || '').trim()) {
          changed.proposedFullName = fullName.trim();
        }
        if (familyGroupName.trim() !== (memorial.familyGroupName || '').trim()) {
          changed.proposedFamilyGroupName = familyGroupName.trim();
        }
        if (relationNote.trim() !== (memorial.relationNote || '').trim()) {
          changed.proposedRelationNote = relationNote.trim();
        }
        if (deathDate.trim() !== (memorial.deathDate || '').trim()) {
          changed.proposedDeathDate = deathDate.trim();
        }
        if (bio.trim() !== (memorial.bio || '').trim()) {
          changed.proposedBio = bio.trim();
        }

        const hasAnyProposedChange =
          changed.proposedFullName !== undefined ||
          changed.proposedFamilyGroupName !== undefined ||
          changed.proposedRelationNote !== undefined ||
          changed.proposedDeathDate !== undefined ||
          changed.proposedBio !== undefined;

        if (!hasAnyProposedChange) {
          onShowToast?.('يرجى تعديل حقل واحد على الأقل قبل إرسال طلب التعديل للإدارة', 'error');
          setIsSubmitting(false);
          return;
        }

        const ok = await onSubmitEditRequest(changed);
        if (ok) {
          onShowToast?.(
            'تم إرسال طلب التعديل للإدارة — لن يتم تعديل الصفحة إلا بعد موافقة الإدارة',
            'success'
          );
          onClose();
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalPortal isOpen={isOpen} onClose={onClose}>
      <div
        className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/75 backdrop-blur-md animate-fade-in"
        dir="rtl"
        role="dialog"
        aria-modal="true"
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-emerald-500/25 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-5 py-4 bg-gradient-to-l from-[#06241f] via-[#0c352e] to-slate-950 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-2xl bg-white/10 border border-white/15 text-amber-300 flex items-center justify-center shrink-0">
                <FileEdit className="w-4.5 h-4.5" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-sm sm:text-base font-black truncate">
                  {isOwnerEdit ? 'تعديل الصفحة التذكارية' : 'تقديم طلب تعديل للإدارة'}
                </h3>
                <p className="text-[11px] text-emerald-100/80 truncate">
                  {memorial.fullName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
              aria-label="إغلاق"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
            {!isOwnerEdit && (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <ShieldCheck className="w-4.5 h-4.5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-black">حماية خصوصية الصفحة</p>
                  <p className="text-[11px] leading-relaxed">
                    صاحب الحساب المنشئ فقط يمكنه التعديل المباشر. سيُرسل مقترحك باسم ({requesterName}) إلى الإدارة للمراجعة والموافقة قبل أي تغيير.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1">
                  اسم المتوفى الكامل *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-emerald-600" />
                  <span>اسم العائلة (لتجميع متوفي العائلة معاً)</span>
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={familyGroupName}
                  onChange={e => setFamilyGroupName(e.target.value)}
                  placeholder="مثال: عائلة الشهاوي"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1">
                  صلة القرابة أو الوصف المختصر
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={relationNote}
                  onChange={e => setRelationNote(e.target.value)}
                  placeholder="مثال: والد ... / جد ..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-amber-500" />
                  <span>تاريخ الوفاة</span>
                </label>
                <input
                  type="date"
                  value={deathDate}
                  onChange={e => setDeathDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1">
                نبذة طيبة عن المتوفى
              </label>
              <textarea
                rows={3}
                maxLength={600}
                value={bio}
                onChange={e => setBio(e.target.value)}
                className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none focus:border-emerald-500 resize-none"
              />
            </div>

            {isOwnerEdit && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-slate-700 dark:text-slate-300">
                    صورة المتوفى (اختيارية)
                  </label>
                  <div className="flex items-center gap-2.5">
                    {photoUrl && (
                      <img
                        src={photoUrl}
                        alt={fullName}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    )}
                    <label className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-dashed border-emerald-400 dark:border-emerald-700 text-xs font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isUploading ? 'جارٍ التجهيز...' : photoUrl ? 'تغيير الصورة' : 'رفع صورة'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoChange}
                        disabled={isUploading}
                        className="hidden"
                      />
                    </label>
                    {photoUrl && (
                      <button
                        type="button"
                        onClick={() => setPhotoUrl('')}
                        className="px-3 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 text-xs font-bold cursor-pointer"
                      >
                        إزالة
                      </button>
                    )}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowFamilyContributions}
                    onChange={e => setAllowFamilyContributions(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600"
                  />
                  <span>السماح لأفراد الأسرة المعتمدين بالمساهمة في تحديث هذه الصفحة</span>
                </label>
              </>
            )}

            {!isOwnerEdit && (
              <div>
                <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1">
                  سبب التعديل أو التوضيح للإدارة *
                </label>
                <textarea
                  required
                  rows={2}
                  maxLength={400}
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder="مثال: تصحيح الاسم الثلاثي أو إضافة اسم العائلة لتجميعهم معاً..."
                  className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-black cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSubmitting || isUploading}
                className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isOwnerEdit ? <Save className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                <span>
                  {isSubmitting
                    ? 'جارٍ التنفيذ...'
                    : isOwnerEdit
                      ? 'حفظ التعديلات'
                      : 'إرسال طلب التعديل للإدارة'}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
};
