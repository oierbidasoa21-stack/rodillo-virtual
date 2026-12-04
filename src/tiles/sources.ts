import type { LandscapeTile, TileLayer } from '../domain/geo/landscape';
import type { TileId } from '../domain/geo/mercator';
import type { OrthoSource } from '../domain/geo/regions';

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
  // Level 3 orthophoto (phase 12).
  ...ORTHO_SOURCES,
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
