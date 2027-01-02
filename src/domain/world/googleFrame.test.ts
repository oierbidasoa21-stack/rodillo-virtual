import { describe, expect, it } from 'vitest';
import { buildRoute } from '../route/route';
import { curvatureDropM } from './geoid';
import { googleAnchor, googlePath, routeCentre } from './googleFrame';
import type { WorldPath } from './path';

const route = buildRoute(
  [
    { lat: 43.0, lon: -2.0, ele: 120 },
    { lat: 43.01, lon: -2.0, ele: 100 },
    { lat: 43.02, lon: -2.0, ele: 140 },
  ],
  { id: 'r', name: 'Prueba (inventada)', source: 'gpx' },
)!;

describe('googleAnchor', () => {
  it('puts the route centre at the ellipsoid height of its lowest point', () => {
    const a = googleAnchor(route, 50);
    // The route's lowest point (after buildRoute smooths it, as projectRoute sees it) + 50 m.
    const minEle = Math.min(...route.points.map((p) => p.ele));
    expect(a.heightM).toBeCloseTo(minEle + 50, 9);
    expect(minEle).toBeCloseTo(100, 0);
    // The centre is the mean of the route's points, as in projectRoute.
    const c = routeCentre(route);
    expect(c.lat).toBeCloseTo(43.01, 3);
    expect(c.lon).toBeCloseTo(-2.0, 9);
    expect(a.latRad).toBeCloseTo((c.lat * Math.PI) / 180, 12);
    expect(a.lonRad).toBeCloseTo((c.lon * Math.PI) / 180, 12);
  });
});

describe('googlePath', () => {
  const path: WorldPath = {
    points: [
      { x: 0, y: 5, z: 0, d: 0 },
      { x: 6000, y: 5, z: 8000, d: 10_000 },
    ],
    distanceM: 10_000,
    closed: false,
  };

  it('lowers the road by the curvature away from the centre, and adds the height set by hand', () => {
    const g = googlePath(path, 1.5);
    expect(g.points[0]!.y).toBe(6.5);
    // 10 km from the centre: about 7.8 m lower.
    expect(g.points[1]!.y).toBeCloseTo(6.5 - curvatureDropM(10_000), 9);
    expect(g.points[1]!.x).toBe(6000);
    expect(g.distanceM).toBe(10_000);
  });
});
