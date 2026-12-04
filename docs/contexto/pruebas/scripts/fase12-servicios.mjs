// Fase 12 · Comprobación de servicios (2026-12-04): desde una página de otro origen,
// fetch a una muestra de cada fuente de datos públicos de España y Francia; dice si se
// lee (CORS), el estado, el tamaño y el tiempo. Lugares de prueba públicos (Irún, Bera,
// Urrugne, Hendaya y Madrid); ninguna ruta del usuario.
// Uso: python3 -m http.server 8099 en una carpeta con un index.html vacío, y
//      node <runner> http://localhost:8099/ <este archivo>
const URLS = {
  pnoa: 'https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&Format=image/jpeg&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&TileMatrix=17&TileRow=47993&TileCol=64884',
  mdt_wcs:
    'https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=Elevacion4258_5&SUBSET=Lat(43.330,43.339)&SUBSET=Long(-1.800,-1.788)&FORMAT=GEOTIFFINT16',
  catastro_madrid:
    'https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&version=2.0.0&request=GetFeature&typenames=bu:Building&srsname=EPSG::25830&bbox=440140,4474107,440240,4474207',
  navarra_bu:
    'https://inspire.navarra.es/services/BU/wfs?service=WFS&version=2.0.0&request=GetFeature&typenames=BU:Building&outputFormat=application/json&srsName=EPSG:25830&bbox=606544,4792709,606844,4793009,EPSG:25830',
  gipuzkoa_bu:
    'https://b5m.gipuzkoa.eus/inspire/wfs/gipuzkoa_wfs_bu?service=WFS&version=2.0.0&request=GetFeature&typenames=bu-ext2d:Building&srsName=EPSG:25830&bbox=598012,4799023,598112,4799123,urn:ogc:def:crs:EPSG::25830',
  geopf_ortho:
    'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX=17&TILEROW=47972&TILECOL=64931&FORMAT=image/jpeg',
  geopf_bil:
    'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES&STYLE=normal&TILEMATRIXSET=WGS84G_6_14&TILEMATRIX=14&TILEROW=4243&TILECOL=16232&FORMAT=image/x-bil;bits=32',
  bdtopo:
    'https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&OUTPUTFORMAT=application/json&BBOX=-1.776,43.357,-1.772,43.360,CRS:84&COUNT=500',
};
export default async function run(page) {
  return page.evaluate(async (urls) => {
    const out = {};
    for (const [k, u] of Object.entries(urls)) {
      const t = performance.now();
      try {
        const r = await fetch(u);
        const b = await r.arrayBuffer();
        out[k] = `${r.status} ${b.byteLength} B ${Math.round(performance.now() - t)} ms`;
      } catch (e) {
        out[k] = 'BLOQUEADO: ' + String(e);
      }
    }
    return out;
  }, URLS);
}
