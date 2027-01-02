import type { SadaqahMemorial } from '../context/SadaqahContext';
import { normalizeArabicText } from './search';

export interface SadaqahMemorialGroup {
  id: string;
  kind: 'family' | 'uploader';
  title: string;
  subtitle: string;
  familyParam?: string;
  ownerUidParam?: string;
  uploaderName?: string;
  memorials: SadaqahMemorial[];
}

export interface GroupedSadaqahResult {
  myMemorials: SadaqahMemorial[];
  groups: SadaqahMemorialGroup[];
  singles: SadaqahMemorial[];
}

/**
 * Organizes Sadaqah Jariyah memorials cleanly into:
 * 1) Current account's own uploaded memorials (for instant management & editing)
 * 2) Grouped Family collections (by normalized familyGroupName) OR multi-memorial uploader collections
 * 3) Standalone individual memorials
 */
export function groupSadaqahMemorials(
  memorials: SadaqahMemorial[],
  currentUid?: string
): GroupedSadaqahResult {
  const myMemorials = currentUid
    ? memorials.filter(m => m.createdByUid === currentUid)
    : [];

  // 1. Group by explicit familyGroupName (normalized Arabic so spelling variants unite)
  const familyBuckets = new Map<string, { displayName: string; items: SadaqahMemorial[] }>();
  const withoutFamily: SadaqahMemorial[] = [];

  for (const m of memorials) {
    const rawFamily = (m.familyGroupName || '').trim();
    if (rawFamily) {
      const key = normalizeArabicText(rawFamily).replace(/^عائله\s+|^عائلة\s+|^ال\s+/g, '').trim() || normalizeArabicText(rawFamily);
      const existing = familyBuckets.get(key);
      if (existing) {
        existing.items.push(m);
      } else {
        familyBuckets.set(key, { displayName: rawFamily, items: [m] });
      }
    } else {
      withoutFamily.push(m);
    }
  }

  // 2. Group remaining memorials by uploader account ONLY when that account uploaded 2+ memorials
  const uploaderBuckets = new Map<string, SadaqahMemorial[]>();
  const guestOrEmpty: SadaqahMemorial[] = [];

  for (const m of withoutFamily) {
    const uid = (m.createdByUid || '').trim();
    if (uid && uid !== 'guest_local') {
      const list = uploaderBuckets.get(uid) || [];
      list.push(m);
      uploaderBuckets.set(uid, list);
    } else {
      guestOrEmpty.push(m);
    }
  }

  const groups: SadaqahMemorialGroup[] = [];
  const singles: SadaqahMemorial[] = [...guestOrEmpty];

  // Every explicit family group becomes a named Family Collection (even with 1+ members so family sharing works immediately!)
  for (const [key, bucket] of familyBuckets.entries()) {
    const display = bucket.displayName.startsWith('عائلة') || bucket.displayName.startsWith('عائله')
      ? bucket.displayName
      : `عائلة ${bucket.displayName}`;
    groups.push({
      id: `fam_${key}`,
      kind: 'family',
      title: display,
      subtitle: `${bucket.items.length} ${bucket.items.length === 1 ? 'متوفى رحمه الله' : bucket.items.length === 2 ? 'متوفيان رحمهما الله' : 'متوفين رحمهم الله'}`,
      familyParam: bucket.displayName,
      uploaderName: bucket.items[0]?.createdByName,
      memorials: bucket.items
    });
  }

  // Uploaders with 2+ memorials without explicit family name become a grouped collection ("الذين رفعوهم مع بعض")
  for (const [uid, items] of uploaderBuckets.entries()) {
    if (items.length >= 2) {
      const uploaderLabel = items[0]?.createdByName?.trim() || 'أحد أهالي شها';
      groups.push({
        id: `usr_${uid}`,
        kind: 'uploader',
        title: `متوفو ${uploaderLabel}`,
        subtitle: `${items.length} ${items.length === 2 ? 'صفحتان مضافتان معاً' : 'صفحات مضافة معاً'} من نفس الحساب`,
        ownerUidParam: uid,
        uploaderName: uploaderLabel,
        memorials: items
      });
    } else if (items.length === 1) {
      singles.push(items[0]);
    }
  }

  // Sort groups: largest collections first, then most recently updated
  groups.sort((a, b) => {
    if (b.memorials.length !== a.memorials.length) return b.memorials.length - a.memorials.length;
    return (b.memorials[0]?.createdAt || '').localeCompare(a.memorials[0]?.createdAt || '');
  });

  return { myMemorials, groups, singles };
}

export function buildSadaqahMemorialUrl(memorialId: string): string {
  if (typeof window === 'undefined') return `?page=sadaqah&memorialId=${encodeURIComponent(memorialId)}`;
  return `${window.location.origin}${window.location.pathname}?page=sadaqah&memorialId=${encodeURIComponent(memorialId)}`;
}

export function buildSadaqahFamilyUrl(familyName: string): string {
  if (typeof window === 'undefined') return `?page=sadaqah&family=${encodeURIComponent(familyName)}`;
  return `${window.location.origin}${window.location.pathname}?page=sadaqah&family=${encodeURIComponent(familyName)}`;
}

export function buildSadaqahOwnerCollectionUrl(ownerUid: string): string {
  if (typeof window === 'undefined') return `?page=sadaqah&owner=${encodeURIComponent(ownerUid)}`;
  return `${window.location.origin}${window.location.pathname}?page=sadaqah&owner=${encodeURIComponent(ownerUid)}`;
}
