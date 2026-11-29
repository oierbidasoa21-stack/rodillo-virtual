import type { SupabaseClient } from '@supabase/supabase-js';
import { type RemoteRow, SYNCED_TABLES, type SyncedTable } from '../domain/sync/reconcile';
import type { SyncBackend } from './sync';

interface Row {
  id: string;
  data: unknown;
  modified_at: string;
  updated_at: string;
  deleted: boolean;
}

/**
 * The synced tables in the user's Supabase project (supabase/migrations).
 * Row Level Security limits every query to the signed-in user's rows; the
 * user id is sent on upload only so the (user_id, id) conflict target matches.
 */
export function supabaseBackend(client: SupabaseClient, userId: string): SyncBackend {
  return {
    async pull(table: SyncedTable, afterMs: number, limit: number): Promise<RemoteRow[]> {
      const { data, error } = await client
        .from(SYNCED_TABLES[table])
        .select('id, data, modified_at, updated_at, deleted')
        .gt('updated_at', new Date(afterMs).toISOString())
        .order('updated_at', { ascending: true })
        .limit(limit);
      if (error) throw new Error(error.message);
      return ((data ?? []) as Row[]).map((r) => ({
        table,
        id: r.id,
        data: r.data,
        modifiedAtMs: Date.parse(r.modified_at),
        updatedAtMs: Date.parse(r.updated_at),
        deleted: r.deleted,
      }));
    },
    async push(table, rows) {
      if (!rows.length) return;
      const { error } = await client.from(SYNCED_TABLES[table]).upsert(
        rows.map((r) => ({
          user_id: userId,
          id: r.id,
          // A deletion keeps no data (the column cannot be null).
          data: r.deleted ? {} : r.data,
          modified_at: new Date(r.modifiedAtMs).toISOString(),
          deleted: r.deleted,
        })),
        { onConflict: 'user_id,id' },
      );
      if (error) throw new Error(error.message);
    },
  };
}
