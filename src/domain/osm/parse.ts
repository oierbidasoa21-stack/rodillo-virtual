import { isClosed, joinRings, pointInRing, round6 } from './geometry';
import {
  type FlatLonLat,
  KEPT_TAGS,
  type OsmAreaFeature,
  type OsmFeature,
  type OsmPolygon,
} from './types';

/** The parts of an Overpass JSON answer (`out geom`) the app reads. */
interface RawPoint {
  lat: number;
  lon: number;
}
interface RawElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  tags?: Record<string, string>;
  lat?: number;
  lon?: number;
  geometry?: (RawPoint | null)[];
  members?: { type: string; role?: string; geometry?: (RawPoint | null)[] }[];
}

export type OverpassResult = { ok: true; features: OsmFeature[] } | { ok: false; error: string };

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Points of a way; those outside the clip box come as null and are skipped. */
function flat(geometry: readonly (RawPoint | null)[] | undefined): FlatLonLat {
  const out: FlatLonLat = [];
  for (const p of geometry ?? []) {
    if (p && isNum(p.lon) && isNum(p.lat)) out.push(round6(p.lon), round6(p.lat));
  }
  return out;
}

function keptTags(tags: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of KEPT_TAGS) {
    const v = tags?.[k];
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

type AreaKind = OsmAreaFeature['kind'];

function areaKind(t: Record<string, string>): AreaKind | null {
  if (t.building && t.building !== 'no') return 'building';
  if (t.natural === 'wood' || t.landuse === 'forest') return 'wood';
  if (t.natural === 'water' || t.waterway === 'riverbank') return 'water';
  return null;
}

const LINE_WATERWAYS = new Set(['river', 'stream', 'canal']);

/** Outer rings with the holes that fall inside each one. */
function polygonsOf(outers: FlatLonLat[], inners: FlatLonLat[]): OsmPolygon[] {
  const polygons = outers.map((outer) => ({ outer, holes: [] as FlatLonLat[] }));
  for (const hole of inners) {
    const home = polygons.find((p) => pointInRing(hole[0]!, hole[1]!, p.outer));
    home?.holes.push(hole);
  }
  return polygons;
}

function fromElement(e: RawElement): OsmFeature | null {
  const tags = e.tags ?? {};
  if (e.type === 'node') {
    if (tags.natural !== 'tree' || !isNum(e.lon) || !isNum(e.lat)) return null;
    return {
      id: `n${e.id}`,
      kind: 'tree',
      tags: keptTags(tags),
      lon: round6(e.lon),
      lat: round6(e.lat),
    };
  }
  if (e.type === 'way') {
    const line = flat(e.geometry);
    if (line.length < 4) return null;
    const area = areaKind(tags);
    if (area) {
      // A closed way is an area; one cut by the clip box is closed as joinRings does.
      const rings = isClosed(line) ? [line] : joinRings([line]);
      if (!rings.length) return null;
      return { id: `w${e.id}`, kind: area, tags: keptTags(tags), polygons: polygonsOf(rings, []) };
    }
    if (tags.highway && tags.area !== 'yes') {
      return { id: `w${e.id}`, kind: 'road', tags: keptTags(tags), line };
    }
    if (tags.waterway && LINE_WATERWAYS.has(tags.waterway)) {
      return { id: `w${e.id}`, kind: 'waterway', tags: keptTags(tags), line };
    }
    return null;
  }
  // Multipolygon relation: rings from its member ways.
  const area = areaKind(tags);
  if (!area) return null;
  const ways = (e.members ?? []).filter((m) => m.type === 'way');
  const outers = joinRings(ways.filter((m) => m.role !== 'inner').map((m) => flat(m.geometry)));
  const inners = joinRings(ways.filter((m) => m.role === 'inner').map((m) => flat(m.geometry)));
  if (!outers.length) return null;
  return { id: `r${e.id}`, kind: area, tags: keptTags(tags), polygons: polygonsOf(outers, inners) };
}

/**
 * Turns an Overpass answer into the objects the world draws. Overpass answers
 * 200 with a `remark` when the query ran out of time or memory: that answer
 * is incomplete, so it is an error, not data (the app never shows half a town
 * as if it were all of it).
 */
export function parseOverpass(json: unknown): OverpassResult {
  if (
    !json ||
    typeof json !== 'object' ||
    !Array.isArray((json as { elements?: unknown }).elements)
  ) {
    return { ok: false, error: 'El servicio de OpenStreetMap no ha devuelto datos.' };
  }
  const { elements, remark } = json as { elements: RawElement[]; remark?: unknown };
  if (typeof remark === 'string' && /error/i.test(remark)) {
    return {
      ok: false,
      error:
        'El servicio de OpenStreetMap no ha podido completar la consulta (zona muy grande u ocupado).',
    };
  }
  const features: OsmFeature[] = [];
  const seen = new Set<string>();
  for (const e of elements) {
    const f = e && typeof e === 'object' ? fromElement(e) : null;
    if (f && !seen.has(f.id)) {
      seen.add(f.id);
      features.push(f);
    }
  }
  return { ok: true, features };
}
