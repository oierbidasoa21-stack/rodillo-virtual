// Fase 12 · 6: capturas del manual para el nivel 3, con rutas INVENTADAS. Nada del usuario.
// 30-nivel3-aviso.png: el aviso de una ruta inventada que cruza la frontera (de cerca de
//   Hernani hasta cerca de Donibane Lohizune), con lo que tendrá cada tramo. No se descarga.
// 31-nivel3-tarjeta.png y 32-nivel3-3d.png: una ruta inventada de 1,3 km por el paseo
//   de Hendaya, con su paisaje descargado (ortofoto, relieve fino y edificios oficiales):
//   la tarjeta con el resumen y la vista 3D en pausa. Después se borra el paisaje y las rutas.
// Necesita conexión. Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const CROSSING = 'De Gipuzkoa a Lapurdi (inventada)';
const SEAFRONT = 'Paseo de Hendaya (inventada)';

const gpx = (name, pts) =>
  `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>${name}</name><trkseg>${pts
    .map(
      ([lat, lon, ele]) =>
        `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${ele}</ele></trkpt>`,
    )
    .join('')}</trkseg></trk></gpx>`;

async function importRoute(page, name, pts) {
  await page.getByRole('tab', { name: 'Rutas' }).click();
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'ruta.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(gpx(name, pts)),
  });
  const card = page.locator('article.card', { has: page.locator('h3', { hasText: name }) }).first();
  await card.waitFor();
  return card;
}

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    const t = m.text();
    if (m.type() === 'error' && !/overpass|Failed to load resource/i.test(t)) errors.push(t);
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();

  // 1. A ride from Spain into France: the notice with its stretches. Nothing downloaded.
  const crossing = [];
  for (let i = 0; i <= 150; i++) {
    const t = i / 150;
    crossing.push([
      43.27 + 0.12 * t + 0.004 * Math.sin(i / 9),
      -1.98 + 0.32 * t,
      50 + 150 * Math.sin(t * Math.PI),
    ]);
  }
  const c1 = await importRoute(page, CROSSING, crossing);
  await c1.getByRole('button', { name: 'Descargar paisaje real' }).click();
  await c1.locator('.landscape-ask').waitFor();
  // Let the «Ruta importada» notice go, so it does not cover the card.
  await page.waitForTimeout(5_000);
  const stretches = await c1.locator('.landscape-stretches').innerText();
  await c1.screenshot({ path: `${OUT}/30-nivel3-aviso.png` });
  await c1.getByRole('button', { name: 'Cancelar' }).click();

  // 2. A short ride along the Hendaye seafront: downloaded, the card and the 3D view.
  const seafront = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    seafront.push([43.37275 + 0.00273 * t, -1.77936 + 0.01588 * t, 6]);
  }
  const c2 = await importRoute(page, SEAFRONT, seafront);
  await c2.getByRole('button', { name: 'Descargar paisaje real' }).click();
  await c2.getByRole('button', { name: 'Descargar', exact: true }).click();
  await c2.getByText('descargado el').waitFor({ timeout: 300_000 });
  const card = await c2.locator('.landscape').innerText();
  await c2.screenshot({ path: `${OUT}/31-nivel3-tarjeta.png` });

  await page.getByLabel('Ruta de la demo').selectOption({ label: SEAFRONT });
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('canvas').waitFor({ timeout: 30_000 });
  await page.locator('.world-attribution', { hasText: 'Edificios' }).waitFor({ timeout: 120_000 });
  await page.waitForTimeout(12_000);
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.waitForTimeout(20_000);
  await page.screenshot({ path: `${OUT}/32-nivel3-3d.png` });
  await page.getByRole('button', { name: 'Salir de la demo' }).click();

  // Clean up: the landscape and both routes.
  const again = page
    .locator('article.card', { has: page.locator('h3', { hasText: SEAFRONT }) })
    .first();
  await again.getByRole('button', { name: 'Borrar paisaje' }).click();
  await again.getByRole('button', { name: /Pulsa otra vez/ }).click();
  await again.getByRole('button', { name: 'Descargar paisaje real' }).waitFor();
  return { stretches, card, errors };
}
