import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { makeBlock } from '../domain/workout/types';
import { RodilloDb } from './db';
import { createStorage } from './repositories';
import { defaultSettings } from './settings';

const name = `sync-${crypto.randomUUID()}`;
afterEach(async () => {
  await Dexie.delete(name);
});

const workout = (id: string) => ({ id, name: id, description: '', blocks: [makeBlock(60, 'Z2')] });
const summary = (id: string) => ({
  id,
  dateMs: 1,
  workoutName: 'X',
  durationSec: 60,
  load: 1,
  kcalEstimated: 1,
  plannedSecByZone: { Z1: 0, Z2: 60, Z3: 0, Z4: 0, Z5: 0, Z6: 0 },
  actualSecByZone: { Z1: 0, Z2: 60, Z3: 0, Z4: 0, Z5: 0, Z6: 0 },
  counts: [],
});
const queued = async (s: ReturnType<typeof createStorage>) =>
  (await s.listOutbox()).map((c) => `${c.table}:${c.id}${c.deleted ? ' (borrado)' : ''}`).sort();

describe('sync queue', () => {
  it('queues every write and delete of a synced table, never the local-only ones', async () => {
    const db = new RodilloDb(name);
    const s = createStorage(db);
    await s.saveWorkout(workout('w1'));
    await s.addHistory(summary('h1'));
    await s.saveRecording({ sessionId: 'h1', startMs: 0, samples: [] });
    await s.saveSettings(defaultSettings());
    await s.deleteWorkout('w1');
    await s.saveLandscape({ routeId: 'r', downloadedAtMs: 1, tiles: 1, failed: 0, bytes: 1 });
    await s.saveInProgress({ kind: 'workout' } as never);
    expect(await queued(s)).toEqual([
      'history:h1',
      'recordings:h1',
      'settings:app',
      'workouts:w1 (borrado)',
    ]);
    db.close();
  });

  it('deleting a session queues the deletion of its recording too; clearing the history, all', async () => {
    const db = new RodilloDb(name);
    const s = createStorage(db);
    await s.addHistory(summary('h1'));
    await s.addHistory(summary('h2'));
    await s.saveRecording({ sessionId: 'h2', startMs: 0, samples: [] });
    await s.deleteSession('h1');
    expect(await queued(s)).toContain('recordings:h1 (borrado)');
    await s.clearHistory();
    expect(await queued(s)).toEqual([
      'history:h1 (borrado)',
      'history:h2 (borrado)',
      'recordings:h1 (borrado)',
      'recordings:h2 (borrado)',
    ]);
    db.close();
  });

  it('forgets an uploaded change, but not one made again while uploading', async () => {
    const db = new RodilloDb(name);
    const s = createStorage(db);
    await s.saveWorkout(workout('w1'));
    await s.saveWorkout(workout('w2'));
    const sent = await s.listOutbox();
    // w2 changes again during the upload.
    await new Promise((r) => setTimeout(r, 5));
    await s.saveWorkout({ ...workout('w2'), name: 'otra vez' });
    await s.clearOutbox(sent);
    expect(await queued(s)).toEqual(['workouts:w2']);
    db.close();
  });

  it('writes rows from Supabase without queueing them, and removes remote deletions', async () => {
    const db = new RodilloDb(name);
    const s = createStorage(db);
    await s.saveWorkout(workout('old'));
    await s.clearOutbox(await s.listOutbox());
    await s.applyRemote([
      {
        table: 'workouts',
        id: 'w9',
        data: workout('w9'),
        modifiedAtMs: 1,
        updatedAtMs: 2,
        deleted: false,
      },
      { table: 'workouts', id: 'old', data: null, modifiedAtMs: 1, updatedAtMs: 3, deleted: true },
      // Its data says another id: not written (nothing is guessed).
      {
        table: 'workouts',
        id: 'x',
        data: workout('y'),
        modifiedAtMs: 1,
        updatedAtMs: 4,
        deleted: false,
      },
    ]);
    expect((await s.listWorkouts()).map((w) => w.id)).toEqual(['w9']);
    expect(await s.listOutbox()).toEqual([]);
    db.close();
  });

  it('skips rows from Supabase that fail the backup checks (T19)', async () => {
    const db = new RodilloDb(name);
    const s = createStorage(db);
    const row = (table: 'workouts' | 'history', id: string, data: unknown, at: number) => ({
      table,
      id,
      data,
      modifiedAtMs: 1,
      updatedAtMs: at,
      deleted: false,
    });
    await s.applyRemote([
      row('workouts', 'ok', workout('ok'), 1),
      // A workout with no blocks and a session with a text duration: not stored.
      row('workouts', 'bad', { id: 'bad', name: 'bad', blocks: 'none' }, 2),
      row('history', 'bad', { ...summary('bad'), durationSec: 'una hora' }, 3),
      row('history', 'h1', summary('h1'), 4),
    ]);
    expect((await s.listWorkouts()).map((w) => w.id)).toEqual(['ok']);
    expect((await s.listHistory()).map((h) => h.id)).toEqual(['h1']);
    db.close();
  });

  it('restoring a backup queues what it brings and the deletion of what it removes', async () => {
    const db = new RodilloDb(name);
    const s = createStorage(db);
    await s.saveWorkout(workout('gone'));
    await s.clearOutbox(await s.listOutbox());
    await s.replaceAll({
      workouts: [workout('new')],
      history: [],
      settings: defaultSettings(),
      routes: [],
      recordings: [],
    });
    expect(await queued(s)).toEqual(['settings:app', 'workouts:gone (borrado)', 'workouts:new']);
    db.close();
  });

  it('queues everything at the first login, and keeps the sync state', async () => {
    const db = new RodilloDb(name);
    const s = createStorage(db);
    await db.workouts.put(workout('before-v9'));
    await db.history.put(summary('h-before'));
    await s.enqueueAll();
    expect(await queued(s)).toEqual(['history:h-before', 'workouts:before-v9']);
    await s.saveSyncMeta({ cursors: { workouts: 99 }, lastSyncMs: 5 });
    expect(await s.getSyncMeta()).toEqual({
      key: 'sync',
      cursors: { workouts: 99 },
      lastSyncMs: 5,
    });
    db.close();
  });
});
