import { describe, expect, it } from 'vitest';
import { BACKUP_REMINDER, shouldRemindBackup, snoozeUntil } from './backupReminder';

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 9, 12);
const base = {
  sessions: 3,
  lastBackupExportMs: null,
  lastSyncMs: null,
  snoozedUntilMs: null,
  nowMs: now,
};

describe('backup reminder', () => {
  it('reminds when there are sessions and neither a backup nor a sync, ever', () => {
    expect(shouldRemindBackup(base)).toBe(true);
  });

  it('says nothing with an empty history: there is nothing to lose yet', () => {
    expect(shouldRemindBackup({ ...base, sessions: 0 })).toBe(false);
  });

  it('says nothing for 30 days after a backup, and reminds from day 31', () => {
    expect(shouldRemindBackup({ ...base, lastBackupExportMs: now - 30 * DAY })).toBe(false);
    expect(shouldRemindBackup({ ...base, lastBackupExportMs: now - 31 * DAY })).toBe(true);
  });

  it('a recent good sync counts as a backup', () => {
    expect(shouldRemindBackup({ ...base, lastSyncMs: now - 2 * DAY })).toBe(false);
    expect(shouldRemindBackup({ ...base, lastSyncMs: now - 45 * DAY })).toBe(true);
  });

  it('«Ahora no» hides it for 7 days, and it comes back after', () => {
    const until = snoozeUntil(now);
    expect(until - now).toBe(BACKUP_REMINDER.snoozeDays * DAY);
    expect(shouldRemindBackup({ ...base, snoozedUntilMs: until })).toBe(false);
    expect(shouldRemindBackup({ ...base, snoozedUntilMs: until, nowMs: until + 1 })).toBe(true);
  });
});
