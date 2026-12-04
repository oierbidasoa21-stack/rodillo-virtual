import { type TileId, boxAround, tileToLonLat, tilesCovering } from './mercator';
import { type OrthoSource, level3Sources } from './regions';

/**
 * Level 3 orthophoto (phase 12): the public aerial photos of Spain (PNOA, IGN) and
 * France (BD ORTHO, Géoplateforme), much sharper than the level 1 satellite photo.
 * Two bands along the road: very fine close to it, finer than level 1 a bit further.
 * Both services use the same Web Mercator tiles as level 1 (GoogleMapsCompatible / PM).
 */
export const ORTHO = {
  /** About 0.4 m per pixel at 45°: what the rider sees at the roadside. */
  nearZ: 18,
  nearMarginM: 250,
  /** About 1.7 m per pixel at 45°: the middle distance. */
  midZ: 16,
  midMarginM: 1_500,
  /** Tiles per side of a block: the unit drawn and dropped as the rider moves (phase 12, 2b). */
  blockTiles: 4,
  /** Spacing of the route samples used to find the corridor. */
  sampleStepM: 50,
} as const;

/**
 * Average size of one tile, measured on 2026-12-04 between Irún and Bera (PNOA) and
 * Hendaye and Urrugne (BD ORTHO): 13 KB at zoom 18 for both; zoom 16 holds more
 * detail per tile, about 18 KB. Only for telling the user roughly what to expect.
 */
export const ORTHO_TILE_BYTES: Record<number, number> = { 18: 13_000, 16: 18_000 };

export interface OrthoTile {
  tile: TileId;
  /** Services to ask, in drawing order: two near the border, then composed. */
  sources: OrthoSource[];
}

const EARTH_RADIUS_M = 6_371_000;

/** Points every `stepM` metres along a line (the line's own points are often sparser or denser). */
export function sampleLine<P extends { lat: number; lon: number }>(
  points: readonly P[],
  stepM: number,
): { lat: number; lon: number }[] {
  const out: { lat: number; lon: number }[] = [];
  const first = points[0];
  if (!first) return out;
  out.push({ lat: first.lat, lon: first.lon });
  let carried = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const kx = Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
    const dx = (((b.lon - a.lon) * Math.PI) / 180) * EARTH_RADIUS_M * kx;
    const dy = (((b.lat - a.lat) * Math.PI) / 180) * EARTH_RADIUS_M;
    const len = Math.hypot(dx, dy);
    let d = stepM - carried;
    while (d <= len) {
      const t = d / len;
      out.push({ lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t });
      d += stepM;
    }
    carried = len - (d - stepM);
  }
  return out;
}

const key = (t: TileId) => `${t.z}/${t.x}/${t.y}`;

/**
 * Tiles at zoom `z` within `marginM` of the route: a corridor that follows the road,
 * not the box around the whole route (a loop would otherwise fill its inside too).
 */
export function corridorTiles(
  points: readonly { lat: number; lon: number }[],
  z: number,
  marginM: number,
): TileId[] {
  const out: TileId[] = [];
  const seen = new Set<string>();
  for (const p of sampleLine(points, ORTHO.sampleStepM)) {
    for (const t of tilesCovering(boxAround([p], marginM), z)) {
      const k = key(t);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(t);
    }
  }
  return out;
}

/** The lon/lat box of a tile. */
export function tileBox(t: TileId) {
  const nw = tileToLonLat(t.x, t.y, t.z);
  const se = tileToLonLat(t.x + 1, t.y + 1, t.z);
  return { west: nw.lon, north: nw.lat, east: se.lon, south: se.lat };
}

/**
 * Every level 3 orthophoto tile a route needs, near band first, with the services to
 * ask for each. Tiles outside Spain and France are left out: there the level 1 photo
 * stays.
 */
export function orthoPlan(points: readonly { lat: number; lon: number }[]): OrthoTile[] {
  const out: OrthoTile[] = [];
  const seen = new Set<string>();
  const bands: [number, number][] = [
    [ORTHO.nearZ, ORTHO.nearMarginM],
    [ORTHO.midZ, ORTHO.midMarginM],
  ];
  for (const [z, margin] of bands) {
    for (const tile of corridorTiles(points, z, margin)) {
      const k = key(tile);
      if (seen.has(k)) continue;
      seen.add(k);
      const sources = level3Sources(tileBox(tile)).ortho;
      if (sources.length) out.push({ tile, sources });
    }
  }
  return out;
}

/** Rough download size of a plan, in bytes (a tile asked to two services counts twice). */
export function estimateOrthoBytes(plan: readonly OrthoTile[]): number {
  return plan.reduce(
    (sum, t) => sum + (ORTHO_TILE_BYTES[t.tile.z] ?? 15_000) * t.sources.length,
    0,
  );
}

export interface OrthoBlock {
  z: number;
  /** Block column and row: tile x and y divided by `ORTHO.blockTiles`. */
  bx: number;
  by: number;
  tiles: OrthoTile[];
}

/** Key of an orthophoto block: zoom, block column and row (also for sharing its texture). */
export const orthoBlockKey = (b: Pick<OrthoBlock, 'z' | 'bx' | 'by'>) => `${b.z}/${b.bx}/${b.by}`;

/** Groups tiles into square blocks of `ORTHO.blockTiles` a side, per zoom. */
export function orthoBlocks(plan: readonly OrthoTile[]): OrthoBlock[] {
  const blocks = new Map<string, OrthoBlock>();
  for (const t of plan) {
    const bx = Math.floor(t.tile.x / ORTHO.blockTiles);
    const by = Math.floor(t.tile.y / ORTHO.blockTiles);
    const k = `${t.tile.z}/${bx}/${by}`;
    let b = blocks.get(k);
    if (!b) {
      b = { z: t.tile.z, bx, by, tiles: [] };
      blocks.set(k, b);
    }
    b.tiles.push(t);
  }
  return [...blocks.values()];
}

/** A channel this light or more counts as the "no data" white of the Géoplateforme. */
const NO_DATA_WHITE = 253;

const isWhite = (px: ArrayLike<number>, i: number) =>
  (px[i] ?? 0) >= NO_DATA_WHITE &&
  (px[i + 1] ?? 0) >= NO_DATA_WHITE &&
  (px[i + 2] ?? 0) >= NO_DATA_WHITE;

/**
 * Joins the French and Spanish photos of a tile on the border, pixel by pixel. The
 * Géoplateforme paints pure white outside France, while PNOA outside Spain is a blurry
 * low-resolution image, not white: so the French pixel wins unless it is that white.
 * A pixel only counts as "no data" if its four neighbours are white too, so a white
 * roof in France keeps its own photo at its edges. Both are RGBA, `width` × `height`.
 */
export function composeBorder(
  france: ArrayLike<number>,
  spain: ArrayLike<number>,
  width: number,
  height: number,
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(width * height * 4);
  const white = (x: number, y: number) =>
    x < 0 || y < 0 || x >= width || y >= height || isWhite(france, (y * width + x) * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const noData =
        white(x, y) && white(x - 1, y) && white(x + 1, y) && white(x, y - 1) && white(x, y + 1);
      const src = noData ? spain : france;
      out[i] = src[i] ?? 0;
      out[i + 1] = src[i + 1] ?? 0;
      out[i + 2] = src[i + 2] ?? 0;
      out[i + 3] = 255;
    }
  }
  return out;
}
