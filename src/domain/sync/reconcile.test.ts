import { describe, expect, it } from 'vitest';
import { type LocalChange, type RemoteRow, isSyncedTable, reconcile } from './reconcile';

const change = (id: string, modifiedAtMs: number, deleted = false): LocalChange => ({
  table: 'workouts',
  id,
  modifiedAtMs,
  deleted,
});
const row = (
  id: string,
  modifiedAtMs: number,
  updatedAtMs: number,
  deleted = false,
): RemoteRow => ({
  table: 'workouts',
  id,
  data: { id },
  modifiedAtMs,
  updatedAtMs,
  deleted,
});

describe('sync reconciliation', () => {
  it('uploads what changed here and downloads what changed elsewhere', () => {
    const plan = reconcile([change('a', 10)], [row('b', 5, 100)]);
    expect(plan.push.map((c) => c.id)).toEqual(['a']);
    expect(plan.applyLocally.map((r) => r.id)).toEqual(['b']);
    expect(plan.discard).toEqual([]);
    expect(plan.cursors).toEqual({ workouts: 100 });
  });

  it('lets the newer change win when both sides changed the same row', () => {
    // Changed here at 10, on the other computer at 20: the other one wins.
    const remoteNewer = reconcile([change('a', 10)], [row('a', 20, 100)]);
    expect(remoteNewer.applyLocally.map((r) => r.id)).toEqual(['a']);
    expect(remoteNewer.push).toEqual([]);
    expect(remoteNewer.discard.map((c) => c.id)).toEqual(['a']);
    // Changed here at 30: this one wins and is uploaded.
    const localNewer = reconcile([change('a', 30)], [row('a', 20, 100)]);
    expect(localNewer.applyLocally).toEqual([]);
    expect(localNewer.push.map((c) => c.id)).toEqual(['a']);
    // A tie keeps the local change.
    expect(reconcile([change('a', 20)], [row('a', 20, 100)]).push).toHaveLength(1);
  });

  it('carries deletions both ways', () => {
    const plan = reconcile([change('a', 10, true)], [row('b', 5, 100, true)]);
    expect(plan.push[0]).toMatchObject({ id: 'a', deleted: true });
    expect(plan.applyLocally[0]).toMatchObject({ id: 'b', deleted: true });
    // A deletion elsewhere after a local edit wins: the row goes.
    expect(reconcile([change('c', 10)], [row('c', 15, 101, true)]).applyLocally[0]?.deleted).toBe(
      true,
    );
  });

  it('keeps the cursor of each table, and never moves it back', () => {
    const plan = reconcile([], [row('a', 1, 50), { ...row('s', 1, 70), table: 'history' }], {
      workouts: 60,
      plans: 5,
    });
    expect(plan.cursors).toEqual({ workouts: 60, history: 70, plans: 5 });
  });

  it('knows which tables sync (never landscapes, tiles or the session in progress)', () => {
    expect(isSyncedTable('history')).toBe(true);
    expect(isSyncedTable('landscapes')).toBe(false);
    expect(isSyncedTable('inProgress')).toBe(false);
  });
});
