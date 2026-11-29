import {
  type LocalChange,
  type RemoteRow,
  SYNCED_TABLES,
  type SyncedTable,
  reconcile,
} from '../domain/sync/reconcile';
import type { Storage } from '../storage/repositories';

/**
 * Where synced rows live remotely. The Supabase implementation is in
 * supabaseBackend.ts; tests use an in-memory one.
 */
export interface SyncBackend {
  /** Rows of `table` the server received after `afterMs` (oldest first), at most `limit`. */
  pull(table: SyncedTable, afterMs: number, limit: number): Promise<RemoteRow[]>;
  /** Uploads rows (a deletion is a row with `deleted` and no data). */
  push(
    table: SyncedTable,
    rows: { id: string; data: unknown; modifiedAtMs: number; deleted: boolean }[],
  ): Promise<void>;
}

export interface SyncResult {
  pulled: number;
  applied: number;
  pushed: number;
  /** Local changes dropped because the other computer's change was newer. */
  discarded: number;
}

/** Rows pulled per request; recordings are big (about 460 KB per hour each). */
const PAGE: Record<SyncedTable, number> = {
  workouts: 500,
  history: 500,
  recordings: 20,
  settings: 10,
  plans: 200,
  routes: 50,
};
/** Rows uploaded per request, for the same reason. */
const PUSH_BATCH: Record<SyncedTable, number> = { ...PAGE, recordings: 5 };

const TABLES = Object.keys(SYNCED_TABLES) as SyncedTable[];

/**
 * One sync round (Datos en Supabase, #63): pull what changed remotely since
 * the cursors, reconcile with the local queue (newest change wins), write the
 * winners here, upload the rest, and only then move the cursors and clear the
 * queue. If anything fails, nothing local is lost: the queue and the cursors
 * stay as they were and the next round repeats it.
 *
 * `userId` is who is signed in: a different account than last time starts
 * from scratch (cursors reset, everything local queued to upload).
 */
export async function runSync(
  storage: Storage,
  backend: SyncBackend,
  userId: string,
  nowMs = Date.now(),
): Promise<SyncResult> {
  let meta = await storage.getSyncMeta();
  if (meta.userId !== userId) {
    await storage.enqueueAll();
    meta = { ...meta, userId, cursors: {}, lastSyncMs: null };
  }

  const pulled: RemoteRow[] = [];
  for (const table of TABLES) {
    let after = meta.cursors[table] ?? 0;
    for (;;) {
      const page = await backend.pull(table, after, PAGE[table]);
      pulled.push(...page);
      const next = Math.max(after, ...page.map((r) => r.updatedAtMs));
      // Server times have microseconds and these are milliseconds: rows in the
      // same millisecond come again; stop when a page brings nothing newer.
      if (page.length < PAGE[table] || next <= after) break;
      after = next;
    }
  }

  const pending = await storage.listOutbox();
  const plan = reconcile(pending, pulled, meta.cursors);
  await storage.applyRemote(plan.applyLocally);
  await storage.clearOutbox(plan.discard);

  const pushed: LocalChange[] = [];
  for (const table of TABLES) {
    const changes = plan.push.filter((c) => c.table === table);
    for (let i = 0; i < changes.length; i += PUSH_BATCH[table]) {
      const batch = changes.slice(i, i + PUSH_BATCH[table]);
      const rows = [];
      for (const c of batch) {
        const data = c.deleted ? undefined : await storage.getSyncedRow(table, c.id);
        // Gone locally after it was queued: upload it as deleted.
        rows.push({
          id: c.id,
          data: data ?? null,
          modifiedAtMs: c.modifiedAtMs,
          deleted: data === undefined,
        });
      }
      await backend.push(table, rows);
      pushed.push(...batch);
    }
  }

  await storage.clearOutbox(pushed);
  await storage.saveSyncMeta({ userId, cursors: plan.cursors, lastSyncMs: nowMs });
  return {
    pulled: pulled.length,
    applied: plan.applyLocally.length,
    pushed: pushed.length,
    discarded: plan.discard.length,
  };
}
