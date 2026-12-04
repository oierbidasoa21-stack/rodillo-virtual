import type { SessionSummary } from '../domain/metrics/summary';
import type { Route } from '../domain/route/route';
import { migrateWorkout } from '../domain/workout/migrate';
import type { Workout } from '../domain/workout/types';
import type { SessionRecording, SessionSnapshot } from '../recording/session';
import type { TrainingPlan } from '../domain/plan/plan';
import type { LocalChange, RemoteRow, SyncedTable } from '../domain/sync/reconcile';
import {
  IN_PROGRESS_KEY,
  RodilloDb,
  type RouteLandscape,
  type RouteBuildings,
  type RouteOsm,
  SETTINGS_KEY,
  SYNC_META_KEY,
  type SyncMeta,
} from './db';
import { parseSyncedRow } from './backup';
import { type AppSettings, normalizeSettings } from './settings';

let localChangeListener: (() => void) | null = null;

/**
 * Called after every committed write to a synced table (Datos en Supabase):
 * the cloud layer uses it to sync soon after a change. Rows written from
 * Supabase (applyRemote) do not call it.
 */
export function setLocalChangeListener(fn: (() => void) | null): void {
  localChangeListener = fn;
}

/** Data access for the app. Takes the database so tests can use a throwaway one. */
export function createStorage(db: RodilloDb) {
  /** Primary key of each synced table, to read a row's id. */
  const ID_OF: Record<SyncedTable, (row: Record<string, unknown>) => string> = {
    workouts: (r) => String(r.id),
    history: (r) => String(r.id),
    recordings: (r) => String(r.sessionId),
    settings: () => SETTINGS_KEY,
    plans: (r) => String(r.id),
    routes: (r) => String(r.id),
  };
  const synced = (t: SyncedTable) => db.table(t);

  /** Queues a change to upload (Datos en Supabase). Call inside the write's transaction. */
  const mark = (table: SyncedTable, ids: readonly string[], deleted = false) =>
    db.syncOutbox.bulkPut(ids.map((id) => ({ table, id, modifiedAtMs: Date.now(), deleted })));

  /** Writes to a synced table and queues the change, all or nothing. */
  const write = async (tables: SyncedTable[], fn: () => Promise<void>) => {
    await db.transaction('rw', [...tables.map(synced), db.syncOutbox], fn);
    localChangeListener?.();
  };

  return {
    /** Normalised on read too, so a half-migrated or hand-edited row can't break the app. */
    listWorkouts: async (): Promise<Workout[]> =>
      (await db.workouts.toArray()).map(migrateWorkout).filter((w): w is Workout => w !== null),
    saveWorkout: (workout: Workout): Promise<void> =>
      write(['workouts'], async () => {
        await db.workouts.put(workout);
        await mark('workouts', [workout.id]);
      }),
    deleteWorkout: (id: string): Promise<void> =>
      write(['workouts'], async () => {
        await db.workouts.delete(id);
        await mark('workouts', [id], true);
      }),

    /** Oldest first. */
    listHistory: (): Promise<SessionSummary[]> => db.history.orderBy('dateMs').toArray(),
    addHistory: (entry: SessionSummary): Promise<void> =>
      write(['history'], async () => {
        await db.history.put(entry);
        await mark('history', [entry.id]);
      }),
    /** Clears the history and its recordings. */
    clearHistory: (): Promise<void> =>
      write(['history', 'recordings'], async () => {
        const sessions = (await db.history.toCollection().primaryKeys()) as string[];
        const recs = (await db.recordings.toCollection().primaryKeys()) as string[];
        await Promise.all([db.history.clear(), db.recordings.clear()]);
        await mark('history', sessions, true);
        await mark('recordings', recs, true);
      }),
    /** Deletes one history entry and its recording. */
    deleteSession: (id: string): Promise<void> =>
      write(['history', 'recordings'], async () => {
        await Promise.all([db.history.delete(id), db.recordings.delete(id)]);
        await mark('history', [id], true);
        await mark('recordings', [id], true);
      }),

    saveRecording: (recording: SessionRecording): Promise<void> =>
      write(['recordings'], async () => {
        await db.recordings.put(recording);
        await mark('recordings', [recording.sessionId]);
      }),
    getRecording: (sessionId: string): Promise<SessionRecording | undefined> =>
      db.recordings.get(sessionId),
    listRecordings: (): Promise<SessionRecording[]> => db.recordings.toArray(),

    getInProgress: async (): Promise<SessionSnapshot | undefined> => {
      const row = await db.inProgress.get(IN_PROGRESS_KEY);
      if (!row) return undefined;
      const { key: _key, ...snapshot } = row;
      void _key;
      return snapshot as SessionSnapshot;
    },
    saveInProgress: async (snapshot: SessionSnapshot): Promise<void> => {
      await db.inProgress.put({ ...snapshot, key: IN_PROGRESS_KEY });
    },
    clearInProgress: (): Promise<void> => db.inProgress.delete(IN_PROGRESS_KEY),

    listRoutes: (): Promise<Route[]> => db.routes.toArray(),
    saveRoute: (route: Route): Promise<void> =>
      write(['routes'], async () => {
        await db.routes.put(route);
        await mark('routes', [route.id]);
      }),
    deleteRoute: (id: string): Promise<void> =>
      write(['routes'], async () => {
        await db.routes.delete(id);
        await mark('routes', [id], true);
      }),

    listLandscapes: (): Promise<RouteLandscape[]> => db.landscapes.toArray(),
    saveLandscape: async (row: RouteLandscape): Promise<void> => {
      await db.landscapes.put(row);
    },
    /** Deletes the landscape row, its OpenStreetMap objects and its official buildings. */
    deleteLandscape: (routeId: string): Promise<void> =>
      db.transaction('rw', db.landscapes, db.osm, db.buildings, async () => {
        await db.landscapes.delete(routeId);
        await db.osm.delete(routeId);
        await db.buildings.delete(routeId);
      }),

    getOsm: (routeId: string): Promise<RouteOsm | undefined> => db.osm.get(routeId),
    saveOsm: async (row: RouteOsm): Promise<void> => {
      await db.osm.put(row);
    },

    getBuildings: (routeId: string): Promise<RouteBuildings | undefined> =>
      db.buildings.get(routeId),
    saveBuildings: async (row: RouteBuildings): Promise<void> => {
      await db.buildings.put(row);
    },

    listPlans: (): Promise<TrainingPlan[]> => db.plans.toArray(),
    savePlan: (plan: TrainingPlan): Promise<void> =>
      write(['plans'], async () => {
        await db.plans.put(plan);
        await mark('plans', [plan.id]);
      }),
    deletePlan: (id: string): Promise<void> =>
      write(['plans'], async () => {
        await db.plans.delete(id);
        await mark('plans', [id], true);
      }),

    getSettings: async (): Promise<AppSettings> =>
      normalizeSettings(await db.settings.get(SETTINGS_KEY)),
    saveSettings: (settings: AppSettings): Promise<void> =>
      write(['settings'], async () => {
        await db.settings.put({ ...settings, key: SETTINGS_KEY });
        await mark('settings', [SETTINGS_KEY]);
      }),

    /** Replaces everything in one transaction: all of it lands, or nothing changes. */
    replaceAll: async (data: {
      workouts: Workout[];
      history: SessionSummary[];
      settings: AppSettings;
      routes: Route[];
      recordings: SessionRecording[];
      plans?: TrainingPlan[];
    }): Promise<void> => {
      const names: SyncedTable[] = [
        'workouts',
        'history',
        'settings',
        'routes',
        'recordings',
        'plans',
      ];
      await write(names, async () => {
        // What was here before and is not in the backup is deleted everywhere too.
        const before = new Map<SyncedTable, string[]>();
        for (const n of names)
          before.set(n, (await synced(n).toCollection().primaryKeys()) as string[]);
        await Promise.all(names.map((n) => synced(n).clear()));
        await db.workouts.bulkPut(data.workouts);
        await db.history.bulkPut(data.history);
        await db.routes.bulkPut(data.routes);
        await db.recordings.bulkPut(data.recordings);
        await db.plans.bulkPut(data.plans ?? []);
        await db.settings.put({ ...data.settings, key: SETTINGS_KEY });
        for (const n of names) {
          const now = (await synced(n).toCollection().primaryKeys()) as string[];
          const kept = new Set(now);
          await mark(n, now);
          await mark(n, before.get(n)?.filter((id) => !kept.has(id)) ?? [], true);
        }
      });
    },

    // --- Sync with Supabase (Datos en Supabase, #63) ---

    /** Changes waiting to be uploaded. */
    listOutbox: (): Promise<LocalChange[]> => db.syncOutbox.toArray(),
    /** Forgets uploaded changes, unless the row changed again meanwhile. */
    clearOutbox: (done: readonly LocalChange[]): Promise<void> =>
      db.transaction('rw', db.syncOutbox, async () => {
        for (const c of done) {
          const now = await db.syncOutbox.get([c.table, c.id]);
          if (now && now.modifiedAtMs === c.modifiedAtMs)
            await db.syncOutbox.delete([c.table, c.id]);
        }
      }),
    /** Queues every synced row: the first upload after signing in. */
    enqueueAll: (): Promise<void> =>
      write(['workouts', 'history', 'recordings', 'settings', 'plans', 'routes'], async () => {
        for (const t of [
          'workouts',
          'history',
          'recordings',
          'settings',
          'plans',
          'routes',
        ] as const) {
          await mark(t, (await synced(t).toCollection().primaryKeys()) as string[]);
        }
      }),
    /** The data of a queued row, as it will be uploaded (undefined if it no longer exists). */
    getSyncedRow: (table: SyncedTable, id: string): Promise<unknown> => synced(table).get(id),
    /**
     * Writes rows that came from Supabase, without queueing them again. A
     * remote deletion removes the local row; nothing else is ever deleted.
     */
    applyRemote: async (rows: readonly RemoteRow[]): Promise<void> => {
      if (!rows.length) return;
      await db.transaction('rw', [...new Set(rows.map((r) => synced(r.table)))], async () => {
        for (const r of rows) {
          if (r.deleted) await synced(r.table).delete(r.id);
          else {
            // Same checks as a backup: a malformed row is skipped, never stored.
            const data = parseSyncedRow(r.table, r.data) as Record<string, unknown> | null;
            if (data && ID_OF[r.table](data) === r.id) await synced(r.table).put(data);
          }
        }
      });
    },
    getSyncMeta: async (): Promise<SyncMeta> =>
      (await db.syncMeta.get(SYNC_META_KEY)) ?? {
        key: SYNC_META_KEY,
        cursors: {},
        lastSyncMs: null,
      },
    saveSyncMeta: async (meta: Omit<SyncMeta, 'key'>): Promise<void> => {
      await db.syncMeta.put({ ...meta, key: SYNC_META_KEY });
    },
  };
}

export type Storage = ReturnType<typeof createStorage>;

/** The app's storage, backed by the browser's IndexedDB. */
export const storage: Storage = createStorage(new RodilloDb());
