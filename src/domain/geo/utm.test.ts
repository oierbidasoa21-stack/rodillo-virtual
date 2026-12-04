import { describe, expect, it } from 'vitest';
import { lonLatToUtm, utmToLonLat } from './utm';

// Reference values computed with PROJ (pyproj, EPSG:4258 → EPSG:25830), 2026-12-04.
const REFERENCE = [
  { name: 'Irún', lon: -1.789, lat: 43.339, x: 598162.67, y: 4799173.312 },
  { name: 'Bera', lon: -1.685, lat: 43.281, x: 606694.334, y: 4792859.617 },
  { name: 'Madrid', lon: -3.7038, lat: 40.4168, x: 440290.458, y: 4474257.382 },
  { name: 'Hendaya', lon: -1.774, lat: 43.358, x: 599347.571, y: 4801301.137 },
];

describe('ETRS89 / UTM zone 30 (EPSG:25830)', () => {
  it('puts the central meridian on the equator at (500 000, 0)', () => {
    const p = lonLatToUtm(-3, 0);
    expect(p.x).toBeCloseTo(500000, 6);
    expect(p.y).toBeCloseTo(0, 6);
  });

  it('on the central meridian at 40°, northing = 0.9996 × meridian arc (4 429 529.03 m)', () => {
    // GRS80 meridian arc from the equator to 40° N is 4 429 529.03 m.
    const p = lonLatToUtm(-3, 40);
    expect(p.x).toBeCloseTo(500000, 6);
    expect(p.y).toBeCloseTo(0.9996 * 4429529.03, 1);
  });

  it('matches PROJ to the millimetre', () => {
    for (const r of REFERENCE) {
      const p = lonLatToUtm(r.lon, r.lat);
      expect(Math.abs(p.x - r.x), r.name).toBeLessThan(0.001);
      expect(Math.abs(p.y - r.y), r.name).toBeLessThan(0.001);
    }
  });

  it('goes back to the same longitude and latitude', () => {
    for (const r of REFERENCE) {
      const back = utmToLonLat(r.x, r.y);
      // 1e-8° is about a millimetre.
      expect(Math.abs(back.lon - r.lon), r.name).toBeLessThan(1e-8);
      expect(Math.abs(back.lat - r.lat), r.name).toBeLessThan(1e-8);
    }
  });
});
