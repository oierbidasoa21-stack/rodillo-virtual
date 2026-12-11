import { describe, expect, it } from 'vitest';
import type { RouteLandscape } from '../../storage/db';
import { gapsText, hasGaps, landscapeGaps } from './landscapeGaps';

const base: RouteLandscape = {
  routeId: 'gpx-1',
  downloadedAtMs: 1,
  tiles: 40,
  failed: 0,
  bytes: 1,
};
const osm = {
  downloadedAtMs: 1,
  bytes: 1,
  counts: { building: 1, wood: 0, tree: 0, water: 0, waterway: 0, road: 0 },
};
const buildings = { downloadedAtMs: 1, count: 5, sources: [], failed: 0, tooBig: 0, bytes: 1 };

describe('landscapeGaps', () => {
  it('finds nothing missing in a complete landscape', () => {
    const g = landscapeGaps({ ...base, osm, buildings }, true);
    expect(hasGaps(g)).toBe(false);
    expect(gapsText(g)).toBeNull();
  });

  it('asks for buildings only where the route has official ones', () => {
    expect(landscapeGaps({ ...base, osm }, false).buildings).toBe(false);
    expect(landscapeGaps({ ...base, osm }, true).buildings).toBe(true);
    expect(
      landscapeGaps({ ...base, osm, buildings: { ...buildings, failed: 2 } }, true).buildings,
    ).toBe(true);
  });

  it('says what is missing in one sentence', () => {
    expect(gapsText(landscapeGaps({ ...base, failed: 3 }, true))).toBe(
      'Faltan edificios oficiales en parte de la ruta, los datos de OpenStreetMap (bosques, agua y caminos) y 3 teselas de relieve o foto.',
    );
    expect(gapsText(landscapeGaps({ ...base, buildings }, true))).toBe(
      'Faltan los datos de OpenStreetMap (bosques, agua y caminos).',
    );
  });
});
