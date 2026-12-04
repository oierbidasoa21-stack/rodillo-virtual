import { REGION_RINGS } from './regionData';

/**
 * Which level 3 landscape services (phase 12) are worth asking for an area. The
 * outlines are coarse and generous (see `tools/build-regions.py`): countries about
 * 5 km out, because Natural Earth's border can be a couple of kilometres off (it puts
 * Irún in France); foral territories 2 km out; the state Catastro's area 3 km out. Near any
 * limit both sides' services are asked, and where each one really has data is then
 * decided by the data (no-data pixels, empty answers), not by these outlines.
 */
/** `catastro`: Spain without the foral territories, where the state Catastro has data. */
export type RegionId = 'es' | 'fr' | 'catastro' | 'navarra' | 'gipuzkoa' | 'bizkaia' | 'araba';

export const REGION_IDS: readonly RegionId[] = [
  'es',
  'fr',
  'catastro',
  'navarra',
  'gipuzkoa',
  'bizkaia',
  'araba',
];

type Ring = readonly (readonly [number, number])[];

/** Even–odd test of a point against a ring of [lon, lat]. */
export function inRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (!a || !b) continue;
    const [xi, yi] = a;
    const [xj, yj] = b;
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Regions whose (buffered) outline contains a point. */
export function regionsAt(
  lon: number,
  lat: number,
  rings: Record<string, readonly Ring[]> = REGION_RINGS,
): RegionId[] {
  return REGION_IDS.filter((id) => (rings[id] ?? []).some((r) => inRing(lon, lat, r)));
}

export interface LonLatBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

/**
 * Regions that a box touches, found on a 5 × 5 grid of points (corners included).
 * Boxes here are tiles or route chunks of about a kilometre, and the outlines are
 * buffered 2–5 km, so the grid cannot miss a region the box really reaches.
 */
export function regionsInBox(
  box: LonLatBox,
  rings: Record<string, readonly Ring[]> = REGION_RINGS,
): Set<RegionId> {
  const regions = new Set<RegionId>();
  for (let i = 0; i <= 4; i++) {
    for (let j = 0; j <= 4; j++) {
      const lon = box.west + ((box.east - box.west) * i) / 4;
      const lat = box.south + ((box.north - box.south) * j) / 4;
      for (const r of regionsAt(lon, lat, rings)) regions.add(r);
    }
  }
  return regions;
}

export type OrthoSource = 'pnoa' | 'geoplateforme';
export type ElevationSource = 'ign-es' | 'ign-fr';
/**
 * Official building services: the state Catastro, the foral cadastres of Navarra,
 * Gipuzkoa, Bizkaia and Araba, and the BD TOPO in France. Where none covers an area, the
 * phase 11 OpenStreetMap buildings stay.
 */
export type BuildingSource = 'catastro' | 'navarra' | 'gipuzkoa' | 'bizkaia' | 'araba' | 'bdtopo';

export interface Level3Sources {
  ortho: OrthoSource[];
  elevation: ElevationSource[];
  buildings: BuildingSource[];
}

/**
 * The services to ask for a box. Empty lists: no level 3 there (outside Spain and
 * France), the landscape stays as levels 1 and 2.
 */
export function level3Sources(
  box: LonLatBox,
  rings: Record<string, readonly Ring[]> = REGION_RINGS,
): Level3Sources {
  const regions = regionsInBox(box, rings);
  const out: Level3Sources = { ortho: [], elevation: [], buildings: [] };
  if (regions.has('es')) {
    out.ortho.push('pnoa');
    out.elevation.push('ign-es');
    // The state Catastro has no data in Navarra or the Basque Country (foral cadastres).
    if (regions.has('catastro')) out.buildings.push('catastro');
    if (regions.has('navarra')) out.buildings.push('navarra');
    if (regions.has('gipuzkoa')) out.buildings.push('gipuzkoa');
    // Bizkaia and Araba: checked in phase 12 step 4 (ArcGIS REST and GeoServer).
    if (regions.has('bizkaia')) out.buildings.push('bizkaia');
    if (regions.has('araba')) out.buildings.push('araba');
  }
  if (regions.has('fr')) {
    out.ortho.push('geoplateforme');
    out.elevation.push('ign-fr');
    out.buildings.push('bdtopo');
  }
  return out;
}
