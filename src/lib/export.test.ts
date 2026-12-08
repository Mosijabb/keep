import { describe, expect, it } from "vitest";
import { db } from "./db";
import { exportAppData, importAppData } from "./export";
import { BackupSchema } from "./schema";
import { setPin, updateSettings } from "./settings";
import { makeInteraction, makeNote, makePerson } from "@/test/fixtures";

async function seed() {
  const person = makePerson({ name: "Grace", tags: ["work"], contactIntervalDays: 14 });
  await db.people.add(person);
  await db.notes.add(makeNote(person.id, { type: "sensitive", text: "Private detail" }));
  await db.interactions.add(makeInteraction(person.id, "2026-06-01"));
  return person;
}

describe("backup export and import", () => {
  it("round-trips all data in replace mode", async () => {
    const person = await seed();
    const backup = await exportAppData();

    await db.people.add(makePerson({ name: "Not in backup" }));
    await importAppData(backup, "replace");

    const people = await db.people.toArray();
    expect(people.map((p) => p.name)).toEqual(["Grace"]);
    expect(people[0]).toEqual(person);
    expect(await db.notes.count()).toBe(1);
    expect(await db.interactions.count()).toBe(1);
  });

  it("keeps local-only records in merge mode and adds the backup's", async () => {
    await seed();
    const backup = await exportAppData();
    await db.people.add(makePerson({ name: "Local only" }));
    await db.people.where("name").equals("Grace").delete();

    await importAppData(backup, "merge");

    const names = (await db.people.toArray()).map((p) => p.name).sort();
    expect(names).toEqual(["Grace", "Local only"]);
  });

  it("merge never rolls back edits made after the backup", async () => {
    const person = await seed();
    const loop = { id: crypto.randomUUID(), personId: person.id, description: "Send the article", direction: "I_owe" as const, status: "open" as const, createdAt: person.createdAt, updatedAt: person.updatedAt };
    await db.openLoops.add(loop);
    const backup = await exportAppData();

    const later = "2026-02-01T00:00:00.000Z";
    await db.openLoops.update(loop.id, { status: "completed", completedAt: later, updatedAt: later });
    await db.people.update(person.id, { name: "Grace Hopper", updatedAt: later });

    await importAppData(backup, "merge");

    expect((await db.openLoops.get(loop.id))?.status).toBe("completed");
    expect((await db.people.get(person.id))?.name).toBe("Grace Hopper");
  });

  it("merge takes the backup's copy when it is the newer one", async () => {
    const person = await seed();
    const backup = JSON.parse(await exportAppData());
    backup.people[0] = { ...backup.people[0], name: "Grace (from phone)", updatedAt: "2026-03-01T00:00:00.000Z" };

    await importAppData(JSON.stringify(backup), "merge");

    expect((await db.people.get(person.id))?.name).toBe("Grace (from phone)");
  });

  it("merge keeps this device's settings and adds the backup's custom prompts", async () => {
    await updateSettings({ autoLockSeconds: 0, customPrompts: [{ id: "local", category: "reflect", text: "Local prompt" }] });
    const backup = JSON.parse(await exportAppData());
    backup.settings = { ...backup.settings, autoLockSeconds: 900, lastExportAt: "2030-01-01T00:00:00.000Z", customPrompts: [{ id: "phone", category: "remember", text: "Phone prompt" }] };
    const before = await db.settings.get("singleton");

    await importAppData(JSON.stringify(backup), "merge");

    const after = await db.settings.get("singleton");
    expect(after?.autoLockSeconds).toBe(0);
    expect(after?.lastExportAt).toBe(before?.lastExportAt);
    expect(after?.customPrompts?.map((prompt) => prompt.id)).toEqual(["local", "phone"]);
  });

  it("records the export time and the backup validates against its schema", async () => {
    await seed();
    const backup = JSON.parse(await exportAppData());
    expect(() => BackupSchema.parse(backup)).not.toThrow();
    const settings = await db.settings.get("singleton");
    expect(settings?.lastExportAt).toBe(backup.exportedAt);
  });

  it("never exports the PIN and keeps the device PIN on import", async () => {
    await seed();
    await setPin("2468");
    const before = await db.settings.get("singleton");
    const backup = await exportAppData();
    expect(backup).not.toContain("pinHash");
    expect(backup).not.toContain("pinSalt");

    await importAppData(backup, "replace");
    const after = await db.settings.get("singleton");
    expect(after?.pinHash).toBe(before?.pinHash);
    expect(after?.pinSalt).toBe(before?.pinSalt);
  });

  it("ignores a PIN present in an imported file", async () => {
    await updateSettings({ autoLockSeconds: 300 });
    const backup = JSON.parse(await exportAppData());
    backup.settings.pinHash = "pbkdf2-sha256$1$AAAA";
    backup.settings.pinSalt = "AAAA";
    await importAppData(JSON.stringify(backup), "replace");
    const settings = await db.settings.get("singleton");
    expect(settings?.pinHash).toBeUndefined();
    expect(settings?.autoLockSeconds).toBe(300);
  });

  it("imports a backup made before settings existed", async () => {
    const legacy = { schemaVersion: 1, exportedAt: "2026-01-01T00:00:00.000Z", people: [], notes: [], interactions: [], openLoops: [], importantDates: [] };
    await expect(importAppData(JSON.stringify(legacy), "replace")).resolves.toBeUndefined();
  });
});

describe("BackupSchema", () => {
  const valid = { schemaVersion: 1, exportedAt: "x", people: [], notes: [], interactions: [], openLoops: [], importantDates: [] };

  it("rejects input that is not a Keep backup", () => {
    expect(() => BackupSchema.parse({ hello: "world" })).toThrow();
    expect(() => BackupSchema.parse([])).toThrow();
  });

  it("rejects dates the app can't read and impossible cadences", () => {
    const person = { id: "1", name: "Ada", tags: [], createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" };
    expect(() => BackupSchema.parse({ ...valid, people: [person] })).not.toThrow();
    for (const contactIntervalDays of [0, -3, 2.5, 99_999_999]) {
      expect(() => BackupSchema.parse({ ...valid, people: [{ ...person, contactIntervalDays }] })).toThrow();
    }
    const badDate = { id: "i", personId: "1", date: "next tuesday", text: "x", meaningful: true, createdAt: person.createdAt, updatedAt: person.updatedAt };
    expect(() => BackupSchema.parse({ ...valid, interactions: [badDate] })).toThrow();
    expect(() => BackupSchema.parse({ ...valid, interactions: [{ ...badDate, date: "2026-06-01" }] })).not.toThrow();
  });

  it("rejects records with invalid fields", () => {
    const badNote = { ...valid, notes: [{ id: "1", personId: "p", type: "secret", text: "x", createdAt: "x", updatedAt: "x" }] };
    expect(() => BackupSchema.parse(badNote)).toThrow();
    const badPerson = { ...valid, people: [{ id: "1", name: 42, tags: [], createdAt: "x", updatedAt: "x" }] };
    expect(() => BackupSchema.parse(badPerson)).toThrow();
  });

  it("rejects invalid JSON during import without touching data", async () => {
    await seed();
    await expect(importAppData("{not json", "replace")).rejects.toThrow();
    await expect(importAppData(JSON.stringify({ people: "nope" }), "replace")).rejects.toThrow();
    expect(await db.people.count()).toBe(1);
  });
});
