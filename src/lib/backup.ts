import { differenceInCalendarDays, isValid, parseISO } from "date-fns";

export const BACKUP_REMINDER_DAYS = 14;

export function isBackupOverdue(lastExportAt: string | undefined, now = new Date()): boolean {
  if (!lastExportAt) return true;
  const last = parseISO(lastExportAt);
  if (!isValid(last)) return true;
  return differenceInCalendarDays(now, last) >= BACKUP_REMINDER_DAYS;
}
