// Fase 12 · arreglos tras la prueba con la ruta real: una ruta GPX INVENTADA de unos
// 2,5 km por Bera (Navarra, a 3–5 km de la raya, toda en España), con UNA DE CADA TRES
// teselas de PNOA fallando a propósito (respuesta 503 sin CORS). Comprueba el aviso
// (debe decir España, no «junto a la frontera»), que los reintentos recuperan las
// teselas que fallan solo una vez, y captura la demo 3D: donde falte la ortofoto debe
// verse el satélite de siempre. Nada del usuario.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const NAME = 'Paseo por Bera (inventada)';
// MODE=always: those tiles always fail (to see the 3D where the orthophoto is missing).
// Otherwise they fail only on the first attempt (the retries must bring them).
const MODE = process.env.MODE ?? 'once';

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.evaluate(() => caches.delete('rodillo-virtual-tiles'));

  const seen = new Map();
  let refused = 0;
  await page.context().route(/www\.ign\.es\/wmts\/pnoa-ma/, async (route) => {
    const url = route.request().url();
    const col = Number(/TileCol=(\d+)/.exec(url)?.[1] ?? 0);
    const n = (seen.get(url) ?? 0) + 1;
    seen.set(url, n);
    if (col % 3 === 0 && (MODE === 'always' || n === 1)) {
      refused++;
      return route.fulfill({ status: 503, body: 'busy' });
    }
    return route.continue();
  });

  const pts = [];
  for (let i = 0; i <= 50; i++) {
    const f = i / 50;
    const lat = 43.2775 + 0.012 * f + 0.0006 * Math.sin(i / 5);
    const lon = -1.6925 + 0.016 * f;
    pts.push(`<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>40</ele></trkpt>`);
  }
  const xml = `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>${NAME}</name><trkseg>${pts.join('')}</trkseg></trk></gpx>`;
  await page.getByRole('tab', { name: 'Rutas' }).click();
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'bera.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(xml),
  });
  const card = page.locator('article.card', { has: page.locator('h3', { hasText: NAME }) }).first();
  await card.waitFor();
  await card.getByRole('button', { name: 'Descargar paisaje real' }).click();
  const notice = await card.locator('.landscape-ask').innerText();
  const t0 = Date.now();
  await card.getByRole('button', { name: 'Descargar', exact: true }).click();
  await card.getByText('descargado el').waitFor({ timeout: 400_000 });
  const downloadS = Math.round((Date.now() - t0) / 1000);
  const done = await card.locator('.landscape').innerText();

  await page.getByLabel('Ruta de la demo').selectOption({ label: NAME });
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('canvas').waitFor({ timeout: 30_000 });
  await page.waitForTimeout(8_000);
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.waitForTimeout(15_000);
  await page.screenshot({ path: `${OUT}/fase12-bera-${MODE}.png` });
  await page.getByRole('button', { name: 'Salir de la demo' }).click();
  return { mode: MODE, notice, downloadS, done, refused, errors };
}
