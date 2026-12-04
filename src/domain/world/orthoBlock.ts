import { type LocalFrame, toLocal, toLonLat } from '../geo/localFrame';
import { lonLatToTile, tileToLonLat } from '../geo/mercator';
import { ORTHO, type OrthoBlock } from '../geo/ortho';

/** Earth's equator at Web Mercator's scale, for tile sizes in metres. */
const EQUATOR_M = 40_075_016.686;

/** Side of a block on the ground, in metres. */
export function blockSizeM(block: Pick<OrthoBlock, 'z' | 'by'>): number {
  const n = 2 ** block.z;
  const lat = tileToLonLat(0, (block.by + 0.5) * ORTHO.blockTiles, block.z).lat;
  return ((EQUATOR_M * Math.cos((lat * Math.PI) / 180)) / n) * ORTHO.blockTiles;
}

/** Centre of a block in the world's local metres. */
export function blockCentre(block: OrthoBlock, frame: LocalFrame): { x: number; z: number } {
  const c = tileToLonLat(
    (block.bx + 0.5) * ORTHO.blockTiles,
    (block.by + 0.5) * ORTHO.blockTiles,
    block.z,
  );
  return toLocal(frame, c.lon, c.lat);
}

export interface BlockMesh {
  positions: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

/** The part of the drawn ground a block's photo is laid on (the near terrain grid). */
export interface GroundGrid {
  positions: ArrayLike<number>;
  cellM: number;
  cols: number;
  rows: number;
  bounds: { minX: number; minZ: number };
}

/**
 * A block of orthophoto laid on the ground: the cells of the terrain grid under the
 * block, with the very same vertices and triangles as the terrain, `liftM` higher.
 * A mesh of its own would cut corners differently from the terrain's triangles and,
 * where the ground drops beside a road on a hillside, pass over the road. The uv is
 * the vertex's place in the block, from 0 to 1 (u east, v south from the north-west
 * corner, as the level 1 photo): cells half outside the block keep uvs past 0–1,
 * which the texture's transparent border hides. Null when the grid does not reach it.
 */
export function orthoBlockMesh(
  block: OrthoBlock,
  frame: LocalFrame,
  grid: GroundGrid,
  liftM: number,
): BlockMesh | null {
  const t0x = block.bx * ORTHO.blockTiles;
  const t0y = block.by * ORTHO.blockTiles;
  const nw = tileToLonLat(t0x, t0y, block.z);
  const se = tileToLonLat(t0x + ORTHO.blockTiles, t0y + ORTHO.blockTiles, block.z);
  const a = toLocal(frame, nw.lon, nw.lat);
  const b = toLocal(frame, se.lon, se.lat);
  const { bounds, cellM, cols, rows } = grid;
  const c0 = Math.max(0, Math.floor((a.x - bounds.minX) / cellM));
  const c1 = Math.min(cols - 1, Math.ceil((b.x - bounds.minX) / cellM));
  const r0 = Math.max(0, Math.floor((a.z - bounds.minZ) / cellM));
  const r1 = Math.min(rows - 1, Math.ceil((b.z - bounds.minZ) / cellM));
  if (c1 <= c0 || r1 <= r0) return null;
  const w = c1 - c0 + 1;
  const h = r1 - r0 + 1;
  const positions = new Float32Array(w * h * 3);
  const uvs = new Float32Array(w * h * 2);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const src = ((r0 + r) * cols + c0 + c) * 3;
      const k = r * w + c;
      const x = grid.positions[src] ?? 0;
      const z = grid.positions[src + 2] ?? 0;
      positions.set([x, (grid.positions[src + 1] ?? 0) + liftM, z], k * 3);
      const { lon, lat } = toLonLat(frame, x, z);
      const t = lonLatToTile(lon, lat, block.z);
      uvs.set([(t.x - t0x) / ORTHO.blockTiles, (t.y - t0y) / ORTHO.blockTiles], k * 2);
    }
  }
  const indices = new Uint32Array((w - 1) * (h - 1) * 6);
  let k = 0;
  for (let r = 0; r < h - 1; r++) {
    for (let c = 0; c < w - 1; c++) {
      const i = r * w + c;
      // Face up (+y), as the terrain grid.
      indices.set([i, i + w, i + 1, i + 1, i + w, i + w + 1], k);
      k += 6;
    }
  }
  return { positions, uvs, indices };
}

/**
 * Blocks whose centre is within `radiusM` (plus half their diagonal) of a point,
 * nearest first: they are loaded in this order, so the ground under the rider comes first.
 */
export function blocksNear(
  blocks: readonly OrthoBlock[],
  frame: LocalFrame,
  x: number,
  z: number,
  radiusM: number,
): OrthoBlock[] {
  return blocks
    .map((b) => {
      const c = blockCentre(b, frame);
      return {
        b,
        d: Math.hypot(c.x - x, c.z - z),
        reach: radiusM + (blockSizeM(b) * Math.SQRT2) / 2,
      };
    })
    .filter((e) => e.d <= e.reach)
    .sort((p, q) => p.d - q.d)
    .map((e) => e.b);
}
