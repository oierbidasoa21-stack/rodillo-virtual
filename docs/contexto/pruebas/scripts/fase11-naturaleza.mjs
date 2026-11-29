// Fase 11 · bosques, agua y carreteras de OpenStreetMap en 3D (#29). Misma ruta GPX
// inventada que fase11-edificios.mjs, con una respuesta de Overpass INVENTADA: a la
// izquierda (la ladera que se ve), unas casas, un lago, un camino y un bosque de coníferas
// con un claro; a la derecha, un bosque de frondosas y una carretera; un arroyo que cruza
// la carretera (la parte sobre ella no se dibuja) y un túnel (no se dibuja). Fuera de los
// bosques no debe haber ningún árbol, salvo el árbol suelto del mapa.
// Guarda la captura del manual 25-osm-naturaleza-3d (pensada para deviceScaleFactor 2).
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> DSF=2 node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';

const routePoint = (i) => ({
  lat: 42.64 + 0.02 * (i / 100) + 0.002 * Math.sin(i / 8),
  lon: 0.03 + 0.04 * (i / 100),
});

/** Invented nature around the first 600 m of the route. */
function nature() {
  const mPerDegLat = 111_195;
  const mPerDegLon = 111_195 * Math.cos((42.65 * Math.PI) / 180);
  const a = routePoint(0);
  const b = routePoint(1);
  const ex = (b.lon - a.lon) * mPerDegLon;
  const ny = (b.lat - a.lat) * mPerDegLat;
  const len = Math.hypot(ex, ny);
  const t = [ex / len, ny / len];
  const n = [-t[1], t[0]];
  const at = (alongM, acrossM) => ({
    lon: a.lon + (t[0] * alongM + n[0] * acrossM) / mPerDegLon,
    lat: a.lat + (t[1] * alongM + n[1] * acrossM) / mPerDegLat,
  });
  const quad = (a0, a1, c0, c1) => {
    const c = [at(a0, c0), at(a1, c0), at(a1, c1), at(a0, c1)];
    return [...c, c[0]];
  };
  const line = (...pts) => pts.map(([al, ac]) => at(al, ac));
  let id = 2000;
  // Left of the road (positive `across`) the hillside faces the camera; right, it drops away.
  const elements = [
    {
      type: 'relation',
      id: id++,
      tags: { type: 'multipolygon', landuse: 'forest', leaf_type: 'needleleaved' },
      members: [
        { type: 'way', role: 'outer', geometry: quad(230, 800, 18, 420) },
        { type: 'way', role: 'inner', geometry: quad(420, 520, 60, 160) },
      ],
    },
    {
      type: 'way',
      id: id++,
      tags: { natural: 'wood', leaf_type: 'broadleaved' },
      geometry: quad(60, 400, -25, -220),
    },
    { type: 'way', id: id++, tags: { natural: 'water' }, geometry: quad(120, 215, 45, 120) },
    {
      type: 'way',
      id: id++,
      tags: { highway: 'track' },
      geometry: line([100, 0], [104, 30], [112, 140], [125, 300]),
    },
    {
      type: 'way',
      id: id++,
      tags: { highway: 'unclassified' },
      geometry: line([330, 0], [340, -120], [345, -400]),
    },
    {
      type: 'way',
      id: id++,
      tags: { waterway: 'stream' },
      geometry: line([170, 120], [180, 60], [190, 0], [195, -100], [200, -300]),
    },
    {
      type: 'way',
      id: id++,
      tags: { highway: 'secondary', tunnel: 'yes' },
      geometry: line([500, 40], [520, 300]),
    },
    {
      type: 'node',
      id: id++,
      lat: at(90, 22).lat,
      lon: at(90, 22).lon,
      tags: { natural: 'tree' },
    },
  ];
  for (let k = 0; k < 4; k++) {
    elements.push({
      type: 'way',
      id: id++,
      tags: { building: 'house', 'building:levels': '2' },
      geometry: quad(40 + k * 14, 49 + k * 14, 16, 25),
    });
  }
  return { version: 0.6, generator: 'respuesta inventada para pruebas', elements };
}

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 900 });
  let queries = 0;
  await page.route('https://overpass-api.de/**', (route) => {
    queries++;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(nature()),
    });
  });
  await page.reload();
  await page.waitForTimeout(500);

  // Ruta inventada con la altura del relieve real en cada punto.
  const xml = await page.evaluate(async () => {
    const tileXY = (lon, lat, z) => {
      const n = 2 ** z;
      const phi = (lat * Math.PI) / 180;
      return {
        x: ((lon + 180) / 360) * n,
        y: ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * n,
      };
    };
    const res = await fetch(
      'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/12/2048/1510.png',
    );
    const bmp = await createImageBitmap(await res.blob(), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    });
    const c = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true });
    c.drawImage(bmp, 0, 0);
    const px = c.getImageData(0, 0, 256, 256).data;
    const pts = [];
    for (let i = 0; i <= 100; i++) {
      const lat = 42.64 + 0.02 * (i / 100) + 0.002 * Math.sin(i / 8);
      const lon = 0.03 + 0.04 * (i / 100);
      const t = tileXY(lon, lat, 12);
      const k = (Math.floor((t.y - 1510) * 256) * 256 + Math.floor((t.x - 2048) * 256)) * 4;
      const ele = px[k] * 256 + px[k + 1] + px[k + 2] / 256 - 32768;
      pts.push(
        `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${ele.toFixed(1)}</ele></trkpt>`,
      );
    }
    return `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>Bosque de prueba</name><trkseg>${pts.join('')}</trkseg></trk></gpx>`;
  });
  await page.getByRole('tab', { name: 'Rutas' }).click();
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'bosque-de-prueba.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(xml),
  });
  const card = page
    .locator('article.card', { has: page.locator('h3', { hasText: 'Bosque de prueba' }) })
    .first();
  await card.waitFor();
  await card.getByRole('button', { name: 'Descargar paisaje real' }).click();
  await card.getByRole('button', { name: 'Descargar', exact: true }).click();
  await card.getByText('OpenStreetMap:').waitFor({ timeout: 180_000 });
  const summary = await card.locator('.landscape').innerText();

  await page.getByLabel('Ruta de la demo').selectOption({ label: 'Bosque de prueba' });
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('canvas').waitFor({ timeout: 30_000 });
  await page.locator('.world-attribution a').waitFor({ timeout: 30_000 });
  // Unos 15 s: el ciclista entra entre el bosque y el lago; en pausa para que la captura salga quieta.
  await page.waitForTimeout(11_000);
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.waitForTimeout(1_500);
  await page.screenshot({ path: `${OUT}/25-osm-naturaleza-3d.png` });
  // Comprobación (no va al manual): unos metros más allá, junto al lago y el camino.
  await page.getByRole('button', { name: 'Reanudar' }).click();
  await page.waitForTimeout(5_000);
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.waitForTimeout(1_500);
  await page.screenshot({ path: `${OUT}/fase11-naturaleza-lago.png` });
  const attribution = await page.locator('.world-attribution').innerText();
  await page.getByRole('button', { name: 'Salir de la demo' }).click();
  return { queries, summary, attribution, errors };
}
