import { describe, expect, it } from 'vitest';
import {
  BIL_SIZE,
  BIL_TILE_DEG,
  FINE,
  bilTileAt,
  bilTileBox,
  decodeBil,
  estimateFineBytes,
  finePlan,
  fineTileHeights,
  franceAt,
  spainAt,
  spainNoData,
  wcsBox,
} from './fineRelief';
import type { GeoGrid } from './geotiff';
import { TILE_SIZE, lonLatToTile, tileToLonLat } from './mercator';
import { tileBox } from './ortho';

/** An invented Spanish cut: `fill(col, row)` metres on a 0.0001° grid from a corner. */
function grid(
  west: number,
  north: number,
  w: number,
  h: number,
  fill: (c: number, r: number) => number,
): GeoGrid {
  const values = new Int16Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) values[r * w + c] = fill(c, r);
  return { width: w, height: h, west, north, dLon: 0.0001, dLat: 0.0001, values };
}

/** An invented French BIL tile, as the service sends it: float32 little-endian. */
function bilBuffer(fill: (i: number) => number): ArrayBuffer {
  const b = new ArrayBuffer(BIL_SIZE * BIL_SIZE * 4);
  const v = new DataView(b);
  for (let i = 0; i < BIL_SIZE * BIL_SIZE; i++) v.setFloat32(i * 4, fill(i), true);
  return b;
}

describe('French BIL tiles (WGS84G level 14)', () => {
  it('measures 360° / 32 768 = 0.010986° and finds the tile of a point by hand', () => {
    expect(BIL_TILE_DEG).toBeCloseTo(0.010986328, 9);
    // 1.7° W, 43.36° N: x = (−1.7 + 180) / 0.010986 = 16229.4 → 16229; y = (90 − 43.36) / 0.010986 = 4245.3 → 4245.
    expect(bilTileAt(-1.7, 43.36)).toEqual({ z: 14, x: 16229, y: 4245 });
    const box = bilTileBox({ x: 16229, y: 4245 });
    expect(box.west).toBeLessThanOrEqual(-1.7);
    expect(box.east).toBeGreaterThan(-1.7);
    expect(box.north).toBeGreaterThanOrEqual(43.36);
    expect(box.south).toBeLessThan(43.36);
  });

  it('decodes float32 heights and turns the no-data value into NaN', () => {
    const h = decodeBil(bilBuffer((i) => (i === 0 ? -21474840 : i % 100)));
    expect(Number.isNaN(h[0])).toBe(true);
    expect(h[1]).toBe(1);
    expect(h[256]).toBe(56);
    expect(() => decodeBil(new ArrayBuffer(10))).toThrow(/size/);
  });

  it('interpolates across the edge between two tiles', () => {
    const t = bilTileAt(-1.7, 43.36);
    const left = decodeBil(bilBuffer(() => 10));
    const right = decodeBil(bilBuffer(() => 20));
    const tiles = new Map([
      [`${t.x}/${t.y}`, left],
      [`${t.x + 1}/${t.y}`, right],
    ]);
    const edge = bilTileBox(t).east;
    const mid = (bilTileBox(t).north + bilTileBox(t).south) / 2;
    // On the edge itself: halfway between the last pixel of one and the first of the other.
    expect(franceAt(tiles, edge, mid)).toBeCloseTo(15, 4);
    // Without the right-hand tile, the edge has no value.
    expect(franceAt(new Map([[`${t.x}/${t.y}`, left]]), edge, mid)).toBeNull();
  });
});

describe('Spanish model at a point', () => {
  // 20 × 20: the west half at 0 m (the sea, or outside the coverage), the east half at
  // 30 m, and one lone 0 m pixel inside the land (a marsh at sea level).
  const g = grid(-2, 43, 20, 20, (c, r) => (c < 10 || (c === 15 && r === 10) ? 0 : 30));
  const at = (c: number, r: number) => spainAt(g, -2 + (c + 0.5) * 0.0001, 43 - (r + 0.5) * 0.0001);

  it('has no data where a wide area is at 0 m', () => {
    expect(at(2, 10)).toBe('none');
    expect(spainNoData(g)[10 * 20 + 2]).toBe(1);
  });

  it('keeps a lone 0 m pixel among other heights: a real height at sea level', () => {
    expect(spainNoData(g)[10 * 20 + 15]).toBe(0);
    expect(at(15, 10)).toBeCloseTo(0, 6);
  });

  it('does not drag the land towards 0 next to the area with no data', () => {
    // On the border between the first land pixel and the zeros: 30, not 15.
    expect(spainAt(g, -2 + 10 * 0.0001 + 0.00001, 43 - 0.00105)).toBe(30);
  });

  it('is null outside the cut', () => {
    expect(spainAt(g, -2.1, 43)).toBeNull();
  });
});

describe('fine relief tile: the join of both models', () => {
  // An invented spot on the border: zoom 15 tile and its centre.
  const t0 = lonLatToTile(-1.75, 43.36, FINE.z);
  const tile = { z: FINE.z, x: Math.floor(t0.x), y: Math.floor(t0.y) };
  const box = wcsBox(tile);
  const cols = Math.ceil((box.east - box.west) / 0.0001);
  const rows = Math.ceil((box.north - box.south) / 0.0001);
  /** French tiles over the whole tile, all at `h` metres. */
  const france = (h: number) => {
    const m = new Map<string, Float32Array>();
    const a = bilTileAt(box.west, box.north);
    const b = bilTileAt(box.east, box.south);
    for (let y = a.y; y <= b.y; y++)
      for (let x = a.x; x <= b.x; x++) m.set(`${x}/${y}`, decodeBil(bilBuffer(() => h)));
    return m;
  };
  const px = (h: Float32Array, i: number, j: number) => h[j * TILE_SIZE + i];

  it('takes the Spanish height wherever the Spanish model has one, even over France', () => {
    const spain = grid(box.west, box.north, cols, rows, () => 42);
    const h = fineTileHeights(tile, spain, france(7));
    expect(px(h, 0, 0)).toBe(42);
    expect(px(h, 255, 255)).toBe(42);
  });

  it('where the Spanish model has no data: French land if it is over 1.5 m, else the sea at 0', () => {
    // West half of the cut is 0; the French model says 12 m (land beyond the coverage).
    const half = grid(box.west, box.north, cols, rows, (c) => (c < cols / 2 ? 0 : 42));
    const land = fineTileHeights(tile, half, france(12));
    expect(px(land, 2, 128)).toBe(12);
    expect(px(land, 253, 128)).toBe(42);
    // The French model at 1 m there (its smooth fill over the water): the water stays at 0.
    const water = fineTileHeights(tile, half, france(1));
    expect(px(water, 2, 128)).toBe(0);
  });

  it('uses the French model alone deep in France, and gives NaN where neither has data', () => {
    expect(px(fineTileHeights(tile, null, france(250)), 100, 100)).toBe(250);
    expect(Number.isNaN(px(fineTileHeights(tile, null, new Map()), 100, 100) ?? 0)).toBe(true);
  });

  it('samples the pixel centres of the Mercator tile', () => {
    // A Spanish model that grows 1 m per 0.0001° east: the first and last columns differ
    // by the tile's width less one pixel, in those steps.
    const slope = grid(box.west, box.north, cols, rows, (c) => 100 + c);
    const h = fineTileHeights(tile, slope, new Map());
    const w =
      tileToLonLat(tile.x + 255.5 / 256, tile.y, tile.z).lon -
      tileToLonLat(tile.x + 0.5 / 256, tile.y, tile.z).lon;
    expect((px(h, 255, 0) ?? 0) - (px(h, 0, 0) ?? 0)).toBeCloseTo(w / 0.0001, 0);
  });
});

describe('fine relief plan', () => {
  /** An invented 3 km line due east from a point. */
  const line = (lon: number, lat: number) =>
    Array.from({ length: 31 }, (_, i) => ({
      lat,
      lon: lon + (i * 100) / (111_195 * Math.cos((lat * Math.PI) / 180)),
    }));

  it('in the middle of Spain: only the Spanish model, no French tiles', () => {
    const plan = finePlan(line(-3.7, 40.4));
    expect(plan.length).toBeGreaterThan(0);
    expect(plan.every((t) => t.sources.join() === 'ign-es' && t.bil.length === 0)).toBe(true);
  });

  it('on the Bidasoa: both models, with the French tiles that cover each tile', () => {
    const plan = finePlan(line(-1.79, 43.34));
    const both = plan.filter((t) => t.sources.length === 2);
    expect(both.length).toBeGreaterThan(0);
    for (const t of both) {
      const b = tileBox(t.tile);
      expect(t.bil.length).toBeGreaterThan(0);
      // The French tiles reach every corner of the tile.
      const covered = (lon: number, lat: number) =>
        t.bil.some((x) => {
          const bb = bilTileBox(x);
          return lon >= bb.west && lon <= bb.east && lat <= bb.north && lat >= bb.south;
        });
      expect(covered(b.west, b.north) && covered(b.east, b.south)).toBe(true);
    }
  });

  it('outside Spain and France: nothing', () => {
    expect(finePlan(line(10.0, 46.5))).toEqual([]);
  });

  it('estimates the Spanish cuts from their size: 2 bytes per 5 m pixel', () => {
    const plan = finePlan(line(-3.7, 40.4));
    const one = estimateFineBytes(plan.slice(0, 1));
    // A zoom 15 tile at 40.4°: 0.011° × about 0.0084°, plus 4 pixels: about 252 × 195 pixels.
    expect(one).toBeGreaterThan(80_000);
    expect(one).toBeLessThan(110_000);
  });
});
