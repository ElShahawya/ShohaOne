import React, { useState, useEffect } from 'react';
import {
  HeartPulse,
  PhoneCall,
  ShieldCheck,
  Edit3,
  Check,
  X,
  Droplet,
  AlertCircle,
  Lock,
  Trash2
} from 'lucide-react';
import { encryptLocalString, decryptLocalString } from '../../utils/clientCrypto';
import { CustomSelect } from './CustomSelect';

const ICE_STORAGE_KEY = 'shaha_personal_ice_card_v1';

export interface PersonalIceData {
  fullName: string;
  bloodGroup: string;
  allergiesOrChronic: string;
  medications: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  updatedAt: string;
}

const BLOOD_GROUP_OPTIONS = [
  { value: '', label: 'غير محددة' },
  { value: 'A+', label: 'A+' },
  { value: 'A-', label: 'A-' },
  { value: 'B+', label: 'B+' },
  { value: 'B-', label: 'B-' },
  { value: 'AB+', label: 'AB+' },
  { value: 'AB-', label: 'AB-' },
  { value: 'O+', label: 'O+' },
  { value: 'O-', label: 'O-' }
];

function loadEncryptedIceCard(): PersonalIceData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ICE_STORAGE_KEY);
    if (!raw) return null;
    const decrypted = decryptLocalString(raw);
    if (!decrypted) return null;
    const parsed = JSON.parse(decrypted);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      fullName: String(parsed.fullName || ''),
      bloodGroup: String(parsed.bloodGroup || ''),
      allergiesOrChronic: String(parsed.allergiesOrChronic || ''),
      medications: String(parsed.medications || ''),
      emergencyContactName: String(parsed.emergencyContactName || ''),
      emergencyContactPhone: String(parsed.emergencyContactPhone || ''),
      updatedAt: String(parsed.updatedAt || '')
    };
  } catch {
    return null;
  }
}

function saveEncryptedIceCard(data: PersonalIceData | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!data) {
      localStorage.removeItem(ICE_STORAGE_KEY);
    } else {
      const cipher = encryptLocalString(JSON.stringify(data));
      localStorage.setItem(ICE_STORAGE_KEY, cipher);
    }
    window.dispatchEvent(new Event('shaha_ice_card_updated'));
  } catch {
    // ignore quota errors
  }
}

interface PersonalIceCardProps {
  compact?: boolean;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const PersonalIceCard: React.FC<PersonalIceCardProps> = ({ compact = false, onShowToast }) => {
  const [card, setCard] = useState<PersonalIceData | null>(() => loadEncryptedIceCard());
  const [isEditing, setIsEditing] = useState(false);

  const [fullName, setFullName] = useState(card?.fullName || '');
  const [bloodGroup, setBloodGroup] = useState(card?.bloodGroup || '');
  const [allergiesOrChronic, setAllergiesOrChronic] = useState(card?.allergiesOrChronic || '');
  const [medications, setMedications] = useState(card?.medications || '');
  const [emergencyContactName, setEmergencyContactName] = useState(card?.emergencyContactName || '');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(card?.emergencyContactPhone || '');

  useEffect(() => {
    const sync = () => {
      const next = loadEncryptedIceCard();
      setCard(next);
    };
    window.addEventListener('shaha_ice_card_updated', sync);
    return () => window.removeEventListener('shaha_ice_card_updated', sync);
  }, []);

  const openEditor = () => {
    setFullName(card?.fullName || '');
    setBloodGroup(card?.bloodGroup || '');
    setAllergiesOrChronic(card?.allergiesOrChronic || '');
    setMedications(card?.medications || '');
    setEmergencyContactName(card?.emergencyContactName || '');
    setEmergencyContactPhone(card?.emergencyContactPhone || '');
    setIsEditing(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() && !bloodGroup && !emergencyContactPhone.trim()) {
      onShowToast?.('يرجى إدخال الاسم أو فصيلة الدم أو رقم الطوارئ العائلي على الأقل.', 'error');
      return;
    }
    const next: PersonalIceData = {
      fullName: fullName.trim().slice(0, 120),
      bloodGroup,
      allergiesOrChronic: allergiesOrChronic.trim().slice(0, 300),
      medications: medications.trim().slice(0, 300),
      emergencyContactName: emergencyContactName.trim().slice(0, 100),
      emergencyContactPhone: emergencyContactPhone.trim().slice(0, 25),
      updatedAt: new Date().toISOString()
    };
    saveEncryptedIceCard(next);
    setCard(next);
    setIsEditing(false);
    onShowToast?.('تم حفظ بطاقة الطوارئ الطبية مشفّرة بالكامل على جهازك وتعمل بدون إنترنت.', 'success');
  };

  const handleClear = () => {
    saveEncryptedIceCard(null);
    setCard(null);
    setIsEditing(false);
    onShowToast?.('تم مسح بطاقة الطوارئ الطبية من جهازك.', 'info');
  };

  return (
    <div className="relative overflow-hidden rounded-[1.85rem] bg-gradient-to-l from-rose-50/90 via-white/95 to-emerald-50/70 dark:from-rose-950/35 dark:via-slate-900/95 dark:to-emerald-950/30 border border-rose-200/80 dark:border-rose-900/60 p-4 sm:p-5 shadow-sm space-y-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-600 to-rose-700 text-white flex items-center justify-center shadow-md shadow-rose-900/20 shrink-0">
            <HeartPulse className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-sm sm:text-base font-black text-slate-900 dark:text-white">
                بطاقة الطوارئ الطبية الشخصية (ICE)
              </h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60">
                <Lock className="w-2.5 h-2.5" />
                <span>مشفّرة محلياً بدون نت</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
              احفظ فصيلة دمك، الحساسية أو الأمراض المزمنة، ورقم أقرب شخص للاتصال السريع في الطوارئ — مجاناً وبخصوصية 100% على جهازك فقط.
            </p>
          </div>
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={openEditor}
            className="px-3 py-2 rounded-xl bg-white/90 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-slate-200 dark:border-slate-700 text-xs font-black text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-95 transition-all"
          >
            <Edit3 className="w-3.5 h-3.5 text-rose-600" />
            <span>{card ? 'تعديل' : 'إعداد البطاقة'}</span>
          </button>
        )}
      </div>

      {isEditing ? (
        <form onSubmit={handleSave} className="space-y-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">الاسم الكامل</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: محمد أحمد الشهاوي"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">فصيلة الدم</label>
              <CustomSelect
                value={bloodGroup}
                onChange={setBloodGroup}
                options={BLOOD_GROUP_OPTIONS}
                placeholder="اختر فصيلة الدم"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">اسم شخص للطوارئ (الأسرة)</label>
              <input
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                placeholder="مثال: أخي / والدي"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">رقم هاتف الطوارئ العائلي</label>
              <input
                type="tel"
                dir="ltr"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                placeholder="010xxxxxxxx"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-left focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">حساسية أو أمراض مزمنة (اختياري)</label>
              <input
                type="text"
                value={allergiesOrChronic}
                onChange={(e) => setAllergiesOrChronic(e.target.value)}
                placeholder="مثال: سكر، ضغط، حساسية بنسلين..."
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">أدوية منتظمة (اختياري)</label>
              <input
                type="text"
                value={medications}
                onChange={(e) => setMedications(e.target.value)}
                placeholder="أدوية يتناولها المريض بانتظام..."
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {card ? (
              <button
                type="button"
                onClick={handleClear}
                className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-black inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>مسح البطاقة</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>لا تُرفع للإنترنت — تبقى مشفّرة على جهازك فقط</span>
              </span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>إلغاء</span>
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-l from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer active:scale-95 transition-all"
              >
                <Check className="w-3.5 h-3.5" />
                <span>حفظ وتشفير</span>
              </button>
            </div>
          </div>
        </form>
      ) : card ? (
        <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-2.5 pt-1`}>
          <div className="rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-500">صاحب البطاقة</div>
              <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                {card.fullName || 'مستخدم شها ون'}
              </div>
            </div>
            {card.bloodGroup && (
              <span className="px-2.5 py-1 rounded-xl bg-rose-600 text-white text-xs font-black inline-flex items-center gap-1 shrink-0 shadow-xs" dir="ltr">
                <Droplet className="w-3 h-3 fill-white" />
                {card.bloodGroup}
              </span>
            )}
          </div>

          {(card.allergiesOrChronic || card.medications) && (
            <div className="rounded-2xl bg-white/85 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 p-3 space-y-1">
              <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                <span>ملاحظات طبية وحساسية</span>
              </div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-snug">
                {[card.allergiesOrChronic, card.medications].filter(Boolean).join(' · ')}
              </div>
            </div>
          )}

          {card.emergencyContactPhone && (
            <a
              href={`tel:${card.emergencyContactPhone}`}
              className="rounded-2xl bg-gradient-to-l from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white p-3 flex items-center justify-between gap-2 shadow-md shadow-rose-900/20 active:scale-[0.98] transition-all"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-rose-100">اتصال طوارئ عائلي سريع</div>
                <div className="text-xs sm:text-sm font-black truncate">
                  {card.emergencyContactName || 'رقم الطوارئ'}
                </div>
                <div className="text-[11px] font-bold text-rose-100 tabular-nums" dir="ltr">
                  {card.emergencyContactPhone}
                </div>
              </div>
              <span className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <PhoneCall className="w-4 h-4" />
              </span>
            </a>
          )}
        </div>
      ) : null}
    </div>
  );
};
