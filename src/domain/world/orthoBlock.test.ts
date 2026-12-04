import { describe, expect, it } from 'vitest';
import { lonLatToTile } from '../geo/mercator';
import { ORTHO, type OrthoBlock } from '../geo/ortho';
import { blockCentre, blockSizeM, blocksNear, orthoBlockMesh } from './orthoBlock';

// An invented spot in Madrid: the block that holds it at zoom 18.
const lat = 40.4168;
const lon = -3.7038;
const frame = { lat0: lat, lon0: lon };
const t = lonLatToTile(lon, lat, 18);
const block: OrthoBlock = {
  z: 18,
  bx: Math.floor(t.x / ORTHO.blockTiles),
  by: Math.floor(t.y / ORTHO.blockTiles),
  tiles: [],
};

describe('orthophoto block geometry', () => {
  it('measures a zoom 18 block: 4 tiles of 152.9 m × cos(40.42°) ≈ 466 m', () => {
    // 40 075 016.686 / 2^18 = 152.87 m per tile at the equator; × cos 40.42° × 4 ≈ 465.7 m.
    expect(blockSizeM(block)).toBeCloseTo(465.7, 0);
  });

  it('puts the block centre within half a block of the spot it holds', () => {
    const c = blockCentre(block, frame);
    expect(Math.hypot(c.x, c.z)).toBeLessThan((blockSizeM(block) * Math.SQRT2) / 2);
  });

  // A flat terrain grid at 100 m, 10 m cells, 2 km a side, centred on the spot.
  const cols = 201;
  const flat = new Float32Array(cols * cols * 3);
  for (let r = 0; r < cols; r++)
    for (let c = 0; c < cols; c++)
      flat.set([-1000 + c * 10, 100, -1000 + r * 10], (r * cols + c) * 3);
  const grid = {
    positions: flat,
    cellM: 10,
    cols,
    rows: cols,
    bounds: { minX: -1000, minZ: -1000 },
  };

  it('lays the block on the terrain cells under it, the lift higher, with the photo from 0 to 1', () => {
    const mesh = orthoBlockMesh(block, frame, grid, 0.05);
    expect(mesh).not.toBeNull();
    if (!mesh) return;
    const n = mesh.positions.length / 3;
    // 466 m at 10 m cells: 47 or 48 cells a side, plus the edge vertices.
    expect(Math.sqrt(n)).toBeGreaterThanOrEqual(47);
    expect(Math.sqrt(n)).toBeLessThanOrEqual(50);
    for (let k = 0; k < n; k++) {
      expect(mesh.positions[k * 3 + 1]).toBeCloseTo(100.05, 5);
      // Same vertices as the terrain: on its 10 m lattice.
      expect(((mesh.positions[k * 3] ?? 0) + 1000) % 10).toBeCloseTo(0, 3);
    }
    // The first vertex is at or just past the north-west corner; the last at or past the south-east.
    const last = n - 1;
    expect(mesh.uvs[0] ?? 1).toBeLessThanOrEqual(0);
    expect(mesh.uvs[1] ?? 1).toBeLessThanOrEqual(0);
    expect(mesh.uvs[last * 2] ?? 0).toBeGreaterThanOrEqual(1);
    expect(mesh.uvs[last * 2 + 1] ?? 0).toBeGreaterThanOrEqual(1);
    // But never more than one cell past the block (10 m of 466 m).
    expect(mesh.uvs[0] ?? -1).toBeGreaterThan(-10 / 466 - 0.001);
    expect(mesh.uvs[last * 2] ?? 2).toBeLessThan(1 + 10 / 466 + 0.001);
    expect(mesh.indices.length).toBe((Math.sqrt(n) - 1) ** 2 * 6);
  });

  it('gives null when the terrain grid does not reach the block', () => {
    const away = { ...grid, bounds: { minX: 50_000, minZ: 50_000 } };
    expect(orthoBlockMesh(block, frame, away, 0.05)).toBeNull();
  });

  it('picks the blocks near the rider', () => {
    const far: OrthoBlock = { ...block, bx: block.bx + 20 };
    const near = blocksNear([block, far], frame, 0, 0, 500);
    expect(near).toEqual([block]);
  });

  it('gives the nearest block first', () => {
    const east: OrthoBlock = { ...block, bx: block.bx + 1 };
    const c = blockCentre(east, frame);
    expect(blocksNear([block, east], frame, c.x, c.z, 1000)).toEqual([east, block]);
  });
});
