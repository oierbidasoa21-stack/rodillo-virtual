import { describe, expect, it } from 'vitest';
import { heightMosaic } from '../geo/heights';
import { TILE_SIZE, tileToLonLat } from '../geo/mercator';
import { toLocal } from '../geo/localFrame';
import type { Route } from '../route/route';
import { projectRoute } from './path';
import {
  REAL_BLEND_M,
  type RealGrid,
  demWorldY,
  fineWeight,
  gpxOffsetM,
  gridHeight,
  median,
  realGroundHeight,
  realHeights,
  realHorizonGrid,
  realTerrainGrid,
  routeDistanceField,
} from './realTerrain';
import { GROUND_BELOW_ROAD_M, VERGE_M, groundHeight, indexRoad } from './terrain';

// One zoom-12 tile (x 2048, y 1510) of flat ground at 1000 m: easy to check by hand.
const flat = (h: number) => new Float32Array(TILE_SIZE * TILE_SIZE).fill(h);
const near = heightMosaic(12, [[{ z: 12, x: 2048, y: 1510 }, flat(1000)]]);
// The tile spans lon 0…0.088 and lat ≈ 42.62…42.68; an invented straight road inside it.
const a = tileToLonLat(2048.3, 1510.5, 12);
const b = tileToLonLat(2048.6, 1510.5, 12);
const N = 40;
const route: Route = {
  id: 'prueba',
  name: 'Prueba',
  source: 'gpx',
  distanceM: 0,
  ascentM: 0,
  descentM: 0,
  maxGrade: 0,
  points: Array.from({ length: N + 1 }, (_, i) => ({
    lat: a.lat,
    lon: a.lon + ((b.lon - a.lon) * i) / N,
    // The GPS reads 4 m high, with one wild point (a tunnel) the median ignores.
    ele: i === 20 ? 1300 : 1004,
    distanceM: 0,
  })),
};
// Distances along the road, from the local frame (straight east).
const frame = { lat0: a.lat, lon0: (a.lon + b.lon) / 2 };
route.points.forEach((p) => {
  p.distanceM = toLocal(frame, p.lon, p.lat).x - toLocal(frame, a.lon, a.lat).x;
});
route.distanceM = route.points.at(-1)?.distanceM ?? 0;

describe('real terrain', () => {
  it('takes the middle value as the median', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it('measures how far the GPX is above the elevation model (hand-checked)', () => {
    // 40 points at 1004 − 1000 = 4 m and one at 300 m: the median is 4.
    expect(gpxOffsetM(route.points, near)).toBe(4);
    // No tile under the route: no offset, so no real terrain.
    expect(gpxOffsetM([{ lat: 10, lon: 10, ele: 0 }], near)).toBeNull();
    expect(
      realHeights({ points: [{ lat: 10, lon: 10, ele: 0, distanceM: 0 }] }, near, null),
    ).toBeNull();
  });

  const rh = realHeights(route, near, null)!;
  const path = projectRoute(route);
  const index = indexRoad(path);

  it('puts the model at the GPX height in world metres', () => {
    // World y = model + offset − lowest GPX = 1000 + 4 − 1004 = 0.
    expect(demWorldY(rh, 0, 300)).toBeCloseTo(0, 6);
    // Outside the tile there is no data.
    expect(demWorldY(rh, 0, 1e6)).toBeNull();
  });

  it('follows the road beside it and the real relief beyond the blend', () => {
    // A quarter along, away from the wild point: the road is flat there.
    const mid = path.points[Math.floor(path.points.length / 4)]!;
    // On the verge: just under the road.
    const roadY = mid.y;
    expect(realGroundHeight(rh, index, mid.x, mid.z + VERGE_M - 1)).toBeCloseTo(
      roadY - GROUND_BELOW_ROAD_M,
      1,
    );
    // Past the blend: exactly the model (0 m here).
    expect(realGroundHeight(rh, index, mid.x, mid.z + VERGE_M + REAL_BLEND_M + 50)).toBeCloseTo(
      0,
      6,
    );
  });

  it('falls back to the usual ground where no tile covers the spot', () => {
    const x = 0;
    const z = -1e5;
    expect(realGroundHeight(rh, index, x, z)).toBe(groundHeight(index, x, z));
  });

  it('builds the near grid within its vertex budget', () => {
    const grid = realTerrainGrid(path, index, rh, { marginM: 500, maxVertices: 5000 });
    expect(grid.cols * grid.rows).toBeLessThanOrEqual(5000 * 1.1);
    expect(grid.positions.length).toBe(grid.cols * grid.rows * 3);
    expect(grid.indices.length).toBe((grid.cols - 1) * (grid.rows - 1) * 6);
  });

  it('sinks the horizon ground under the near terrain', () => {
    const nearGrid = realTerrainGrid(path, index, rh, { marginM: 500, maxVertices: 2000 });
    const far = realHorizonGrid(path, { ...rh, far: near }, nearGrid.bounds, {
      marginM: 3000,
      cells: 40,
    });
    const ys: number[] = [];
    for (let i = 1; i < far.positions.length; i += 3) ys.push(far.positions[i]!);
    // Inside the near area: 40 m down; outside: 2 m under the model (0 m).
    expect(Math.min(...ys)).toBeCloseTo(-40, 6);
    expect(Math.max(...ys)).toBeCloseTo(-2, 6);
  });
});

describe('height of the drawn terrain', () => {
  // A 2 × 2 grid of one 10 m cell: corners at heights a=0 (0,0), b=10 (10,0), c=20 (0,10), d=40 (10,10).
  const grid: RealGrid = {
    positions: new Float32Array([0, 0, 0, 10, 10, 0, 0, 20, 10, 10, 40, 10]),
    indices: new Uint32Array([0, 2, 1, 1, 2, 3]),
    cellM: 10,
    cols: 2,
    rows: 2,
    bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 },
  };

  it('interpolates on the same two triangles as the mesh', () => {
    expect(gridHeight(grid, 0, 0)).toBe(0);
    expect(gridHeight(grid, 10, 10)).toBe(40);
    // First triangle (a, c, b): at u = 0.2, v = 0.3 → 0 + 0.2·10 + 0.3·20 = 8.
    expect(gridHeight(grid, 2, 3)).toBeCloseTo(8, 9);
    // Second triangle (b, c, d): at u = 0.8, v = 0.7 → 40 + 0.2·(20 − 40) + 0.3·(10 − 40) = 27.
    expect(gridHeight(grid, 8, 7)).toBeCloseTo(27, 9);
    // On the diagonal both agree: midpoint of b and c = 15.
    expect(gridHeight(grid, 5, 5)).toBeCloseTo(15, 9);
  });

  it('knows nothing outside the grid', () => {
    expect(gridHeight(grid, -1, 5)).toBeNull();
    expect(gridHeight(grid, 5, 10.5)).toBeNull();
  });
});

describe('level 3 fine relief in the real terrain', () => {
  // A zoom 15 fine relief at 1002 m over the whole road: 2 m above the level 1 model.
  const t15 = (lon: number, lat: number) => {
    const n = 2 ** 15;
    const phi = (lat * Math.PI) / 180;
    return {
      x: Math.floor(((lon + 180) / 360) * n),
      y: Math.floor(((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * n),
    };
  };
  const fineTiles = new Map<string, { z: number; x: number; y: number }>();
  for (const p of route.points) {
    for (const [dx, dy] of [
      [-1, -1],
      [0, -1],
      [1, -1],
      [-1, 0],
      [0, 0],
      [1, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
    ] as const) {
      const t = t15(p.lon, p.lat);
      fineTiles.set(`${t.x + dx}/${t.y + dy}`, { z: 15, x: t.x + dx, y: t.y + dy });
    }
  }
  const fine = heightMosaic(
    15,
    [...fineTiles.values()].map((t) => [t, flat(1002)] as [typeof t, Float32Array]),
  );
  const rhFine = realHeights(route, near, null, fine, ['ign-es'])!;
  const path = projectRoute(route);
  const index = indexRoad(path);

  it('measures the GPX offset against the fine relief when it covers the route', () => {
    // 1004 − 1002 = 2 m, not the 4 m of the level 1 model.
    expect(rhFine.offsetM).toBe(2);
    expect(rhFine.fineSources).toEqual(['ign-es']);
    // Without fine relief, the sources are empty whatever is passed.
    expect(realHeights(route, near, null, null, ['ign-es'])?.fineSources).toEqual([]);
  });

  it('fades the fine relief out towards the edge of its 1 km band', () => {
    expect(fineWeight(0)).toBe(1);
    expect(fineWeight(700)).toBe(1);
    expect(fineWeight(825)).toBeCloseTo(0.5, 6);
    expect(fineWeight(950)).toBe(0);
    expect(fineWeight(Infinity)).toBe(0);
  });

  it('measures the distance to the route far beyond 200 m (within a few per cent)', () => {
    const b = { minX: -2000, maxX: 2000, minZ: -2000, maxZ: 2000 };
    const d = routeDistanceField([{ x: 0, z: 0 }], b);
    expect(d(0, 0)).toBeCloseTo(0, 6);
    expect(d(500, 0)).toBeCloseTo(500, 0);
    // Diagonally the chamfer is exact on the cell diagonals: 600·√2.
    expect(d(600, 600)).toBeCloseTo(600 * Math.SQRT2, 0);
    // Off-axis it errs on the long side, by 8.2 % at most (this chamfer's known limit).
    expect(d(1000, 400) / Math.hypot(1000, 400)).toBeLessThan(1.083);
    expect(d(5000, 0)).toBe(Infinity);
  });

  it('puts the ground on the fine relief beside the road, and on level 1 far from it', () => {
    const mid = path.points[Math.floor(path.points.length / 2)]!;
    const dist = routeDistanceField(path.points, {
      minX: mid.x - 3000,
      maxX: mid.x + 3000,
      minZ: mid.z - 3000,
      maxZ: mid.z + 3000,
    });
    // 300 m from the road: fine relief, 1002 + 2 − 1004 = 0 (level 1 would give 1000 + 2 − 1004 = −2).
    expect(realGroundHeight(rhFine, index, mid.x, mid.z + 300, dist)).toBeCloseTo(0, 3);
    // 1.2 km away: level 1 only (−2), where the fine band has ended.
    expect(realGroundHeight(rhFine, index, mid.x, mid.z + 1200, dist)).toBeCloseTo(-2, 3);
  });
});
