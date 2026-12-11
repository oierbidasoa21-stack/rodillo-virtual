// T25 · 1: demo clara. Con una ruta de ejemplo, la vista 3D dice «Mundo inventado». Importa
// una ruta INVENTADA por el paseo de Hendaya (nada del usuario) y descarga su paisaje; la
// demo la elige entonces por defecto y dice «Paisaje real». Overpass se contesta aquí con
// un error, así que la ruta se queda sin datos de OpenStreetMap: la vista lo dice y
// «Completar en Rutas» lleva a Rutas con el aviso de esa ruta abierto. Al final borra el
// paisaje y la ruta. Necesita conexión (relieve, fotos y edificios oficiales).
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const NAME = 'Paseo de Hendaya (inventada)';

const gpx = (name, pts) =>
  `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>${name}</name><trkseg>${pts
    .map(
      ([lat, lon, ele]) =>
        `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${ele}</ele></trkpt>`,
    )
    .join('')}</trkseg></trk></gpx>`;

const nav = (page, name) => page.locator('.topnav').getByRole('tab', { name });

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // OpenStreetMap left out on purpose: the landscape is complete but for it.
  await page.route('https://overpass-api.de/**', (r) =>
    r.fulfill({ status: 429, body: 'busy', headers: { 'access-control-allow-origin': '*' } }),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();

  // 1. An example route: the invented world.
  await nav(page, 'Rutas').click();
  const before = await page.getByLabel('Ruta de la demo').inputValue();
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  const invented = await page.locator('.world-kind').innerText();
  await page.getByRole('button', { name: 'Salir de la demo' }).click();

  // 2. An invented GPX route with its landscape downloaded.
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push([43.37275 + 0.00273 * t, -1.77936 + 0.01588 * t, 6]);
  }
  await nav(page, 'Rutas').click();
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'ruta.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(gpx(NAME, pts)),
  });
  const card = page.locator('article.card', { has: page.locator('h3', { hasText: NAME }) }).first();
  await card.waitFor();
  await card.getByRole('button', { name: 'Descargar paisaje real' }).click();
  await card.getByRole('button', { name: 'Descargar', exact: true }).click();
  await card.getByText('descargado el').waitFor({ timeout: 300_000 });

  // 3. The demo picks it by default and says what it is and what is missing.
  const select = page.getByLabel('Ruta de la demo');
  const pickedLabel = await select.locator('option:checked').innerText();
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  const real = await page.locator('.world-kind').innerText();
  const missing = await page.locator('.world-missing').innerText();
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${OUT}/t25-demo-paisaje.png` });

  // 4. «Completar en Rutas»: Rutas, with this route's notice open.
  await page.getByRole('button', { name: 'Completar en Rutas' }).click();
  await card.locator('.landscape-ask').waitFor({ timeout: 10_000 });
  const tab = await page.locator('.topnav [aria-selected="true"]').innerText();
  await card.getByRole('button', { name: 'Cancelar' }).click();
  const closed = (await card.locator('.landscape-ask').count()) === 0;

  // Clean up.
  await card.getByRole('button', { name: 'Borrar paisaje' }).click();
  await card.getByRole('button', { name: /Pulsa otra vez/ }).click();

  return { before, invented, pickedLabel, real, missing, tab, closed, errors };
}
