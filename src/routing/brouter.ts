import { type LonLat, type RoutingResult, brouterUrl, parseBrouter } from '../domain/route/routing';

export interface RoutingOptions {
  signal?: AbortSignal;
  /** Injected in tests. */
  fetch?: (url: string, init: { signal?: AbortSignal }) => Promise<Response>;
}

/**
 * Asks BRouter for the road between the points, once. BRouter's public server
 * is meant for light use: this runs only when the user presses «Calcular»,
 * never in a loop or on every click, and is never retried automatically.
 */
export async function fetchRoute(
  points: readonly LonLat[],
  opts: RoutingOptions = {},
): Promise<RoutingResult> {
  let url: string;
  try {
    url = brouterUrl(points);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const doFetch = opts.fetch ?? ((u: string, init: { signal?: AbortSignal }) => fetch(u, init));
  let res: Response;
  try {
    res = await doFetch(url, { signal: opts.signal });
  } catch {
    if (opts.signal?.aborted) return { ok: false, error: 'Cálculo cancelado.' };
    return {
      ok: false,
      error: 'No se ha podido contactar con el servicio de rutas (¿sin conexión?).',
    };
  }
  const text = await res.text();
  if (!res.ok) {
    // BRouter explains in plain text, e.g. when a point is far from any road.
    const why = text.trim().slice(0, 200);
    return { ok: false, error: why ? `El servicio de rutas dice: ${why}` : `Error ${res.status}.` };
  }
  try {
    return parseBrouter(JSON.parse(text));
  } catch {
    return { ok: false, error: 'El servicio de rutas no ha devuelto un recorrido.' };
  }
}
