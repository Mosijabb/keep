import { describe, expect, it } from "vitest";
import { compareInteractionsNewestFirst, db, getPeopleByName, isPersonDueForContact } from "./db";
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

describe("people order and invalid data", () => {
  it("sorts names alphabetically regardless of case and accents", async () => {
    for (const name of ["bob", "Zoe", "Émile", "alice", "Adam"]) await db.people.add(makePerson({ name }));
    expect((await getPeopleByName()).map((person) => person.name)).toEqual(["Adam", "alice", "bob", "Émile", "Zoe"]);
  });

  it("an absurd cadence does not make someone permanently due", async () => {
    const person = makePerson({ contactIntervalDays: 99_999_999 });
    await db.people.add(person);
    await db.interactions.add(makeInteraction(person.id, "2026-06-01"));
    expect(await isPersonDueForContact(person, today)).toBe(false);
  });

  it("orders same-day logs by when they were written", () => {
    const first = { ...makeInteraction("p", "2026-06-01T12:00:00.000Z"), createdAt: "2026-06-01T08:00:00.000Z" };
    const second = { ...makeInteraction("p", "2026-06-01T12:00:00.000Z"), createdAt: "2026-06-01T09:00:00.000Z" };
    const older = { ...makeInteraction("p", "2026-05-30T12:00:00.000Z"), createdAt: "2026-06-01T10:00:00.000Z" };
    expect([first, older, second].sort(compareInteractionsNewestFirst)).toEqual([second, first, older]);
  });
});
