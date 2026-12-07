import { describe, expect, it } from "vitest";
import { isBackupOverdue } from "./backup";

const now = new Date("2026-06-15T12:00:00");

describe("isBackupOverdue", () => {
  it("is overdue when there has never been a backup", () => {
    expect(isBackupOverdue(undefined, now)).toBe(true);
    expect(isBackupOverdue("not a date", now)).toBe(true);
  });

  it("is not overdue within 14 days", () => {
    expect(isBackupOverdue("2026-06-02T09:00:00", now)).toBe(false);
  });

  it("is overdue after 14 days", () => {
    expect(isBackupOverdue("2026-06-01T09:00:00", now)).toBe(true);
  });
});
