/**
 * How a building looks by what it is used for (phase 12, step 5): its walls' and roof's
 * colour and the pattern of its façade. Only the look is chosen here; footprint, height
 * and floors are data. The use comes from the `building` tag: the official services'
 * uses (see `domain/buildings/parse`) and OpenStreetMap's own values.
 */

/** Façade patterns, each drawn as a texture: windows by floor, metal panels, or plain. */
export type FacadePattern = 'windows' | 'panels' | 'plain';

export type BuildingClass =
  | 'residential'
  | 'commercial'
  | 'industrial'
  | 'agricultural'
  | 'public'
  | 'religious'
  | 'sports'
  | 'ancillary'
  | 'other';

const CLASS_OF: Record<string, BuildingClass> = {
  residential: 'residential',
  house: 'residential',
  detached: 'residential',
  semidetached_house: 'residential',
  terrace: 'residential',
  apartments: 'residential',
  bungalow: 'residential',
  dormitory: 'residential',
  farm: 'residential',
  commercial: 'commercial',
  office: 'commercial',
  retail: 'commercial',
  supermarket: 'commercial',
  hotel: 'commercial',
  kiosk: 'commercial',
  industrial: 'industrial',
  warehouse: 'industrial',
  factory: 'industrial',
  manufacture: 'industrial',
  hangar: 'industrial',
  farm_auxiliary: 'agricultural',
  barn: 'agricultural',
  stable: 'agricultural',
  cowshed: 'agricultural',
  greenhouse: 'agricultural',
  public: 'public',
  civic: 'public',
  government: 'public',
  school: 'public',
  university: 'public',
  college: 'public',
  hospital: 'public',
  train_station: 'public',
  religious: 'religious',
  church: 'religious',
  chapel: 'religious',
  cathedral: 'religious',
  sports_hall: 'sports',
  sports_centre: 'sports',
  stadium: 'sports',
  grandstand: 'sports',
  shed: 'ancillary',
  hut: 'ancillary',
  cabin: 'ancillary',
  garage: 'ancillary',
  garages: 'ancillary',
  carport: 'ancillary',
};

/** What other OpenStreetMap tags say of a building's use (T25), when `building` does not. */
const AMENITY_CLASS: Record<string, BuildingClass> = {
  school: 'public',
  kindergarten: 'public',
  college: 'public',
  university: 'public',
  hospital: 'public',
  clinic: 'public',
  doctors: 'public',
  townhall: 'public',
  library: 'public',
  police: 'public',
  fire_station: 'public',
  community_centre: 'public',
  courthouse: 'public',
  post_office: 'public',
  social_facility: 'public',
  place_of_worship: 'religious',
  monastery: 'religious',
  restaurant: 'commercial',
  cafe: 'commercial',
  bar: 'commercial',
  pub: 'commercial',
  fast_food: 'commercial',
  bank: 'commercial',
  pharmacy: 'commercial',
  fuel: 'commercial',
  marketplace: 'commercial',
  cinema: 'commercial',
  theatre: 'public',
  parking: 'ancillary',
  shelter: 'ancillary',
  toilets: 'ancillary',
};
const TOURISM_CLASS: Record<string, BuildingClass> = {
  hotel: 'commercial',
  motel: 'commercial',
  hostel: 'commercial',
  guest_house: 'commercial',
  apartment: 'residential',
  chalet: 'residential',
  museum: 'public',
};
const LEISURE_CLASS: Record<string, BuildingClass> = {
  sports_centre: 'sports',
  sports_hall: 'sports',
  stadium: 'sports',
  fitness_centre: 'sports',
  swimming_pool: 'sports',
};
const MAN_MADE_CLASS: Record<string, BuildingClass> = {
  works: 'industrial',
  storage_tank: 'industrial',
  silo: 'agricultural',
  wastewater_plant: 'industrial',
  water_works: 'industrial',
};

/**
 * A building's class: from its `building` tag, the official services' use or OSM's own
 * value. When that only says «yes» (most of OpenStreetMap), from what else it has
 * (T25): `building:use`, `amenity`, `shop`, `office`, `craft`, `tourism`, `leisure`,
 * `religion` and `man_made`. Nothing to go by: 'other'.
 */
export function buildingClass(tags: Readonly<Record<string, string>>): BuildingClass {
  const own = CLASS_OF[tags.building ?? ''];
  if (own) return own;
  const use = CLASS_OF[tags['building:use'] ?? ''];
  if (use) return use;
  const amenity = AMENITY_CLASS[tags.amenity ?? ''];
  if (amenity) return amenity;
  if (tags.religion) return 'religious';
  if (tags.shop || tags.office) return 'commercial';
  if (tags.craft) return 'industrial';
  return (
    TOURISM_CLASS[tags.tourism ?? ''] ??
    LEISURE_CLASS[tags.leisure ?? ''] ??
    MAN_MADE_CLASS[tags.man_made ?? ''] ??
    'other'
  );
}

type Rgb = readonly [number, number, number];

interface ClassStyle {
  pattern: FacadePattern;
  /** Wall colours to pick from (each building gets one, by its id). */
  walls: readonly Rgb[];
  roof: Rgb;
}

/**
 * Colours of the Basque Country and the south-west of France, where the project rides:
 * white and cream walls, terracotta roofs, grey industrial sheds.
 */
const STYLES: Record<BuildingClass, ClassStyle> = {
  residential: {
    pattern: 'windows',
    walls: [
      [0.93, 0.91, 0.86],
      [0.9, 0.85, 0.74],
      [0.86, 0.8, 0.7],
      [0.82, 0.74, 0.64],
      [0.95, 0.94, 0.92],
    ],
    roof: [0.62, 0.34, 0.25],
  },
  commercial: {
    pattern: 'windows',
    walls: [
      [0.82, 0.84, 0.86],
      [0.74, 0.77, 0.8],
      [0.88, 0.86, 0.82],
    ],
    roof: [0.5, 0.5, 0.5],
  },
  industrial: {
    pattern: 'panels',
    walls: [
      [0.7, 0.73, 0.76],
      [0.78, 0.76, 0.7],
      [0.6, 0.66, 0.7],
    ],
    roof: [0.66, 0.67, 0.68],
  },
  agricultural: {
    pattern: 'plain',
    walls: [
      [0.76, 0.7, 0.6],
      [0.68, 0.6, 0.5],
    ],
    roof: [0.55, 0.32, 0.24],
  },
  public: {
    pattern: 'windows',
    walls: [
      [0.86, 0.82, 0.74],
      [0.8, 0.78, 0.74],
    ],
    roof: [0.48, 0.47, 0.46],
  },
  religious: {
    pattern: 'plain',
    walls: [
      [0.74, 0.7, 0.62],
      [0.7, 0.68, 0.64],
    ],
    roof: [0.4, 0.4, 0.42],
  },
  sports: {
    pattern: 'panels',
    walls: [
      [0.84, 0.85, 0.86],
      [0.74, 0.76, 0.78],
    ],
    roof: [0.62, 0.63, 0.64],
  },
  ancillary: {
    pattern: 'plain',
    walls: [
      [0.62, 0.56, 0.48],
      [0.7, 0.68, 0.64],
    ],
    roof: [0.45, 0.42, 0.4],
  },
  other: {
    pattern: 'windows',
    walls: [
      [0.84, 0.8, 0.74],
      [0.8, 0.78, 0.74],
    ],
    roof: [0.5, 0.42, 0.38],
  },
};

export interface BuildingStyle {
  cls: BuildingClass;
  pattern: FacadePattern;
  wall: Rgb;
  roof: Rgb;
}

/**
 * The look of one building: its class's pattern and one of its wall colours, chosen by
 * `pick` (0–1, from the building's id, so it never changes), slightly varied.
 */
export function buildingStyle(tags: Readonly<Record<string, string>>, pick: number): BuildingStyle {
  const cls = buildingClass(tags);
  const s = STYLES[cls];
  const wall =
    s.walls[Math.min(s.walls.length - 1, Math.floor(pick * s.walls.length))] ?? s.walls[0]!;
  const shade = 0.96 + ((pick * 997) % 1) * 0.08;
  const vary = (c: Rgb): Rgb => [
    Math.min(1, c[0] * shade),
    Math.min(1, c[1] * shade),
    Math.min(1, c[2] * shade),
  ];
  return { cls, pattern: s.pattern, wall: vary(wall), roof: vary(s.roof) };
}

/** Metres a floor takes by default (the same as for heights from floors). */
export const FLOOR_M = 3;
/** Width of one window bay on a façade. */
export const BAY_M = 3.5;

/**
 * Height of a floor on a building's façade: its height over its floors where both are
 * data (so the windows match its floors), else 3 m.
 */
export function floorHeightM(tags: Readonly<Record<string, string>>, heightM: number): number {
  const levels = Number(tags['building:levels']);
  if (Number.isFinite(levels) && levels >= 1 && heightM > 0) {
    const h = heightM / levels;
    if (h >= 2.4 && h <= 6) return h;
  }
  return FLOOR_M;
}
