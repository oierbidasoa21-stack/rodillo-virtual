import { boxAround } from '../geo/mercator';
import { frameOf, toLocal } from '../geo/localFrame';

/**
 * Overpass API, the read-only query service for OpenStreetMap data. Its main
 * public instance is free, without a key, and sends CORS headers. It is meant
 * for moderate use: the app asks once per landscape download, never in a loop.
 * The CSP (docker/security-headers.conf) allows this origin and no other.
 */
export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

/** How far from the route each kind of object is asked for, in metres. */
export const OSM_RADIUS_M = {
  building: 600,
  tree: 600,
  road: 1_000,
  wood: 2_000,
  // The detailed real terrain reaches 4 km (LANDSCAPE.nearMarginM).
  water: 4_000,
} as const;

/** Points of the simplified route sent in the query. */
export const MAX_QUERY_POINTS = 100;

/** Road classes drawn around the route (footpaths and the like are left out). */
const ROAD_CLASSES = [
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'unclassified',
  'residential',
  'living_street',
  'service',
  'track',
];

/** Server-side limits: Overpass gives up instead of working for minutes or using GBs. */
const TIMEOUT_SEC = 90;
const MAX_SIZE_BYTES = 128 * 1024 * 1024;

interface Pt {
  x: number;
  z: number;
}

function segmentDistance(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

/** Douglas–Peucker: indices of the points kept with the given tolerance. */
function keep(pts: readonly Pt[], toleranceM: number): number[] {
  if (pts.length <= 2) return pts.map((_, i) => i);
  const kept = new Set([0, pts.length - 1]);
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    let worst = -1;
    let worstD = toleranceM;
    for (let k = i + 1; k < j; k++) {
      const d = segmentDistance(pts[k]!, pts[i]!, pts[j]!);
      if (d > worstD) {
        worst = k;
        worstD = d;
      }
    }
    if (worst > 0) {
      kept.add(worst);
      stack.push([i, worst], [worst, j]);
    }
  }
  return [...kept].sort((a, b) => a - b);
}

/**
 * The route reduced to at most `maxPoints`, keeping its shape: the tolerance
 * doubles from 10 m until it fits. The radii are hundreds of metres, so a
 * line a few tens of metres off still covers the same objects.
 */
export function simplifyRoute<T extends { lat: number; lon: number }>(
  points: readonly T[],
  maxPoints = MAX_QUERY_POINTS,
): T[] {
  if (points.length <= maxPoints) return [...points];
  const frame = frameOf(points);
  const local = points.map((p) => toLocal(frame, p.lon, p.lat));
  for (let tol = 10; ; tol *= 2) {
    const idx = keep(local, tol);
    if (idx.length <= maxPoints) return idx.map((i) => points[i]!);
  }
}

const coord = (v: number) => v.toFixed(5);

/**
 * The Overpass QL query for a route: everything the world draws within its
 * radius of the (simplified) route, with the full geometry. The geometry is
 * clipped to the detailed terrain's box, so a forest of 100 km² only brings
 * the part that can be seen.
 */
export function overpassQuery(points: readonly { lat: number; lon: number }[]): string {
  if (points.length === 0) throw new Error('La ruta no tiene puntos.');
  const line = simplifyRoute(points)
    .map((p) => `${coord(p.lat)},${coord(p.lon)}`)
    .join(',');
  const around = (r: number) => `(around:${r},${line})`;
  const box = boxAround(points, OSM_RADIUS_M.water);
  const roads = ROAD_CLASSES.join('|');
  const R = OSM_RADIUS_M;
  return [
    `[out:json][timeout:${TIMEOUT_SEC}][maxsize:${MAX_SIZE_BYTES}];`,
    '(',
    `  way["building"]${around(R.building)};`,
    `  relation["building"]["type"="multipolygon"]${around(R.building)};`,
    `  node["natural"="tree"]${around(R.tree)};`,
    `  way["highway"~"^(${roads})$"]${around(R.road)};`,
    `  way["natural"="wood"]${around(R.wood)};`,
    `  way["landuse"="forest"]${around(R.wood)};`,
    `  relation["natural"="wood"]["type"="multipolygon"]${around(R.wood)};`,
    `  relation["landuse"="forest"]["type"="multipolygon"]${around(R.wood)};`,
    `  way["natural"="water"]${around(R.water)};`,
    `  relation["natural"="water"]["type"="multipolygon"]${around(R.water)};`,
    `  way["waterway"="riverbank"]${around(R.water)};`,
    `  way["waterway"~"^(river|stream|canal)$"]${around(R.water)};`,
    ');',
    `out geom(${coord(box.south)},${coord(box.west)},${coord(box.north)},${coord(box.east)}) qt;`,
  ].join('\n');
}
