import { describe, expect, it } from "vitest";
import { db, isPersonDueForContact } from "./db";
import { makeInteraction, makePerson } from "@/test/fixtures";

const today = new Date(2026, 5, 15, 12); // 15 June 2026, local time

describe("isPersonDueForContact", () => {
  it("is never due without a contact interval", async () => {
    const person = makePerson();
    await db.people.add(person);
    expect(await isPersonDueForContact(person, today)).toBe(false);
  });

  it("is due when there has never been a meaningful contact", async () => {
    const person = makePerson({ contactIntervalDays: 7 });
    await db.people.add(person);
    expect(await isPersonDueForContact(person, today)).toBe(true);
  });

  it("is not due while snoozed", async () => {
    const person = makePerson({ contactIntervalDays: 7, snoozedUntil: "2026-06-20" });
    await db.people.add(person);
    expect(await isPersonDueForContact(person, today)).toBe(false);
  });

  it("is due once the snooze has passed", async () => {
    const person = makePerson({ contactIntervalDays: 7, snoozedUntil: "2026-06-10" });
    await db.people.add(person);
    expect(await isPersonDueForContact(person, today)).toBe(true);
  });

  it("is due when the interval has elapsed since the last meaningful contact", async () => {
    const person = makePerson({ contactIntervalDays: 7 });
    await db.people.add(person);
    await db.interactions.add(makeInteraction(person.id, "2026-06-08"));
    expect(await isPersonDueForContact(person, today)).toBe(true);
  });

  it("is not due before the interval has elapsed", async () => {
    const person = makePerson({ contactIntervalDays: 7 });
    await db.people.add(person);
    await db.interactions.add(makeInteraction(person.id, "2026-06-12"));
    expect(await isPersonDueForContact(person, today)).toBe(false);
  });

  it("ignores interactions that were not meaningful", async () => {
    const person = makePerson({ contactIntervalDays: 7 });
    await db.people.add(person);
    await db.interactions.bulkAdd([
      makeInteraction(person.id, "2026-06-01"),
      makeInteraction(person.id, "2026-06-14", false),
    ]);
    expect(await isPersonDueForContact(person, today)).toBe(true);
  });
});
