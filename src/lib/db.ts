import Dexie, { type Table } from "dexie";
import type { Person, Note, Interaction, OpenLoop, ImportantDate, Settings } from "./schema";
import { isBefore, isValid, parseISO, startOfDay } from "date-fns";

export class KeepDatabase extends Dexie {
  people!: Table<Person, string>;
  notes!: Table<Note, string>;
  interactions!: Table<Interaction, string>;
  openLoops!: Table<OpenLoop, string>;
  importantDates!: Table<ImportantDate, string>;
  settings!: Table<Settings, string>;

  constructor() {
    super("KeepDatabase");
    this.version(1).stores({
      people: "id, name, *tags, snoozedUntil, plannedContactAt",
      notes: "id, personId, type, createdAt",
      interactions: "id, personId, date, meaningful",
      openLoops: "id, personId, status, direction, dueAt",
      importantDates: "id, personId, date",
      settings: "id"
    });
  }
}

export const db = new KeepDatabase();

const nameCollator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

/**
 * Everyone, in alphabetical order. The `name` index sorts by code point
 * ("Zoe" before "alice", "Émile" last), so sort in the user's locale instead.
 */
export async function getPeopleByName(): Promise<Person[]> {
  const people = await db.people.toArray();
  return people.sort((left, right) => nameCollator.compare(left.name, right.name));
}

/** Newest first; logs that share a date (all logs for one day do) fall back to when they were written. */
export function compareInteractionsNewestFirst(left: Interaction, right: Interaction): number {
  return right.date.localeCompare(left.date) || right.createdAt.localeCompare(left.createdAt);
}

export async function getLatestMeaningfulContact(personId: string): Promise<Interaction | undefined> {
  const interactions = await db.interactions
    .where("personId")
    .equals(personId)
    .filter(i => i.meaningful === true)
    .sortBy("date");
  return interactions.reverse()[0];
}

export async function isPersonDueForContact(person: Person, today = new Date()): Promise<boolean> {
  if (!person.contactIntervalDays) return false;

  const todayStart = startOfDay(today);

  if (person.snoozedUntil) {
    const snoozeDate = startOfDay(parseISO(person.snoozedUntil));
    if (isBefore(todayStart, snoozeDate)) return false;
  }

  const lastMeaningful = await getLatestMeaningfulContact(person.id);
  if (!lastMeaningful) return true;

  const lastContactDate = startOfDay(parseISO(lastMeaningful.date));
  const nextDueDate = new Date(lastContactDate);
  nextDueDate.setDate(nextDueDate.getDate() + person.contactIntervalDays);

  // An unreadable date or an absurd cadence must not make someone permanently due.
  if (!isValid(nextDueDate)) return false;
  return !isBefore(todayStart, nextDueDate);
}