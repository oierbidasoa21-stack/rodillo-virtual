// Fase 11 · datos de OpenStreetMap (#27), por la interfaz: importa una ruta GPX
// inventada, pide su paisaje (aviso con Overpass incluido) y comprueba que se hace
// UNA sola consulta a Overpass, que se guarda el resumen y que «Borrar paisaje»
// borra también los objetos. Después, una segunda ruta con Overpass ocupado (429):
// relieve y foto se guardan, OSM no, y «Completar» lo pide una vez más.
//
// Desde el contenedor de desarrollo Overpass no responde (el proxy corta la conexión),
// así que por defecto la respuesta se sustituye por un JSON INVENTADO con la forma real
// de Overpass (edificios, un bosque con un claro, un lago, una carretera, un arroyo y
// un árbol, todos ficticios). Con REAL_OVERPASS=1 se usa el servicio de verdad.
// La CSP se aplica igual: una petición bloqueada por connect-src no llega a la ruta.
//
// Guarda las capturas del manual: 16-paisaje-ruta, 17-paisaje-aviso y 23-paisaje-osm.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const REAL = process.env.REAL_OVERPASS === '1';

const ring = (lon, lat, dLon, dLat) => [
  { lat, lon },
  { lat, lon: lon + dLon },
  { lat: lat + dLat, lon: lon + dLon },
  { lat: lat + dLat, lon },
  { lat, lon },
];
const FIXTURE = {
  version: 0.6,
  generator: 'respuesta inventada para pruebas',
  elements: [
    ...Array.from({ length: 6 }, (_, i) => ({
      type: 'way',
      id: 900 + i,
      tags: { building: i === 0 ? 'church' : 'house', 'building:levels': String(1 + (i % 3)) },
      geometry: ring(0.0495 + i * 0.0004, 42.6512, 0.0002, 0.00015),
    })),
    {
      type: 'relation',
      id: 950,
      tags: { type: 'multipolygon', landuse: 'forest' },
      members: [
        { type: 'way', role: 'outer', geometry: ring(0.055, 42.655, 0.01, 0.006) },
        { type: 'way', role: 'inner', geometry: ring(0.058, 42.657, 0.002, 0.001) },
      ],
    },
    { type: 'way', id: 960, tags: { natural: 'water' }, geometry: ring(0.04, 42.66, 0.004, 0.002) },
    {
      type: 'way',
      id: 970,
      tags: { highway: 'tertiary' },
      geometry: [
        { lat: 42.645, lon: 0.035 },
        { lat: 42.652, lon: 0.06 },
      ],
    },
    {
      type: 'way',
      id: 980,
      tags: { waterway: 'stream' },
      geometry: [
        { lat: 42.64, lon: 0.045 },
        { lat: 42.66, lon: 0.05 },
      ],
    },
    { type: 'node', id: 990, lat: 42.6515, lon: 0.0505, tags: { natural: 'tree' } },
  ],
};

async function gpx(page, name, lonShift) {
  return page.evaluate(
    ({ name, lonShift }) => {
      const pts = [];
      for (let i = 0; i <= 100; i++) {
        const lat = 42.64 + 0.02 * (i / 100) + 0.002 * Math.sin(i / 8);
        const lon = 0.03 + lonShift + 0.04 * (i / 100);
        pts.push(
          `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${(1200 + i * 3).toFixed(1)}</ele></trkpt>`,
        );
      }
      return `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>${name}</name><trkseg>${pts.join('')}</trkseg></trk></gpx>`;
    },
    { name, lonShift },
  );
}

const osmRows = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open('rodillo-virtual');
        req.onsuccess = () => {
          const db = req.result;
          const all = db.transaction('osm').objectStore('osm').getAll();
          all.onsuccess = () =>
            resolve(all.result.map((r) => ({ routeId: r.routeId, n: r.features.length })));
        };
      }),
  );

export default async function run(page) {
  const errors = [];
  const csp = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    (m.text().includes('Content Security Policy') ? csp : errors).push(m.text());
  });
  await page.setViewportSize({ width: 1280, height: 900 });

  const queries = [];
  let busy = false;
  await page.route('https://overpass-api.de/**', async (route) => {
    const req = route.request();
    queries.push({
      method: req.method(),
      around: /around:600,/.test(new URLSearchParams(req.postData() ?? '').get('data') ?? ''),
    });
    if (busy) return route.fulfill({ status: 429, body: 'busy' });
    if (REAL) return route.continue();
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(FIXTURE),
    });
  });

  await page.reload();
  await page.waitForTimeout(500);
  await page.getByRole('tab', { name: 'Rutas' }).click();

  // 1 · Ruta inventada → aviso → descarga (teselas + una consulta a Overpass).
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'valle-de-prueba.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(await gpx(page, 'Valle de prueba', 0)),
  });
  const card = page
    .locator('article.card', { has: page.locator('h3', { hasText: 'Valle de prueba' }) })
    .first();
  await card.waitFor();
  await card.scrollIntoViewIfNeeded();
  // Que se vaya el aviso de «Ruta importada» antes de las capturas.
  await page
    .locator('.toast')
    .waitFor({ state: 'detached', timeout: 15_000 })
    .catch(() => {});
  await card.screenshot({ path: `${OUT}/16-paisaje-ruta.png` });
  await card.getByRole('button', { name: 'Descargar paisaje real' }).click();
  await card.screenshot({ path: `${OUT}/17-paisaje-aviso.png` });
  const notice = await card.locator('.landscape-ask').innerText();
  await card.getByRole('button', { name: 'Descargar', exact: true }).click();
  await card.getByText('descargado el').waitFor({ timeout: 180_000 });
  await card.getByText('OpenStreetMap:').waitFor({ timeout: 120_000 });
  const done = await card.locator('.landscape').innerText();
  await page
    .locator('.toast')
    .waitFor({ state: 'detached', timeout: 15_000 })
    .catch(() => {});
  await card.screenshot({ path: `${OUT}/23-paisaje-osm.png` });
  const queriesFirst = queries.length;
  const rowsAfterDownload = await osmRows(page);

  // 2 · Borrar el paisaje borra también lo de OpenStreetMap.
  await card.getByRole('button', { name: 'Borrar paisaje' }).click();
  await card.getByRole('button', { name: /Pulsa otra vez/ }).click();
  await card.getByRole('button', { name: 'Descargar paisaje real' }).waitFor();
  await page.waitForTimeout(500);
  const rowsAfterDelete = await osmRows(page);

  // 3 · Overpass ocupado: relieve y foto sí, OSM no; «Completar» lo pide otra vez.
  busy = true;
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'collado-de-prueba.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(await gpx(page, 'Collado de prueba', 0.002)),
  });
  const card2 = page
    .locator('article.card', { has: page.locator('h3', { hasText: 'Collado de prueba' }) })
    .first();
  await card2.waitFor();
  await card2.getByRole('button', { name: 'Descargar paisaje real' }).click();
  await card2.getByRole('button', { name: 'Descargar', exact: true }).click();
  await card2.getByText('Sin datos de OpenStreetMap todavía').waitFor({ timeout: 180_000 });
  const busyState = await card2.locator('.landscape').innerText();
  const queriesBusy = queries.length - queriesFirst;
  busy = false;
  await card2.getByRole('button', { name: 'Completar' }).click();
  await card2.getByRole('button', { name: 'Descargar', exact: true }).click();
  await card2.getByText('OpenStreetMap:').waitFor({ timeout: 120_000 });
  const completed = await card2.locator('.landscape').innerText();

  return {
    real: REAL,
    notice,
    done,
    queriesFirst,
    rowsAfterDownload,
    rowsAfterDelete,
    busyState,
    queriesBusy,
    completed,
    queries,
    csp,
    errors,
  };
}
