/**
 * The monthly allowance of the Google landscape through Cesium ion (T27). The free
 * Community plan includes 1,000 loads of Google's root tileset a month; past that the
 * account goes on working, but Cesium «may invoice… additional Fees». So the app warns
 * at 80 % and stops opening the landscape at 95 %, falling back on its own.
 *
 * The count is only this browser's: Cesium's dashboard has the real figure.
 */
export const GOOGLE_MONTHLY_LOADS = 1000;
export const GOOGLE_WARN_SHARE = 0.8;
export const GOOGLE_STOP_SHARE = 0.95;

export type QuotaLevel = 'ok' | 'warn' | 'stop';

export function quotaLevel(count: number, limit = GOOGLE_MONTHLY_LOADS): QuotaLevel {
  if (count >= limit * GOOGLE_STOP_SHARE) return 'stop';
  if (count >= limit * GOOGLE_WARN_SHARE) return 'warn';
  return 'ok';
}

/** The month a count belongs to, as YYYY-MM in UTC (Cesium's month). */
export function monthKey(date: Date): string {
  return date.toISOString().slice(0, 7);
}

/** A request that Cesium counts: a load of Google's root tileset (retries and failures too). */
export function isGoogleRootRequest(url: string): boolean {
  try {
    const u = new URL(url);
    return u.hostname === 'tile.googleapis.com' && u.pathname === '/v1/3dtiles/root.json';
  } catch {
    return false;
  }
}

/** The stored count for `month`: a count from an earlier month starts again at 0. */
export function countFor(stored: { month: string; count: number } | null, month: string): number {
  return stored && stored.month === month ? stored.count : 0;
}
