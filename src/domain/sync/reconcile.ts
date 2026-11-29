/**
 * Sync between the browser (Dexie) and Supabase (Datos en Supabase, #63).
 * Pure logic: given what changed locally since the last push and what changed
 * remotely since the last pull, decide what to write where. One user, a few
 * computers: the most recent change of a row wins whole (never merged field by
 * field), and deletions travel as marks so they win too.
 */

/** The tables that sync, by their Dexie name, with their name in Supabase. */
export const SYNCED_TABLES = {
  workouts: 'workouts',
  history: 'sessions',
  recordings: 'recordings',
  settings: 'settings',
  plans: 'plans',
  routes: 'routes',
} as const;

export type SyncedTable = keyof typeof SYNCED_TABLES;

export const isSyncedTable = (t: string): t is SyncedTable => t in SYNCED_TABLES;

/** A row changed in this browser and not yet uploaded. */
export interface LocalChange {
  table: SyncedTable;
  id: string;
  /** When it changed here (ms). */
  modifiedAtMs: number;
  deleted: boolean;
}

/** A row as Supabase has it. */
export interface RemoteRow {
  table: SyncedTable;
  id: string;
  data: unknown;
  modifiedAtMs: number;
  /** When the server received it: the cursor for the next pull. */
  updatedAtMs: number;
  deleted: boolean;
}

export interface SyncPlan {
  /** Remote rows to write into Dexie (put, or delete when `deleted`). */
  applyLocally: RemoteRow[];
  /** Local changes to upload. */
  push: LocalChange[];
  /** Local changes dropped because the remote row is newer. */
  discard: LocalChange[];
  /** Newest `updatedAtMs` seen per table: the next pull starts after it. */
  cursors: Partial<Record<SyncedTable, number>>;
}

const key = (t: string, id: string) => `${t}\u0000${id}`;

/**
 * Reconciles local pending changes with the rows pulled since the last sync.
 * For the same row on both sides the newer `modifiedAtMs` wins; a tie keeps
 * the local change (uploading it again is harmless).
 */
export function reconcile(
  pending: readonly LocalChange[],
  pulled: readonly RemoteRow[],
  cursors: Partial<Record<SyncedTable, number>> = {},
): SyncPlan {
  const local = new Map(pending.map((c) => [key(c.table, c.id), c]));
  const applyLocally: RemoteRow[] = [];
  const discard: LocalChange[] = [];
  const next = { ...cursors };
  for (const r of pulled) {
    next[r.table] = Math.max(next[r.table] ?? 0, r.updatedAtMs);
    const mine = local.get(key(r.table, r.id));
    if (!mine) {
      applyLocally.push(r);
    } else if (r.modifiedAtMs > mine.modifiedAtMs) {
      applyLocally.push(r);
      discard.push(mine);
      local.delete(key(r.table, r.id));
    }
  }
  return { applyLocally, push: [...local.values()], discard, cursors: next };
}
