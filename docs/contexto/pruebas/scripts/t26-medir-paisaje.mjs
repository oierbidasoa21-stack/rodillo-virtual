// T26 · 1b: «Medir rendimiento» con paisaje real, en una ruta INVENTADA de 1,3 km por el
// paseo de Hendaya (la de fase12-capturas-manual). Importa la ruta, descarga su paisaje
// de los servicios públicos (ortofoto, relieve fino y edificios oficiales; Overpass no
// suele contestar desde la nube), la elige en Ajustes y mide. Devuelve el informe y
// comprueba que no lleva el nombre de la ruta ni coordenadas. Nada del usuario.
// En la nube no hay GPU: compara draw calls, triángulos, memoria y ms de CPU, no fps.
// Necesita conexión. Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> [QUALITY=high] [JOBS=1] node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const SEAFRONT = 'Paseo de Hendaya (inventada)';

const gpx = (name, pts) =>
  `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>${name}</name><trkseg>${pts
    .map(
      ([lat, lon, ele]) =>
        `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${ele}</ele></trkpt>`,
    )
    .join('')}</trkseg></trk></gpx>`;

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  const skip = page.locator('.onboarding').getByRole('button', { name: 'Saltar' });
  if (await skip.isVisible({ timeout: 3000 }).catch(() => false)) await skip.click();

  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push([43.37275 + 0.00273 * t, -1.77936 + 0.01588 * t, 6]);
  }
  await page.locator('.topnav').getByRole('tab', { name: 'Rutas' }).click();
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'ruta.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(gpx(SEAFRONT, pts)),
  });
  const card = page
    .locator('article.card', { has: page.locator('h3', { hasText: SEAFRONT }) })
    .first();
  await card.waitFor();
  await card.getByRole('button', { name: 'Descargar paisaje real' }).click();
  await card.getByRole('button', { name: 'Descargar', exact: true }).click();
  await card.getByText('descargado el').waitFor({ timeout: 300_000 });
  const landscape = await card.locator('.landscape').innerText();

  await page.getByRole('tab', { name: 'Ajustes' }).first().click();
  if (process.env.QUALITY) await page.locator('#graphics').selectOption(process.env.QUALITY);
  await page.getByLabel('Ruta de la medición').selectOption({ label: SEAFRONT });
  await page.getByRole('button', { name: 'Medir rendimiento' }).click();
  await page.locator('.perf-report').waitFor({ timeout: 240_000 });
  const text = await page.locator('.perf-text').innerText();
  await page.screenshot({ path: `${OUT}/t26-informe-paisaje.png` });
  // JOBS=1 (T26, 4): what each piece of landscape work took (`rv:*` measures), in total.
  const jobs = process.env.JOBS
    ? await page.evaluate(() => {
        const out = {};
        for (const m of performance.getEntriesByType('measure')) {
          if (!m.name.startsWith('rv:')) continue;
          const o = (out[m.name] ??= { n: 0, totalMs: 0, maxMs: 0 });
          o.n++;
          o.totalMs = Math.round((o.totalMs + m.duration) * 10) / 10;
          o.maxMs = Math.max(o.maxMs, Math.round(m.duration * 10) / 10);
        }
        return out;
      })
    : undefined;
  await page.getByRole('button', { name: 'Cerrar' }).click();
  return {
    landscape,
    text,
    jobs,
    // The report is pasted elsewhere: nothing about where the route is.
    namesRoute: text.includes('Hendaya'),
    hasCoordinates: /43[.,]37|1[.,]77/.test(text),
    errors,
  };
}
