import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import type { RemoteRow, SyncedTable } from '../domain/sync/reconcile';
import { makeBlock } from '../domain/workout/types';
import { RodilloDb } from '../storage/db';
import { createStorage } from '../storage/repositories';
import { type SyncBackend, runSync } from './sync';

/** An in-memory Supabase: rows per table, with the server's own clock for updated_at. */
class FakeBackend implements SyncBackend {
  rows = new Map<string, RemoteRow>();
  clock = 1000;
  failPush = false;
  async pull(table: SyncedTable, afterMs: number, limit: number) {
    return [...this.rows.values()]
      .filter((r) => r.table === table && r.updatedAtMs > afterMs)
      .sort((a, b) => a.updatedAtMs - b.updatedAtMs)
      .slice(0, limit);
  }
  async push(
    table: SyncedTable,
    rows: { id: string; data: unknown; modifiedAtMs: number; deleted: boolean }[],
  ) {
    if (this.failPush) throw new TypeError('Failed to fetch');
    for (const r of rows) {
      this.rows.set(`${table}/${r.id}`, { table, ...r, updatedAtMs: ++this.clock });
    }
  }
}

const names: string[] = [];
const device = () => {
  const name = `sync-${crypto.randomUUID()}`;
  names.push(name);
  const db = new RodilloDb(name);
  return { db, s: createStorage(db) };
};
afterEach(async () => {
  for (const n of names.splice(0)) await Dexie.delete(n);
});

const workout = (id: string, name = id) => ({
  id,
  name,
  description: '',
  blocks: [makeBlock(60, 'Z2')],
});
const tick = () => new Promise((r) => setTimeout(r, 3));
const USER = 'user-a';

describe('sync engine', () => {
  it('takes what one computer saved to the other, and back', async () => {
    const backend = new FakeBackend();
    const a = device();
    const b = device();
    await a.s.saveWorkout(workout('w-a'));
    await b.s.saveWorkout(workout('w-b'));
    expect(await runSync(a.s, backend, USER)).toMatchObject({ pushed: 1, applied: 0 });
    // B's first sync: downloads A's workout and uploads its own.
    expect(await runSync(b.s, backend, USER)).toMatchObject({ applied: 1, pushed: 1 });
    await runSync(a.s, backend, USER);
    expect((await a.s.listWorkouts()).map((w) => w.id).sort()).toEqual(['w-a', 'w-b']);
    expect((await b.s.listWorkouts()).map((w) => w.id).sort()).toEqual(['w-a', 'w-b']);
    expect(await a.s.listOutbox()).toEqual([]);
    expect(await b.s.listOutbox()).toEqual([]);
  });

  it('keeps the newer change when both computers changed the same row', async () => {
    const backend = new FakeBackend();
    const a = device();
    const b = device();
    await a.s.saveWorkout(workout('w', 'original'));
    await runSync(a.s, backend, USER);
    await runSync(b.s, backend, USER);
    await a.s.saveWorkout(workout('w', 'cambio en A'));
    await tick();
    await b.s.saveWorkout(workout('w', 'cambio en B, más tarde'));
    await runSync(a.s, backend, USER); // A uploads its change
    const r = await runSync(b.s, backend, USER); // B's is newer: B keeps it and uploads it
    expect(r.discarded).toBe(0);
    await runSync(a.s, backend, USER);
    expect((await a.s.listWorkouts())[0]?.name).toBe('cambio en B, más tarde');
    expect((await b.s.listWorkouts())[0]?.name).toBe('cambio en B, más tarde');
  });

  it('carries a deletion, a session with its recording included', async () => {
    const backend = new FakeBackend();
    const a = device();
    const b = device();
    const summary = {
      id: 'h1',
      dateMs: 1,
      workoutName: 'X',
      durationSec: 60,
      load: 1,
      kcalEstimated: 1,
      plannedSecByZone: { Z1: 0, Z2: 60, Z3: 0, Z4: 0, Z5: 0, Z6: 0 },
      actualSecByZone: { Z1: 0, Z2: 60, Z3: 0, Z4: 0, Z5: 0, Z6: 0 },
      counts: [],
    };
    await a.s.addHistory(summary);
    await a.s.saveRecording({ sessionId: 'h1', startMs: 0, samples: [] });
    await runSync(a.s, backend, USER);
    await runSync(b.s, backend, USER);
    expect(await b.s.getRecording('h1')).toBeDefined();
    await a.s.deleteSession('h1');
    await runSync(a.s, backend, USER);
    await runSync(b.s, backend, USER);
    expect(await b.s.listHistory()).toEqual([]);
    expect(await b.s.getRecording('h1')).toBeUndefined();
  });

  it('loses nothing when the upload fails: the queue and cursors stay for the next round', async () => {
    const backend = new FakeBackend();
    const a = device();
    await a.s.saveWorkout(workout('w1'));
    backend.failPush = true;
    await expect(runSync(a.s, backend, USER)).rejects.toThrow('Failed to fetch');
    expect((await a.s.listOutbox()).map((c) => c.id)).toEqual(['w1']);
    expect((await a.s.getSyncMeta()).lastSyncMs).toBeNull();
    expect((await a.s.listWorkouts()).map((w) => w.id)).toEqual(['w1']);
    backend.failPush = false;
    expect(await runSync(a.s, backend, USER)).toMatchObject({ pushed: 1 });
    expect(await a.s.listOutbox()).toEqual([]);
  });

  it('pages through many rows and moves the cursor', async () => {
    const backend = new FakeBackend();
    const a = device();
    for (let i = 0; i < 1203; i++) {
      backend.rows.set(`workouts/w${i}`, {
        table: 'workouts',
        id: `w${i}`,
        data: workout(`w${i}`),
        modifiedAtMs: 1,
        updatedAtMs: ++backend.clock,
        deleted: false,
      });
    }
    expect(await runSync(a.s, backend, USER)).toMatchObject({ pulled: 1203, applied: 1203 });
    expect((await a.s.getSyncMeta()).cursors.workouts).toBe(backend.clock);
    // Nothing new: the next round pulls nothing.
    expect(await runSync(a.s, backend, USER)).toMatchObject({ pulled: 0, pushed: 0 });
  });

  it('starts over with another account: everything local is queued again', async () => {
    const backend = new FakeBackend();
    const a = device();
    await a.s.saveWorkout(workout('w1'));
    await runSync(a.s, backend, USER);
    const other = new FakeBackend();
    expect(await runSync(a.s, other, 'user-b')).toMatchObject({ pushed: 1 });
    expect((await a.s.getSyncMeta()).userId).toBe('user-b');
  });
});
