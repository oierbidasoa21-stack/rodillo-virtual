// T14 · crear una ruta en el mapa, por la interfaz. Importa un GPX inventado de dos
// puntos (solo para que el mapa se abra encuadrado en una zona de montaña), abre
// «Crear en el mapa», marca tres puntos sobre la carretera, calcula (aviso incluido: UNA petición a
// BRouter), guarda la ruta y comprueba que sale en la lista.
// Guarda las capturas del manual: 19-mapa-puntos, 20-mapa-aviso y 21-mapa-ruta.
// Necesita conexión. Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';

// Same maths as src/domain/geo (mercator, mapView) to click on lon/lat spots:
// the map opens fitted to the imported «Encuadre» route plus 500 m.
const R = 6_371_000;
const rad = (d) => (d * Math.PI) / 180;
const tileXY = (lon, lat, z) => {
  const n = 2 ** z;
  const phi = rad(lat);
  return {
    x: ((lon + 180) / 360) * n * 256,
    y: ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * n * 256,
  };
};
const toScreen = (v, w, h, lon, lat) => {
  const c = tileXY(v.lon, v.lat, v.zoom);
  const p = tileXY(lon, lat, v.zoom);
  return { x: p.x - c.x + w / 2, y: p.y - c.y + h / 2 };
};
function initialView() {
  const pts = [
    [0.03, 42.64],
    [0.07, 42.66],
  ];
  const dLat = (500 / R) * (180 / Math.PI);
  const maxLat = Math.max(...pts.map((p) => Math.abs(p[1])));
  const dLon = (500 / (R * Math.cos(rad(maxLat)))) * (180 / Math.PI);
  const west = Math.min(...pts.map((p) => p[0])) - dLon;
  const east = Math.max(...pts.map((p) => p[0])) + dLon;
  const south = Math.min(...pts.map((p) => p[1])) - dLat;
  const north = Math.max(...pts.map((p) => p[1])) + dLat;
  const yMid = (tileXY(0, north, 0).y + tileXY(0, south, 0).y) / 2 / 256;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * yMid))) * 180) / Math.PI;
  for (let z = 17; z > 3; z--) {
    const a = tileXY(west, north, z);
    const b = tileXY(east, south, z);
    if (b.x - a.x <= 900 * 0.9 && b.y - a.y <= 520 * 0.9)
      return { lon: (west + east) / 2, lat, zoom: z };
  }
  return { lon: (west + east) / 2, lat, zoom: 3 };
}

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
  // Three points ON the road (taken from a BRouter answer for this area), so the
  // calculated line passes through them: BRouter moves points that are far from
  // any road to the nearest one, which would make the manual's screenshot confusing.
  const onRoad = [
    [0.027632, 42.646298],
    [0.058734, 42.654915],
    [0.071506, 42.658221],
  ];
  for (const [lon, lat] of onRoad) {
    const { x, y } = toScreen(initialView(), box.width, box.height, lon, lat);
    await page.mouse.click(box.x + x, box.y + y);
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
