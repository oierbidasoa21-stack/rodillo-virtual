/**
 * What the app keeps from OpenStreetMap (phase 11): only the objects the 3D
 * world draws, with the few tags it needs. Coordinates stay in lon/lat (the
 * world projects them with the route's local frame when drawing).
 */

/** A line or ring as [lon0, lat0, lon1, lat1, …], rounded to ~0.1 m. */
export type FlatLonLat = number[];

/** An area: one outer ring and its holes. Rings are closed (last point = first). */
export interface OsmPolygon {
  outer: FlatLonLat;
  holes: FlatLonLat[];
}

export type OsmKind = 'building' | 'wood' | 'water' | 'road' | 'waterway' | 'tree';

interface OsmBase {
  /** OSM type and id: `w123` (way), `r45` (relation), `n6` (node). */
  id: string;
  /** Only the tags listed in KEPT_TAGS. */
  tags: Record<string, string>;
}

export interface OsmAreaFeature extends OsmBase {
  kind: 'building' | 'wood' | 'water';
  polygons: OsmPolygon[];
}

export interface OsmLineFeature extends OsmBase {
  kind: 'road' | 'waterway';
  line: FlatLonLat;
}

export interface OsmPointFeature extends OsmBase {
  kind: 'tree';
  lon: number;
  lat: number;
}

export type OsmFeature = OsmAreaFeature | OsmLineFeature | OsmPointFeature;

/** Tags the world may need later: building heights, road size, what a wood or water is. */
export const KEPT_TAGS = [
  'building',
  'height',
  'min_height',
  'building:levels',
  'building:min_level',
  'roof:levels',
  'roof:shape',
  'highway',
  'width',
  'lanes',
  'surface',
  'tunnel',
  'bridge',
  'layer',
  'natural',
  'landuse',
  'leaf_type',
  'water',
  'waterway',
  'intermittent',
  // What a building is used for, when its `building` tag only says «yes» (T25): its
  // colour and façade then follow the same rules as the official buildings'.
  'building:use',
  'amenity',
  'shop',
  'office',
  'craft',
  'tourism',
  'leisure',
  'religion',
  'man_made',
] as const;

export type OsmCounts = Record<OsmKind, number>;

export function countOsm(features: readonly OsmFeature[]): OsmCounts {
  const counts: OsmCounts = { building: 0, wood: 0, water: 0, road: 0, waterway: 0, tree: 0 };
  for (const f of features) counts[f.kind]++;
  return counts;
}
