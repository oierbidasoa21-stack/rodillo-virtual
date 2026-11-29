// Fase 11 · edificios de OpenStreetMap en 3D (#28). Importa una ruta GPX inventada en
// una zona de montaña (alturas del relieve real), descarga su paisaje con una respuesta
// de Overpass INVENTADA (un pueblo ficticio a los lados de los primeros 400 m, con
// alturas por `height`, por `building:levels` y sin ninguna, más una casa en mitad de
// la carretera que no debe dibujarse) y abre la demo 3D.
// Guarda la captura del manual 24-edificios-3d (pensada para deviceScaleFactor 2).
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> DSF=2 node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';

const routePoint = (i) => ({
  lat: 42.64 + 0.02 * (i / 100) + 0.002 * Math.sin(i / 8),
  lon: 0.03 + 0.04 * (i / 100),
});

/** An invented village: houses either side of the road, aligned with it. */
function village() {
  const mPerDegLat = 111_195;
  const mPerDegLon = 111_195 * Math.cos((42.65 * Math.PI) / 180);
  const elements = [];
  let id = 1000;
  const a = routePoint(0);
  const b = routePoint(1);
  // Road direction in metres (east, north), and its left normal.
  const ex = (b.lon - a.lon) * mPerDegLon;
  const ny = (b.lat - a.lat) * mPerDegLat;
  const len = Math.hypot(ex, ny);
  const t = [ex / len, ny / len];
  const n = [-t[1], t[0]];
  const at = (alongM, acrossM) => ({
    lon: a.lon + (t[0] * alongM + n[0] * acrossM) / mPerDegLon,
    lat: a.lat + (t[1] * alongM + n[1] * acrossM) / mPerDegLat,
  });
  const box = (alongM, acrossM, w, d) => {
    const c = [
      at(alongM - w / 2, acrossM - d / 2),
      at(alongM + w / 2, acrossM - d / 2),
      at(alongM + w / 2, acrossM + d / 2),
      at(alongM - w / 2, acrossM + d / 2),
    ];
    return [...c, c[0]];
  };
  for (let k = 0; k < 18; k++) {
    for (const side of [-1, 1]) {
      const along = 60 + k * 20 + (side > 0 ? 6 : 0);
      const across = side * (16 + (k % 3) * 6);
      const tags =
        k % 4 === 0
          ? { building: 'apartments', height: '12' }
          : k % 4 === 1
            ? { building: 'house', 'building:levels': '2' }
            : k % 4 === 2
              ? { building: 'house' }
              : { building: 'barn' };
      elements.push({ type: 'way', id: id++, tags, geometry: box(along, across, 11, 9) });
    }
  }
  // A church a bit further from the road, and a house on the road itself (not drawn).
  elements.push({
    type: 'way',
    id: id++,
    tags: { building: 'church' },
    geometry: box(220, -48, 22, 12),
  });
  elements.push({
    type: 'way',
    id: id++,
    tags: { building: 'house' },
    geometry: box(420, 0, 10, 8),
  });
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
      body: JSON.stringify(village()),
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
    return `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>Pueblo de prueba</name><trkseg>${pts.join('')}</trkseg></trk></gpx>`;
  });
  await page.getByRole('tab', { name: 'Rutas' }).click();
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'pueblo-de-prueba.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(xml),
  });
  const card = page
    .locator('article.card', { has: page.locator('h3', { hasText: 'Pueblo de prueba' }) })
    .first();
  await card.waitFor();
  await card.getByRole('button', { name: 'Descargar paisaje real' }).click();
  await card.getByRole('button', { name: 'Descargar', exact: true }).click();
  await card.getByText('OpenStreetMap:').waitFor({ timeout: 180_000 });
  const summary = await card.locator('.landscape').innerText();

  await page.getByLabel('Ruta de la demo').selectOption({ label: 'Pueblo de prueba' });
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('canvas').waitFor({ timeout: 30_000 });
  await page.locator('.world-attribution a').waitFor({ timeout: 30_000 });
  // Unos 15 s: el ciclista entra en el pueblo; en pausa para que la captura salga quieta.
  await page.waitForTimeout(15_000);
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.waitForTimeout(1_500);
  await page.screenshot({ path: `${OUT}/24-edificios-3d.png` });
  const attribution = await page.locator('.world-attribution').innerText();
  await page.getByRole('button', { name: 'Salir de la demo' }).click();
  return { queries, summary, attribution, errors };
}
