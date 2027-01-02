import { countFor, monthKey } from '../domain/world/googleQuota';

/**
 * What the Google landscape (T27) keeps, only in this browser: the user's Cesium ion
 * token, this month's count of loads and the road height set by hand on each route.
 *
 * On purpose in localStorage and not in Dexie: the backup, the encrypted copy and the
 * Supabase sync read Dexie, so the token never leaves the browser. Losing these is
 * harmless (the token is pasted again, the count is only a guide, the height set again).
 */
const TOKEN_KEY = 'rv.google.ionToken';
const LOADS_KEY = 'rv.google.loads';
const HEIGHT_KEY = 'rv.google.heightOffsets';

/** The browser's storage, or null where it is blocked (private window, disabled). */
function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function read<T>(key: string): T | null {
  try {
    const raw = storage()?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    storage()?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: nothing else to do.
  }
}

export function getIonToken(): string | null {
  const token = read<string>(TOKEN_KEY);
  return typeof token === 'string' && token.trim() ? token.trim() : null;
}

export function setIonToken(token: string): void {
  write(TOKEN_KEY, token.trim());
}

export function clearIonToken(): void {
  try {
    storage()?.removeItem(TOKEN_KEY);
  } catch {
    // Blocked: nothing stored anyway.
  }
}

/** Loads of Google's root tileset counted this month in this browser. */
export function googleLoadsThisMonth(now = new Date()): number {
  return countFor(read<{ month: string; count: number }>(LOADS_KEY), monthKey(now));
}

/** Counts one more load (a root request, even one that fails). Returns the new count. */
export function countGoogleLoad(now = new Date()): number {
  const month = monthKey(now);
  const count = googleLoadsThisMonth(now) + 1;
  write(LOADS_KEY, { month, count });
  return count;
}

/** Metres the road is raised (or lowered) by hand on a route, over the Google landscape. */
export function getHeightOffset(routeId: string): number {
  const offsets = read<Record<string, number>>(HEIGHT_KEY);
  const v = offsets?.[routeId];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

export function setHeightOffset(routeId: string, metres: number): void {
  const offsets = read<Record<string, number>>(HEIGHT_KEY) ?? {};
  offsets[routeId] = Math.round(metres * 10) / 10;
  write(HEIGHT_KEY, offsets);
}
