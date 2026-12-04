import { describe, expect, it } from 'vitest';
import { lonLatToTile } from './mercator';
import {
  ORTHO,
  composeBorder,
  corridorTiles,
  estimateOrthoBytes,
  orthoBlocks,
  orthoPlan,
  sampleLine,
} from './ortho';

/** Metres per degree of longitude on the 6371 km sphere the sampler uses. */
const mPerDegLon = (lat: number) => ((6_371_000 * Math.PI) / 180) * Math.cos((lat * Math.PI) / 180);

/** An invented straight route due east, `km` long, from a point. */
const lineEast = (lon: number, lat: number, km: number) =>
  Array.from({ length: km * 10 + 1 }, (_, i) => ({ lat, lon: lon + (i * 100) / mPerDegLon(lat) }));

describe('route sampling', () => {
  it('puts a point every 50 m along a 1 km line (21 points)', () => {
    const pts = sampleLine(lineEast(-3.7, 40.4, 1), 50);
    expect(pts.length).toBe(21);
  });
});

describe('orthophoto corridor', () => {
  it('follows the road: a 10 km line needs far fewer zoom 18 tiles than its box', () => {
    // At 40.4° a zoom 18 tile is about 117 m across: a ±250 m band 10 km long is
    // about 5 tiles high × 86 long, not the whole box.
    const tiles = corridorTiles(lineEast(-3.7, 40.4, 10), 18, 250);
    expect(tiles.length).toBeGreaterThan(300);
    expect(tiles.length).toBeLessThan(700);
  });

  it('covers every tile under the road', () => {
    const line = lineEast(-3.7, 40.4, 2);
    const keys = new Set(corridorTiles(line, 18, 250).map((t) => `${t.x}/${t.y}`));
    for (const p of line) {
      const t = lonLatToTile(p.lon, p.lat, 18);
      expect(keys.has(`${Math.floor(t.x)}/${Math.floor(t.y)}`)).toBe(true);
    }
  });
});

describe('orthophoto plan', () => {
  it('in Madrid: PNOA only, both bands', () => {
    const plan = orthoPlan(lineEast(-3.7, 40.4, 3));
    expect(plan.every((t) => t.sources.join() === 'pnoa')).toBe(true);
    expect(new Set(plan.map((t) => t.tile.z))).toEqual(new Set([ORTHO.nearZ, ORTHO.midZ]));
  });

  it('in Paris: the Géoplateforme only', () => {
    const plan = orthoPlan(lineEast(2.3, 48.85, 2));
    expect(plan.every((t) => t.sources.join() === 'geoplateforme')).toBe(true);
  });

  it('across the Bidasoa (invented line from Irún to Hendaye): both, near the border', () => {
    const plan = orthoPlan([
      { lat: 43.338, lon: -1.792 },
      { lat: 43.36, lon: -1.772 },
    ]);
    expect(plan.some((t) => t.sources.join() === 'pnoa,geoplateforme')).toBe(true);
  });

  it('in Lisbon: nothing, the level 1 photo stays', () => {
    expect(orthoPlan(lineEast(-9.14, 38.72, 2))).toEqual([]);
  });

  it('estimates the download: 13 KB per zoom 18 tile, 18 KB per zoom 16, twice on the border', () => {
    expect(
      estimateOrthoBytes([
        { tile: { z: 18, x: 0, y: 0 }, sources: ['pnoa'] },
        { tile: { z: 16, x: 0, y: 0 }, sources: ['geoplateforme'] },
        { tile: { z: 18, x: 1, y: 0 }, sources: ['pnoa', 'geoplateforme'] },
      ]),
    ).toBe(13_000 + 18_000 + 2 * 13_000);
  });

  it('a 40 km route stays in the size planned for phase 12 (about 30–45 MB)', () => {
    const plan = orthoPlan(lineEast(-3.7, 40.4, 40));
    const mb = estimateOrthoBytes(plan) / 1e6;
    expect(mb).toBeGreaterThan(25);
    expect(mb).toBeLessThan(50);
  });
});

describe('orthophoto blocks', () => {
  it('groups tiles into 4 × 4 blocks per zoom', () => {
    const blocks = orthoBlocks([
      { tile: { z: 18, x: 0, y: 0 }, sources: ['pnoa'] },
      { tile: { z: 18, x: 3, y: 3 }, sources: ['pnoa'] },
      { tile: { z: 18, x: 4, y: 0 }, sources: ['pnoa'] },
      { tile: { z: 16, x: 0, y: 0 }, sources: ['pnoa'] },
    ]);
    expect(blocks.map((b) => `${b.z}/${b.bx}/${b.by}:${b.tiles.length}`).sort()).toEqual([
      '16/0/0:1',
      '18/0/0:2',
      '18/1/0:1',
    ]);
  });
});

describe('border composition', () => {
  // 3 × 3 RGBA tiles, hand-made: France white on the left column, green elsewhere.
  const W = 3;
  const px = (rgb: [number, number, number][]) =>
    Uint8ClampedArray.from(rgb.flatMap(([r, g, b]) => [r, g, b, 255]));
  const white: [number, number, number] = [255, 255, 255];
  const green: [number, number, number] = [40, 120, 40];
  const blur: [number, number, number] = [90, 90, 90];

  it('uses Spain where France is "no data" white, and France everywhere else', () => {
    const france = px([white, white, green, white, white, green, white, white, green]);
    const spain = px(Array.from({ length: 9 }, () => blur));
    const out = composeBorder(france, spain, W, W);
    // Left column (white with white neighbours, edges count as white): Spain.
    expect([...out.slice(0, 3)]).toEqual(blur);
    expect([...out.slice(12, 15)]).toEqual(blur);
    // Right column: France.
    expect([...out.slice(8, 11)]).toEqual(green);
  });

  it('keeps a lone white roof in France (its neighbours are not white)', () => {
    const france = px([green, green, green, green, white, green, green, green, green]);
    const spain = px(Array.from({ length: 9 }, () => blur));
    const out = composeBorder(france, spain, W, W);
    expect([...out.slice(16, 19)]).toEqual(white);
  });

  it('a fully white French tile becomes the Spanish one', () => {
    const france = px(Array.from({ length: 9 }, () => white));
    const spain = px(Array.from({ length: 9 }, () => blur));
    expect([...composeBorder(france, spain, W, W)]).toEqual([...spain]);
  });
});
