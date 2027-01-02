/**
 * Height of the geoid above the WGS84 ellipsoid (EGM96), for the Google landscape (T27).
 * GPX heights are over the sea (the geoid); Google's tiles are placed on the ellipsoid,
 * about 50 m lower in Spain and France. Without this the road would float in the air.
 *
 * The grid (public/egm96-1deg.bin, made by scripts/egm96-grid.py from NGA's public-domain
 * EGM96) has a value every degree: 181 rows from latitude 90 to -90 and 360 columns from
 * longitude -180 to 179, as little-endian int16 in decimetres.
 */
export const GEOID_ROWS = 181;
export const GEOID_COLS = 360;

export interface GeoidGrid {
  /** Decimetres, row by row from the north. */
  values: Int16Array;
}

/** The grid from the bytes of egm96-1deg.bin. Throws if it is not the expected size. */
export function parseGeoidGrid(buffer: ArrayBuffer): GeoidGrid {
  if (buffer.byteLength !== GEOID_ROWS * GEOID_COLS * 2) {
    throw new Error(`Rejilla del geoide de tamaño inesperado: ${buffer.byteLength} bytes`);
  }
  const view = new DataView(buffer);
  const values = new Int16Array(GEOID_ROWS * GEOID_COLS);
  for (let i = 0; i < values.length; i++) values[i] = view.getInt16(i * 2, true);
  return { values };
}

/** Geoid height at (lat, lon) in degrees, in metres, by bilinear interpolation. */
export function geoidHeightM(grid: GeoidGrid, lat: number, lon: number): number {
  const row = Math.min(GEOID_ROWS - 1, Math.max(0, 90 - lat));
  const col = (((lon + 180) % 360) + 360) % 360;
  const r0 = Math.min(GEOID_ROWS - 2, Math.floor(row));
  const c0 = Math.floor(col) % GEOID_COLS;
  const c1 = (c0 + 1) % GEOID_COLS;
  const fr = row - r0;
  const fc = col - Math.floor(col);
  const at = (r: number, c: number) => (grid.values[r * GEOID_COLS + c] ?? 0) / 10;
  return (
    at(r0, c0) * (1 - fr) * (1 - fc) +
    at(r0, c1) * (1 - fr) * fc +
    at(r0 + 1, c0) * fr * (1 - fc) +
    at(r0 + 1, c1) * fr * fc
  );
}

/** Mean radius of the Earth, in metres. */
export const EARTH_RADIUS_M = 6_371_000;

/**
 * How far the ground curves away below a flat plane touching it, `distanceM` away:
 * d² / 2R (7.8 m at 10 km). Google's tiles are round; our route is drawn on a flat map
 * around its centre, so the road is lowered by this to stay on them.
 */
export function curvatureDropM(distanceM: number): number {
  return (distanceM * distanceM) / (2 * EARTH_RADIUS_M);
}
