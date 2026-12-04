import { FINE, decodeBil, finePlan, fineTileHeights } from '../domain/geo/fineRelief';
import { type GeoGrid, readGeoTiffInt16 } from '../domain/geo/geotiff';
import { type HeightMosaic, heightMosaic } from '../domain/geo/heights';
import { LANDSCAPE, landscapeTiles } from '../domain/geo/landscape';
import type { TileId } from '../domain/geo/mercator';
import type { ElevationSource } from '../domain/geo/regions';
import type { Route } from '../domain/route/route';
import { cachedTile } from './cache';
import { decodeTerrainTile } from './decode';

export interface RouteHeights {
  near: HeightMosaic;
  far: HeightMosaic | null;
  /** Level 3 fine relief along the road (phase 12), where it was downloaded. */
  fine: HeightMosaic | null;
  /** The services that fine relief came from, for their credit. */
  fineSources: ElevationSource[];
}

/**
 * The height tiles of a GPX route that are already in the cache, decoded.
 * Null when none of the near tiles was downloaded (or for an invented route):
 * then the 3D view is the usual one. A tile that is missing or broken is left
 * out, never guessed.
 */
export async function loadRouteHeights(route: Route): Promise<RouteHeights | null> {
  if (route.source !== 'gpx' || typeof caches === 'undefined') return null;
  const tiles = landscapeTiles(route.points).filter((t) => t.layer === 'terrain');
  const decoded = await Promise.all(
    tiles.map(async (t): Promise<[TileId, Float32Array] | null> => {
      try {
        const blob = await cachedTile(t);
        return blob ? [t.tile, await decodeTerrainTile(blob)] : null;
      } catch {
        return null;
      }
    }),
  );
  const ok = decoded.filter((d): d is [TileId, Float32Array] => d !== null);
  const at = (z: number) => ok.filter(([id]) => id.z === z);
  const near = at(LANDSCAPE.terrainNearZ);
  if (!near.length) return null;
  const far = at(LANDSCAPE.terrainFarZ);
  const fine = await loadFineRelief(route);
  return {
    near: heightMosaic(LANDSCAPE.terrainNearZ, near),
    far: far.length ? heightMosaic(LANDSCAPE.terrainFarZ, far) : null,
    fine: fine.tiles.length ? heightMosaic(FINE.z, fine.tiles) : null,
    fineSources: [...fine.sources],
  };
}

/**
 * The level 3 fine relief of a route (phase 12) from the cache: each zoom 15 tile
 * joined from its Spanish cut and French tiles (`fineTileHeights`). A tile with
 * nothing in the cache is left out (the level 1 relief stays there). Every file is
 * read at once first (one after another, each read would wait behind a 3D frame);
 * then the tiles are built, about 20 ms each, yielding every ~50 ms of work so a long
 * route does not freeze the page.
 */
async function loadFineRelief(
  route: Route,
): Promise<{ tiles: [TileId, Float32Array][]; sources: Set<ElevationSource> }> {
  const plan = finePlan(route.points);
  const read = async <T>(layer: ElevationSource, tile: TileId, parse: (b: ArrayBuffer) => T) => {
    try {
      const blob = await cachedTile({ layer, tile });
      return blob ? parse(await blob.arrayBuffer()) : null;
    } catch {
      return null;
    }
  };
  const bilIds = new Map<string, TileId>();
  for (const f of plan) for (const t of f.bil) bilIds.set(`${t.x}/${t.y}`, t);
  const [cuts, bils] = await Promise.all([
    Promise.all(
      plan.map((f) =>
        f.sources.includes('ign-es') ? read('ign-es', f.tile, readGeoTiffInt16) : null,
      ),
    ),
    Promise.all(
      [...bilIds].map(async ([key, t]) => [key, await read('ign-fr', t, decodeBil)] as const),
    ),
  ]);
  const bil = new Map(bils);
  const tiles: [TileId, Float32Array][] = [];
  const sources = new Set<ElevationSource>();
  let slice = performance.now();
  for (const [i, f] of plan.entries()) {
    const spain: GeoGrid | null = cuts[i] ?? null;
    const france = new Map<string, Float32Array>();
    for (const t of f.bil) {
      const h = bil.get(`${t.x}/${t.y}`);
      if (h) france.set(`${t.x}/${t.y}`, h);
    }
    if (!spain && !france.size) continue;
    tiles.push([f.tile, fineTileHeights(f.tile, spain, france)]);
    if (spain) sources.add('ign-es');
    if (france.size) sources.add('ign-fr');
    if (performance.now() - slice > 50) {
      await new Promise((r) => setTimeout(r, 0));
      slice = performance.now();
    }
  }
  return { tiles, sources };
}
