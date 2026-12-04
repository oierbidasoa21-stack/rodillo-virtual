// Fase 12 · 3b: relieve fino del nivel 3 de principio a fin y por la interfaz. Importa una
// ruta GPX INVENTADA de unos 3 km que cruza el Bidasoa (de Irún hacia Hendaya: España y
// Francia), pide el paisaje (aviso con el relieve fino de los dos IGN), cuenta las teselas
// de relieve fino de cada servicio en la caché, abre la demo 3D, mide cuánto tarda en salir
// la atribución del relieve fino (lo que cuesta componerlo), hace una captura y borra el
// paisaje. Nada del usuario.
// Necesita conexión (Overpass puede fallar desde la nube: el paisaje se guarda igual).
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const NAME = 'Cruce del Bidasoa, relieve (inventada)';

const cacheByHost = (page) =>
  page.evaluate(async () => {
    const keys = await (await caches.open('rodillo-virtual-tiles')).keys();
    const out = {};
    for (const r of keys) {
      const u = new URL(r.url);
      const h = u.host + (/ELEVATION|wcs-inspire/.test(u.href) ? ' (relieve fino)' : '');
      out[h] = (out[h] ?? 0) + 1;
    }
    return out;
  });

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' && !/overpass|Failed to load resource/i.test(t)) errors.push(t);
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.evaluate(() => caches.delete('rodillo-virtual-tiles'));

  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const lat = 43.345 + 0.025 * (i / 60) + 0.0008 * Math.sin(i / 6);
    const lon = -1.787 + 0.015 * (i / 60);
    pts.push(`<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>4</ele></trkpt>`);
  }
  const xml = `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>${NAME}</name><trkseg>${pts.join('')}</trkseg></trk></gpx>`;
  await page.getByRole('tab', { name: 'Rutas' }).click();
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'cruce.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(xml),
  });
  const card = page.locator('article.card', { has: page.locator('h3', { hasText: NAME }) }).first();
  await card.waitFor();

  await card.getByRole('button', { name: 'Descargar paisaje real' }).click();
  const notice = await card.locator('.landscape-ask').innerText();
  const t0 = Date.now();
  await card.getByRole('button', { name: 'Descargar', exact: true }).click();
  await card.getByText('descargado el').waitFor({ timeout: 300_000 });
  const downloadS = Math.round((Date.now() - t0) / 1000);
  const done = await card.locator('.landscape').innerText();
  const cached = await cacheByHost(page);

  await page.getByLabel('Ruta de la demo').selectOption({ label: NAME });
  const t1 = Date.now();
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('canvas').waitFor({ timeout: 30_000 });
  await page.locator('.world-attribution', { hasText: 'MDT05' }).waitFor({ timeout: 120_000 });
  const fineReadyS = Math.round((Date.now() - t1) / 100) / 10;
  await page.waitForTimeout(8_000);
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.waitForTimeout(15_000);
  await page.screenshot({ path: `${OUT}/fase12-relieve-3d.png` });
  const attribution = await page.locator('.world-attribution').innerText();
  await page.getByRole('button', { name: 'Salir de la demo' }).click();

  const card2 = page
    .locator('article.card', { has: page.locator('h3', { hasText: NAME }) })
    .first();
  await card2.getByRole('button', { name: 'Borrar paisaje' }).click();
  await card2.getByRole('button', { name: /Pulsa otra vez/ }).click();
  await card2.getByRole('button', { name: 'Descargar paisaje real' }).waitFor();
  await page.waitForTimeout(500);
  const cachedAfterDelete = await cacheByHost(page);

  return { notice, downloadS, done, cached, fineReadyS, attribution, cachedAfterDelete, errors };
}
