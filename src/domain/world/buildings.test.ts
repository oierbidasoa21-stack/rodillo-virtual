import { describe, expect, it } from 'vitest';
import { buildingHeight, parseMetres } from '../osm/buildingHeight';
import type { OsmFeature } from '../osm/types';
import { type BuildingOptions, buildingsMesh } from './buildings';

describe('building height from OSM tags', () => {
  it('reads metres and feet', () => {
    expect(parseMetres('12')).toBe(12);
    expect(parseMetres('12,5 m')).toBe(12.5);
    expect(parseMetres('40 ft')).toBeCloseTo(12.192, 3); // 40 × 0.3048
    expect(parseMetres('alto')).toBeNull();
  });

  it('uses height, then levels × 3 m, then a typical height marked as estimated', () => {
    expect(buildingHeight({ building: 'yes', height: '12 m' })).toEqual({
      heightM: 12,
      minHeightM: 0,
      source: 'height',
    });
    // 2 levels + 1 roof level = 3 × 3 m
    expect(
      buildingHeight({ building: 'house', 'building:levels': '2', 'roof:levels': '1' }),
    ).toEqual({ heightM: 9, minHeightM: 0, source: 'levels' });
    expect(buildingHeight({ building: 'house' })).toEqual({
      heightM: 6,
      minHeightM: 0,
      source: 'type',
    });
    expect(buildingHeight({ building: 'church' }).heightM).toBe(14);
    expect(buildingHeight({ building: 'roof' })).toMatchObject({ heightM: 4, minHeightM: 3.5 });
    // Raised part: walls from level 1 (3 m) to 9 m.
    expect(
      buildingHeight({ building: 'yes', 'building:min_level': '1', 'building:levels': '3' }),
    ).toEqual({ heightM: 9, minHeightM: 3, source: 'levels' });
  });
});

// Frame at (0°, 0°): 0.0001° of longitude or latitude = 6 371 000 · π/180 · 1e-4 = 11.1195 m.
const SIDE_M = 11.1195;
const square = (lon: number, lat: number, d = 0.0001) => [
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
const house = (id: string, lon: number, lat: number, tags = {}): OsmFeature => ({
  id,
  kind: 'building',
  tags: { building: 'house', ...tags },
  polygons: [{ outer: square(lon, lat), holes: [] }],
});
const opts = (over: Partial<BuildingOptions> = {}): BuildingOptions => ({
  frame: { lat0: 0, lon0: 0 },
  // A slope rising 0.1 m per metre east.
  groundAt: (x) => 100 + x * 0.1,
  roadDistance: () => 50,
  clearanceM: 4,
  maxBuildings: 100,
  ...over,
});

const ys = (m: { positions: Float32Array }) => {
  const out: number[] = [];
  for (let i = 1; i < m.positions.length; i += 3) out.push(m.positions[i]!);
  return out;
};

describe('buildings mesh', () => {
  it('extrudes a footprint from the lowest ground under it, walls out and roof up', () => {
    const m = buildingsMesh([house('w1', 0, 0)], opts());
    expect(m.stats).toEqual({ drawn: 1, approximate: 1, noGround: 0, onRoad: 0, overLimit: 0 });
    // 4 walls × 4 vertices + 4 roof vertices; 4 × 2 + 2 triangles.
    expect(m.positions.length / 3).toBe(20);
    expect(m.indices.length / 3).toBe(10);
    // Lowest ground is at the west side (x = 0): 100 m. Walls sink 2 m; a house is 6 m.
    expect(Math.min(...ys(m))).toBeCloseTo(98, 4);
    expect(Math.max(...ys(m))).toBeCloseTo(106, 4);
    // Centre of the footprint: (5.56, −5.56) (z grows south, latitude north).
    const cx = SIDE_M / 2;
    const cz = -SIDE_M / 2;
    const p = (i: number) => [
      m.positions[3 * i]!,
      m.positions[3 * i + 1]!,
      m.positions[3 * i + 2]!,
    ];
    for (let t = 0; t < m.indices.length; t += 3) {
      const [a, b, c] = [p(m.indices[t]!), p(m.indices[t + 1]!), p(m.indices[t + 2]!)];
      const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
      const v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
      const n = [
        u[1]! * v[2]! - u[2]! * v[1]!,
        u[2]! * v[0]! - u[0]! * v[2]!,
        u[0]! * v[1]! - u[1]! * v[0]!,
      ];
      if (Math.abs(n[1]!) > 1e-6) {
        expect(n[1]).toBeGreaterThan(0); // roof faces up
      } else {
        // Wall: normal points away from the centre.
        const out = (a[0]! - cx) * n[0]! + (a[2]! - cz) * n[2]!;
        expect(out).toBeGreaterThan(0);
      }
    }
  });

  it('walls a courtyard too, and gives raised parts an underside', () => {
    const withYard: OsmFeature = {
      id: 'w2',
      kind: 'building',
      tags: { building: 'yes', height: '9', min_height: '3' },
      polygons: [{ outer: square(0, 0, 0.0003), holes: [square(0.0001, 0.0001, 0.0001)] }],
    };
    const m = buildingsMesh([withYard], opts());
    // 8 walls × 4 vertices + 8 roof + 8 underside vertices.
    expect(m.positions.length / 3).toBe(48);
    expect(Math.min(...ys(m))).toBeCloseTo(103, 4);
    expect(Math.max(...ys(m))).toBeCloseTo(109, 4);
    expect(m.stats.approximate).toBe(0);
  });

  it('draws nothing where there is no real ground or where the GPX road crosses it', () => {
    const noGround = buildingsMesh(
      [house('w3', 0, 0)],
      opts({ groundAt: (x) => (x > 5 ? null : 100) }),
    );
    expect(noGround.stats).toMatchObject({ drawn: 0, noGround: 1 });
    expect(noGround.positions.length).toBe(0);
    const onRoad = buildingsMesh([house('w4', 0, 0)], opts({ roadDistance: () => 2 }));
    expect(onRoad.stats).toMatchObject({ drawn: 0, onRoad: 1 });
  });

  it('keeps the buildings nearest to the road when there are more than the limit', () => {
    const near = house('w5', 0, 0);
    const far = house('w6', 0.01, 0);
    const m = buildingsMesh(
      [far, near],
      opts({ maxBuildings: 1, roadDistance: (x) => 10 + Math.abs(x) }),
    );
    expect(m.stats).toMatchObject({ drawn: 1, overLimit: 1 });
    expect(Math.max(...Array.from(m.positions.filter((_, i) => i % 3 === 0)))).toBeLessThan(20);
  });
});
