// T14 · crear una ruta en el mapa, por la interfaz. Importa un GPX inventado de dos
// puntos (solo para que el mapa se abra encuadrado en una zona de montaña), abre
// «Crear en el mapa», marca tres puntos, calcula (aviso incluido: UNA petición a
// BRouter), guarda la ruta y comprueba que sale en la lista.
// Guarda las capturas del manual: 19-mapa-puntos, 20-mapa-aviso y 21-mapa-ruta.
// Necesita conexión. Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';

export default async function run(page) {
  const errors = [];
  const brouter = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => r.url().startsWith('https://brouter.de/') && brouter.push(r.url()));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.getByRole('tab', { name: 'Rutas' }).click();
  const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>Encuadre</name><trkseg>
<trkpt lat="42.640000" lon="0.030000"><ele>1500</ele></trkpt>
<trkpt lat="42.660000" lon="0.070000"><ele>1600</ele></trkpt></trkseg></trk></gpx>`;
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'encuadre.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(gpx),
  });
  await page.locator('option', { hasText: 'Encuadre' }).first().waitFor({ state: 'attached' });

  await page.getByRole('button', { name: 'Crear en el mapa' }).click();
  const canvas = page.locator('.map-canvas');
  await canvas.waitFor();
  await page.waitForTimeout(2500);
  const box = await canvas.boundingBox();
  // Three invented points across the framed area.
  for (const [fx, fy] of [
    [0.3, 0.7],
    [0.5, 0.45],
    [0.72, 0.3],
  ]) {
    await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/19-mapa-puntos.png` });
  const count = await page.locator('.map-actions .note').innerText();

  await page.getByRole('button', { name: 'Calcular recorrido' }).click();
  await page.locator('.map-ask').waitFor();
  await page.locator('.map-ask').screenshot({ path: `${OUT}/20-mapa-aviso.png` });
  const notice = await page.locator('.map-ask').innerText();
  await page.locator('.map-ask').getByRole('button', { name: 'Calcular', exact: true }).click();
  await page.locator('.map-result, .msg.error').first().waitFor({ timeout: 60_000 });
  const failed = await page.locator('.msg.error').count();
  if (failed) {
    return { count, notice, error: await page.locator('.msg.error').innerText(), brouter, errors };
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/21-mapa-ruta.png` });
  const result = await page.locator('.map-result .num').innerText();
  await page.locator('#map-name').fill('Subida del mapa');
  await page.getByRole('button', { name: 'Guardar ruta' }).click();
  const card = page.locator('article.card', {
    has: page.locator('h3', { hasText: 'Subida del mapa' }),
  });
  await card.waitFor();
  const cardText = await card.innerText();
  return { count, notice, result, cardText, brouterRequests: brouter.length, errors };
}
