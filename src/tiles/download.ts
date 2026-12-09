import type { LandscapeTile } from '../domain/geo/landscape';
import { tileUrl } from './sources';

/** What the downloader needs from the browser; injected so it can be tested in Node. */
export interface TileStore {
  match: (url: string) => Promise<Response | undefined>;
  put: (url: string, response: Response) => Promise<void>;
}

export interface DownloadProgress {
  /** Tiles finished (downloaded, already cached or failed). */
  done: number;
  total: number;
  /** Bytes downloaded in this run (cached tiles count 0). */
  bytes: number;
  failed: number;
  /** Tiles the service has no data for (outside its country): not failures. */
  noData: number;
}

export interface DownloadResult extends DownloadProgress {
  /** Tiles that could not be downloaded; the landscape works without them. */
  failedTiles: LandscapeTile[];
  /** Stopped by the user before the end. */
  aborted: boolean;
}

export interface DownloadOptions {
  store: TileStore;
  fetch: (url: string, init: { signal?: AbortSignal }) => Promise<Response>;
  /** Requests at the same time: polite to the tile servers and enough to be quick. */
  concurrency?: number;
  /** Fewer requests at once to some hosts (host name → at most this many). */
  perHost?: Readonly<Record<string, number>>;
  /** Waits before each extra attempt of a tile; its length is how many extra attempts. */
  retryDelaysMs?: readonly number[];
  /** An answer that means «no data here», not a failure (nothing is stored). */
  isNoData?: (url: string, status: number) => boolean;
  /** Injected in tests; `setTimeout` otherwise. */
  sleep?: (ms: number) => Promise<void>;
  signal?: AbortSignal;
  onProgress?: (p: DownloadProgress) => void;
}

/**
 * Hosts that answer with errors under a burst (phase 12, checked with the user's route
 * in Bera on 2026-12-09): the IGN sometimes answers without its CORS header, which the
 * browser reports as a CORS error, and a moment later the same tile comes fine.
 */
export const TILE_HOST_LIMITS: Readonly<Record<string, number>> = { 'www.ign.es': 3 };

/** Two extra attempts, after 1 s and 3 s: enough for a burst, never a loop. */
/**
 * The Géoplateforme answers 404 at zoom 18 outside France (white at zoom 16), and the
 * tiles near the border are asked to both countries: there it only means «no French
 * photo», and the Spanish one is used (checked over Bera on 2026-12-09).
 */
export const isTileNoData = (url: string, status: number): boolean =>
  status === 404 && hostOf(url) === 'data.geopf.fr';

export const TILE_RETRY_DELAYS_MS: readonly number[] = [1_000, 3_000];

/** Worth another attempt: the network or CORS failed (a TypeError), too many requests, or a server error. */
class RetryableError extends Error {}

/**
 * Downloads tiles into the store, skipping the ones already there, with at most
 * `concurrency` requests at once (and `perHost` to some hosts). A tile that fails for a
 * passing reason is tried again after each of `retryDelaysMs`; one that still fails is
 * reported, never retried in a loop and never replaced by anything made up.
 */
export async function downloadTiles(
  tiles: readonly LandscapeTile[],
  opts: DownloadOptions,
): Promise<DownloadResult> {
  const concurrency = Math.max(1, opts.concurrency ?? 6);
  const progress: DownloadProgress = {
    done: 0,
    total: tiles.length,
    bytes: 0,
    failed: 0,
    noData: 0,
  };
  const failedTiles: LandscapeTile[] = [];
  const delays = opts.retryDelaysMs ?? [];
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const hosts = new Map<string, { active: number; waiting: (() => void)[] }>();
  let next = 0;

  /** Runs `job` when the URL's host has a free slot (only hosts listed in `perHost`). */
  const throttled = async <T>(url: string, job: () => Promise<T>): Promise<T> => {
    const host = hostOf(url);
    const limit = opts.perHost?.[host];
    if (!limit) return job();
    let slot = hosts.get(host);
    if (!slot) hosts.set(host, (slot = { active: 0, waiting: [] }));
    while (slot.active >= limit) await new Promise<void>((r) => slot.waiting.push(r));
    slot.active++;
    try {
      return await job();
    } finally {
      slot.active--;
      slot.waiting.shift()?.();
    }
  };

  const fetchBody = (url: string) =>
    throttled(url, async () => {
      let res: Response;
      try {
        res = await opts.fetch(url, { signal: opts.signal });
      } catch (e) {
        if (opts.signal?.aborted) throw e;
        throw new RetryableError(String(e));
      }
      if (opts.isNoData?.(url, res.status)) return null;
      if (res.status === 429 || res.status >= 500) throw new RetryableError(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { body: await res.arrayBuffer(), type: res.headers.get('Content-Type') ?? '' };
    });

  const fetchWithRetries = async (url: string) => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await fetchBody(url);
      } catch (e) {
        const wait = delays[attempt];
        if (!(e instanceof RetryableError) || wait === undefined || opts.signal?.aborted) throw e;
        await sleep(wait);
      }
    }
  };

  const one = async (tile: LandscapeTile) => {
    const url = tileUrl(tile);
    try {
      if (!(await opts.store.match(url))) {
        const got = await fetchWithRetries(url);
        if (got) {
          progress.bytes += got.body.byteLength;
          await opts.store.put(
            url,
            new Response(got.body, { headers: { 'Content-Type': got.type } }),
          );
        } else {
          progress.noData += 1;
        }
      }
    } catch {
      // Stopped by the user: not a failure, and not counted as done.
      if (opts.signal?.aborted) return;
      progress.failed += 1;
      failedTiles.push(tile);
    }
    progress.done += 1;
    opts.onProgress?.({ ...progress });
  };

  const worker = async () => {
    while (next < tiles.length && !opts.signal?.aborted) {
      const tile = tiles[next++];
      if (tile) await one(tile);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, tiles.length) }, worker));
  return { ...progress, failedTiles, aborted: !!opts.signal?.aborted };
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}
