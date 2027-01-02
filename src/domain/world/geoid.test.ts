import gridUrl from '../../../public/egm96-1deg.bin?inline';
import { describe, expect, it } from 'vitest';
import { GEOID_COLS, GEOID_ROWS, curvatureDropM, geoidHeightM, parseGeoidGrid } from './geoid';

/** A grid whose value in decimetres is 10 × (row + column), so every point is known. */
function fakeGrid() {
  const values = new Int16Array(GEOID_ROWS * GEOID_COLS);
  for (let r = 0; r < GEOID_ROWS; r++)
    for (let c = 0; c < GEOID_COLS; c++) values[r * GEOID_COLS + c] = 10 * (r + c);
  return { values };
}

describe('geoidHeightM', () => {
  it('reads a grid point: latitude 90 − row, longitude column − 180', () => {
    // Row 47 is latitude 43; column 178 is longitude −2: 47 + 178 = 225 m.
    expect(geoidHeightM(fakeGrid(), 43, -2)).toBeCloseTo(225, 9);
  });

  it('interpolates between the four neighbours', () => {
    // Half a degree south and east of the point above: 225 + 0.5 + 0.5.
    expect(geoidHeightM(fakeGrid(), 42.5, -1.5)).toBeCloseTo(226, 9);
  });

  it('wraps round at longitude 180', () => {
    // Column 359 (179°) and column 0 (−180°) are neighbours.
    const g = fakeGrid();
    expect(geoidHeightM(g, 0, 179.5)).toBeCloseTo((90 + 359 + 90 + 0) / 2, 9);
  });
});

describe('the EGM96 grid in public/', () => {
  // Vite hands the file over as a base64 data URL.
  const bytes = Uint8Array.from(atob(gridUrl.split(',')[1] ?? ''), (c) => c.charCodeAt(0));
  const grid = parseGeoidGrid(bytes.buffer);
  it('gives the geoid within a couple of metres of EGM96', () => {
    // EGM96 15' values: Hendaya 49.5 m, Madrid 51.8 m, Paris 44.6 m.
    expect(geoidHeightM(grid, 43.37, -1.78)).toBeCloseTo(49.5, 0);
    expect(Math.abs(geoidHeightM(grid, 40.42, -3.7) - 51.8)).toBeLessThan(2);
    expect(Math.abs(geoidHeightM(grid, 48.86, 2.35) - 44.6)).toBeLessThan(2);
  });

  it('rejects a file of the wrong size', () => {
    expect(() => parseGeoidGrid(new ArrayBuffer(10))).toThrow();
  });
});

describe('curvatureDropM', () => {
  it('is d² / 2R: about 7.8 m at 10 km', () => {
    expect(curvatureDropM(10_000)).toBeCloseTo(1e8 / 12_742_000, 9);
    expect(curvatureDropM(0)).toBe(0);
  });
});
