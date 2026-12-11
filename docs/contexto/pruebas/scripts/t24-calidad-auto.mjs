// T24 · 1: calidad automática del 3D. Abre la demo 3D de una ruta de ejemplo (sin sensores)
// y anota cada segundo el nivel y la resolución del lienzo (`data-quality`, `data-dpr`).
// En Chrome headless el 3D se dibuja por software (muy lento): la calidad automática debe
// bajar primero la resolución y después el nivel, sin volver a subir. Después, con la
// calidad automática apagada en Ajustes, el nivel se queda en el elegido.
// Rutas de ejemplo y nada del usuario.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const nav = (page, name) => page.locator('.topnav').getByRole('tab', { name });

async function watch(page, seconds) {
  const seen = [];
  for (let i = 0; i < seconds; i++) {
    await page.waitForTimeout(1000);
    const c = page.locator('.world-canvas').first();
    if (!(await c.count())) continue;
    const q = await c.getAttribute('data-quality');
    const d = await c.getAttribute('data-dpr');
    const last = seen[seen.length - 1];
    if (!last || last.q !== q || last.d !== d) seen.push({ s: i + 1, q, d });
  }
  return seen;
}

async function demo(page) {
  await nav(page, 'Rutas').click();
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('.world-canvas').first().waitFor({ timeout: 30_000 });
}

async function leave(page) {
  await page.getByRole('button', { name: 'Salir de la demo' }).click();
}

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();

  await demo(page);
  const auto = await watch(page, 75);
  await leave(page);

  await page.getByRole('tab', { name: 'Ajustes' }).first().click();
  await page.locator('#auto-quality').uncheck();
  await demo(page);
  const manual = await watch(page, 15);
  await leave(page);

  return { auto, manual, errors };
}
