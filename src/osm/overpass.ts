import { OVERPASS_URL, overpassQuery } from '../domain/osm/query';
import { parseOverpass } from '../domain/osm/parse';
import type { OsmFeature } from '../domain/osm/types';

export interface OverpassOptions {
  signal?: AbortSignal;
  /** Injected in tests. */
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
}

export type OsmDownload =
  { ok: true; features: OsmFeature[]; bytes: number } | { ok: false; error: string };

/**
 * Asks Overpass once for the OpenStreetMap objects around a route. Overpass is
 * a shared public service: this runs only when the user downloads a landscape,
 * never in a loop or in the background, and is never retried automatically.
 * POST with a form body is a "simple" CORS request (no preflight) and has no
 * URL length limit.
 */
export async function fetchOsm(
  points: readonly { lat: number; lon: number }[],
  opts: OverpassOptions = {},
): Promise<OsmDownload> {
  const body = new URLSearchParams({ data: overpassQuery(points) });
  const doFetch = opts.fetch ?? ((u: string, init: RequestInit) => fetch(u, init));
  let res: Response;
  try {
    res = await doFetch(OVERPASS_URL, { method: 'POST', body, signal: opts.signal });
  } catch {
    if (opts.signal?.aborted) return { ok: false, error: 'Descarga cancelada.' };
    return {
      ok: false,
      error: 'No se ha podido contactar con el servicio de OpenStreetMap (¿sin conexión?).',
    };
  }
  if (res.status === 429 || res.status === 504) {
    return {
      ok: false,
      error: 'El servicio de OpenStreetMap está ocupado: prueba más tarde con «Completar».',
    };
  }
  if (!res.ok) return { ok: false, error: `El servicio de OpenStreetMap responde ${res.status}.` };
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'El servicio de OpenStreetMap no ha devuelto datos.' };
  }
  const parsed = parseOverpass(json);
  return parsed.ok ? { ...parsed, bytes: text.length } : parsed;
}

/** ODbL credit, shown wherever OpenStreetMap data is used. */
export const OSM_ATTRIBUTION = {
  text: '© colaboradores de OpenStreetMap (ODbL)',
  href: 'https://www.openstreetmap.org/copyright',
};
