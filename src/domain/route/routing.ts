import type { GpxPoint } from './gpx';
import { type Route, buildRoute } from './route';

/**
 * Routing with BRouter (public server, no key): the only external service
 * that sees the points a user picks on the map, and only when they press
 * «Calcular». Its origin must be in the CSP's connect-src.
 */
export const BROUTER_URL = 'https://brouter.de/brouter';
/** BRouter's profile for road bikes: roads, avoiding tracks and paths. */
export const BROUTER_PROFILE = 'fastbike';
/** Points a route may have (start, end and stops in between). */
export const MAX_WAYPOINTS = 30;

export interface LonLat {
  lon: number;
  lat: number;
}

const validPoint = (p: LonLat) =>
  Number.isFinite(p.lon) &&
  Number.isFinite(p.lat) &&
  Math.abs(p.lon) <= 180 &&
  Math.abs(p.lat) <= 90;

/** The BRouter request for some points, in order (start first, end last). */
export function brouterUrl(points: readonly LonLat[], profile = BROUTER_PROFILE): string {
  if (points.length < 2) throw new Error('Hacen falta al menos la salida y la llegada.');
  if (points.length > MAX_WAYPOINTS) throw new Error(`Como mucho ${MAX_WAYPOINTS} puntos.`);
  if (!points.every(validPoint)) throw new Error('Hay un punto fuera del mapa.');
  const lonlats = points.map((p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join('|');
  const q = new URLSearchParams({ lonlats, profile, alternativeidx: '0', format: 'geojson' });
  return `${BROUTER_URL}?${q.toString()}`;
}

export type RoutingResult = { ok: true; line: LonLat[] } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * The road line from a BRouter GeoJSON answer, checked point by point. Its
 * heights are ignored: they come from the same relief tiles as the real
 * landscape, so road and ground agree.
 */
export function parseBrouter(json: unknown): RoutingResult {
  const feature = isObj(json) && Array.isArray(json.features) ? json.features[0] : undefined;
  const geometry = isObj(feature) ? feature.geometry : undefined;
  if (!isObj(geometry) || geometry.type !== 'LineString' || !Array.isArray(geometry.coordinates)) {
    return { ok: false, error: 'El servicio de rutas no ha devuelto un recorrido.' };
  }
  const line: LonLat[] = [];
  for (const c of geometry.coordinates as unknown[]) {
    if (!Array.isArray(c) || typeof c[0] !== 'number' || typeof c[1] !== 'number') {
      return { ok: false, error: 'El recorrido que ha llegado no es válido.' };
    }
    const p = { lon: c[0], lat: c[1] };
    if (!validPoint(p)) return { ok: false, error: 'El recorrido que ha llegado no es válido.' };
    line.push(p);
  }
  if (line.length < 2) return { ok: false, error: 'El recorrido es demasiado corto.' };
  return { ok: true, line };
}

/**
 * The line with the height of each point from `heightAt` (the relief tiles).
 * Where there is no data the point keeps no height, and the route fills it
 * from its neighbours, as with a GPX without <ele>: never a made-up value.
 */
export function withHeights(
  line: readonly LonLat[],
  heightAt: (lon: number, lat: number) => number | null,
): GpxPoint[] {
  return line.map((p) => ({ lat: p.lat, lon: p.lon, ele: heightAt(p.lon, p.lat) }));
}

/**
 * A route from a routed line, built exactly like an imported GPX. Null if no
 * point has a height (no relief data for the area): a flat road at 0 m would
 * be made up.
 */
export function routeFromLine(
  line: readonly LonLat[],
  heightAt: (lon: number, lat: number) => number | null,
  meta: { id: string; name: string; description?: string },
): Route | null {
  const points = withHeights(line, heightAt);
  if (!points.some((p) => p.ele !== null)) return null;
  const route = buildRoute(points, { id: meta.id, name: meta.name, source: 'gpx' });
  return route && { ...route, description: meta.description ?? 'Creada en el mapa' };
}
