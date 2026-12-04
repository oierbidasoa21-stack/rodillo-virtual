import { extent } from '../extent';
import { FINE } from '../geo/fineRelief';
import type { ElevationSource } from '../geo/regions';
import { type HeightMosaic, sampleHeight } from '../geo/heights';
import { type LocalFrame, frameOf, toLonLat } from '../geo/localFrame';
import { LANDSCAPE } from '../geo/landscape';
import type { Route } from '../route/route';
import type { WorldPath } from './path';
import type { MeshData } from './road';
import {
  type Bounds,
  GROUND_BELOW_ROAD_M,
  type RoadIndex,
  VERGE_M,
  groundHeight,
  pathBounds,
  roadNear,
} from './terrain';

/**
 * Real heights for a route's world: the decoded height tiles (near and, for
 * the horizon, far), the local frame the road was projected with, and the
 * offset that puts the elevation model at the GPX's height.
 */
export interface RealHeights {
  near: HeightMosaic;
  far: HeightMosaic | null;
  /** Level 3 fine relief along the road (phase 12), if it was downloaded. */
  fine: HeightMosaic | null;
  /** The services that fine relief came from, for their credit. */
  fineSources: readonly ElevationSource[];
  frame: LocalFrame;
  /** The road's lowest GPX elevation: world y = elevation − minEle. */
  minEle: number;
  /** Median of (GPX elevation − model elevation) along the route, in metres. */
  offsetM: number;
}

/** Real ground reaches its own height this far from the road (from the verge). */
export const REAL_BLEND_M = 60;
/** Far ground is sunk this much where the near terrain covers it, so they never fight. */
const FAR_UNDER_NEAR_M = 40;

/** Median of some numbers (the middle one, or the mean of the two middle ones). */
export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] ?? null) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
}

/**
 * How much higher the GPX is than the elevation model along the route. GPS
 * altitude is often a constant few metres off; the median ignores the odd
 * point on a bridge or in a cut. Null if the model covers none of the route.
 */
export function gpxOffsetM(
  points: readonly { lat: number; lon: number; ele: number }[],
  mosaic: HeightMosaic,
): number | null {
  const diffs: number[] = [];
  for (const p of points) {
    const h = sampleHeight(mosaic, p.lon, p.lat);
    if (h !== null) diffs.push(p.ele - h);
  }
  return median(diffs);
}

/**
 * Real heights for a route, or null if the near tiles do not cover it at all. The GPX
 * offset comes from the fine relief when it covers at least half the route (it is far
 * more exact than level 1 next to the road), else from the near tiles.
 */
export function realHeights(
  route: Pick<Route, 'points'>,
  near: HeightMosaic,
  far: HeightMosaic | null,
  fine: HeightMosaic | null = null,
  fineSources: readonly ElevationSource[] = [],
): RealHeights | null {
  const coarse = gpxOffsetM(route.points, near);
  if (coarse === null) return null;
  const covered = fine
    ? route.points.filter((p) => sampleHeight(fine, p.lon, p.lat) !== null).length
    : 0;
  const offsetM =
    fine && covered >= route.points.length / 2
      ? (gpxOffsetM(route.points, fine) ?? coarse)
      : coarse;
  return {
    near,
    far,
    fine,
    fineSources: fine ? fineSources : [],
    frame: frameOf(route.points),
    minEle: extent(route.points.map((p) => p.ele)).min,
    offsetM,
  };
}

/** World height of the real ground at (x, z), near tiles first; null where none cover it. */
export function demWorldY(rh: RealHeights, x: number, z: number, farOnly = false): number | null {
  const { lon, lat } = toLonLat(rh.frame, x, z);
  const h =
    (farOnly ? null : sampleHeight(rh.near, lon, lat)) ??
    (rh.far ? sampleHeight(rh.far, lon, lat) : null);
  return h === null ? null : h + rh.offsetM - rh.minEle;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * How much the fine relief counts at a distance from the road: fully up to 300 m
 * before the edge of its band, nothing from 50 m before it, smoothly between, so the
 * level 1 relief takes over without a step (the two can differ by metres).
 */
export function fineWeight(distM: number): number {
  const from = FINE.marginM - 300;
  const to = FINE.marginM - 50;
  return 1 - smooth(Math.min(1, Math.max(0, (distM - from) / (to - from))));
}

/**
 * Distance to the route from any point of a box, in metres: a map of `cellM` cells
 * filled in two passes (chamfer: each cell takes its neighbour's distance plus the step
 * to it), up to 8 % long off the axes and diagonals, plenty for fading the fine relief.
 * Far cheaper than measuring to the road from every terrain vertex; reaches any
 * distance, where `roadNear` stops at 200 m. Outside the box: Infinity.
 */
export function routeDistanceField(
  points: readonly { x: number; z: number }[],
  b: Bounds,
  cellM = 25,
): (x: number, z: number) => number {
  const cols = Math.max(2, Math.ceil((b.maxX - b.minX) / cellM) + 1);
  const rows = Math.max(2, Math.ceil((b.maxZ - b.minZ) / cellM) + 1);
  const d = new Float32Array(cols * rows).fill(Infinity);
  for (const p of points) {
    const c = Math.round((p.x - b.minX) / cellM);
    const r = Math.round((p.z - b.minZ) / cellM);
    if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
    const k = r * cols + c;
    const dist = Math.hypot(b.minX + c * cellM - p.x, b.minZ + r * cellM - p.z);
    if (dist < (d[k] ?? Infinity)) d[k] = dist;
  }
  const diag = cellM * Math.SQRT2;
  const relax = (k: number, n: number, step: number) => {
    const v = (d[n] ?? Infinity) + step;
    if (v < (d[k] ?? Infinity)) d[k] = v;
  };
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const k = r * cols + c;
      if (c > 0) relax(k, k - 1, cellM);
      if (r > 0) {
        relax(k, k - cols, cellM);
        if (c > 0) relax(k, k - cols - 1, diag);
        if (c < cols - 1) relax(k, k - cols + 1, diag);
      }
    }
  for (let r = rows - 1; r >= 0; r--)
    for (let c = cols - 1; c >= 0; c--) {
      const k = r * cols + c;
      if (c < cols - 1) relax(k, k + 1, cellM);
      if (r < rows - 1) {
        relax(k, k + cols, cellM);
        if (c < cols - 1) relax(k, k + cols + 1, diag);
        if (c > 0) relax(k, k + cols - 1, diag);
      }
    }
  return (x, z) => {
    const fc = (x - b.minX) / cellM;
    const fr = (z - b.minZ) / cellM;
    if (fc < 0 || fr < 0 || fc > cols - 1 || fr > rows - 1) return Infinity;
    const c = Math.min(cols - 2, Math.floor(fc));
    const r = Math.min(rows - 2, Math.floor(fr));
    const u = fc - c;
    const v = fr - r;
    const at = (rr: number, cc: number) => d[rr * cols + cc] ?? Infinity;
    return (
      (at(r, c) * (1 - u) + at(r, c + 1) * u) * (1 - v) +
      (at(r + 1, c) * (1 - u) + at(r + 1, c + 1) * u) * v
    );
  };
}

/** The coarse model height at a point, moved towards the fine relief by `fineWeight`. */
function blendFine(rh: RealHeights, x: number, z: number, coarse: number, distM: number): number {
  const w = rh.fine ? fineWeight(distM) : 0;
  if (!rh.fine || w <= 0) return coarse;
  const { lon, lat } = toLonLat(rh.frame, x, z);
  const h = sampleHeight(rh.fine, lon, lat);
  return h === null ? coarse : coarse + (h + rh.offsetM - rh.minEle - coarse) * w;
}

/**
 * Ground height with real relief: just under the road next to it (as always),
 * then the real ground from REAL_BLEND_M on, with the fine relief near the road
 * (`routeDistM` gives the distance to the route that fades it out; without it, the
 * one `roadNear` measures, which stops at 200 m). Where no tile covers the spot, the
 * usual ground: nothing is made up to fill a gap in the data.
 */
export function realGroundHeight(
  rh: RealHeights,
  index: RoadIndex,
  x: number,
  z: number,
  routeDistM?: (x: number, z: number) => number,
): number {
  const coarse = demWorldY(rh, x, z);
  if (coarse === null) return groundHeight(index, x, z);
  const { distM, roadY } = roadNear(index, x, z);
  const dem = blendFine(rh, x, z, coarse, routeDistM ? routeDistM(x, z) : distM);
  const t = smooth(Math.min(1, Math.max(0, (distM - VERGE_M) / REAL_BLEND_M)));
  return roadY - GROUND_BELOW_ROAD_M + (dem - (roadY - GROUND_BELOW_ROAD_M)) * t;
}

function gridIndices(cols: number, rows: number): Uint32Array {
  const indices = new Uint32Array((cols - 1) * (rows - 1) * 6);
  let k = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const cc = a + cols;
      const d = cc + 1;
      // Face up (+y), as in terrainGrid.
      indices.set([a, cc, b, b, cc, d], k);
      k += 6;
    }
  }
  return indices;
}

export type RealGrid = MeshData & { cellM: number; cols: number; rows: number; bounds: Bounds };

/**
 * Real ground near the route: a regular grid up to `marginM` from it, with at
 * most `maxVertices` vertices (cells grow on long routes), following the road
 * beside it and the real relief beyond.
 */
export function realTerrainGrid(
  path: WorldPath,
  index: RoadIndex,
  rh: RealHeights,
  opts: { marginM?: number; maxVertices?: number; minCellM?: number } = {},
): RealGrid {
  const { marginM = LANDSCAPE.nearMarginM, maxVertices = 120_000, minCellM = 15 } = opts;
  const b = pathBounds(path, marginM);
  const w = b.maxX - b.minX;
  const h = b.maxZ - b.minZ;
  const cellM = Math.max(minCellM, Math.sqrt((w * h) / maxVertices));
  const cols = Math.max(2, Math.ceil(w / cellM) + 1);
  const rows = Math.max(2, Math.ceil(h / cellM) + 1);
  const positions = new Float32Array(cols * rows * 3);
  const dist = rh.fine ? routeDistanceField(path.points, b) : undefined;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = b.minX + c * cellM;
      const z = b.minZ + r * cellM;
      positions.set([x, realGroundHeight(rh, index, x, z, dist), z], (r * cols + c) * 3);
    }
  }
  return { positions, indices: gridIndices(cols, rows), cellM, cols, rows, bounds: b };
}

/**
 * Height of the drawn near terrain at (x, z), interpolated on the same
 * triangles the mesh uses, or null outside it. Objects placed on the ground
 * (buildings, trees, water, roads) use this, not the elevation model: between
 * the grid's vertices (15–30 m apart) the model and the mesh differ, and an
 * object on the model would float above it or sink under it.
 */
export function gridHeight(grid: RealGrid, x: number, z: number): number | null {
  const { bounds: b, cellM, cols, rows, positions } = grid;
  const fc = (x - b.minX) / cellM;
  const fr = (z - b.minZ) / cellM;
  if (fc < 0 || fr < 0 || fc > cols - 1 || fr > rows - 1) return null;
  const c = Math.min(cols - 2, Math.floor(fc));
  const r = Math.min(rows - 2, Math.floor(fr));
  const u = fc - c;
  const v = fr - r;
  const y = (rr: number, cc: number) => positions[(rr * cols + cc) * 3 + 1]!;
  const ya = y(r, c);
  const yb = y(r, c + 1);
  const yc = y(r + 1, c);
  const yd = y(r + 1, c + 1);
  // The two triangles of a cell share the diagonal from (r, c+1) to (r+1, c).
  return u + v <= 1
    ? ya + u * (yb - ya) + v * (yc - ya)
    : yd + (1 - u) * (yc - yd) + (1 - v) * (yb - yd);
}

/**
 * Real ground from the near terrain out to the horizon (`marginM` from the
 * route), coarse, from the far tiles. Under the near terrain it is sunk out of
 * sight; where no far tile covers a spot it settles to the route's lowest point.
 */
export function realHorizonGrid(
  path: WorldPath,
  rh: RealHeights,
  near: Bounds,
  opts: { marginM?: number; cells?: number } = {},
): RealGrid {
  const { marginM = LANDSCAPE.farMarginM, cells = 160 } = opts;
  const b = pathBounds(path, marginM);
  const cellM = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / cells;
  const cols = Math.max(2, Math.ceil((b.maxX - b.minX) / cellM) + 1);
  const rows = Math.max(2, Math.ceil((b.maxZ - b.minZ) / cellM) + 1);
  const positions = new Float32Array(cols * rows * 3);
  // Inside the near terrain (with one cell to spare) the far ground hides below it.
  const inside = (x: number, z: number) =>
    x > near.minX + cellM &&
    x < near.maxX - cellM &&
    z > near.minZ + cellM &&
    z < near.maxZ - cellM;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = b.minX + c * cellM;
      const z = b.minZ + r * cellM;
      const y = demWorldY(rh, x, z, true) ?? -GROUND_BELOW_ROAD_M;
      positions.set([x, inside(x, z) ? y - FAR_UNDER_NEAR_M : y - 2, z], (r * cols + c) * 3);
    }
  }
  return { positions, indices: gridIndices(cols, rows), cellM, cols, rows, bounds: b };
}
