/**
 * Minimal GeoTIFF reader for the Spanish 5 m elevation model (phase 12): the IGN's WCS
 * answers `GEOTIFFINT16` with an uncompressed TIFF in strips, signed 16-bit whole metres,
 * on a latitude/longitude grid (ModelPixelScale + ModelTiepoint). Only that is read;
 * anything else (compression, tiles, other sample types) is refused with an error, so
 * nothing is ever half-read. No dependencies.
 */

/** A raster on a lon/lat grid: `values[row * width + col]`, row 0 at the north edge. */
export interface GeoGrid {
  width: number;
  height: number;
  /** Longitude and latitude of the north-west corner of the first pixel. */
  west: number;
  north: number;
  /** Size of a pixel in degrees. */
  dLon: number;
  dLat: number;
  values: Int16Array;
}

const TAG = {
  width: 256,
  height: 257,
  bitsPerSample: 258,
  compression: 259,
  stripOffsets: 273,
  samplesPerPixel: 277,
  stripByteCounts: 279,
  tileWidth: 322,
  sampleFormat: 339,
  pixelScale: 33550,
  tiepoint: 33922,
} as const;

/** Bytes per value of each TIFF field type that may hold the tags read here. */
const TYPE_SIZE: Record<number, number> = { 3: 2, 4: 4, 12: 8 };

export function readGeoTiffInt16(buffer: ArrayBuffer): GeoGrid {
  const view = new DataView(buffer);
  if (buffer.byteLength < 8) throw new Error('GeoTIFF: too short');
  const order = view.getUint16(0, false);
  if (order !== 0x4949 && order !== 0x4d4d) throw new Error('GeoTIFF: not a TIFF');
  const le = order === 0x4949;
  if (view.getUint16(2, le) !== 42) throw new Error('GeoTIFF: not a classic TIFF');
  const ifd = view.getUint32(4, le);
  const count = view.getUint16(ifd, le);
  const tags = new Map<number, number[]>();
  for (let i = 0; i < count; i++) {
    const e = ifd + 2 + i * 12;
    const tag = view.getUint16(e, le);
    const type = view.getUint16(e + 2, le);
    const n = view.getUint32(e + 4, le);
    const size = TYPE_SIZE[type];
    if (!size) continue;
    const at = size * n <= 4 ? e + 8 : view.getUint32(e + 8, le);
    if (at + size * n > buffer.byteLength) throw new Error('GeoTIFF: tag outside the file');
    const vals: number[] = [];
    for (let k = 0; k < n; k++) {
      const p = at + k * size;
      vals.push(
        type === 3
          ? view.getUint16(p, le)
          : type === 4
            ? view.getUint32(p, le)
            : view.getFloat64(p, le),
      );
    }
    tags.set(tag, vals);
  }
  const one = (tag: number, fallback?: number): number => {
    const v = tags.get(tag)?.[0] ?? fallback;
    if (v === undefined) throw new Error(`GeoTIFF: tag ${tag} missing`);
    return v;
  };
  if (one(TAG.compression, 1) !== 1) throw new Error('GeoTIFF: compressed, not supported');
  if (tags.has(TAG.tileWidth)) throw new Error('GeoTIFF: tiled, not supported');
  if (one(TAG.bitsPerSample) !== 16 || one(TAG.samplesPerPixel, 1) !== 1)
    throw new Error('GeoTIFF: not one 16-bit sample per pixel');
  if (one(TAG.sampleFormat, 1) !== 2) throw new Error('GeoTIFF: not signed integers');
  const width = one(TAG.width);
  const height = one(TAG.height);
  const offsets = tags.get(TAG.stripOffsets) ?? [];
  const counts = tags.get(TAG.stripByteCounts) ?? [];
  const scale = tags.get(TAG.pixelScale);
  const tie = tags.get(TAG.tiepoint);
  if (!scale || scale.length < 2 || !tie || tie.length < 6)
    throw new Error('GeoTIFF: no georeference');
  const values = new Int16Array(width * height);
  let k = 0;
  for (let s = 0; s < offsets.length && k < values.length; s++) {
    const start = offsets[s] ?? 0;
    const bytes = counts[s] ?? 0;
    if (start + bytes > buffer.byteLength) throw new Error('GeoTIFF: strip outside the file');
    for (let b = 0; b + 1 < bytes && k < values.length; b += 2)
      values[k++] = view.getInt16(start + b, le);
  }
  if (k < values.length) throw new Error('GeoTIFF: fewer pixels than its size');
  const [dLon = 0, dLat = 0] = scale;
  // Tiepoint: raster (i, j) → model (lon, lat). Raster (0, 0) is the first pixel's corner.
  const [i0 = 0, j0 = 0, , lon0 = 0, lat0 = 0] = tie;
  return { width, height, west: lon0 - i0 * dLon, north: lat0 + j0 * dLat, dLon, dLat, values };
}

/**
 * Value at a lon/lat, interpolated between the four nearest pixel centres; null
 * outside the grid (or where a pixel centre is missing at its edge).
 */
export function sampleGrid(g: GeoGrid, lon: number, lat: number): number | null {
  const fx = (lon - g.west) / g.dLon - 0.5;
  const fy = (g.north - lat) / g.dLat - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  if (x0 < 0 || y0 < 0 || x0 + 1 >= g.width || y0 + 1 >= g.height) return null;
  const u = fx - x0;
  const v = fy - y0;
  const at = (x: number, y: number) => g.values[y * g.width + x] ?? 0;
  return (
    (at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u) * (1 - v) +
    (at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u) * v
  );
}
