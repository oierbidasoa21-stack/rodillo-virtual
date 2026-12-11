import { describe, expect, it } from 'vitest';
import { heightMosaic } from '../geo/heights';
import { TILE_SIZE, lonLatToTile } from '../geo/mercator';
import {
  FINE_GROUND,
  blendFineBlock,
  fineBlockBuilder,
  fineBlockData,
  fineBlockKey,
  fineBlockRect,
  fineBlocks,
  fineBlocksNear,
  fineGroundAt,
  openSides,
} from './fineGround';

// An invented spot in the Pyrenees and the zoom 16 block that holds it.
const lat = 42.8;
const lon = -0.5;
const frame = { lat0: lat, lon0: lon };
const t = lonLatToTile(lon, lat, FINE_GROUND.z);
const tile = { z: FINE_GROUND.z, x: Math.floor(t.x), y: Math.floor(t.y) };
/** An invented slope: 0.1 m up per metre east, plus a bump the coarse mesh does not have. */
const fineH = (x: number, z: number) => 0.1 * x + (Math.abs(z) < 5 ? 2 : 0);
const coarseH = (x: number) => 0.1 * x - 1;

describe('fine ground blocks', () => {
  it('measures a zoom 16 block: 360°/65 536 × 111.19 km × cos 42.8° ≈ 448.2 m a side', () => {
    const r = fineBlockRect(tile, frame);
    // On the local frame's 6371 km sphere: 0.0054932° × 111 195 m × 0.7337.
    expect(r.maxX - r.minX).toBeCloseTo(448.2, 0);
    // North to south the same, within Mercator's change of scale across the block.
    expect(r.maxZ - r.minZ).toBeCloseTo(448.2, -1);
    // The spot is inside its block.
    expect(r.minX <= 0 && 0 <= r.maxX && r.minZ <= 0 && 0 <= r.maxZ).toBe(true);
  });

  it('builds a block a few rows at a time, the same as all at once (T24)', () => {
    const whole = fineBlockData(tile, frame, 16, fineH, coarseH);
    const b = fineBlockBuilder(tile, frame, 16, fineH, coarseH);
    // 17 rows of vertices: 5 + 5 + 5 + 2.
    expect(b.step(5)).toBe(false);
    expect(b.rowsDone).toBe(5);
    expect(b.step(5)).toBe(false);
    expect(b.step(5)).toBe(false);
    expect(b.step(5)).toBe(true);
    expect(b.rowsDone).toBe(17);
    expect(b.data.positions).toEqual(whole.positions);
    expect(b.data.fineY).toEqual(whole.fineY);
    expect(b.data.coarseY).toEqual(whole.coarseY);
    expect(b.data.uvs).toEqual(whole.uvs);
    // Blocks of the same size share their triangles.
    expect(b.data.indices).toBe(whole.indices);
  });

  it('builds a grid of cells² × 2 upward triangles with uv from 0 to 1', () => {
    const d = fineBlockData(tile, frame, 8, fineH, coarseH);
    expect(d.positions.length).toBe(81 * 3);
    expect(d.indices.length).toBe(8 * 8 * 6);
    expect([...d.uvs.slice(0, 2)]).toEqual([0, 0]);
    expect([...d.uvs.slice(-2)]).toEqual([1, 1]);
    // Corners at the block's rectangle.
    const r = fineBlockRect(tile, frame);
    expect(d.positions[0]).toBeCloseTo(r.minX, 3);
    expect(d.positions[2]).toBeCloseTo(r.minZ, 3);
    expect(d.positions.at(-3)).toBeCloseTo(r.maxX, 3);
    expect(d.positions.at(-1)).toBeCloseTo(r.maxZ, 3);
  });

  it('keeps the fine heights inside the fine area and meets the near terrain at an open edge', () => {
    const d = fineBlockData(tile, frame, 16, fineH, coarseH);
    const allDrawn = new Set(
      [-1, 0, 1].flatMap((dy) =>
        [-1, 0, 1].map((dx) => fineBlockKey({ x: tile.x + dx, y: tile.y + dy })),
      ),
    );
    const inner = blendFineBlock(d, openSides(tile, allDrawn)).slice();
    for (let k = 0; k < 17 * 17; k++) expect(inner[k * 3 + 1]).toBeCloseTo(d.fineY[k] ?? 0, 4);

    // The west neighbour not drawn: the west edge sits on the near terrain, 4 cells in is fine.
    const noWest = new Set(allDrawn);
    noWest.delete(fineBlockKey({ x: tile.x - 1, y: tile.y }));
    const p = blendFineBlock(d, openSides(tile, noWest));
    const row = 8 * 17;
    expect(p[row * 3 + 1]).toBeCloseTo(d.coarseY[row] ?? 0, 4);
    expect(p[(row + 4) * 3 + 1]).toBeCloseTo(d.fineY[row + 4] ?? 0, 4);
    // Halfway through the blend: halfway between the two.
    const k2 = row + 2;
    expect(p[k2 * 3 + 1]).toBeCloseTo(((d.coarseY[k2] ?? 0) + (d.fineY[k2] ?? 0)) / 2, 4);
  });

  it('gives two neighbours the same heights on their shared edge, also next to an open corner', () => {
    const east = { x: tile.x + 1, y: tile.y };
    // Only these two are drawn: every other side is open.
    const drawn = new Set([fineBlockKey(tile), fineBlockKey(east)]);
    const a = fineBlockData(tile, frame, 16, fineH, coarseH);
    const b = fineBlockData(east, frame, 16, fineH, coarseH);
    const pa = blendFineBlock(a, openSides(tile, drawn));
    const pb = blendFineBlock(b, openSides(east, drawn));
    for (let j = 0; j <= 16; j++) {
      const ka = j * 17 + 16;
      const kb = j * 17;
      expect(pa[ka * 3]).toBeCloseTo(pb[kb * 3] ?? 0, 3);
      expect(pa[ka * 3 + 1]).toBeCloseTo(pb[kb * 3 + 1] ?? 0, 4);
    }
  });

  it('puts things on the same triangles the block draws, and nothing outside the blocks', () => {
    const cells = 16;
    const d = fineBlockData(tile, frame, cells, fineH, coarseH);
    const set = new Set([fineBlockKey(tile)]);
    // On a vertex: its height.
    const k = 5 * 17 + 7;
    const vx = d.positions[k * 3] ?? 0;
    const vz = d.positions[k * 3 + 2] ?? 0;
    expect(fineGroundAt(set, frame, cells, fineH, vx, vz)).toBeCloseTo(d.fineY[k] ?? 0, 3);
    // Midway along a cell's top edge: the mean of its two vertices.
    const k2 = k + 1;
    const mx = ((d.positions[k2 * 3] ?? 0) + vx) / 2;
    expect(fineGroundAt(set, frame, cells, fineH, mx, vz)).toBeCloseTo(
      ((d.fineY[k] ?? 0) + (d.fineY[k2] ?? 0)) / 2,
      3,
    );
    expect(fineGroundAt(set, frame, cells, fineH, 1e5, 0)).toBeNull();
  });

  it('lists the blocks with fine relief along the route, and the nearest first', () => {
    // Fine relief over one zoom 15 tile around the spot: its 4 zoom 16 children have it.
    const t15 = lonLatToTile(lon, lat, 15);
    const fine = heightMosaic(15, [
      [
        { z: 15, x: Math.floor(t15.x), y: Math.floor(t15.y) },
        new Float32Array(TILE_SIZE * TILE_SIZE),
      ],
    ]);
    const blocks = fineBlocks([{ lat, lon }], fine);
    expect(blocks.length).toBe(4);
    const near = fineBlocksNear(blocks, frame, 0, 0, 2000);
    expect(near[0]).toEqual({ z: FINE_GROUND.z, x: tile.x, y: tile.y });
    expect(fineBlocksNear(blocks, frame, 1e5, 1e5, 100)).toEqual([]);
  });
});
