import { describe, expect, it } from 'vitest';
import {
  LANDSCAPE,
  TILE_BYTES,
  estimateBytes,
  landscapeTiles,
  lineTerrainTiles,
  tilesOnlyIn,
} from './landscape';
import { boxAround, tilesCovering } from './mercator';
import { BIL_TILE_BYTES, MDT_CUT_BYTES } from './fineRelief';

// An invented 3 km climb in a mountain area (no real route).
const route = [
  { lat: 42.64, lon: 0.04 },
  { lat: 42.65, lon: 0.05 },
  { lat: 42.66, lon: 0.06 },
];

describe('landscape tiles', () => {
  const tiles = landscapeTiles(route);
  const count = (layer: string, z: number) =>
    tiles.filter((t) => t.layer === layer && t.tile.z === z).length;

  it('covers the near area and the horizon ring at their zooms', () => {
    const near = boxAround(route, LANDSCAPE.nearMarginM);
    const far = boxAround(route, LANDSCAPE.farMarginM);
    expect(count('terrain', 12)).toBe(tilesCovering(near, 12).length);
    expect(count('imagery', 14)).toBe(tilesCovering(near, 14).length);
    expect(count('terrain', 9)).toBe(tilesCovering(far, 9).length);
    expect(count('imagery', 11)).toBe(tilesCovering(far, 11).length);
  });

  it('starts with the near terrain and never repeats a tile', () => {
    expect(tiles[0]).toMatchObject({ layer: 'terrain', tile: { z: 12 } });
    const keys = tiles.map((t) => `${t.layer}/${t.tile.z}/${t.tile.x}/${t.tile.y}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('estimates the download from the tile counts', () => {
    const terrain = tiles.filter((t) => t.layer === 'terrain').length;
    const imagery = tiles.filter((t) => t.layer === 'imagery').length;
    const ortho = tiles.filter((t) => t.layer === 'pnoa' || t.layer === 'geoplateforme');
    const orthoBytes = ortho.reduce((s, t) => s + (t.tile.z === 18 ? 13_000 : 18_000), 0);
    const fineBytes = count('ign-es', 15) * MDT_CUT_BYTES + count('ign-fr', 14) * BIL_TILE_BYTES;
    expect(estimateBytes(tiles)).toBe(
      terrain * TILE_BYTES.terrain + imagery * TILE_BYTES.imagery + orthoBytes + fineBytes,
    );
    // A short climb stays under 25 MB with the orthophoto and the fine relief: worth
    // asking about, not a surprise.
    expect(estimateBytes(tiles)).toBeLessThan(25_000_000);
  });

  it('adds the level 3 orthophoto in the Pyrenees (Spain and France), at zooms 18 and 16', () => {
    // This invented climb sits on the border between Aragón and France: both services.
    expect(count('pnoa', 18) + count('geoplateforme', 18)).toBeGreaterThan(0);
    expect(count('pnoa', 16) + count('geoplateforme', 16)).toBeGreaterThan(0);
  });

  it('adds the fine relief of both countries in the Pyrenees, and none in the Alps', () => {
    expect(count('ign-es', 15)).toBeGreaterThan(0);
    expect(count('ign-fr', 14)).toBeGreaterThan(0);
    const alps = route.map((p) => ({ lat: p.lat + 3.9, lon: p.lon + 11 }));
    expect(landscapeTiles(alps).some((t) => t.layer === 'ign-es' || t.layer === 'ign-fr')).toBe(
      false,
    );
  });

  it('adds no orthophoto outside Spain and France (an invented climb in the Alps, Italy)', () => {
    const alps = route.map((p) => ({ lat: p.lat + 3.9, lon: p.lon + 11 }));
    expect(
      landscapeTiles(alps).some((t) => t.layer === 'pnoa' || t.layer === 'geoplateforme'),
    ).toBe(false);
  });

  it('keeps tiles another landscape still uses when deleting one', () => {
    // A second invented route 2 km east shares most of its tiles with the first.
    const nearby = route.map((p) => ({ lat: p.lat, lon: p.lon + 0.025 }));
    const far = route.map((p) => ({ lat: p.lat + 3, lon: p.lon }));
    const all = landscapeTiles(route);
    const own = tilesOnlyIn(route, [nearby]);
    expect(own.length).toBeGreaterThan(0);
    expect(own.length).toBeLessThan(all.length);
    const nearbyKeys = new Set(
      landscapeTiles(nearby).map((t) => `${t.layer}/${t.tile.z}/${t.tile.x}/${t.tile.y}`),
    );
    expect(
      own.every((t) => !nearbyKeys.has(`${t.layer}/${t.tile.z}/${t.tile.x}/${t.tile.y}`)),
    ).toBe(true);
    // Nothing shared with a route 330 km away, or with no other route: all of them go.
    expect(tilesOnlyIn(route, [far])).toHaveLength(all.length);
    expect(tilesOnlyIn(route, [])).toHaveLength(all.length);
  });

  it('asks only for the height tiles a road line needs', () => {
    const tiles = lineTerrainTiles(route);
    expect(tiles.every((t) => t.layer === 'terrain' && t.tile.z === LANDSCAPE.terrainNearZ)).toBe(
      true,
    );
    // A 3 km climb with 300 m to spare fits in a few zoom-12 tiles (about 7 km each here).
    expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.length).toBeLessThanOrEqual(4);
  });
});
