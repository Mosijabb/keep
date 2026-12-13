import { db } from "./db";
import { clearLockout } from "./lockout";
import { hashPin } from "./pin";
import type { Settings } from "./schema";

export const AUTO_LOCK_OPTIONS = [
  { seconds: 0, label: "Immediately" },
  { seconds: 60, label: "After 1 minute" },
  { seconds: 300, label: "After 5 minutes" },
  { seconds: 900, label: "After 15 minutes" },
] as const;

export const DEFAULT_SETTINGS: Settings = { id: "singleton", autoLockSeconds: 60, schemaVersion: 1 };

export async function updateSettings(patch: Partial<Omit<Settings, "id">>): Promise<void> {
  await db.transaction("rw", db.settings, async () => {
    const current = await db.settings.get("singleton");
    await db.settings.put({ ...DEFAULT_SETTINGS, ...current, ...patch, id: "singleton" });
  });
}

export async function setPin(pin: string): Promise<void> {
  const { pinHash, pinSalt } = await hashPin(pin);
  await updateSettings({ pinHash, pinSalt });
}

export async function removePin(): Promise<void> {
  await db.transaction("rw", db.settings, async () => {
    const current = await db.settings.get("singleton");
    if (!current) return;
    const next: Settings = { ...current };
    delete next.pinHash;
    delete next.pinSalt;
    await db.settings.put(next);
  });
}

/** Permanently deletes every record Keep stores on this device. */
export async function eraseAllData(): Promise<void> {
  await db.transaction("rw", [db.people, db.notes, db.interactions, db.openLoops, db.importantDates, db.settings], async () => {
    await Promise.all([
      db.people.clear(),
      db.notes.clear(),
      db.interactions.clear(),
      db.openLoops.clear(),
      db.importantDates.clear(),
      db.settings.clear(),
    ]);
  });
  clearLockout();
}
