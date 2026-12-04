import type { GeoGrid } from './geotiff';
import { TILE_SIZE, type TileId, type LonLatBox, tileToLonLat } from './mercator';
import { corridorTiles, tileBox } from './ortho';
import { type ElevationSource, level3Sources } from './regions';

/**
 * Level 3 fine relief (phase 12): the official elevation models of Spain (MDT 5 m, IGN,
 * WCS) and France (RGE ALTI, IGN, WMTS of float32 BIL tiles), along the road. Both are
 * turned into the same Web Mercator height tiles the level 1 relief uses, at zoom 15
 * (about 3.5 m per pixel at 43°), so the rest of the app reads them the same way.
 */
export const FINE = {
  z: 15,
  /** How far from the road: the relief the rider sees up close. */
  marginM: 1_000,
  /** Level of the French BIL tiles in their geographic grid (WGS84G_6_14). */
  bilLevel: 14,
  /**
   * Where the Spanish model has no data (the sea, or outside its coverage), the French
   * value is taken only above this: the sea must stay at sea level.
   */
  landMinM: 1.5,
  /**
   * A Spanish 0 m counts as no data only if everything within this many pixels (about
   * 15 m) is 0 too: marshes and river banks at sea level are real heights.
   */
  noDataRadiusPx: 3,
  /** The French no-data value is −21474840; anything this low is no data. */
  frNoDataBelowM: -1_000,
} as const;

/** Spacing of the Spanish 5 m model, in degrees (from its DescribeCoverage). */
export const MDT_STEP_DEG = 0.000045;
/** Pixels per side of a French BIL tile. */
export const BIL_SIZE = 256;
/** Side of a French BIL tile at level 14, in degrees: 360° / 32 768 columns. */
export const BIL_TILE_DEG = 360 / 2 ** (FINE.bilLevel + 1);

/**
 * Average download sizes, measured on 2026-12-04 between Irún and Urrugne: a Spanish
 * cut is uncompressed (2 bytes per 5 m pixel, here from the box), a French BIL tile
 * travels deflated, about 229 KB (262 KB once stored).
 */
export const BIL_TILE_BYTES = 230_000;
/** A Spanish cut for one zoom 15 tile at 43°: about 248 × 181 pixels of 2 bytes. */
export const MDT_CUT_BYTES = 95_000;

/** The French BIL tile (column x, row y) that holds a point: x from 180° W, y from 90° N. */
export function bilTileAt(lon: number, lat: number): TileId {
  return {
    z: FINE.bilLevel,
    x: Math.floor((lon + 180) / BIL_TILE_DEG),
    y: Math.floor((90 - lat) / BIL_TILE_DEG),
  };
}

export function bilTileBox(t: Pick<TileId, 'x' | 'y'>): LonLatBox {
  return {
    west: t.x * BIL_TILE_DEG - 180,
    east: (t.x + 1) * BIL_TILE_DEG - 180,
    north: 90 - t.y * BIL_TILE_DEG,
    south: 90 - (t.y + 1) * BIL_TILE_DEG,
  };
}

export function bilTilesCovering(box: LonLatBox): TileId[] {
  const a = bilTileAt(box.west, box.north);
  const b = bilTileAt(box.east, box.south);
  const out: TileId[] = [];
  for (let y = a.y; y <= b.y; y++) for (let x = a.x; x <= b.x; x++) out.push({ z: a.z, x, y });
  return out;
}

/** The box asked to the Spanish WCS for a tile: the tile plus two model pixels round it. */
export function wcsBox(tile: TileId): LonLatBox {
  const b = tileBox(tile);
  const m = 2 * MDT_STEP_DEG;
  return { west: b.west - m, east: b.east + m, south: b.south - m, north: b.north + m };
}

export interface FineTile {
  tile: TileId;
  /** Services that cover it: one, or both near the border. */
  sources: ElevationSource[];
  /** French BIL tiles it needs (none if France is not among the sources). */
  bil: TileId[];
}

/** Every fine relief tile along a route, with what each needs. Outside Spain and France, none. */
export function finePlan(points: readonly { lat: number; lon: number }[]): FineTile[] {
  const out: FineTile[] = [];
  for (const tile of corridorTiles(points, FINE.z, FINE.marginM)) {
    const box = tileBox(tile);
    const sources = level3Sources(box).elevation;
    if (!sources.length) continue;
    // Half a French pixel round the tile, for interpolating at its edge.
    const pad = BIL_TILE_DEG / BIL_SIZE / 2;
    const bil = sources.includes('ign-fr')
      ? bilTilesCovering({
          west: box.west - pad,
          east: box.east + pad,
          south: box.south - pad,
          north: box.north + pad,
        })
      : [];
    out.push({ tile, sources, bil });
  }
  return out;
}

/** Rough download size of a plan, in bytes; French tiles shared by two fine tiles count once. */
export function estimateFineBytes(plan: readonly FineTile[]): number {
  let bytes = 0;
  const bil = new Set<string>();
  for (const t of plan) {
    if (t.sources.includes('ign-es')) {
      const b = wcsBox(t.tile);
      bytes +=
        Math.ceil((b.east - b.west) / MDT_STEP_DEG) *
        Math.ceil((b.north - b.south) / MDT_STEP_DEG) *
        2;
    }
    for (const b of t.bil) bil.add(`${b.x}/${b.y}`);
  }
  return bytes + bil.size * BIL_TILE_BYTES;
}

/** Heights of a French BIL tile: 256 × 256 little-endian float32; no data becomes NaN. */
export function decodeBil(buffer: ArrayBuffer): Float32Array {
  if (buffer.byteLength !== BIL_SIZE * BIL_SIZE * 4) throw new Error('BIL: wrong size');
  const view = new DataView(buffer);
  const out = new Float32Array(BIL_SIZE * BIL_SIZE);
  for (let i = 0; i < out.length; i++) {
    const h = view.getFloat32(i * 4, true);
    out[i] = Number.isFinite(h) && h > FINE.frNoDataBelowM ? h : NaN;
  }
  return out;
}

/**
 * Pixels of a Spanish cut with no data: the 0 m pixels of a wide area at 0 m (at least
 * 7 × 7 pixels: the sea, a wide river mouth, or outside the model's coverage, which it
 * cannot tell apart). A lone 0 among other heights is a real height: marshes and river
 * banks at sea level. 1 = no data.
 */
export function spainNoData(g: GeoGrid): Uint8Array {
  const { width: w, height: h, values } = g;
  const r = FINE.noDataRadiusPx;
  /** For each pixel, how many pixels of `mask` lie within r (a summed-area table). */
  const countNear = (mask: (i: number) => boolean) => {
    const sat = new Int32Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += mask(y * w + x) ? 1 : 0;
        sat[(y + 1) * (w + 1) + x + 1] = (sat[y * (w + 1) + x + 1] ?? 0) + row;
      }
    }
    return (x: number, y: number) => {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const y0 = Math.max(0, y - r);
      const y1 = Math.min(h, y + r + 1);
      return (
        (sat[y1 * (w + 1) + x1] ?? 0) -
        (sat[y0 * (w + 1) + x1] ?? 0) -
        (sat[y1 * (w + 1) + x0] ?? 0) +
        (sat[y0 * (w + 1) + x0] ?? 0)
      );
    };
  };
  // Core: 0 m with nothing else within r. Then every 0 m pixel within r of the core
  // joins it, so the edge of a wide area at 0 m is no data too, not a trench.
  const nonZeroNear = countNear((i) => values[i] !== 0);
  const core = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (values[y * w + x] === 0 && nonZeroNear(x, y) === 0) core[y * w + x] = 1;
  const coreNear = countNear((i) => core[i] === 1);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (values[y * w + x] === 0 && coreNear(x, y) > 0) out[y * w + x] = 1;
  return out;
}

/**
 * The Spanish model at a point: its height, `'none'` where its nearest pixel has no data
 * (see `spainNoData`), or null outside the cut. Interpolates only between pixels with
 * data, so a shore or the edge of the coverage does not drag the land towards 0.
 */
export function spainAt(
  g: GeoGrid,
  lon: number,
  lat: number,
  noData: Uint8Array = spainNoData(g),
): number | 'none' | null {
  const cx = (lon - g.west) / g.dLon;
  const cy = (g.north - lat) / g.dLat;
  if (cx < 0 || cy < 0 || cx >= g.width || cy >= g.height) return null;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < g.width && y < g.height;
  if (noData[Math.floor(cy) * g.width + Math.floor(cx)]) return 'none';
  const fx = cx - 0.5;
  const fy = cy - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const u = fx - x0;
  const v = fy - y0;
  let sum = 0;
  let weight = 0;
  for (const [x, y, w] of [
    [x0, y0, (1 - u) * (1 - v)],
    [x0 + 1, y0, u * (1 - v)],
    [x0, y0 + 1, (1 - u) * v],
    [x0 + 1, y0 + 1, u * v],
  ] as const) {
    if (w === 0 || !inside(x, y) || noData[y * g.width + x]) continue;
    sum += (g.values[y * g.width + x] ?? 0) * w;
    weight += w;
  }
  return weight > 0 ? sum / weight : 'none';
}

/** The French model at a point, interpolated across its tiles; null where it has no data. */
export function franceAt(
  tiles: ReadonlyMap<string, Float32Array>,
  lon: number,
  lat: number,
): number | null {
  const px = BIL_TILE_DEG / BIL_SIZE;
  const fx = (lon + 180) / px - 0.5;
  const fy = (90 - lat) / px - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const u = fx - x0;
  const v = fy - y0;
  const at = (gx: number, gy: number) => {
    const tx = Math.floor(gx / BIL_SIZE);
    const ty = Math.floor(gy / BIL_SIZE);
    const t = tiles.get(`${tx}/${ty}`);
    return t ? (t[(gy - ty * BIL_SIZE) * BIL_SIZE + (gx - tx * BIL_SIZE)] ?? NaN) : NaN;
  };
  const h =
    (at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u) * (1 - v) +
    (at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u) * v;
  return Number.isNaN(h) ? null : h;
}

/**
 * One fine relief tile, 256 × 256 heights at the pixel centres of the Web Mercator tile.
 * The Spanish model wins wherever it has a height: it is LiDAR-based and reaches a few
 * km into France, where it agrees with the French one, while the French model over
 * Spain is only a smooth fill. Where the Spanish model has no data (a wide area at 0 m),
 * the French height is taken if it is land (over `FINE.landMinM`), else 0 (the sea). NaN where neither has
 * data: the level 1 relief is used there.
 */
export function fineTileHeights(
  tile: TileId,
  spain: GeoGrid | null,
  france: ReadonlyMap<string, Float32Array>,
): Float32Array {
  const out = new Float32Array(TILE_SIZE * TILE_SIZE);
  const noData = spain ? spainNoData(spain) : new Uint8Array(0);
  for (let j = 0; j < TILE_SIZE; j++) {
    for (let i = 0; i < TILE_SIZE; i++) {
      const { lon, lat } = tileToLonLat(
        tile.x + (i + 0.5) / TILE_SIZE,
        tile.y + (j + 0.5) / TILE_SIZE,
        tile.z,
      );
      const s = spain ? spainAt(spain, lon, lat, noData) : null;
      let h: number;
      if (typeof s === 'number') h = s;
      else {
        const f = france.size ? franceAt(france, lon, lat) : null;
        if (s === 'none') h = f !== null && f > FINE.landMinM ? f : 0;
        else h = f ?? NaN;
      }
      out[j * TILE_SIZE + i] = h;
    }
  }
  return out;
}
