import { describe, expect, it } from 'vitest';
import { joinRings, pointInRing } from './geometry';
import { parseOverpass } from './parse';
import { OSM_RADIUS_M, overpassQuery, simplifyRoute } from './query';
import { countOsm } from './types';

// A 1 km square ring around (0, 0) in "lon/lat" units: geometry here is plain 2D.
const square = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0];

describe('osm geometry', () => {
  it('tells inside from outside a ring', () => {
    expect(pointInRing(0.5, 0.5, square)).toBe(true);
    expect(pointInRing(1.5, 0.5, square)).toBe(false);
    expect(pointInRing(-0.1, 0.9, square)).toBe(false);
  });

  it('joins the ways of a multipolygon into one closed ring, in either direction', () => {
    const top = [0, 0, 1, 0, 1, 1];
    const bottomReversed = [0, 0, 0, 1, 1, 1]; // runs the other way round
    const [ring, ...rest] = joinRings([top, bottomReversed]);
    expect(rest).toEqual([]);
    expect(ring).toEqual([0, 0, 1, 0, 1, 1, 0, 1, 0, 0]);
  });

  it('closes a ring cut by the clip box and drops a piece with no area', () => {
    expect(joinRings([[0, 0, 1, 0, 1, 1]])).toEqual([[0, 0, 1, 0, 1, 1, 0, 0]]);
    expect(joinRings([[0, 0, 1, 0]])).toEqual([]);
  });
});

describe('Overpass query', () => {
  const route = [
    { lat: 42.64, lon: 0.03 },
    { lat: 42.645, lon: 0.035 },
    { lat: 42.65, lon: 0.04 },
  ];

  it('asks around the route, each kind at its radius, clipped to the terrain box', () => {
    const q = overpassQuery(route);
    const line = '42.64000,0.03000,42.64500,0.03500,42.65000,0.04000';
    expect(q).toMatch(/^\[out:json\]\[timeout:90\]\[maxsize:\d+\];/);
    expect(q).toContain(`way["building"](around:${OSM_RADIUS_M.building},${line});`);
    expect(q).toContain(`way["natural"="wood"](around:2000,${line});`);
    expect(q).toContain(`way["natural"="water"](around:4000,${line});`);
    expect(q).toContain('node["natural"="tree"](around:600,');
    // The box is the route's grown by 4 km: 4000 / 6 371 000 rad = 0.03597° of latitude.
    expect(q).toMatch(/out geom\(42\.60403,-0\.01\d+,42\.68597,0\.08\d+\) qt;$/);
  });

  it('sends at most 100 points of a long route, keeping both ends and the bends', () => {
    // 1000 points along a straight line with one corner in the middle.
    const long = Array.from({ length: 1000 }, (_, i) =>
      i < 500
        ? { lat: 42.6, lon: 0 + i * 1e-4 }
        : { lat: 42.6 + (i - 500) * 1e-4, lon: 0 + 499 * 1e-4 },
    );
    const s = simplifyRoute(long);
    expect(s.length).toBeLessThanOrEqual(100);
    expect(s[0]).toBe(long[0]);
    expect(s[s.length - 1]).toBe(long[999]);
    expect(s).toContain(long[499]); // the corner
    expect(simplifyRoute(route)).toEqual(route);
  });
});

describe('Overpass answer', () => {
  const g = (...pts: number[]) => {
    const out: { lon: number; lat: number }[] = [];
    for (let i = 0; i < pts.length; i += 2) out.push({ lon: pts[i]!, lat: pts[i + 1]! });
    return out;
  };

  it('keeps buildings, woods with holes, water, roads, rivers and trees with their tags', () => {
    const r = parseOverpass({
      elements: [
        {
          type: 'way',
          id: 1,
          tags: { building: 'house', 'building:levels': '2', name: 'Casa', shop: 'bakery' },
          geometry: g(0, 0, 0.001, 0, 0.001, 0.001, 0, 0.001, 0, 0),
        },
        {
          type: 'relation',
          id: 2,
          tags: { type: 'multipolygon', landuse: 'forest' },
          members: [
            { type: 'way', role: 'outer', geometry: g(0, 0, 1, 0, 1, 1) },
            { type: 'way', role: 'outer', geometry: g(1, 1, 0, 1, 0, 0) },
            { type: 'way', role: 'inner', geometry: g(0.4, 0.4, 0.6, 0.4, 0.6, 0.6, 0.4, 0.4) },
          ],
        },
        { type: 'way', id: 3, tags: { natural: 'water' }, geometry: g(2, 2, 3, 2, 3, 3, 2, 2) },
        { type: 'way', id: 4, tags: { highway: 'tertiary', lanes: '2' }, geometry: g(0, 0, 1, 1) },
        { type: 'way', id: 5, tags: { waterway: 'stream' }, geometry: g(0, 1, 1, 2) },
        { type: 'node', id: 6, lat: 42.1234567, lon: 0.7654321, tags: { natural: 'tree' } },
        // Not drawn: a footpath-free tag set, an unclosed 2-point building, a duplicate.
        { type: 'way', id: 7, tags: { amenity: 'bench' }, geometry: g(0, 0, 1, 1) },
        { type: 'way', id: 8, tags: { building: 'yes' }, geometry: g(0, 0, 1, 1) },
        { type: 'node', id: 6, lat: 42.1234567, lon: 0.7654321, tags: { natural: 'tree' } },
      ],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.features.map((f) => f.id)).toEqual(['w1', 'r2', 'w3', 'w4', 'w5', 'n6']);
    expect(countOsm(r.features)).toEqual({
      building: 1,
      wood: 1,
      water: 1,
      road: 1,
      waterway: 1,
      tree: 1,
    });
    // Only the tags the world uses are kept (no names).
    // The shop says the building's use (T25), for its colour.
    expect(r.features[0]!.tags).toEqual({
      building: 'house',
      'building:levels': '2',
      shop: 'bakery',
    });
    const wood = r.features[1]!;
    expect(wood.kind === 'wood' && wood.polygons).toEqual([
      { outer: [0, 0, 1, 0, 1, 1, 0, 1, 0, 0], holes: [[0.4, 0.4, 0.6, 0.4, 0.6, 0.6, 0.4, 0.4]] },
    ]);
    const tree = r.features[5]!;
    expect(tree.kind === 'tree' && [tree.lon, tree.lat]).toEqual([0.765432, 42.123457]);
  });

  it('skips the points outside the clip box (null) and still closes the area', () => {
    const r = parseOverpass({
      elements: [
        { type: 'way', id: 9, tags: { natural: 'wood' }, geometry: [...g(0, 0, 1, 0, 1, 1), null] },
      ],
    });
    expect(r.ok && r.features[0]).toMatchObject({
      kind: 'wood',
      polygons: [{ outer: [0, 0, 1, 0, 1, 1, 0, 0] }],
    });
  });

  it('treats a timed-out query as an error, not as an empty area', () => {
    const r = parseOverpass({
      elements: [{ type: 'node', id: 1, lat: 0, lon: 0, tags: { natural: 'tree' } }],
      remark: 'runtime error: Query timed out in "query" at line 3 after 91 seconds.',
    });
    expect(r.ok).toBe(false);
    expect(parseOverpass('<html>').ok).toBe(false);
    expect(parseOverpass({ elements: [] })).toEqual({ ok: true, features: [] });
  });
});
