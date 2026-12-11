// T24 · 2: contador de fps. Sin el ajuste no sale; con «Mostrar fps» en Ajustes, la demo 3D
// de una ruta de ejemplo enseña el recuadro con los fps y, cuando la calidad automática
// ha bajado algo (en Chrome headless el 3D va por software y baja enseguida), la línea
// «Auto: …». Guarda una captura de la vista. Rutas de ejemplo y nada del usuario.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const nav = (page, name) => page.locator('.topnav').getByRole('tab', { name });

async function demo(page) {
  await nav(page, 'Rutas').click();
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('.world-canvas').first().waitFor({ timeout: 30_000 });
}

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();

  await demo(page);
  await page.waitForTimeout(3000);
  const withoutSetting = await page.locator('.fps-badge').count();
  await page.getByRole('button', { name: 'Salir de la demo' }).click();

  await page.getByRole('tab', { name: 'Ajustes' }).first().click();
  await page.locator('#show-fps').check();
  await demo(page);
  await page.locator('.fps-badge b', { hasText: /^\d+$/ }).waitFor({ timeout: 15_000 });
  await page.locator('.fps-auto').waitFor({ timeout: 60_000 });
  const badge = await page.locator('.fps-badge').innerText();
  await page.screenshot({ path: `${OUT}/t24-fps.png` });
  await page.getByRole('button', { name: 'Salir de la demo' }).click();
  return { withoutSetting, badge, errors };
}
