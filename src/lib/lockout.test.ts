import { beforeEach, describe, expect, it, vi } from "vitest";
import { FREE_ATTEMPTS, clearLockout, describeWait, readLockout, recordFailedAttempt } from "./lockout";

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() { return items.size; },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => { items.delete(key); },
    setItem: (key, value) => { items.set(key, String(value)); },
  };
}

describe("PIN lockout", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
    clearLockout();
  });

  it("allows the free attempts, then blocks with a growing wait", () => {
    const now = 1_000_000;
    for (let i = 1; i < FREE_ATTEMPTS; i++) expect(recordFailedAttempt(now).blockedUntil).toBe(0);
    expect(recordFailedAttempt(now).blockedUntil).toBe(now + 30_000);
    expect(recordFailedAttempt(now).blockedUntil).toBe(now + 60_000);
    expect(recordFailedAttempt(now).blockedUntil).toBe(now + 120_000);
  });

  it("survives a reload: the count is read back from storage", () => {
    for (let i = 0; i < FREE_ATTEMPTS; i++) recordFailedAttempt();
    // A fresh read (as after a reload) still sees the lockout.
    expect(readLockout().failures).toBe(FREE_ATTEMPTS);
    expect(readLockout().blockedUntil).toBeGreaterThan(Date.now());
  });

  it("caps the wait at an hour and clears on success", () => {
    let state = readLockout();
    for (let i = 0; i < 30; i++) state = recordFailedAttempt(0);
    expect(state.blockedUntil).toBe(60 * 60_000);
    clearLockout();
    expect(readLockout()).toEqual({ failures: 0, blockedUntil: 0 });
  });

  it("still throttles when storage is unavailable", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); }, removeItem: () => undefined });
    clearLockout();
    let state = readLockout();
    for (let i = 0; i < FREE_ATTEMPTS; i++) state = recordFailedAttempt();
    expect(state.blockedUntil).toBeGreaterThan(Date.now());
  });

  it("describes waits in seconds, then minutes", () => {
    expect(describeWait(30_000)).toBe("30 seconds");
    expect(describeWait(120_000)).toBe("2 minutes");
  });
});
