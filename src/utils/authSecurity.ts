// DevMeDoAnDrOiD
/**
 * SHAHA ONE Authentication Security Engine
 * - Client-side Brute-Force lockout with exponential backoff (per-identifier + global)
 * - Password strength scoring (OWASP ASVS V2 aligned)
 * - Password-reset email cooldown to prevent email flooding
 */

const BRUTE_STORAGE_KEY = 'shaha_auth_bf_v1';
const RESET_COOLDOWN_KEY = 'shaha_auth_reset_cd_v1';

interface AttemptBucket {
  failures: number;
  blockedUntil: number;
  lastAttemptAt: number;
}

type BruteStore = Record<string, AttemptBucket>;

function readBruteStore(): BruteStore {
  try {
    const raw = localStorage.getItem(BRUTE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as BruteStore;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeBruteStore(store: BruteStore): void {
  try {
    // Prune expired buckets older than 2 hours
    const now = Date.now();
    const cleaned: BruteStore = {};
    for (const [k, v] of Object.entries(store)) {
      if (v && (v.blockedUntil > now || now - v.lastAttemptAt < 2 * 60 * 60 * 1000)) {
        cleaned[k] = v;
      }
    }
    localStorage.setItem(BRUTE_STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // ignore storage errors
  }
}

function normalizeIdentifier(identifier: string): string {
  return identifier.trim().toLowerCase().slice(0, 160) || '__global__';
}

export interface LockoutStatus {
  allowed: boolean;
  remainingSeconds: number;
  failures: number;
  attemptsLeftBeforeLock: number;
}

export function checkAuthLockout(identifier: string): LockoutStatus {
  const store = readBruteStore();
  const key = normalizeIdentifier(identifier);
  const now = Date.now();
  const bucket = store[key];
  const globalBucket = store['__global__'];

  const activeBlockUntil = Math.max(bucket?.blockedUntil || 0, globalBucket?.blockedUntil || 0);
  if (activeBlockUntil > now) {
    return {
      allowed: false,
      remainingSeconds: Math.max(1, Math.ceil((activeBlockUntil - now) / 1000)),
      failures: Math.max(bucket?.failures || 0, globalBucket?.failures || 0),
      attemptsLeftBeforeLock: 0
    };
  }

  const failures = bucket?.failures || 0;
  return {
    allowed: true,
    remainingSeconds: 0,
    failures,
    attemptsLeftBeforeLock: Math.max(0, 5 - failures)
  };
}

export function recordFailedAuthAttempt(identifier: string): LockoutStatus {
  const store = readBruteStore();
  const key = normalizeIdentifier(identifier);
  const now = Date.now();

  const bump = (bucketKey: string, threshold: number) => {
    const prev = store[bucketKey];
    const resetWindow = prev && now - prev.lastAttemptAt > 30 * 60 * 1000;
    const failures = (resetWindow ? 0 : prev?.failures || 0) + 1;
    let blockedUntil = prev?.blockedUntil && prev.blockedUntil > now ? prev.blockedUntil : 0;

    if (failures >= threshold + 5) {
      blockedUntil = now + 30 * 60 * 1000; // 30 minutes
    } else if (failures >= threshold + 3) {
      blockedUntil = now + 15 * 60 * 1000; // 15 minutes
    } else if (failures >= threshold) {
      blockedUntil = now + 5 * 60 * 1000; // 5 minutes
    }

    store[bucketKey] = { failures, blockedUntil, lastAttemptAt: now };
  };

  bump(key, 5);
  bump('__global__', 10);
  writeBruteStore(store);

  return checkAuthLockout(identifier);
}

export function clearAuthAttempts(identifier: string): void {
  const store = readBruteStore();
  const key = normalizeIdentifier(identifier);
  delete store[key];
  delete store['__global__'];
  writeBruteStore(store);
}

export function checkPasswordResetCooldown(email: string): { allowed: boolean; remainingSeconds: number } {
  try {
    const raw = localStorage.getItem(RESET_COOLDOWN_KEY);
    if (!raw) return { allowed: true, remainingSeconds: 0 };
    const map = JSON.parse(raw) as Record<string, number>;
    const until = map[normalizeIdentifier(email)] || 0;
    const now = Date.now();
    if (until > now) {
      return { allowed: false, remainingSeconds: Math.ceil((until - now) / 1000) };
    }
  } catch {}
  return { allowed: true, remainingSeconds: 0 };
}

export function markPasswordResetSent(email: string, cooldownSeconds = 60): void {
  try {
    const raw = localStorage.getItem(RESET_COOLDOWN_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[normalizeIdentifier(email)] = Date.now() + cooldownSeconds * 1000;
    localStorage.setItem(RESET_COOLDOWN_KEY, JSON.stringify(map));
  } catch {}
}

export interface PasswordStrengthReport {
  score: 0 | 1 | 2 | 3 | 4;
  labelAr: string;
  colorClass: string;
  checks: {
    minLength: boolean;
    hasLetter: boolean;
    hasNumber: boolean;
    hasMixedOrSymbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthReport {
  const checks = {
    minLength: password.length >= 8,
    hasLetter: /[a-zA-Z\u0600-\u06FF]/.test(password),
    hasNumber: /\d/.test(password),
    hasMixedOrSymbol:
      (/[a-z]/.test(password) && /[A-Z]/.test(password)) || /[^a-zA-Z0-9\s]/.test(password)
  };

  if (!password) {
    return { score: 0, labelAr: '', colorClass: 'bg-slate-300', checks };
  }

  let raw = 0;
  if (password.length >= 6) raw += 1;
  if (checks.minLength) raw += 1;
  if (checks.hasLetter && checks.hasNumber) raw += 1;
  if (checks.hasMixedOrSymbol) raw += 1;

  const score = Math.min(4, Math.max(1, raw)) as 1 | 2 | 3 | 4;
  if (score === 1) {
    return { score, labelAr: 'ضعيفة', colorClass: 'bg-rose-500', checks };
  }
  if (score === 2) {
    return { score, labelAr: 'متوسطة', colorClass: 'bg-amber-500', checks };
  }
  if (score === 3) {
    return { score, labelAr: 'جيدة', colorClass: 'bg-teal-500', checks };
  }
  return { score, labelAr: 'قوية جدًا', colorClass: 'bg-emerald-500', checks };
}

export function isValidEmailAddress(email: string): boolean {
  const clean = email.trim();
  return clean.length >= 5 && clean.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

export function formatLockoutCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins > 0) {
    return `${mins}:${secs.toString().padStart(2, '0')} دقيقة`;
  }
  return `${secs} ثانية`;
}
