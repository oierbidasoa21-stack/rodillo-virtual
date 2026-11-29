/**
 * How tall a building is, from its OpenStreetMap tags. In order:
 * 1. `height` (and `min_height`), in metres, as mapped;
 * 2. `building:levels` (+ `roof:levels`) × 3 m per level;
 * 3. if neither is mapped, a typical height for its kind (house, barn,
 *    church…). The building exists; only its height is estimated, and the
 *    result says so (`source: 'type'`).
 */
export interface BuildingHeight {
  /** Top of the walls above the ground, in metres. */
  heightM: number;
  /** Bottom of the walls above the ground (raised parts, roofs on pillars). */
  minHeightM: number;
  source: 'height' | 'levels' | 'type';
}

export const LEVEL_M = 3;
const MIN_M = 2;
const MAX_M = 300;

/** Typical heights by kind, for buildings mapped without height or levels. */
const TYPICAL_M: Record<string, number> = {
  shed: 2.5,
  hut: 2.5,
  cabin: 3,
  garage: 3,
  garages: 3,
  carport: 3,
  kiosk: 3,
  toilets: 3,
  bungalow: 4,
  house: 6,
  detached: 6,
  semidetached_house: 6,
  terrace: 7,
  farm: 6,
  residential: 9,
  apartments: 12,
  farm_auxiliary: 6,
  barn: 7,
  stable: 5,
  cowshed: 5,
  greenhouse: 4,
  industrial: 8,
  warehouse: 8,
  hangar: 10,
  commercial: 9,
  retail: 6,
  office: 12,
  school: 9,
  hospital: 15,
  hotel: 12,
  chapel: 7,
  church: 14,
  cathedral: 25,
};
const DEFAULT_M = 6;

/** "12", "12 m", "12,5m" → 12 / 12.5; "40'" or "40 ft" → feet to metres; anything else → null. */
export function parseMetres(value: string | undefined): number | null {
  if (!value) return null;
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(m|ft|'|)\s*$/i.exec(value);
  if (!m) return null;
  const n = Number(m[1]!.replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  return /ft|'/i.test(m[2]!) ? n * 0.3048 : n;
}

function parseLevels(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

const clamp = (v: number) => Math.min(MAX_M, Math.max(MIN_M, v));

export function buildingHeight(tags: Record<string, string>): BuildingHeight {
  const minLevel = parseLevels(tags['building:min_level']);
  const minHeightM = Math.max(
    0,
    parseMetres(tags.min_height) ?? (minLevel !== null ? minLevel * LEVEL_M : 0),
  );
  const height = parseMetres(tags.height);
  if (height !== null && height > minHeightM) {
    return { heightM: Math.min(MAX_M, height), minHeightM, source: 'height' };
  }
  const levels = parseLevels(tags['building:levels']);
  if (levels !== null && levels > 0) {
    const roof = parseLevels(tags['roof:levels']) ?? 0;
    return { heightM: clamp((levels + roof) * LEVEL_M), minHeightM, source: 'levels' };
  }
  // A roof on pillars (petrol station, market): a thin slab up high.
  if (tags.building === 'roof') return { heightM: 4, minHeightM: 3.5, source: 'type' };
  const typical = TYPICAL_M[tags.building ?? ''] ?? DEFAULT_M;
  return { heightM: Math.max(typical, minHeightM + MIN_M), minHeightM, source: 'type' };
}
