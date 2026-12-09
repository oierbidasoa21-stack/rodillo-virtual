import { utmToLonLat } from '../geo/utm';
import type { BuildingSource } from '../geo/regions';
import { round6 } from '../osm/geometry';
import type { FlatLonLat, OsmAreaFeature, OsmPolygon } from '../osm/types';

/**
 * Readers of the official building services (phase 12, step 4). Each answer becomes the
 * same `OsmAreaFeature` the phase 11 buildings use, so the world draws them the same
 * way: the footprint, `height` where the service measures it, `building:levels` from
 * its floors, and `building` from its use. The id carries the service, so two services
 * (or two requests of the same one) never mix their buildings up. Nothing is guessed:
 * a building with no footprint is left out, one with no height or floors keeps them
 * unmapped (the world then uses a typical height and says it is approximate).
 */

/** What the buildings are used for, the same for every service. */
export type BuildingUse =
  | 'residential'
  | 'agricultural'
  | 'industrial'
  | 'commercial'
  | 'office'
  | 'public'
  | 'religious'
  | 'sports'
  | 'ancillary';

/** The OpenStreetMap `building` value for each use (phase 11 knows their typical heights). */
const BUILDING_TAG: Record<BuildingUse, string> = {
  residential: 'residential',
  agricultural: 'farm_auxiliary',
  industrial: 'industrial',
  commercial: 'commercial',
  office: 'office',
  public: 'public',
  religious: 'religious',
  sports: 'sports_hall',
  ancillary: 'shed',
};

/**
 * A use from the INSPIRE code list (`CurrentUseValue`: the foral cadastres and Navarra),
 * from Bizkaia's numeric codes (`1`, `4_3`…) or from the BD TOPO's `usage_1` (French).
 */
export function normaliseUse(value: string | null | undefined): BuildingUse | null {
  const v = (value ?? '').trim();
  if (!v) return null;
  const inspire: Record<string, BuildingUse> = {
    residential: 'residential',
    individualResidence: 'residential',
    collectiveResidence: 'residential',
    twoDwellings: 'residential',
    moreThanTwoDwellings: 'residential',
    residenceForCommunities: 'residential',
    agriculture: 'agricultural',
    industrial: 'industrial',
    commerceAndServices: 'commercial',
    trade: 'commercial',
    office: 'office',
    publicServices: 'public',
    ancillary: 'ancillary',
  };
  const code = v.split('/').pop() ?? v;
  if (inspire[code]) return inspire[code];
  // Bizkaia: INSPIRE's numeric codes, 1 residential … 4_3 public services.
  const numeric: Record<string, BuildingUse> = {
    '1': 'residential',
    '2': 'agricultural',
    '3': 'industrial',
    '4': 'commercial',
    '4_1': 'office',
    '4_2': 'commercial',
    '4_3': 'public',
  };
  if (numeric[code]) return numeric[code];
  const french: Record<string, BuildingUse> = {
    Résidentiel: 'residential',
    Agricole: 'agricultural',
    Industriel: 'industrial',
    'Commercial et services': 'commercial',
    Religieux: 'religious',
    Sportif: 'sports',
    Annexe: 'ancillary',
  };
  return french[v] ?? null;
}

interface Attributes {
  heightM: number | null;
  floors: number | null;
  use: BuildingUse | null;
}

/**
 * Uses whose single storey is far taller than 3 m: a factory or a barn of one floor is
 * typically 6–8 m high. Without a measured height, their floors are not mapped, so the
 * world uses the typical height of the kind and marks it approximate.
 */
const TALL_STOREY: ReadonlySet<BuildingUse> = new Set(['industrial', 'agricultural']);

function tags(a: Attributes): Record<string, string> {
  const t: Record<string, string> = { building: a.use ? BUILDING_TAG[a.use] : 'yes' };
  const measured = a.heightM !== null && a.heightM > 0;
  if (measured) t.height = String(Math.round(a.heightM! * 10) / 10);
  const tallStorey = !measured && a.use !== null && TALL_STOREY.has(a.use) && (a.floors ?? 0) <= 1;
  if (a.floors !== null && a.floors > 0 && !tallStorey) t['building:levels'] = String(a.floors);
  return t;
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v.trim()) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

/** A ring of EPSG:25830 (x, y) or lon/lat pairs as a closed lon/lat ring, rounded. */
function ring(coords: readonly (readonly number[])[], utm: boolean): FlatLonLat {
  const out: FlatLonLat = [];
  for (const c of coords) {
    const [a, b] = c;
    if (a === undefined || b === undefined) continue;
    const p = utm ? utmToLonLat(a, b) : { lon: a, lat: b };
    out.push(round6(p.lon), round6(p.lat));
  }
  const n = out.length;
  if (n >= 4 && (out[0] !== out[n - 2] || out[1] !== out[n - 1])) out.push(out[0]!, out[1]!);
  return out;
}

const valid = (p: OsmPolygon) => p.outer.length >= 8;

// ---------------------------------------------------------------------------- GeoJSON

interface GeoJsonFeature {
  id?: string | number;
  geometry?: { type?: string; coordinates?: unknown } | null;
  properties?: Record<string, unknown> | null;
}

/**
 * Reads a property that may be a number, a string, `{ value }` or INSPIRE's nesting
 * (`{ HeightAboveGround: { value: { value: 9 } } }`, as Navarra and Araba answer).
 */
function valueOf(v: unknown, depth = 0): number | null {
  if (!v || typeof v !== 'object') return num(v);
  if (depth > 3) return null;
  const o = v as Record<string, unknown>;
  return valueOf(o.value ?? o.HeightAboveGround, depth + 1);
}

/** A use code from a string or an INSPIRE link (`{ '@href': '…/industrial', '@title' }`). */
function useCode(v: unknown): string {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return String(o['@href'] ?? o['@title'] ?? '');
  }
  return '';
}

/** Reads a use that may be a string, `{ currentUse }` or a list of them (with percentages). */
function buildingUseOf(v: unknown): BuildingUse | null {
  if (typeof v === 'string') return normaliseUse(v);
  const list = Array.isArray(v) ? v : v ? [v] : [];
  let best: { use: BuildingUse; pct: number } | null = null;
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    // INSPIRE wraps each one: { CurrentUse: { currentUse: { '@href' }, percentage } }.
    const outer = item as Record<string, unknown>;
    const o = (
      outer.CurrentUse && typeof outer.CurrentUse === 'object' ? outer.CurrentUse : outer
    ) as Record<string, unknown>;
    const use = normaliseUse(useCode(o.currentUse ?? o.code ?? o.value));
    const pct = num(o.percentage) ?? 0;
    if (use && (!best || pct > best.pct)) best = { use, pct };
  }
  return best?.use ?? null;
}

/** INSPIRE's condition of construction: a code or `{ '@href' }`, maybe wrapped. */
function conditionOf(v: unknown): unknown {
  if (v && typeof v === 'object' && 'ConditionOfConstruction' in v) {
    return (v as { ConditionOfConstruction: unknown }).ConditionOfConstruction;
  }
  return v;
}

/** How each GeoJSON service names height, floors and use. */
const GEOJSON_FIELDS: Partial<
  Record<BuildingSource, (p: Record<string, unknown>) => Attributes | null>
> = {
  // Navarra's height is always its floors × 3 m (all 837 buildings of Bera, checked on
  // 2026-12-09), not a measurement: only the floors count. Ruins and demolished ones out.
  navarra: (p) =>
    /ruin|demolished|projected/.test(useCode(conditionOf(p.conditionOfConstruction)))
      ? null
      : {
          heightM: null,
          floors: num(p.numberOfFloorsAboveGround),
          use: buildingUseOf(p.currentUse),
        },
  araba: (p) => ({
    heightM: valueOf(p.heightAboveGround),
    floors: num(p.numberOfFloorsAboveGround),
    use: buildingUseOf(p.currentUse),
  }),
  bizkaia: (p) => ({
    heightM: num(p.hag_value1),
    floors: num(p.numberOfFloorsAboveGround),
    use: normaliseUse(String(p.currentUse_code1 ?? '')),
  }),
  // Only buildings in use: the BD TOPO also lists planned and ruined ones.
  bdtopo: (p) =>
    p.etat_de_l_objet && p.etat_de_l_objet !== 'En service'
      ? null
      : {
          heightM: num(p.hauteur),
          floors: num(p.nombre_d_etages),
          use: normaliseUse(String(p.usage_1 ?? '')),
        },
};

/**
 * Buildings from a GeoJSON answer (Navarra, Araba, Bizkaia, BD TOPO). Coordinates in
 * EPSG:25830 when the answer says so (Navarra, Araba), else longitude and latitude.
 */
export function parseGeoJsonBuildings(json: unknown, source: BuildingSource): OsmAreaFeature[] {
  const fields = GEOJSON_FIELDS[source];
  if (!fields || !json || typeof json !== 'object') return [];
  const fc = json as { features?: GeoJsonFeature[]; crs?: { properties?: { name?: string } } };
  const utm = /25830/.test(fc.crs?.properties?.name ?? '');
  const out: OsmAreaFeature[] = [];
  for (const [k, f] of (fc.features ?? []).entries()) {
    const attrs = fields(f.properties ?? {});
    if (!attrs) continue;
    const g = f.geometry;
    const polys =
      g?.type === 'Polygon'
        ? [g.coordinates as number[][][]]
        : g?.type === 'MultiPolygon'
          ? (g.coordinates as number[][][][])
          : [];
    const polygons = polys
      .map(([outer, ...holes]) => ({
        outer: ring(outer ?? [], utm),
        holes: holes.map((h) => ring(h, utm)).filter((h) => h.length >= 8),
      }))
      .filter(valid);
    if (!polygons.length) continue;
    const props = f.properties ?? {};
    const id = f.id ?? props.inspireId ?? props.id_localId ?? props.cleabs ?? k;
    out.push({ id: `${source}:${String(id)}`, kind: 'building', tags: tags(attrs), polygons });
  }
  return out;
}

// -------------------------------------------------------------------------------- GML

/** The members of a WFS answer in GML: `wfs:member` (WFS 2) or `gml:featureMember`. */
const MEMBER =
  /<(?:wfs:member|gml:featureMember)\b[^>]*>([\s\S]*?)<\/(?:wfs:member|gml:featureMember)>/g;
const POSLIST = /<gml:(exterior|interior)>[\s\S]*?<gml:posList[^>]*>([^<]*)<\/gml:posList>/g;

function pairs(text: string): number[][] {
  const v = text.trim().split(/\s+/).map(Number);
  const out: number[][] = [];
  for (let i = 0; i + 1 < v.length; i += 2) out.push([v[i] ?? NaN, v[i + 1] ?? NaN]);
  return out.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
}

/**
 * Buildings from a GML answer: the state Catastro (`bu-ext2d:BuildingPart`, one per part
 * with its own floors, so a block with a tower keeps it) and Gipuzkoa
 * (`bu-ext2d:Building`). Footprints in EPSG:25830. A Catastro part with no floors above
 * ground (a courtyard, a basement) is left out: nothing stands there.
 */
export function parseGmlBuildings(gml: string, source: BuildingSource): OsmAreaFeature[] {
  const out: OsmAreaFeature[] = [];
  for (const m of gml.matchAll(MEMBER)) {
    const body = m[1] ?? '';
    const id = /gml:id="([^"]+)"/.exec(body)?.[1];
    const floors = num(/numberOfFloorsAboveGround[^>]*>\s*([\d.]+)\s*</.exec(body)?.[1]);
    if (source === 'catastro' && floors === 0) continue;
    const heightM = num(
      /<bu-base:HeightAboveGround>[\s\S]*?<bu-base:value[^>]*>\s*([\d.]+)\s*</.exec(body)?.[1],
    );
    let use: BuildingUse | null = null;
    let best = -1;
    // Each use comes in its own block, maybe with its share of the floor area.
    for (const u of body.matchAll(/<bu-base:CurrentUse>([\s\S]*?)<\/bu-base:CurrentUse>/g)) {
      const block = u[1] ?? '';
      const pct = num(/<bu-base:percentage>\s*(\d+)/.exec(block)?.[1]) ?? 0;
      const v = normaliseUse(/CurrentUseValue\/(\w+)"/.exec(block)?.[1]);
      if (v && pct > best) {
        use = v;
        best = pct;
      }
    }
    const polygons: OsmPolygon[] = [];
    for (const p of body.matchAll(POSLIST)) {
      const r = ring(pairs(p[2] ?? ''), true);
      if (p[1] === 'exterior') polygons.push({ outer: r, holes: [] });
      else if (r.length >= 8) polygons.at(-1)?.holes.push(r);
    }
    const kept = polygons.filter(valid);
    if (!id || !kept.length) continue;
    out.push({
      id: `${source}:${id}`,
      kind: 'building',
      tags: tags({ heightM, floors, use }),
      polygons: kept,
    });
  }
  return out;
}
