import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runSync } from '../cloud/sync';
import { exportBackup } from './backup';
import { RodilloDb } from './db';
import {
  clearIonToken,
  countGoogleLoad,
  getHeightOffset,
  getIonToken,
  googleLoadsThisMonth,
  setHeightOffset,
  setIonToken,
} from './googleLocal';
import { createStorage } from './repositories';
import { defaultSettings } from './settings';

const TOKEN = 'eyJ-prueba-token-que-no-debe-salir';

/** An in-memory localStorage, as the browser's. */
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

let db: RodilloDb;
beforeEach(() => {
  (globalThis as { localStorage?: Storage }).localStorage = memoryStorage();
  db = new RodilloDb(`google-${crypto.randomUUID()}`);
});
afterEach(async () => {
  delete (globalThis as { localStorage?: Storage }).localStorage;
  await db.delete();
});

describe('the Cesium ion token', () => {
  it('is kept, trimmed, and deleted with the button', () => {
    expect(getIonToken()).toBeNull();
    setIonToken(`  ${TOKEN}  `);
    expect(getIonToken()).toBe(TOKEN);
    clearIonToken();
    expect(getIonToken()).toBeNull();
  });

  it('never goes in the backup nor in the Supabase sync', async () => {
    setIonToken(TOKEN);
    const storage = createStorage(db);
    await storage.saveSettings({ ...defaultSettings(), googleTiles: true });
    const backup = await exportBackup(storage, 1234);
    expect(JSON.stringify(backup)).not.toContain(TOKEN);

    const pushed: unknown[] = [];
    await runSync(
      storage,
      {
        pull: async () => [],
        push: async (_table, rows) => {
          pushed.push(...rows);
        },
      },
      'usuario-de-prueba',
    );
    expect(pushed.length).toBeGreaterThan(0);
    expect(JSON.stringify(pushed)).not.toContain(TOKEN);
  });
});

describe('the count of loads', () => {
  it('adds up within a month and starts again the next', () => {
    const jan = new Date('2027-01-15T10:00:00Z');
    expect(googleLoadsThisMonth(jan)).toBe(0);
    countGoogleLoad(jan);
    expect(countGoogleLoad(jan)).toBe(2);
    expect(googleLoadsThisMonth(new Date('2027-02-01T00:00:00Z'))).toBe(0);
  });
});

describe('the road height set by hand', () => {
  it('is kept per route, to the decimetre', () => {
    expect(getHeightOffset('r1')).toBe(0);
    setHeightOffset('r1', 1.26);
    setHeightOffset('r2', -3);
    expect(getHeightOffset('r1')).toBe(1.3);
    expect(getHeightOffset('r2')).toBe(-3);
  });

  it('works without storage (a private window)', () => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
    setHeightOffset('r1', 2);
    expect(getHeightOffset('r1')).toBe(0);
    expect(getIonToken()).toBeNull();
  });
});
