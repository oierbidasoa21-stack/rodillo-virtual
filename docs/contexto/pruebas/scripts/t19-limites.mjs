// T19 · Límites de tamaño al importar: cada importación rechaza al momento un archivo
// por encima de su límite, con un mensaje claro y sin colgar la pestaña, y sigue
// aceptando un archivo normal. Los archivos grandes son archivos dispersos (vacíos)
// creados antes en disco; ningún dato real.
// Uso:
//   D=/tmp/limites; mkdir -p $D
//   truncate -s 21M $D/grande.gpx; truncate -s 2M $D/grande.zwo; truncate -s 2M $D/grande.json
//   truncate -s 201M $D/copia.json; truncate -s 100K $D/athlete.json
//   npm run build && npx vite preview --port 4173
//   D=$D node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const D = process.env.D ?? '/tmp/limites';

const tab = (page, name) =>
  page
    .getByRole('tab', { name })
    .or(page.getByRole('button', { name, exact: true }))
    .first();

const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>Prueba inventada</name><trkseg>
<trkpt lat="40.0000" lon="-3.0000"><ele>600</ele></trkpt>
<trkpt lat="40.0020" lon="-3.0000"><ele>605</ele></trkpt>
<trkpt lat="40.0040" lon="-3.0000"><ele>610</ele></trkpt>
</trkseg></trk></gpx>`;

async function alertText(page) {
  // Every import shows its error in a «.msg.error» box (role alert or status).
  const a = page.locator('.msg.error').filter({ hasText: 'pesa' }).first();
  await a.waitFor({ timeout: 5_000 });
  return a.innerText();
}

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  const out = {};

  await tab(page, 'Rutas').click();
  const gpxInput = page.locator('input[type=file][accept*=".gpx"]');
  let t = Date.now();
  await gpxInput.setInputFiles(`${D}/grande.gpx`);
  out.gpx = await alertText(page);
  out.gpxMs = Date.now() - t;
  await gpxInput.setInputFiles({
    name: 'prueba.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(GPX),
  });
  await page.getByText('Ruta importada: Prueba inventada').waitFor({ timeout: 10_000 });
  out.gpxSmallImported = true;

  await tab(page, 'Sesiones').click();
  await page.locator('input[type=file][accept*=".zwo"]').setInputFiles(`${D}/grande.zwo`);
  out.zwo = await alertText(page);
  await page.getByRole('button', { name: 'Importar plan' }).click();
  await page.locator('input[type=file][accept*=".md"]').setInputFiles(`${D}/grande.json`);
  out.plan = await alertText(page);
  out.planMaxLength = await page.locator('#plan-text').getAttribute('maxlength');

  await tab(page, 'Ajustes').click();
  const jsonInputs = page.locator('input[type=file][accept="application/json,.json"]');
  for (let i = 0; i < (await jsonInputs.count()); i++) {
    const file = i === 0 ? 'athlete.json' : 'copia.json';
    t = Date.now();
    await jsonInputs.nth(i).setInputFiles(`${D}/${file}`);
    await page.waitForTimeout(300);
  }
  out.ajustes = await page.locator('.msg.error').filter({ hasText: 'pesa' }).allInnerTexts();
  return { ...out, errors };
}
