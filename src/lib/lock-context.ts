import { createContext, useContext } from "react";

export interface LockControls {
  /** True when a PIN is configured on this device. */
  hasPin: boolean;
  /** Show the lock screen now. */
  lockNow: () => void;
  /** Keep the session unlocked (call before setting a new PIN). */
  markUnlocked: () => void;
}

export const LockContext = createContext<LockControls>({
  hasPin: false,
  lockNow: () => undefined,
  markUnlocked: () => undefined,
});

export function useLock(): LockControls {
  return useContext(LockContext);
}
