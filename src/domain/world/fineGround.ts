import { FINE } from '../geo/fineRelief';
import { type HeightMosaic, sampleHeight } from '../geo/heights';
import { type LocalFrame, toLocal, toLonLat } from '../geo/localFrame';
import { type TileId, lonLatToTile, tileToLonLat } from '../geo/mercator';
import { corridorTiles } from '../geo/ortho';

/**
 * Fine ground (phase 12, 3c): where the level 3 fine relief was downloaded, the ground
 * near the rider is drawn in blocks much finer than the near terrain grid (whose cells
 * are 15–85 m, one grid for the route's whole box). A block is one Web Mercator tile at
 * zoom 16 (about 445 m at 43°): the same footprint as a zoom 18 orthophoto block, so
 * that photo maps onto it exactly. In the local frame a block is an exact rectangle:
 * x depends only on longitude and z only on latitude.
 */
export const FINE_GROUND = {
  z: 16,
  /** Cells over which a block's edge meets the near terrain where no fine block is next to it. */
  edgeBlendCells: 4,
} as const;

/** A block's rectangle in the world's local metres. */
export interface BlockRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function fineBlockRect(tile: Pick<TileId, 'x' | 'y'>, frame: LocalFrame): BlockRect {
  const nw = tileToLonLat(tile.x, tile.y, FINE_GROUND.z);
  const se = tileToLonLat(tile.x + 1, tile.y + 1, FINE_GROUND.z);
  const a = toLocal(frame, nw.lon, nw.lat);
  const b = toLocal(frame, se.lon, se.lat);
  return { minX: a.x, maxX: b.x, minZ: a.z, maxZ: b.z };
}

export const fineBlockKey = (t: Pick<TileId, 'x' | 'y'>) => `${t.x}/${t.y}`;

/**
 * The blocks that can be drawn fine along a route: zoom 16 tiles within the fine relief
 * band whose centre has fine relief.
 */
export function fineBlocks(
  points: readonly { lat: number; lon: number }[],
  fine: HeightMosaic,
): TileId[] {
  return corridorTiles(points, FINE_GROUND.z, FINE.marginM).filter((t) => {
    const c = tileToLonLat(t.x + 0.5, t.y + 0.5, FINE_GROUND.z);
    return sampleHeight(fine, c.lon, c.lat) !== null;
  });
}

/** Blocks whose rectangle comes within `radiusM` of a point, nearest first. */
export function fineBlocksNear(
  blocks: readonly TileId[],
  frame: LocalFrame,
  x: number,
  z: number,
  radiusM: number,
): TileId[] {
  return blocks
    .map((t) => {
      const r = fineBlockRect(t, frame);
      const dx = Math.max(r.minX - x, 0, x - r.maxX);
      const dz = Math.max(r.minZ - z, 0, z - r.maxZ);
      return { t, d: Math.hypot(dx, dz) };
    })
    .filter((e) => e.d <= radiusM)
    .sort((p, q) => p.d - q.d)
    .map((e) => e.t);
}

/** Position of vertex (i, j) of a block of `cells` per side, in local metres. */
function vertexAt(
  tile: Pick<TileId, 'x' | 'y'>,
  frame: LocalFrame,
  cells: number,
  i: number,
  j: number,
) {
  const ll = tileToLonLat(tile.x + i / cells, tile.y + j / cells, FINE_GROUND.z);
  return toLocal(frame, ll.lon, ll.lat);
}

export interface FineBlockData {
  cells: number;
  /** x, z of each vertex (y is filled by `blendFineBlock`), row by row from the north-west. */
  positions: Float32Array;
  /** Place in the block, 0–1: u east, v south (as the orthophoto blocks). */
  uvs: Float32Array;
  indices: Uint32Array;
  /** Height of the fine ground at each vertex. */
  fineY: Float32Array;
  /** Height of the near terrain mesh at each vertex (the fine one where it has none). */
  coarseY: Float32Array;
}

/**
 * A block's vertices and the two heights at each: the fine ground (`height`, the same
 * function the near terrain uses, with the fine relief in it) and the near terrain mesh
 * (`coarse`), for meeting it at the edges. Triangles face up and split from the
 * north-east to the south-west corner of each cell, as the near terrain grid.
 */
export function fineBlockData(
  tile: Pick<TileId, 'x' | 'y'>,
  frame: LocalFrame,
  cells: number,
  height: (x: number, z: number) => number,
  coarse: (x: number, z: number) => number | null,
): FineBlockData {
  const builder = fineBlockBuilder(tile, frame, cells, height, coarse);
  while (!builder.step(cells + 1));
  return builder.data;
}

export interface FineBlockBuilder {
  /** Rows of vertices worked out so far (of `cells + 1`). */
  readonly rowsDone: number;
  /** Works out up to `rows` more rows; true once the block is complete. */
  step(rows: number): boolean;
  /** The block: complete only once `step` has returned true. */
  readonly data: FineBlockData;
}

/**
 * `fineBlockData` a few rows at a time (T24): a block of 64 cells takes about 10 ms on a
 * modest laptop, so the view spreads it over several frames instead of stalling one.
 */
export function fineBlockBuilder(
  tile: Pick<TileId, 'x' | 'y'>,
  frame: LocalFrame,
  cells: number,
  height: (x: number, z: number) => number,
  coarse: (x: number, z: number) => number | null,
): FineBlockBuilder {
  const n = cells + 1;
  const data: FineBlockData = {
    cells,
    positions: new Float32Array(n * n * 3),
    uvs: new Float32Array(n * n * 2),
    indices: gridIndicesFor(cells),
    fineY: new Float32Array(n * n),
    coarseY: new Float32Array(n * n),
  };
  let j = 0;
  return {
    get rowsDone() {
      return j;
    },
    data,
    step(rows: number) {
      const stop = Math.min(n, j + Math.max(1, Math.floor(rows)));
      for (; j < stop; j++) {
        for (let i = 0; i < n; i++) {
          const k = j * n + i;
          const p = vertexAt(tile, frame, cells, i, j);
          const h = height(p.x, p.z);
          data.positions[k * 3] = p.x;
          data.positions[k * 3 + 2] = p.z;
          data.uvs[k * 2] = i / cells;
          data.uvs[k * 2 + 1] = j / cells;
          data.fineY[k] = h;
          data.coarseY[k] = coarse(p.x, p.z) ?? h;
        }
      }
      return j >= n;
    },
  };
}

/**
 * Triangles of a block of `cells` per side: the same for every block of that size, so
 * worked out once and shared (read only).
 */
const indicesBySize = new Map<number, Uint32Array>();
function gridIndicesFor(cells: number): Uint32Array {
  const have = indicesBySize.get(cells);
  if (have) return have;
  const n = cells + 1;
  const indices = new Uint32Array(cells * cells * 6);
  let q = 0;
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const a = j * n + i;
      indices.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], q);
      q += 6;
    }
  }
  indicesBySize.set(cells, indices);
  return indices;
}

/**
 * Which of a block's eight neighbours are not drawn fine, so that its ground meets the
 * near terrain there. The diagonals count too: two fine blocks side by side must give
 * their shared edge the same heights near a corner where only one of them has an open
 * side, or a crack would show.
 */
export interface OpenSides {
  n: boolean;
  ne: boolean;
  e: boolean;
  se: boolean;
  s: boolean;
  sw: boolean;
  w: boolean;
  nw: boolean;
}

export function openSides(tile: Pick<TileId, 'x' | 'y'>, drawn: ReadonlySet<string>): OpenSides {
  const open = (dx: number, dy: number) =>
    !drawn.has(fineBlockKey({ x: tile.x + dx, y: tile.y + dy }));
  return {
    n: open(0, -1),
    ne: open(1, -1),
    e: open(1, 0),
    se: open(1, 1),
    s: open(0, 1),
    sw: open(-1, 1),
    w: open(-1, 0),
    nw: open(-1, -1),
  };
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * Writes the heights into a block's positions: the fine ground, except within
 * `FINE_GROUND.edgeBlendCells` cells of an open neighbour, where it eases into the near
 * terrain mesh, so the edge of the fine area has no step or gap. The distance to a
 * neighbour is the largest of the two axis distances (to a diagonal one, both count):
 * two blocks then agree on every vertex of their shared edge.
 */
export function blendFineBlock(data: FineBlockData, open: OpenSides): Float32Array {
  const { cells, positions, fineY, coarseY } = data;
  const n = cells + 1;
  const b = FINE_GROUND.edgeBlendCells;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const west = i;
      const east = cells - i;
      const north = j;
      const south = cells - j;
      let d = Infinity;
      if (open.n) d = Math.min(d, north);
      if (open.s) d = Math.min(d, south);
      if (open.w) d = Math.min(d, west);
      if (open.e) d = Math.min(d, east);
      if (open.nw) d = Math.min(d, Math.max(west, north));
      if (open.ne) d = Math.min(d, Math.max(east, north));
      if (open.sw) d = Math.min(d, Math.max(west, south));
      if (open.se) d = Math.min(d, Math.max(east, south));
      const w = smooth(Math.min(1, d / b));
      positions[k * 3 + 1] = (coarseY[k] ?? 0) + ((fineY[k] ?? 0) - (coarseY[k] ?? 0)) * w;
    }
  }
  return positions;
}

/**
 * Height of the fine ground at (x, z), on the same triangles a block of `cells` draws
 * (without the edge blend, which depends on what is drawn at the moment): for things
 * placed on the ground (buildings, trees, water) where fine blocks can be drawn. Null
 * outside those blocks.
 */
export function fineGroundAt(
  blocks: ReadonlySet<string>,
  frame: LocalFrame,
  cells: number,
  height: (x: number, z: number) => number,
  x: number,
  z: number,
  cache?: Map<string, number>,
): number | null {
  const { lon, lat } = toLonLat(frame, x, z);
  const t = lonLatToTile(lon, lat, FINE_GROUND.z);
  const tile = { x: Math.floor(t.x), y: Math.floor(t.y) };
  if (!blocks.has(fineBlockKey(tile))) return null;
  const fi = (t.x - tile.x) * cells;
  const fj = (t.y - tile.y) * cells;
  const i = Math.min(cells - 1, Math.floor(fi));
  const j = Math.min(cells - 1, Math.floor(fj));
  const u = fi - i;
  const v = fj - j;
  const h = (ii: number, jj: number) => {
    const key = `${tile.x}/${tile.y}/${ii}/${jj}`;
    const known = cache?.get(key);
    if (known !== undefined) return known;
    const p = vertexAt(tile, frame, cells, ii, jj);
    const v = height(p.x, p.z);
    cache?.set(key, v);
    return v;
  };
  // The two triangles of a cell share the diagonal from (i + 1, j) to (i, j + 1).
  if (u + v <= 1) {
    const a = h(i, j);
    return a + u * (h(i + 1, j) - a) + v * (h(i, j + 1) - a);
  }
  const d = h(i + 1, j + 1);
  return d + (1 - u) * (h(i, j + 1) - d) + (1 - v) * (h(i + 1, j) - d);
}

/**
 * `fineGroundAt` for many things at once (all the buildings or trees of a route): the
 * heights of the block vertices are worked out once and kept, since neighbours share them.
 */
export function fineGroundSampler(
  blocks: readonly TileId[],
  frame: LocalFrame,
  cells: number,
  height: (x: number, z: number) => number,
): (x: number, z: number) => number | null {
  const set = new Set(blocks.map(fineBlockKey));
  const cache = new Map<string, number>();
  return (x, z) => fineGroundAt(set, frame, cells, height, x, z, cache);
}
