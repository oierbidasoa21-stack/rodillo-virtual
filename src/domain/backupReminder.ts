/**
 * When to remind the user to export a backup (T19, step 4): a gentle notice if there is
 * something worth keeping (at least one session in the history), the last backup is old
 * (or there is none) and the data has not been synced to Supabase lately either (a good
 * sync is a copy already). «Ahora no» hides it for a while.
 */
export const BACKUP_REMINDER = {
  /** A backup or a sync older than this is old. */
  afterDays: 30,
  /** «Ahora no» hides the notice this long. */
  snoozeDays: 7,
} as const;

const DAY_MS = 86_400_000;

export interface BackupReminderInput {
  sessions: number;
  lastBackupExportMs: number | null;
  lastSyncMs: number | null;
  snoozedUntilMs: number | null;
  nowMs: number;
}

export function shouldRemindBackup(i: BackupReminderInput): boolean {
  if (i.sessions < 1) return false;
  if (i.snoozedUntilMs !== null && i.nowMs < i.snoozedUntilMs) return false;
  const old = (ms: number | null) =>
    ms === null || i.nowMs - ms > BACKUP_REMINDER.afterDays * DAY_MS;
  return old(i.lastBackupExportMs) && old(i.lastSyncMs);
}

/** Until when «Ahora no» hides the notice. */
export function snoozeUntil(nowMs: number): number {
  return nowMs + BACKUP_REMINDER.snoozeDays * DAY_MS;
}
