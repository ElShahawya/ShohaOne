import { Listing } from '../types';
import { encryptLocalString, decryptLocalString } from './clientCrypto';

const LEGACY_FAVORITES_KEY = 'shaha_user_favorites';
const ENCRYPTED_FAVORITES_KEY = 'shaha_user_favorites_enc_v2';
export const MAX_FAVORITE_IDS = 300;

function sanitizeIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > 120 || seen.has(trimmed)) continue;
    seen.add(trimmed);
    clean.push(trimmed);
    if (clean.length >= MAX_FAVORITE_IDS) break;
  }
  return clean;
}

function writeEncryptedFavorites(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = sanitizeIds(ids);
    localStorage.setItem(ENCRYPTED_FAVORITES_KEY, encryptLocalString(JSON.stringify(clean)));
    if (localStorage.getItem(LEGACY_FAVORITES_KEY) !== null) {
      localStorage.removeItem(LEGACY_FAVORITES_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getFavoriteIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const encRaw = localStorage.getItem(ENCRYPTED_FAVORITES_KEY);
    if (encRaw) {
      const decrypted = decryptLocalString(encRaw);
      if (decrypted) {
        return sanitizeIds(JSON.parse(decrypted));
      }
    }

    // Transparent one-time migration from legacy plaintext storage
    const legacyRaw = localStorage.getItem(LEGACY_FAVORITES_KEY);
    if (legacyRaw) {
      const migrated = sanitizeIds(JSON.parse(legacyRaw));
      writeEncryptedFavorites(migrated);
      return migrated;
    }
    return [];
  } catch {
    return [];
  }
}

export function mergeFavoriteIds(localIds: string[], remoteIds: string[]): string[] {
  return sanitizeIds([...(localIds || []), ...(remoteIds || [])]);
}

export function setFavoriteIds(
  ids: string[],
  options: { emitEvent?: boolean; source?: 'user' | 'cloud' } = {}
): string[] {
  const clean = sanitizeIds(ids);
  writeEncryptedFavorites(clean);
  if (typeof window !== 'undefined' && options.emitEvent !== false) {
    window.dispatchEvent(
      new CustomEvent('shaha_favorites_updated', {
        detail: {
          id: '',
          listingId: '',
          isAdded: false,
          isFavorite: false,
          favorites: clean,
          source: options.source || 'user'
        }
      })
    );
  }
  return clean;
}

export function isFavorite(id: string): boolean {
  if (!id) return false;
  return getFavoriteIds().includes(id);
}

export function toggleFavorite(id: string): boolean {
  if (typeof window === 'undefined' || !id) return false;
  try {
    const ids = getFavoriteIds();
    const exists = ids.includes(id);
    const updated = exists ? ids.filter(item => item !== id) : sanitizeIds([id, ...ids]);
    const isAdded = !exists;

    writeEncryptedFavorites(updated);
    window.dispatchEvent(
      new CustomEvent('shaha_favorites_updated', {
        detail: {
          id,
          listingId: id,
          isAdded,
          isFavorite: isAdded,
          favorites: updated,
          source: 'user'
        }
      })
    );
    return isAdded;
  } catch {
    return false;
  }
}

export function getFavoriteListings(allListings: Listing[]): Listing[] {
  const ids = getFavoriteIds();
  if (ids.length === 0) return [];
  const idSet = new Set(ids);
  return allListings.filter(item => idSet.has(item.id));
}
