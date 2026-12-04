import {
  BUILDING_FORMAT,
  type BuildingRequest,
  buildingUrl,
  buildingsPlan,
  pageIsFull,
} from '../domain/buildings/official';
import { parseGeoJsonBuildings, parseGmlBuildings } from '../domain/buildings/parse';
import type { BuildingSource } from '../domain/geo/regions';
import type { OsmAreaFeature } from '../domain/osm/types';

/**
 * Limits of one request (one zoom 15 tile of one service). In the centre of a big
 * city the Catastro sends ~21 MB in ~70 s per tile; past these limits the tile is
 * left out and OpenStreetMap's buildings stay there, so the download never hangs.
 */
export const BUILDING_LIMITS = {
  maxBytes: 12_000_000,
  timeoutMs: 90_000,
  /** Requests at once: these are public services, some slow (GML). */
  concurrency: 2,
  /** Pages per request at most (a paged service that never ends is cut here). */
  maxPages: 20,
} as const;

export interface BuildingsProgress {
  done: number;
  total: number;
  bytes: number;
}

export interface BuildingsDownload {
  features: OsmAreaFeature[];
  /** Services that gave at least one building. */
  sources: BuildingSource[];
  /** Requests that failed or ran out of time. */
  failed: number;
  /** Requests over the size limit: OpenStreetMap's buildings stay there. */
  tooBig: number;
  bytes: number;
  aborted: boolean;
}

export interface BuildingsOptions {
  signal?: AbortSignal;
  onProgress?: (p: BuildingsProgress) => void;
  /** Injected in tests. */
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  limits?: Partial<Record<keyof typeof BUILDING_LIMITS, number>>;
}

class TooBig extends Error {}

/** Reads a body as text, giving up past `max` bytes (the count comes as it streams). */
async function readCapped(res: Response, max: number): Promise<{ text: string; bytes: number }> {
  const length = Number(res.headers.get('content-length'));
  if (Number.isFinite(length) && length > max) throw new TooBig();
  if (!res.body) {
    const text = await res.text();
    if (text.length > max) throw new TooBig();
    return { text, bytes: text.length };
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > max) {
      await reader.cancel();
      throw new TooBig();
    }
    text += decoder.decode(value, { stream: true });
  }
  return { text: text + decoder.decode(), bytes };
}

/**
 * Asks the official building services for the buildings along a route (phase 12):
 * one request per zoom 15 tile and service (`buildingsPlan`), a few at a time, page
 * after page where the service pages its answers. A request that fails, runs out of
 * time or is too big is counted and skipped, never retried automatically: those
 * spots keep OpenStreetMap's buildings. The same building from two requests (on a
 * tile edge) is kept once.
 */
export async function fetchOfficialBuildings(
  points: readonly { lat: number; lon: number }[],
  opts: BuildingsOptions = {},
): Promise<BuildingsDownload> {
  const limits = { ...BUILDING_LIMITS, ...opts.limits };
  const plan = buildingsPlan(points);
  const doFetch = opts.fetch ?? ((u: string, init: RequestInit) => fetch(u, init));
  const byId = new Map<string, OsmAreaFeature>();
  const sources = new Set<BuildingSource>();
  const out = { failed: 0, tooBig: 0, bytes: 0 };
  let done = 0;
  const report = () => opts.onProgress?.({ done, total: plan.length, bytes: out.bytes });
  report();

  const one = async (req: BuildingRequest) => {
    for (let page = 0; page < limits.maxPages; page++) {
      if (opts.signal?.aborted) return;
      const ctrl = new AbortController();
      const stop = () => ctrl.abort();
      opts.signal?.addEventListener('abort', stop);
      const timer = setTimeout(stop, limits.timeoutMs);
      try {
        const res = await doFetch(buildingUrl(req, page), { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const { text, bytes } = await readCapped(res, limits.maxBytes);
        out.bytes += bytes;
        let json: unknown = null;
        let features: OsmAreaFeature[];
        let raw: number;
        if (BUILDING_FORMAT[req.source] === 'gml') {
          features = parseGmlBuildings(text, req.source);
          raw = (text.match(/<(?:wfs:member|gml:featureMember)\b/g) ?? []).length;
        } else {
          json = JSON.parse(text);
          features = parseGeoJsonBuildings(json, req.source);
          const list = (json as { features?: unknown[] } | null)?.features;
          raw = Array.isArray(list) ? list.length : 0;
        }
        for (const f of features) byId.set(f.id, f);
        if (features.length) sources.add(req.source);
        if (!pageIsFull(req.source, json, raw)) return;
      } catch (e) {
        if (opts.signal?.aborted) return;
        if (e instanceof TooBig) out.tooBig++;
        else out.failed++;
        return;
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener('abort', stop);
      }
    }
  };

  let next = 0;
  const worker = async () => {
    while (next < plan.length && !opts.signal?.aborted) {
      const req = plan[next++];
      if (!req) break;
      await one(req);
      done++;
      report();
    }
  };
  await Promise.all(Array.from({ length: limits.concurrency }, worker));
  return {
    features: [...byId.values()],
    sources: [...sources],
    ...out,
    aborted: !!opts.signal?.aborted,
  };
}
