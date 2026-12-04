import { type LonLatBox, type TileId } from '../geo/mercator';
import { corridorTiles, tileBox } from '../geo/ortho';
import { type BuildingSource, level3Sources } from '../geo/regions';
import { lonLatToUtm } from '../geo/utm';

/**
 * Official buildings along the road (phase 12, step 4): which services to ask, for
 * which boxes, and with which URL. The corridor is cut into zoom 15 tiles (about 0.8
 * km² at 43°), one request per tile and service: small enough for the slow GML
 * services (Gipuzkoa takes ~15 s for 0.5 km² of town), few enough for a long route.
 */
export const OFFICIAL_BUILDINGS = {
  z: 15,
  /** How far from the road: what the rider sees. Further on, OpenStreetMap's stay. */
  marginM: 300,
} as const;

export interface BuildingRequest {
  source: BuildingSource;
  tile: TileId;
}

/** One request per zoom 15 tile of the corridor and per service that covers it. */
export function buildingsPlan(points: readonly { lat: number; lon: number }[]): BuildingRequest[] {
  const out: BuildingRequest[] = [];
  for (const tile of corridorTiles(points, OFFICIAL_BUILDINGS.z, OFFICIAL_BUILDINGS.marginM)) {
    for (const source of level3Sources(tileBox(tile)).buildings) out.push({ source, tile });
  }
  return out;
}

/** The answer's format, for the reader to use. */
export const BUILDING_FORMAT: Record<BuildingSource, 'gml' | 'geojson'> = {
  catastro: 'gml',
  gipuzkoa: 'gml',
  navarra: 'geojson',
  araba: 'geojson',
  bizkaia: 'geojson',
  bdtopo: 'geojson',
};

/**
 * Buildings per page, where the service pages its answers: a full page means there may
 * be more, asked with the next page. The Catastro has no paging (a tile of town is far
 * under its limits).
 */
export const BUILDING_PAGE: Record<BuildingSource, number | null> = {
  catastro: null,
  gipuzkoa: 10_000,
  navarra: 5_000,
  araba: 5_000,
  bizkaia: 1_000,
  bdtopo: 5_000,
};

/** The EPSG:25830 box that holds a lon/lat box (its four corners, projected). */
export function utmBox(b: LonLatBox): { minX: number; minY: number; maxX: number; maxY: number } {
  const corners = [
    lonLatToUtm(b.west, b.south),
    lonLatToUtm(b.west, b.north),
    lonLatToUtm(b.east, b.south),
    lonLatToUtm(b.east, b.north),
  ];
  const r = (v: number) => Math.round(v * 10) / 10;
  return {
    minX: r(Math.min(...corners.map((c) => c.x))),
    minY: r(Math.min(...corners.map((c) => c.y))),
    maxX: r(Math.max(...corners.map((c) => c.x))),
    maxY: r(Math.max(...corners.map((c) => c.y))),
  };
}

const deg = (v: number) => v.toFixed(6);

/**
 * The URL of one page of a request. Checked on 2026-12-04, all with
 * `Access-Control-Allow-Origin`; their origins are in the CSP's connect-src.
 */
export function buildingUrl(req: BuildingRequest, page = 0): string {
  const b = tileBox(req.tile);
  const u = utmBox(b);
  const utm = `${u.minX},${u.minY},${u.maxX},${u.maxY}`;
  const size = BUILDING_PAGE[req.source] ?? 0;
  switch (req.source) {
    // State Catastro (DGC): GML only, building parts with their floors. Not in Navarra
    // nor the Basque Country.
    case 'catastro':
      return `https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&version=2.0.0&request=GetFeature&typenames=bu:BuildingPart&srsname=EPSG::25830&bbox=${utm}`;
    // Navarra (IDENA): GeoServer, GeoJSON in EPSG:25830.
    case 'navarra':
      return `https://inspire.navarra.es/services/BU/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=BU:Building&outputFormat=application/json&srsName=EPSG:25830&count=${size}&startIndex=${page * size}&bbox=${utm},urn:ogc:def:crs:EPSG::25830`;
    // Gipuzkoa (b5m): GML only. Without the CRS in the box it ignores the box.
    case 'gipuzkoa':
      return `https://b5m.gipuzkoa.eus/inspire/wfs/gipuzkoa_wfs_bu?service=WFS&version=2.0.0&request=GetFeature&typeNames=bu-ext2d:Building&srsName=EPSG:25830&count=${size}&startIndex=${page * size}&bbox=${utm},urn:ogc:def:crs:EPSG::25830`;
    // Araba: GeoServer; GeoJSON works although its capabilities list only GML.
    case 'araba':
      return `https://geo.araba.eus/geoserver/INSPIRE_BU/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=INSPIRE_BU:BU.Building&outputFormat=application/json&srsName=EPSG:25830&count=${size}&startIndex=${page * size}&bbox=${utm},urn:ogc:def:crs:EPSG::25830`;
    // Bizkaia: ArcGIS REST, GeoJSON in lon/lat, 1 000 per page.
    case 'bizkaia':
      return `https://geo.bizkaia.eus/arcgisserverinspire/rest/services/Catastro/Buildings/MapServer/2/query?where=1%3D1&geometry=${deg(b.west)},${deg(b.south)},${deg(b.east)},${deg(b.north)}&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=numberOfFloorsAboveGround,hag_value1,currentUse_code1,id_localId&outSR=4326&f=geojson&resultOffset=${page * size}&resultRecordCount=${size}`;
    // BD TOPO (Géoplateforme): GeoJSON; the box in CRS:84 (longitude first).
    case 'bdtopo':
      return `https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&OUTPUTFORMAT=application/json&COUNT=${size}&STARTINDEX=${page * size}&BBOX=${deg(b.west)},${deg(b.south)},${deg(b.east)},${deg(b.north)},CRS:84`;
  }
}

/** Origins of the building services, for the CSP. */
export const BUILDING_ORIGINS = [
  'https://ovc.catastro.meh.es',
  'https://inspire.navarra.es',
  'https://b5m.gipuzkoa.eus',
  'https://geo.araba.eus',
  'https://geo.bizkaia.eus',
  'https://data.geopf.fr',
] as const;

/**
 * Credit for each service, as its licence asks: the Catastro only for its own use, not
 * redistributed (the data stays in the user's browser); the others CC BY 4.0 (Bizkaia's
 * dataset says CC BY 3.0) or Licence Ouverte 2.0.
 */
export const BUILDING_ATTRIBUTION: Record<BuildingSource, string> = {
  catastro: 'Edificios: Dirección General del Catastro',
  navarra: 'Edificios: fuente de los datos SITNA – Gobierno de Navarra',
  gipuzkoa: 'Edificios: b5m Gipuzkoa (CC BY 4.0)',
  araba: 'Edificios: Diputación Foral de Álava (CC BY 4.0)',
  bizkaia: 'Edificios: Diputación Foral de Bizkaia (CC BY)',
  bdtopo: 'Bâtiments BD TOPO © IGN (Géoplateforme), Licence Ouverte Etalab 2.0',
};

/**
 * Whether an answer page was full, so the next one must be asked: BD TOPO and the
 * GeoServers by the number of features, Bizkaia by its own flag.
 */
export function pageIsFull(source: BuildingSource, json: unknown, features: number): boolean {
  if (source === 'bizkaia') {
    return !!(
      json &&
      typeof json === 'object' &&
      (json as { exceededTransferLimit?: boolean }).exceededTransferLimit
    );
  }
  const size = BUILDING_PAGE[source];
  return size !== null && features >= size;
}
