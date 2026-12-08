import type { Table } from "dexie";
import { db } from "./db";
import { BackupSchema, type CustomPrompt, type Settings } from "./schema";
import { DEFAULT_SETTINGS } from "./settings";

interface Versioned {
  id: string;
  updatedAt: string;
}

function editedAt(record: Versioned): number {
  const time = Date.parse(record.updatedAt);
  return Number.isNaN(time) ? -Infinity : time;
}

/**
 * Merge keeps whichever copy of each record was edited last, so restoring an
 * older backup never rolls back changes made on this device since then.
 * On a tie the device's copy stays.
 */
async function putNewer<T extends Versioned>(table: Table<T, string>, incoming: T[]): Promise<void> {
  if (incoming.length === 0) return;
  const existing = await table.bulkGet(incoming.map((record) => record.id));
  const newer = incoming.filter((record, index) => {
    const local = existing[index];
    return !local || editedAt(record) > editedAt(local);
  });
  await table.bulkPut(newer);
}

/** This device's prompts, plus any from the backup it doesn't have yet. */
function mergePrompts(local: CustomPrompt[] = [], incoming: CustomPrompt[] = []): CustomPrompt[] | undefined {
  const known = new Set(local.map((prompt) => prompt.id));
  const merged = [...local, ...incoming.filter((prompt) => !known.has(prompt.id))];
  return merged.length > 0 ? merged : undefined;
}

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

    await putNewer(db.people, validated.people);
    await putNewer(db.notes, validated.notes);
    await putNewer(db.interactions, validated.interactions);
    await putNewer(db.openLoops, validated.openLoops);
    await putNewer(db.importantDates, validated.importantDates);

    let next: Settings;
    if (mode === "replace") {
      next = validated.settings ? withoutPin(validated.settings) : { ...DEFAULT_SETTINGS };
    } else {
      // Merge keeps this device's preferences (auto-lock, last backup time) and
      // only adds custom prompts it doesn't already have.
      next = { ...DEFAULT_SETTINGS, ...localSettings };
      const customPrompts = mergePrompts(localSettings?.customPrompts, validated.settings?.customPrompts);
      if (customPrompts) next.customPrompts = customPrompts;
    }
    delete next.pinHash;
    delete next.pinSalt;
    if (localSettings?.pinHash && localSettings.pinSalt) {
      next.pinHash = localSettings.pinHash;
      next.pinSalt = localSettings.pinSalt;
    }
    await db.settings.put(next);
  });
}
