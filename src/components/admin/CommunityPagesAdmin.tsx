import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Crown,
  Lock,
  Upload,
  Image as ImageIcon,
  X
} from 'lucide-react';
import { CommunityFacebookPage } from '../../types';
import { useDirectory } from '../../context/DirectoryContext';
import { optimizeProfileImage } from '../../utils/imageOptimizer';
import { notify, requestConfirm } from '../../lib/notify';

interface CommunityPagesAdminProps {
  onSuccessToast: (msg: string) => void;
}

export const CommunityPagesAdmin: React.FC<CommunityPagesAdminProps> = ({ onSuccessToast }) => {
  const {
    communityPages,
    saveCommunityPage,
    deleteCommunityPage,
    toggleVerifyCommunityPage,
    isOwner
  } = useDirectory();

  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [followers, setFollowers] = useState('');
  const [category, setCategory] = useState('مجتمعي');
  const [isVerified, setIsVerified] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [order, setOrder] = useState<number>(1);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  if (!isOwner) {
    return (
      <div className="p-8 rounded-3xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-center space-y-4" dir="rtl">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-600 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-black text-amber-900 dark:text-amber-200">
            صلاحية حصرية للمالك السيادي
          </h3>
          <p className="text-xs text-amber-700 dark:text-amber-400 max-w-md mx-auto">
            تعديل وإضافة وحذف صفحات فيسبوك المجتمعية لقرية شها مقتصر فقط على حساب المالك السيادي للمنصة.
          </p>
        </div>
      </div>
    );
  }

  const handleOpenAdd = () => {
    setEditingId(null);
    setName('');
    setUrl('https://www.facebook.com/');
    setImageUrl('');
    setDescription('');
    setFollowers('');
    setCategory('مجتمعي');
    setIsVerified(false);
    setIsActive(true);
    setOrder(communityPages.length + 1);
    setIsEditing(true);
  };

  const handleOpenEdit = (page: CommunityFacebookPage) => {
    setEditingId(page.id);
    setName(page.name);
    setUrl(page.url);
    setImageUrl(page.imageUrl || '');
    setDescription(page.description || '');
    setFollowers(page.followers || '');
    setCategory(page.category || 'مجتمعي');
    setIsVerified(page.isVerified);
    setIsActive(page.isActive);
    setOrder(page.order);
    setIsEditing(true);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingImage(true);
    try {
      const optimized = await optimizeProfileImage(file, 'avatar');
      setImageUrl(optimized.dataUrl);
      onSuccessToast('تم تجهيز وضغط صورة الصفحة بنجاح');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر معالجة الصورة المختارة', 'error');
    } finally {
      setIsUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) {
      notify('يرجى ملء اسم الصفحة والرابط', 'warning');
      return;
    }

    const success = await saveCommunityPage({
      id: editingId || undefined,
      name: name.trim(),
      url: url.trim(),
      imageUrl: imageUrl.trim() || undefined,
      description: description.trim(),
      followers: followers.trim() || undefined,
      category: category.trim(),
      isVerified,
      isActive,
      order: Number(order) || 1
    });

    if (success) {
      onSuccessToast(editingId ? 'تم تحديث بيانات وصورة الصفحة بنجاح' : 'تم إضافة الصفحة المجتمعية بنجاح');
      setIsEditing(false);
    } else {
      notify('تعذر حفظ الصفحة على الخادم. تأكد من تسجيل الدخول بحساب المالك واتصالك بالإنترنت ثم حاول مرة أخرى.', 'error');
    }
  };

  const handleDelete = async (id: string, pageName: string) => {
    const confirmed = await requestConfirm({
      title: 'حذف الصفحة المجتمعية',
      description: `هل أنت متأكد من حذف صفحة (${pageName})؟`,
      confirmLabel: 'حذف',
      variant: 'danger'
    });
    if (confirmed) {
      const ok = await deleteCommunityPage(id);
      if (ok) {
        onSuccessToast('تم حذف الصفحة من الدليل');
      } else {
        notify('تعذر حذف الصفحة من الخادم. تأكد من صلاحية المالك.', 'error');
      }
    }
  };

  const handleToggleVerify = async (id: string) => {
    const ok = await toggleVerifyCommunityPage(id);
    if (ok) {
      onSuccessToast('تم تحديث حالة التوثيق للصفحة');
    } else {
      notify('تعذر تحديث حالة التوثيق على الخادم.', 'error');
    }
  };

  const currentList = communityPages;

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#1877F2] text-white flex items-center justify-center font-bold">
              f
            </div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
              <span>إدارة صفحات شها على فيسبوك ({currentList.length})</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 flex items-center gap-1">
                <Crown className="w-3 h-3 text-amber-600" />
                <span>خاص بالمالك فقط</span>
              </span>
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            التحكم في أسماء الصفحات، صورها وشعاراتها، روابطها المباشرة، الترتيب، وحالات التوثيق دون أي بيانات افتراضية
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#1877F2] hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة صفحة جديدة</span>
        </button>
      </div>

      {/* Editor Card */}
      {isEditing && (
        <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-blue-500 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              {editingId ? 'تعديل بيانات وصورة صفحة فيسبوك' : 'إضافة صفحة مجتمعية جديدة'}
            </h4>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="text-xs text-slate-400 hover:text-slate-600 font-bold cursor-pointer"
            >
              إلغاء
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            {/* Page Avatar / Image Uploader */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="relative shrink-0">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={name || 'صورة الصفحة'}
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-blue-500/60 shadow-sm"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#1877F2] to-blue-700 text-white flex items-center justify-center font-black text-2xl shadow-sm">
                    f
                  </div>
                )}
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-md cursor-pointer"
                    title="إزالة الصورة"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex-1 w-full space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                    <span>صورة أو شعار الصفحة (اختياري)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploadingImage ? 'جارٍ الضغط...' : 'رفع صورة من الجهاز'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadImage}
                      disabled={isUploadingImage}
                      className="hidden"
                    />
                  </label>
                </div>
                <input
                  type="url"
                  value={imageUrl.startsWith('data:') ? '' : imageUrl}
                  onChange={e => setImageUrl(e.target.value)}
                  placeholder={imageUrl.startsWith('data:') ? 'تم رفع صورة مخصصة من الجهاز ✓' : 'أو الصق رابط صورة مباشر (https://...)'}
                  dir="ltr"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-right focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  اسم الصفحة <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name || ''}
                  onChange={e => setName(e.target.value)}
                  placeholder="اكتب اسم الصفحة الرسمي"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-medium focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  رابط الصفحة على فيسبوك <span className="text-red-500">*</span>
                </label>
                <input
                  type="url"
                  required
                  value={url || ''}
                  onChange={e => setUrl(e.target.value)}
                  placeholder="https://www.facebook.com/..."
                  dir="ltr"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-medium text-right focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  التصنيف
                </label>
                <input
                  type="text"
                  value={category || ''}
                  onChange={e => setCategory(e.target.value)}
                  placeholder="مجتمعي / وفيات / إخباري"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-medium focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  عدد المتابعين (اختياري)
                </label>
                <input
                  type="text"
                  value={followers || ''}
                  onChange={e => setFollowers(e.target.value)}
                  placeholder="اختياري"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-medium focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  ترتيب الظهور
                </label>
                <input
                  type="number"
                  min="1"
                  value={order ?? 1}
                  onChange={e => setOrder(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-medium focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                وصف الصفحة
              </label>
              <textarea
                rows={2}
                value={description || ''}
                onChange={e => setDescription(e.target.value)}
                placeholder="نبذة حقيقية عن محتوى الصفحة ورسالتها لأهالي شها..."
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-medium focus:border-blue-500 outline-none resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-6 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={isVerified}
                  onChange={e => setIsVerified(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                  <span>منح شارة توثيق معتمدة</span>
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={e => setIsActive(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                />
                <span>مفعلة وتظهر في الموقع</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-6 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-md transition-colors cursor-pointer"
              >
                حفظ التغييرات
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pages List */}
      {currentList.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center font-black text-xl mx-auto">
            f
          </div>
          <h4 className="text-sm font-black text-slate-900 dark:text-white">لا توجد صفحات فيسبوك مضافة حالياً</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            أضف الصفحات الرسمية الحقيقية لقرية شها مع صورها وروابطها لتظهر في الرئيسية.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {currentList.map(page => (
            <div
              key={page.id}
              className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                {page.imageUrl ? (
                  <img
                    src={page.imageUrl}
                    alt={page.name}
                    className="w-12 h-12 rounded-2xl object-cover border border-blue-200 dark:border-blue-800 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-[#1877F2] text-white flex items-center justify-center font-black text-xl shrink-0">
                    f
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      #{page.order}
                    </span>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {page.name}
                    </h4>
                    {page.isVerified && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-blue-600" />
                        <span>موثقة</span>
                      </span>
                    )}
                    {!page.isActive && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                        معطلة
                      </span>
                    )}
                  </div>

                  {page.description && (
                    <p className="text-xs text-slate-500 line-clamp-1">{page.description}</p>
                  )}

                  <a
                    href={page.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-blue-600 hover:underline flex items-center gap-1 font-mono dir-ltr inline-block"
                  >
                    <ExternalLink className="w-3 h-3 inline ml-1" />
                    {page.url}
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleVerify(page.id)}
                  className={`p-2 rounded-xl border text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                    page.isVerified
                      ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-blue-600'
                  }`}
                  title={page.isVerified ? 'إلغاء التوثيق' : 'توثيق رسمي'}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span className="hidden sm:inline">{page.isVerified ? 'إلغاء التوثيق' : 'توثيق'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenEdit(page)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer"
                  title="تعديل البيانات والصورة"
                >
                  <Edit2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(page.id, page.name)}
                  className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-600 dark:text-rose-400 text-xs font-bold transition-colors cursor-pointer"
                  title="حذف"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
