/**
 * ETRS89 / UTM (EPSG:25830 for zone 30), the coordinates the Spanish cadastres use.
 * Transverse Mercator on the GRS80 ellipsoid with Krüger's series to the 4th order:
 * well under a millimetre inside the zone, and ETRS89 equals WGS84 to within
 * centimetres, so the app's longitude and latitude can be used directly.
 */
const A_AXIS = 6378137;
const F = 1 / 298.257222101;
const K0 = 0.9996;
const FALSE_EASTING = 500000;

const n = F / (2 - F);
const n2 = n * n;
const n3 = n2 * n;
const n4 = n3 * n;
/** Radius of the rectifying sphere. */
const A = (A_AXIS / (1 + n)) * (1 + n2 / 4 + n4 / 64);
const ALPHA = [
  n / 2 - (2 * n2) / 3 + (5 * n3) / 16 + (41 * n4) / 180,
  (13 * n2) / 48 - (3 * n3) / 5 + (557 * n4) / 1440,
  (61 * n3) / 240 - (103 * n4) / 140,
  (49561 * n4) / 161280,
];
const BETA = [
  n / 2 - (2 * n2) / 3 + (37 * n3) / 96 - n4 / 360,
  n2 / 48 + n3 / 15 - (437 * n4) / 1440,
  (17 * n3) / 480 - (37 * n4) / 840,
  (4397 * n4) / 161280,
];
const DELTA = [
  2 * n - (2 * n2) / 3 - 2 * n3 + (116 * n4) / 45,
  (7 * n2) / 3 - (8 * n3) / 5 - (227 * n4) / 45,
  (56 * n3) / 15 - (136 * n4) / 35,
  (4279 * n4) / 630,
];
const E2N = (2 * Math.sqrt(n)) / (1 + n);

const DEG = Math.PI / 180;
const centralMeridian = (zone: number) => (-183 + 6 * zone) * DEG;

/** Longitude and latitude (degrees) to UTM easting and northing (metres), northern hemisphere. */
export function lonLatToUtm(lon: number, lat: number, zone = 30): { x: number; y: number } {
  const phi = lat * DEG;
  const lam = lon * DEG - centralMeridian(zone);
  const s = Math.sin(phi);
  const t = Math.sinh(Math.atanh(s) - E2N * Math.atanh(E2N * s));
  const xiP = Math.atan2(t, Math.cos(lam));
  const etaP = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let xi = xiP;
  let eta = etaP;
  ALPHA.forEach((a, i) => {
    const j = 2 * (i + 1);
    xi += a * Math.sin(j * xiP) * Math.cosh(j * etaP);
    eta += a * Math.cos(j * xiP) * Math.sinh(j * etaP);
  });
  return { x: FALSE_EASTING + K0 * A * eta, y: K0 * A * xi };
}

/** UTM easting and northing (metres), northern hemisphere, to longitude and latitude (degrees). */
export function utmToLonLat(x: number, y: number, zone = 30): { lon: number; lat: number } {
  const xi = y / (K0 * A);
  const eta = (x - FALSE_EASTING) / (K0 * A);
  let xiP = xi;
  let etaP = eta;
  BETA.forEach((b, i) => {
    const j = 2 * (i + 1);
    xiP -= b * Math.sin(j * xi) * Math.cosh(j * eta);
    etaP -= b * Math.cos(j * xi) * Math.sinh(j * eta);
  });
  const chi = Math.asin(Math.sin(xiP) / Math.cosh(etaP));
  let phi = chi;
  DELTA.forEach((d, i) => {
    phi += d * Math.sin(2 * (i + 1) * chi);
  });
  const lam = centralMeridian(zone) + Math.atan2(Math.sinh(etaP), Math.cos(xiP));
  return { lon: lam / DEG, lat: phi / DEG };
}
