import { describe, expect, it } from 'vitest';
import type { LandscapeTile } from '../domain/geo/landscape';
import { type TileStore, downloadTiles, isTileNoData } from './download';
import { tileUrl } from './sources';

const tiles: LandscapeTile[] = Array.from({ length: 10 }, (_, i) => ({
  layer: i % 2 ? 'imagery' : 'terrain',
  tile: { z: 12, x: 2048 + i, y: 1510 },
}));

function memoryStore(initial: string[] = []): TileStore & { urls: Set<string> } {
  const urls = new Set(initial);
  return {
    urls,
    match: async (url) => (urls.has(url) ? new Response('cached') : undefined),
    put: async (url) => void urls.add(url),
  };
}

describe('tile download', () => {
  it('downloads every tile, never more than `concurrency` at once', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const store = memoryStore();
    const seen: number[] = [];
    const result = await downloadTiles(tiles, {
      store,
      concurrency: 3,
      onProgress: (p) => seen.push(p.done),
      fetch: async () => {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((r) => setTimeout(r, 2));
        inFlight--;
        return new Response(new Uint8Array(100));
      },
    });
    expect(maxInFlight).toBe(3);
    expect(result).toMatchObject({ done: 10, total: 10, bytes: 1000, failed: 0, aborted: false });
    expect(store.urls.size).toBe(10);
    expect(seen.at(-1)).toBe(10);
  });

  it('skips tiles already in the cache', async () => {
    const fetched: string[] = [];
    const store = memoryStore([tileUrl(tiles[0]!), tileUrl(tiles[1]!)]);
    const result = await downloadTiles(tiles, {
      store,
      fetch: async (url) => {
        fetched.push(url);
        return new Response(new Uint8Array(10));
      },
    });
    expect(fetched).toHaveLength(8);
    expect(result).toMatchObject({ done: 10, bytes: 80 });
  });

  it('reports failed tiles and keeps going', async () => {
    const result = await downloadTiles(tiles, {
      store: memoryStore(),
      fetch: async (url) =>
        url === tileUrl(tiles[3]!)
          ? new Response('nope', { status: 404 })
          : url === tileUrl(tiles[4]!)
            ? Promise.reject(new TypeError('network'))
            : new Response(new Uint8Array(1)),
    });
    expect(result).toMatchObject({ done: 10, failed: 2 });
    expect(result.failedTiles).toEqual([tiles[3], tiles[4]]);
  });

  it('stops when aborted and does not count the cut tiles as failures', async () => {
    const ctrl = new AbortController();
    let calls = 0;
    const result = await downloadTiles(tiles, {
      store: memoryStore(),
      concurrency: 2,
      signal: ctrl.signal,
      fetch: async (_url, { signal }) => {
        calls++;
        if (calls === 3) ctrl.abort();
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        return new Response(new Uint8Array(1));
      },
    });
    expect(result.aborted).toBe(true);
    expect(result.failed).toBe(0);
    expect(result.done).toBeLessThan(10);
    expect(calls).toBeLessThan(10);
  });

  it('tries a tile again after a passing failure, at most once per delay', async () => {
    const calls = new Map<string, number>();
    const waits: number[] = [];
    const flaky = tileUrl(tiles[0]!);
    const broken = tileUrl(tiles[1]!);
    const result = await downloadTiles(tiles.slice(0, 3), {
      store: memoryStore(),
      retryDelaysMs: [1000, 3000],
      sleep: async (ms) => void waits.push(ms),
      fetch: async (url) => {
        const n = (calls.get(url) ?? 0) + 1;
        calls.set(url, n);
        // A CORS error is a TypeError in the browser; then a server error; then fine.
        if (url === flaky && n === 1) throw new TypeError('Failed to fetch');
        if (url === flaky && n === 2) return new Response('', { status: 503 });
        if (url === broken) return new Response('', { status: 429 });
        return new Response(new Uint8Array(5));
      },
    });
    expect(calls.get(flaky)).toBe(3);
    expect(calls.get(broken)).toBe(3);
    expect(result.failedTiles).toEqual([tiles[1]]);
    expect(waits.sort()).toEqual([1000, 1000, 3000, 3000]);
  });

  it('does not try again a tile the server refuses (4xx other than 429)', async () => {
    let calls = 0;
    const result = await downloadTiles([tiles[0]!], {
      store: memoryStore(),
      retryDelaysMs: [1, 1],
      sleep: async () => undefined,
      fetch: async () => {
        calls++;
        return new Response('', { status: 404 });
      },
    });
    expect(calls).toBe(1);
    expect(result.failed).toBe(1);
  });

  it('keeps a host under its own limit while the others go at full speed', async () => {
    const ignTiles: LandscapeTile[] = Array.from({ length: 8 }, (_, i) => ({
      layer: 'pnoa',
      tile: { z: 16, x: 32458 + i, y: 24007 },
    }));
    let ign = 0;
    let maxIgn = 0;
    let maxAll = 0;
    let all = 0;
    await downloadTiles([...ignTiles, ...tiles], {
      store: memoryStore(),
      concurrency: 6,
      perHost: { 'www.ign.es': 2 },
      fetch: async (url) => {
        const isIgn = new URL(url).host === 'www.ign.es';
        all++;
        if (isIgn) ign++;
        maxAll = Math.max(maxAll, all);
        maxIgn = Math.max(maxIgn, ign);
        await new Promise((r) => setTimeout(r, 2));
        all--;
        if (isIgn) ign--;
        return new Response(new Uint8Array(1));
      },
    });
    expect(maxIgn).toBe(2);
    expect(maxAll).toBeLessThanOrEqual(6);
  });

  it('counts «no data here» apart, without storing or retrying it', async () => {
    const store = memoryStore();
    let calls = 0;
    const result = await downloadTiles([tiles[0]!, tiles[1]!], {
      store,
      retryDelaysMs: [1],
      sleep: async () => undefined,
      isNoData: (url, status) => status === 404 && url === tileUrl(tiles[0]!),
      fetch: async (url) => {
        calls++;
        return url === tileUrl(tiles[0]!)
          ? new Response('<xml/>', { status: 404 })
          : new Response(new Uint8Array(3));
      },
    });
    expect(calls).toBe(2);
    expect(result).toMatchObject({ done: 2, failed: 0, noData: 1 });
    expect(store.urls.size).toBe(1);
  });

  it('treats a Géoplateforme 404 as no data, and nothing else', () => {
    const geo = 'https://data.geopf.fr/wmts?SERVICE=WMTS&TILEMATRIX=18';
    expect(isTileNoData(geo, 404)).toBe(true);
    expect(isTileNoData(geo, 503)).toBe(false);
    expect(isTileNoData('https://www.ign.es/wmts/pnoa-ma?x', 404)).toBe(false);
  });

  it('asks the two allowed hosts only', () => {
    const hosts = new Set(tiles.map((t) => new URL(tileUrl(t)).host));
    expect([...hosts].sort()).toEqual([
      'elevation-tiles-prod.s3.amazonaws.com',
      'tiles.maps.eox.at',
    ]);
    // WMTS: row (y) before column (x).
    expect(tileUrl({ layer: 'imagery', tile: { z: 14, x: 8194, y: 6042 } })).toMatch(
      /\/14\/6042\/8194\.jpg$/,
    );
  });
});
