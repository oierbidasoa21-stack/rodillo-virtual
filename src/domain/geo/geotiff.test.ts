import { describe, expect, it } from 'vitest';
import { readGeoTiffInt16, sampleGrid } from './geotiff';

/**
 * An invented GeoTIFF laid out like the IGN's WCS answers: uncompressed, strips of
 * `rowsPerStrip` rows, signed 16-bit, ModelPixelScale and ModelTiepoint.
 */
function tiff(
  values: number[],
  width: number,
  height: number,
  opts: { le?: boolean; rowsPerStrip?: number; compression?: number; sampleFormat?: number } = {},
): ArrayBuffer {
  const { le = true, rowsPerStrip = 2, compression = 1, sampleFormat = 2 } = opts;
  const strips = Math.ceil(height / rowsPerStrip);
  const entries = 12;
  const ifd = 8;
  const extra = ifd + 2 + entries * 12 + 4;
  const offsetsAt = extra;
  const countsAt = offsetsAt + strips * 4;
  const scaleAt = countsAt + strips * 4;
  const tieAt = scaleAt + 24;
  const dataAt = tieAt + 48;
  const buf = new ArrayBuffer(dataAt + width * height * 2);
  const v = new DataView(buf);
  v.setUint16(0, le ? 0x4949 : 0x4d4d, false);
  v.setUint16(2, 42, le);
  v.setUint32(4, ifd, le);
  v.setUint16(ifd, entries, le);
  let e = ifd + 2;
  const entry = (tag: number, type: number, n: number, value: number) => {
    v.setUint16(e, tag, le);
    v.setUint16(e + 2, type, le);
    v.setUint32(e + 4, n, le);
    if (type === 3 && n === 1) v.setUint16(e + 8, value, le);
    else v.setUint32(e + 8, value, le);
    e += 12;
  };
  entry(256, 3, 1, width);
  entry(257, 3, 1, height);
  entry(258, 3, 1, 16);
  entry(259, 3, 1, compression);
  entry(262, 3, 1, 1);
  entry(273, 4, strips, strips === 1 ? dataAt : offsetsAt);
  entry(277, 3, 1, 1);
  entry(278, 3, 1, rowsPerStrip);
  entry(279, 4, strips, strips === 1 ? width * rowsPerStrip * 2 : countsAt);
  entry(339, 3, 1, sampleFormat);
  entry(33550, 12, 3, scaleAt);
  entry(33922, 12, 6, tieAt);
  for (let s = 0; s < strips; s++) {
    const rows = Math.min(rowsPerStrip, height - s * rowsPerStrip);
    v.setUint32(offsetsAt + s * 4, dataAt + s * rowsPerStrip * width * 2, le);
    v.setUint32(countsAt + s * 4, rows * width * 2, le);
  }
  // 0.001° pixels; the first pixel's north-west corner at 2° W, 43° N.
  [0.001, 0.001, 0].forEach((x, i) => v.setFloat64(scaleAt + i * 8, x, le));
  [0, 0, 0, -2, 43, 0].forEach((x, i) => v.setFloat64(tieAt + i * 8, x, le));
  values.forEach((x, i) => v.setInt16(dataAt + i * 2, x, le));
  return buf;
}

// 3 × 3 heights, row 0 at the north.
const H = [10, 20, 30, 40, 50, 60, -1, 0, 1200];

describe('GeoTIFF Int16 reader', () => {
  it('reads size, georeference and signed values in order, little-endian', () => {
    const g = readGeoTiffInt16(tiff(H, 3, 3));
    expect([g.width, g.height]).toEqual([3, 3]);
    expect([g.west, g.north, g.dLon, g.dLat]).toEqual([-2, 43, 0.001, 0.001]);
    expect([...g.values]).toEqual(H);
  });

  it('reads big-endian files and the last, shorter strip', () => {
    const g = readGeoTiffInt16(tiff(H, 3, 3, { le: false, rowsPerStrip: 2 }));
    expect([...g.values]).toEqual(H);
  });

  it('refuses compressed files and other sample types instead of guessing', () => {
    expect(() => readGeoTiffInt16(tiff(H, 3, 3, { compression: 5 }))).toThrow(/compressed/);
    expect(() => readGeoTiffInt16(tiff(H, 3, 3, { sampleFormat: 1 }))).toThrow(/signed/);
    expect(() => readGeoTiffInt16(new ArrayBuffer(4))).toThrow();
  });

  it('interpolates between pixel centres: halfway between 10, 20, 40 and 50 is 30', () => {
    const g = readGeoTiffInt16(tiff(H, 3, 3));
    // Pixel centres are 0.0005° in from the corner; this point is midway between the first four.
    expect(sampleGrid(g, -2 + 0.001, 43 - 0.001)).toBeCloseTo(30, 6);
    // On the centre of the middle pixel: its own value.
    expect(sampleGrid(g, -2 + 0.0015, 43 - 0.0015)).toBeCloseTo(50, 6);
    // Outside the centres of the edge pixels: no value.
    expect(sampleGrid(g, -2.01, 43)).toBeNull();
  });
});
