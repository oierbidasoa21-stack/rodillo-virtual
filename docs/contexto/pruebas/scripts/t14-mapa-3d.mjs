// T14 · una ruta creada en el mapa, en 3D con su paisaje real. Reutiliza t14-mapa.mjs
// (crea y guarda «Subida del mapa» con puntos sobre la carretera), descarga el paisaje
// real desde su tarjeta (aviso incluido), abre la demo 3D de esa ruta y guarda la
// captura del manual 22-mapa-3d (pensada para deviceScaleFactor 2).
// Necesita conexión. Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> DSF=2 node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
import createOnMap from './t14-mapa.mjs';

const OUT = process.env.OUT ?? '.';

export default async function run(page) {
  const created = await createOnMap(page);
  const errors = [...(created.errors ?? [])];
  page.on('pageerror', (e) => errors.push(e.message));
  const card = page.locator('article.card', {
    has: page.locator('h3', { hasText: 'Subida del mapa' }),
  });
  await card.getByRole('button', { name: 'Descargar paisaje real' }).click();
  await card.getByRole('button', { name: 'Descargar', exact: true }).click();
  await card.getByText('descargado el').waitFor({ timeout: 180_000 });
  const landscape = await card.locator('.landscape').innerText();

  await page.getByLabel('Ruta de la demo').selectOption({ label: 'Subida del mapa' });
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('canvas').waitFor({ timeout: 30_000 });
  await page.locator('.world-attribution').waitFor({ timeout: 60_000 });
  // Let the rider move a little and the photo textures load.
  await page.waitForTimeout(20_000);
  await page.screenshot({ path: `${OUT}/22-mapa-3d.png` });
  return { route: created.result, landscape, errors };
}
