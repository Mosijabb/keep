import { db } from "./db";
import { BackupSchema, type Settings } from "./schema";
import { DEFAULT_SETTINGS } from "./settings";

// The privacy-lock PIN is device-specific: it is never written to a backup
// (a short PIN hash is trivially brute-forced offline, and people reuse PINs)
// and importing a backup never changes the PIN on this device.
function withoutPin(settings: Settings): Settings {
  const copy = { ...settings };
  delete copy.pinHash;
  delete copy.pinSalt;
  return copy;
}

export async function exportAppData(): Promise<string> {
  const exportedAt = new Date().toISOString();
  const data = await db.transaction(
    "rw",
    [db.people, db.notes, db.interactions, db.openLoops, db.importantDates, db.settings],
    async () => {
      const people = await db.people.toArray();
      const notes = await db.notes.toArray();
      const interactions = await db.interactions.toArray();
      const openLoops = await db.openLoops.toArray();
      const importantDates = await db.importantDates.toArray();
      const existingSettings = await db.settings.get("singleton");
      const settings: Settings = { ...DEFAULT_SETTINGS, ...existingSettings, lastExportAt: exportedAt };

      await db.settings.put(settings);

      return {
        schemaVersion: 1,
        exportedAt,
        people,
        notes,
        interactions,
        openLoops,
        importantDates,
        settings: withoutPin(settings),
      };
    }
  );

  return JSON.stringify(data, null, 2);
}

export async function importAppData(jsonString: string, mode: "merge" | "replace"): Promise<void> {
  const parsed = JSON.parse(jsonString);
  const validated = BackupSchema.parse(parsed);

  await db.transaction("rw", [db.people, db.notes, db.interactions, db.openLoops, db.importantDates, db.settings], async () => {
    const localSettings = await db.settings.get("singleton");

    if (mode === "replace") {
      await db.people.clear();
      await db.notes.clear();
      await db.interactions.clear();
      await db.openLoops.clear();
      await db.importantDates.clear();
      await db.settings.clear();
    }

    await db.people.bulkPut(validated.people);
    await db.notes.bulkPut(validated.notes);
    await db.interactions.bulkPut(validated.interactions);
    await db.openLoops.bulkPut(validated.openLoops);
    await db.importantDates.bulkPut(validated.importantDates);

    const base: Settings = validated.settings ? withoutPin(validated.settings) : { ...DEFAULT_SETTINGS, ...(mode === "merge" ? localSettings : undefined) };
    const next: Settings = { ...base };
    if (localSettings?.pinHash && localSettings.pinSalt) {
      next.pinHash = localSettings.pinHash;
      next.pinSalt = localSettings.pinSalt;
    }
    if (validated.settings || localSettings?.pinHash) {
      await db.settings.put(next);
    }
  });
}
