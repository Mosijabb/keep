import type { Interaction, Note, Person } from "@/lib/schema";

const stamp = "2026-01-01T00:00:00.000Z";

export function makePerson(overrides: Partial<Person> = {}): Person {
  return { id: crypto.randomUUID(), name: "Ada", tags: [], createdAt: stamp, updatedAt: stamp, ...overrides };
}

export function makeInteraction(personId: string, date: string, meaningful = true): Interaction {
  return { id: crypto.randomUUID(), personId, date, text: "Coffee", meaningful, createdAt: stamp, updatedAt: stamp };
}

export function makeNote(personId: string, overrides: Partial<Note> = {}): Note {
  return { id: crypto.randomUUID(), personId, type: "fact", text: "Likes tea", createdAt: stamp, updatedAt: stamp, ...overrides };
}
