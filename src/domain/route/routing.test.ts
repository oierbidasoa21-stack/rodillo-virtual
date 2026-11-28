import { describe, expect, it } from 'vitest';
import {
  BROUTER_URL,
  MAX_WAYPOINTS,
  brouterUrl,
  parseBrouter,
  routeFromLine,
  withHeights,
} from './routing';

// Invented points in a mountain area (no real route of anyone).
const a = { lon: 0.03, lat: 42.64 };
const b = { lon: 0.07, lat: 42.66 };

describe('routing with BRouter', () => {
  it('asks for the points in order, lon before lat, with the road bike profile', () => {
    const url = new URL(brouterUrl([a, { lon: 0.05, lat: 42.65 }, b]));
    expect(`${url.origin}${url.pathname}`).toBe(BROUTER_URL);
    expect(url.searchParams.get('lonlats')).toBe(
      '0.030000,42.640000|0.050000,42.650000|0.070000,42.660000',
    );
    expect(url.searchParams.get('profile')).toBe('fastbike');
    expect(url.searchParams.get('format')).toBe('geojson');
  });

  it('refuses too few, too many or impossible points', () => {
    expect(() => brouterUrl([a])).toThrow(/salida y la llegada/);
    expect(() => brouterUrl(Array.from({ length: MAX_WAYPOINTS + 1 }, () => a))).toThrow();
    expect(() => brouterUrl([a, { lon: 200, lat: 0 }])).toThrow(/fuera del mapa/);
  });

  it('reads the road line from the GeoJSON answer and drops its heights', () => {
    const answer = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [
              [0.03, 42.64, 2414],
              [0.031, 42.641, 2409],
              [0.032, 42.642],
            ],
          },
        },
      ],
    };
    expect(parseBrouter(answer)).toEqual({
      ok: true,
      line: [
        { lon: 0.03, lat: 42.64 },
        { lon: 0.031, lat: 42.641 },
        { lon: 0.032, lat: 42.642 },
      ],
    });
  });

  it('rejects answers that are not a usable route', () => {
    expect(parseBrouter({ type: 'FeatureCollection', features: [] }).ok).toBe(false);
    expect(parseBrouter('<html>error</html>').ok).toBe(false);
    const bad = (coordinates: unknown) => ({
      features: [{ geometry: { type: 'LineString', coordinates } }],
    });
    expect(parseBrouter(bad([[0, 0]])).ok).toBe(false);
    expect(
      parseBrouter(
        bad([
          [0, 0],
          ['x', 1],
        ]),
      ).ok,
    ).toBe(false);
    expect(
      parseBrouter(
        bad([
          [0, 0],
          [0, 95],
        ]),
      ).ok,
    ).toBe(false);
  });

  it('takes each height from the relief and leaves gaps empty, never made up', () => {
    const h = (lon: number) => (lon < 0.05 ? 1000 + lon * 1000 : null);
    expect(withHeights([a, b], h)).toEqual([
      { lon: 0.03, lat: 42.64, ele: 1030 },
      { lon: 0.07, lat: 42.66, ele: null },
    ]);
  });

  it('builds a route like an imported GPX, but not without any height', () => {
    // Straight east, 0.01° steps; heights rise 10 m per step (hand-checked: 4 steps, +40 m).
    const line = Array.from({ length: 5 }, (_, i) => ({ lon: 0.03 + i * 0.01, lat: 42.64 }));
    const heightAt = (lon: number) => 1000 + Math.round((lon - 0.03) / 0.01) * 10;
    const route = routeFromLine(line, heightAt, { id: 'map-1', name: 'Mi ruta' })!;
    expect(route).toMatchObject({ id: 'map-1', name: 'Mi ruta', source: 'gpx' });
    expect(route.description).toBe('Creada en el mapa');
    // 4 × 0.01° of longitude at 42.64°: 4 · 1111.95 m · cos 42.64° ≈ 3273 m.
    expect(route.distanceM).toBeGreaterThan(3200);
    expect(route.distanceM).toBeLessThan(3350);
    expect(route.points[0]?.ele).toBeCloseTo(1000, 0);
    expect(route.points.at(-1)?.ele).toBeCloseTo(1040, 0);
    expect(routeFromLine(line, () => null, { id: 'x', name: 'x' })).toBeNull();
  });
});
