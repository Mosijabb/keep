import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { LockContext } from "@/lib/lock-context";
import LockScreen from "./LockScreen";

/**
 * Privacy screen: when a PIN is set, the app content is not rendered until the
 * PIN is entered, and it re-locks after being hidden for `autoLockSeconds`.
 * This hides data from casual onlookers; it does not encrypt IndexedDB.
 *
 * Once unlocked, the app stays mounted (just hidden) while re-locked, so a
 * half-written note or a restore waiting on the file picker survives the lock.
 */
export default function LockGate({ children }: { children: ReactNode }) {
  const settings = useLiveQuery(async () => (await db.settings.get("singleton")) ?? null, [], undefined);
  const [unlocked, setUnlocked] = useState(false);
  const [everUnlocked, setEverUnlocked] = useState(false);
  const hiddenAt = useRef<number | null>(null);

  const hasPin = Boolean(settings?.pinHash && settings?.pinSalt);
  const autoLockSeconds = settings?.autoLockSeconds ?? 60;

  useEffect(() => {
    if (!hasPin) return;
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") {
        hiddenAt.current = Date.now();
        if (autoLockSeconds === 0) setUnlocked(false);
        return;
      }
      if (hiddenAt.current !== null && Date.now() - hiddenAt.current >= autoLockSeconds * 1000) {
        setUnlocked(false);
      }
      hiddenAt.current = null;
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [hasPin, autoLockSeconds]);

  const unlock = useCallback(() => {
    setUnlocked(true);
    setEverUnlocked(true);
  }, []);

  const controls = useMemo(() => ({
    hasPin,
    lockNow: () => setUnlocked(false),
    markUnlocked: unlock,
  }), [hasPin, unlock]);

  if (settings === undefined) return null;
  const locked = Boolean(hasPin && !unlocked && settings?.pinHash && settings.pinSalt);
  const showApp = !locked || everUnlocked;

  // Both children keep their positions in every state, so React keeps the
  // app's state while the lock screen is up.
  return (
    <>
      {showApp && (
        <div className={locked ? "hidden" : "contents"}>
          <LockContext.Provider value={controls}>{children}</LockContext.Provider>
        </div>
      )}
      {locked && settings?.pinHash && settings.pinSalt && (
        <LockScreen onUnlock={unlock} pinHash={settings.pinHash} pinSalt={settings.pinSalt} />
      )}
    </>
  );
}
