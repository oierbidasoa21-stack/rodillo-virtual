import { describe, expect, it } from 'vitest';
import type { OsmFeature } from '../osm/types';
import {
  type ForestOptions,
  LINE_LIFT_M,
  type NatureOptions,
  WATER_LIFT_M,
  forestTrees,
  lineRibbons,
  lineWidthM,
  waterMesh,
} from './osmNature';

// Frame at (0°, 0°): 1e-4° = 11.1195 m, so 0.0009° ≈ 100.08 m. z grows south (−latitude).
const D100 = 0.0009;
const square = (lon: number, lat: number, d: number) => [
  lon,
  lat,
  lon + d,
  lat,
  lon + d,
  lat + d,
  lon,
  lat + d,
  lon,
  lat,
];
const base = (over: Partial<NatureOptions> = {}): NatureOptions => ({
  frame: { lat0: 0, lon0: 0 },
  groundAt: () => 100,
  roadDistance: () => 50,
  clearanceM: 9,
  ...over,
});
const forest = (over: Partial<ForestOptions> = {}): ForestOptions => ({
  ...base(),
  spacingM: 10,
  denseWithinM: 1000,
  maxTrees: 10_000,
  ...over,
});
const wood = (holes: number[][] = [], tags = {}): OsmFeature => ({
  id: 'r1',
  kind: 'wood',
  tags: { landuse: 'forest', ...tags },
  polygons: [{ outer: square(0, 0, D100), holes }],
});

/** Every triangle of a mesh faces up (normal y > 0). */
function allFaceUp(m: { positions: Float32Array; indices: Uint32Array }): boolean {
  const p = (i: number) => [m.positions[3 * i]!, m.positions[3 * i + 1]!, m.positions[3 * i + 2]!];
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [p(m.indices[t]!), p(m.indices[t + 1]!), p(m.indices[t + 2]!)];
    const ny = (b[2]! - a[2]!) * (c[0]! - a[0]!) - (b[0]! - a[0]!) * (c[2]! - a[2]!);
    if (ny <= 0) return false;
  }
  return true;
}

describe('trees from OpenStreetMap woods', () => {
  it('fills a 100 m wood at about one tree per 10 × 10 m, always the same ones', () => {
    const trees = forestTrees([wood()], forest());
    // 100 cells of 10 × 10 m, jittered: about 100 trees.
    expect(trees.length).toBeGreaterThan(80);
    expect(trees.length).toBeLessThan(125);
    expect(forestTrees([wood()], forest())).toEqual(trees);
    for (const t of trees) {
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x).toBeLessThanOrEqual(100.1);
      expect(t.z).toBeLessThanOrEqual(0);
      expect(t.z).toBeGreaterThanOrEqual(-100.1);
      expect(t.y).toBe(100);
    }
  });

  it('leaves the clearing, the water, the buildings and the road without trees', () => {
    const clearing = square(0.0003, 0.0003, 0.0003); // x 33–67 m, z −33…−67 m
    const lake: OsmFeature = {
      id: 'w2',
      kind: 'water',
      tags: { natural: 'water' },
      polygons: [{ outer: square(0, 0, 0.0002), holes: [] }], // x 0–22 m, z 0…−22 m
    };
    const trees = forestTrees(
      [wood([clearing]), lake],
      forest({ roadDistance: (x) => 200 - x, clearanceM: 110 }), // road along x = 200
    );
    expect(trees.length).toBeGreaterThan(20);
    for (const t of trees) {
      expect(t.x > 33.4 && t.x < 66.7 && t.z < -33.4 && t.z > -66.7).toBe(false);
      expect(t.x < 22.2 && t.z > -22.2).toBe(false);
      expect(t.x).toBeLessThan(90); // 200 − 110
    }
  });

  it('follows leaf_type, puts mapped trees where they are, and keeps the nearest ones', () => {
    const conifers = forestTrees([wood([], { leaf_type: 'needleleaved' })], forest());
    expect(new Set(conifers.map((t) => t.kind))).toEqual(new Set([0]));
    const single: OsmFeature = { id: 'n9', kind: 'tree', tags: {}, lon: 0.0001, lat: -0.0001 };
    const [t] = forestTrees([single], forest());
    expect(t!.x).toBeCloseTo(11.1195, 3);
    expect(t!.z).toBeCloseTo(11.1195, 3);
    const nearest = forestTrees([wood()], forest({ maxTrees: 10, roadDistance: (x) => 10 + x }));
    expect(nearest).toHaveLength(10);
    for (const n of nearest) expect(n.x).toBeLessThan(25);
  });

  it('draws no tree where there is no real ground', () => {
    expect(forestTrees([wood()], forest({ groundAt: () => null }))).toEqual([]);
  });
});

describe('water areas', () => {
  const lake = (holes: number[][] = []): OsmFeature => ({
    id: 'w3',
    kind: 'water',
    tags: { natural: 'water' },
    polygons: [{ outer: square(0, 0, D100), holes }],
  });

  it('draws a level lake flat at its lowest shore, facing up', () => {
    const m = waterMesh([lake()], base({ groundAt: (x) => 100 + x * 0.01 })); // shore 100–101 m
    expect(m.positions.length / 3).toBe(4);
    expect(m.indices.length / 3).toBe(2);
    for (let i = 1; i < m.positions.length; i += 3) {
      expect(m.positions[i]).toBeCloseTo(100 + WATER_LIFT_M, 5);
    }
    expect(allFaceUp(m)).toBe(true);
  });

  it('lets a river area follow the ground downhill, and leaves out one with no ground', () => {
    const ground = (x: number) => 100 + x * 0.1; // 10 m drop over 100 m
    const m = waterMesh([lake()], base({ groundAt: ground }));
    const ys = Array.from(m.positions.filter((_, i) => i % 3 === 1));
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(10, 1);
    // Split into ~10 m triangles (two triangles with a 141 m diagonal: 15 × 15 each),
    // every vertex on the ground.
    expect(m.indices.length / 3).toBe(2 * 15 * 15);
    for (let i = 0; i < m.positions.length; i += 3) {
      expect(m.positions[i + 1]).toBeCloseTo(ground(m.positions[i]!) + WATER_LIFT_M, 3);
    }
    expect(allFaceUp(m)).toBe(true);
    expect(
      waterMesh([lake()], base({ groundAt: (x) => (x > 50 ? null : 0) })).indices,
    ).toHaveLength(0);
  });
});

describe('roads and rivers around the route', () => {
  const road = (tags: Record<string, string>): OsmFeature => ({
    id: 'w4',
    kind: 'road',
    tags,
    line: [0, 0, D100, 0], // 100 m east
  });

  it('knows each width: mapped first, then by class', () => {
    expect(lineWidthM(road({ highway: 'tertiary' }))).toBe(6);
    expect(lineWidthM(road({ highway: 'primary_link' }))).toBe(8);
    expect(lineWidthM(road({ highway: 'service', width: '4,5' }))).toBe(4.5);
    expect(lineWidthM({ id: 'w5', kind: 'waterway', tags: { waterway: 'stream' }, line: [] })).toBe(
      2,
    );
    expect(lineWidthM(road({ highway: 'footway' }))).toBeNull();
  });

  it('lays a road as a ribbon on the ground, every 5 m, facing up', () => {
    const m = lineRibbons([road({ highway: 'tertiary' })], base());
    // 100.08 m in steps of at most 5 m: 21 segments, 22 cross-sections of 2 vertices.
    expect(m.positions.length / 3).toBe(44);
    expect(m.indices.length / 3).toBe(42);
    expect(m.positions[1]).toBeCloseTo(100 + LINE_LIFT_M, 5);
    // 6 m wide: the first section spans z = −3 … +3.
    expect(Math.abs(m.positions[2]! - m.positions[5]!)).toBeCloseTo(6, 5);
    expect(allFaceUp(m)).toBe(true);
  });

  it('leaves out tunnels, bridges and the stretch on the route itself', () => {
    expect(
      lineRibbons([road({ highway: 'tertiary', tunnel: 'yes' })], base()).positions,
    ).toHaveLength(0);
    expect(
      lineRibbons([road({ highway: 'tertiary', bridge: 'yes' })], base()).positions,
    ).toHaveLength(0);
    // The route runs along x = 0: the first ~12 m (9 m clearance + 3 m half width) are skipped.
    const m = lineRibbons([road({ highway: 'tertiary' })], base({ roadDistance: (x) => x }));
    const xs = Array.from(m.positions.filter((_, i) => i % 3 === 0));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(12);
  });
});
