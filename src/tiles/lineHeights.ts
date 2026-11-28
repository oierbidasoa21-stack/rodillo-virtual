import { heightMosaic, sampleHeight } from '../domain/geo/heights';
import { LANDSCAPE, lineTerrainTiles } from '../domain/geo/landscape';
import type { TileId } from '../domain/geo/mercator';
import { cachedTile, openTileStore } from './cache';
import { decodeTerrainTile } from './decode';
import { downloadTiles } from './download';

export interface LineHeights {
  /** Height in metres at a point, or null where no tile could be had. */
  heightAt: (lon: number, lat: number) => number | null;
  /** Height tiles that could not be downloaded or read. */
  missing: number;
}

/**
 * Heights for a road line from the relief tiles (the same ones as the real
 * landscape): downloads the few it needs into the tile cache, then reads them.
 */
export async function lineHeights(
  line: readonly { lat: number; lon: number }[],
  opts: { signal?: AbortSignal } = {},
): Promise<LineHeights> {
  const tiles = lineTerrainTiles(line);
  await downloadTiles(tiles, {
    store: await openTileStore(),
    fetch: (url, init) => fetch(url, init),
    signal: opts.signal,
  });
  const decoded: [TileId, Float32Array][] = [];
  for (const t of tiles) {
    try {
      const blob = await cachedTile(t);
      if (blob) decoded.push([t.tile, await decodeTerrainTile(blob)]);
    } catch {
      // A broken tile leaves its points without height (filled from neighbours).
    }
  }
  const mosaic = heightMosaic(LANDSCAPE.terrainNearZ, decoded);
  return {
    heightAt: (lon, lat) => sampleHeight(mosaic, lon, lat),
    missing: tiles.length - decoded.length,
  };
}
