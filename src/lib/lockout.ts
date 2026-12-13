// Wrong-PIN throttling. The counter lives in localStorage so that reloading the
// page (or relaunching the installed app) doesn't hand out fresh attempts, and
// it is never part of a backup. After FREE_ATTEMPTS misses each further miss
// doubles the wait: 30 s, 1 min, 2 min, … up to an hour.

const STORAGE_KEY = "keep.pinLockout";
export const FREE_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 30_000;
const MAX_LOCKOUT_MS = 60 * 60_000;

export interface LockoutState {
  failures: number;
  blockedUntil: number;
}

// Used when localStorage is unavailable, so throttling still works for this session.
let inMemory: LockoutState = { failures: 0, blockedUntil: 0 };

export function readLockout(): LockoutState {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (saved && typeof saved === "object") {
      const { failures, blockedUntil } = saved as Record<string, unknown>;
      if (typeof failures === "number" && Number.isFinite(failures) && typeof blockedUntil === "number" && Number.isFinite(blockedUntil)) {
        return { failures, blockedUntil };
      }
    }
    return { failures: 0, blockedUntil: 0 };
  } catch {
    // Storage unavailable (or an unreadable value): fall back to this session's count.
    return inMemory;
  }
}

export function recordFailedAttempt(now = Date.now()): LockoutState {
  const failures = readLockout().failures + 1;
  const blockedUntil = failures >= FREE_ATTEMPTS
    ? now + Math.min(BASE_LOCKOUT_MS * 2 ** (failures - FREE_ATTEMPTS), MAX_LOCKOUT_MS)
    : 0;
  const state = { failures, blockedUntil };
  inMemory = state;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable: the in-memory result still applies for this session.
  }
  return state;
}

export function clearLockout(): void {
  inMemory = { failures: 0, blockedUntil: 0 };
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}

/** "30 seconds", "2 minutes": how long until the next attempt is allowed. */
export function describeWait(ms: number): string {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  if (seconds < 90) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minutes`;
}
