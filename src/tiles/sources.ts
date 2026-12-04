import type { LandscapeTile, TileLayer } from '../domain/geo/landscape';
import type { TileId } from '../domain/geo/mercator';
import { wcsBox } from '../domain/geo/fineRelief';
import type { ElevationSource, OrthoSource } from '../domain/geo/regions';

/**
 * Level 3 orthophoto services (phase 12), checked on 2026-12-04: both answer with
 * `Access-Control-Allow-Origin: *`, and both use Web Mercator tiles like level 1.
 * Their origins are in the CSP's connect-src (docker/security-headers.conf).
 */
export const ORTHO_SOURCES: Record<OrthoSource, { url: (t: TileId) => string }> = {
  // PNOA, IGN (Spain): WMTS, GoogleMapsCompatible. Outside Spain it returns a blurry
  // low-resolution image, never white: the French photo decides the border.
  pnoa: {
    url: ({ z, x, y }) =>
      `https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&Format=image/jpeg&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&TileMatrix=${z}&TileRow=${y}&TileCol=${x}`,
  },
  // BD ORTHO, IGN (France), Géoplateforme: WMTS, Pseudo-Mercator (PM). Pure white
  // outside France. WMTS has no rate limit (Géoplateforme terms).
  geoplateforme: {
    url: ({ z, x, y }) =>
      `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}&FORMAT=image/jpeg`,
  },
};

/**
 * Level 3 fine relief services (phase 12), checked on 2026-12-04, both with
 * `Access-Control-Allow-Origin: *`. The Spanish one is asked by a box (the Web Mercator
 * tile at zoom 15 plus two pixels round it); the French one by its own geographic tiles
 * (level 14 of WGS84G_6_14: x is the column, y the row). Their origins are in the CSP's
 * connect-src.
 */
export const RELIEF_SOURCES: Record<ElevationSource, { url: (t: TileId) => string }> = {
  // MDT 5 m, IGN (Spain): WCS 2.0.1, uncompressed GeoTIFF of whole metres. No data
  // (the sea, or outside its coverage) comes as wide areas at 0 m.
  'ign-es': {
    url: (t) => {
      const b = wcsBox(t);
      const f = (d: number) => d.toFixed(6);
      return `https://servicios.idee.es/wcs-inspire/mdt?service=WCS&request=GetCoverage&version=2.0.1&CoverageId=Elevacion4258_5&SUBSET=Lat(${f(b.south)},${f(b.north)})&SUBSET=Long(${f(b.west)},${f(b.east)})&FORMAT=GEOTIFFINT16`;
    },
  },
  // RGE ALTI, IGN (France), Géoplateforme: WMTS of float32 BIL, 1–5 m. Over Spain it
  // is only a smooth fill: the Spanish model decides there.
  'ign-fr': {
    url: ({ x, y }) =>
      `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES&STYLE=normal&TILEMATRIXSET=WGS84G_6_14&TILEMATRIX=14&TILEROW=${y}&TILECOL=${x}&FORMAT=image/x-bil;bits=32`,
  },
};

/**
 * Where each layer comes from. Only these two origins are allowed by the CSP
 * (connect-src in docker/security-headers.conf): changing a host here means
 * changing the policy too.
 */
export const TILE_SOURCES: Record<TileLayer, { url: (t: LandscapeTile['tile']) => string }> = {
  // AWS Terrain Tiles (Terrarium). The bucket name in the host keeps the CSP
  // from allowing the rest of S3.
  terrain: {
    url: ({ z, x, y }) =>
      `https://elevation-tiles-prod.s3.amazonaws.com/terrarium/${z}/${x}/${y}.png`,
  },
  // Sentinel-2 cloudless 2024 by EOX (CC BY-NC-SA 4.0: personal, non-commercial use).
  // WMTS order is row (y) before column (x).
  imagery: {
    url: ({ z, x, y }) =>
      `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/${z}/${y}/${x}.jpg`,
  },
  // Level 3 orthophoto and fine relief (phase 12).
  ...ORTHO_SOURCES,
  ...RELIEF_SOURCES,
};

export const tileUrl = (t: LandscapeTile) => TILE_SOURCES[t.layer].url(t.tile);

/** Credit lines the 3D view and the manual must show while real landscape is on. */
export const TILE_ATTRIBUTION = [
  'Imagen: Sentinel-2 cloudless 2024 de EOX IT Services GmbH (s2maps.eu), con datos modificados de Copernicus Sentinel (2024). Licencia CC BY-NC-SA 4.0: uso no comercial.',
  'Relieve: AWS Terrain Tiles (Mapzen), con datos de SRTM, NED, ETOPO1 y otras fuentes públicas.',
];

/** One line for the 3D view while real landscape is shown (the full lines are in the manual). */
export const TILE_ATTRIBUTION_SHORT =
  'Relieve: AWS Terrain Tiles · Imagen: Sentinel-2 cloudless 2024 de EOX (s2maps.eu), datos de Copernicus Sentinel · CC BY-NC-SA 4.0, uso no comercial';

/**
 * Street map for picking points (T14): EOX's OpenStreetMap layer, on the same
 * origin as the satellite photo, so the CSP needs nothing new. EOX allows it in
 * applications with a link back to EOX::Maps and this credit.
 */
export const MAP_TILE_URL = ({ z, x, y }: { z: number; x: number; y: number }) =>
  `https://tiles.maps.eox.at/wmts/1.0.0/osm_3857/default/g/${z}/${y}/${x}.jpg`;
export const MAP_ATTRIBUTION = {
  data: {
    text: 'Datos © colaboradores de OpenStreetMap y otros',
    href: 'https://www.openstreetmap.org/copyright',
  },
  rendering: { text: 'estilo © EOX::Maps', href: 'https://maps.eox.at/' },
};

/**
 * Credit for each orthophoto service, as each licence asks (phase 12):
 * IGN Spain wants exactly «© Instituto Geográfico Nacional de España»; the
 * Géoplateforme's Licence Ouverte 2.0 wants the source and the date of the data's
 * last update, which the app shows as the date it was downloaded.
 */
export const ORTHO_ATTRIBUTION: Record<OrthoSource, string> = {
  pnoa: 'Ortofoto PNOA © Instituto Geográfico Nacional de España',
  geoplateforme: 'Orthophotographie BD ORTHO © IGN (Géoplateforme), Licence Ouverte Etalab 2.0',
};

/** Credit for each fine relief service (phase 12), as for their orthophotos. */
export const RELIEF_ATTRIBUTION: Record<ElevationSource, string> = {
  'ign-es': 'MDT05 © Instituto Geográfico Nacional de España',
  'ign-fr': 'RGE ALTI © IGN (Géoplateforme), Licence Ouverte Etalab 2.0',
};
