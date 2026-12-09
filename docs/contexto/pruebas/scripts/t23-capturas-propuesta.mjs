// T23 · propuesta de diseño: capturas a 1280×900 de inicio, sesiones, rutas, player en
// marcha y ajustes con las dos paletas propuestas (acento azul pizarra «slate» y verde
// azulado «teal»), en claro, y de inicio y player también en oscuro. Sensores simulados
// y atleta de ejemplo; nada del usuario. La paleta se elige con data-palette en <html>.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const tab = (page, name) => page.getByRole('tab', { name }).first();

const look = (page, palette, theme) =>
  page.evaluate(
    ([p, t]) => {
      document.documentElement.dataset.palette = p;
      document.documentElement.dataset.theme = t;
    },
    [palette, theme],
  );

async function screens(page, palette, theme, which) {
  await look(page, palette, theme);
  const shot = (name) => page.screenshot({ path: `${OUT}/t23-${palette}-${theme}-${name}.png` });
  if (which.includes('inicio')) {
    await tab(page, 'Inicio').click();
    await page.waitForTimeout(600);
    await shot('inicio');
  }
  if (which.includes('sesiones')) {
    await tab(page, 'Sesiones').click();
    await page.waitForTimeout(600);
    await shot('sesiones');
  }
  if (which.includes('rutas')) {
    await tab(page, 'Rutas').click();
    await page.waitForTimeout(600);
    await shot('rutas');
  }
  if (which.includes('ajustes')) {
    await tab(page, 'Ajustes').click();
    await page.waitForTimeout(600);
    await shot('ajustes');
  }
  if (which.includes('player')) {
    await tab(page, 'Sesiones').click();
    await page
      .locator('article.card', { has: page.locator('h3', { hasText: 'Umbral 3×10′' }) })
      .getByRole('button', { name: 'Empezar' })
      .click();
    await page.getByRole('button', { name: 'Empezar' }).last().click();
    await page.waitForTimeout(8000);
    await look(page, palette, theme);
    await shot('player');
    await page.getByRole('button', { name: 'Terminar' }).dblclick();
    await page.waitForTimeout(800);
    const close = page.locator('.sheet-top .btn.primary').first();
    if (await close.count()) await close.click().catch(() => undefined);
    await page.waitForTimeout(500);
  }
}

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.waitForTimeout(1000);
  // Simulated sensors so the player shows live numbers.
  await tab(page, 'Ajustes').click();
  await page.locator('#simulate').check();
  await tab(page, 'Sensores').click();
  for (const b of await page.getByRole('button', { name: 'Conectar' }).all()) await b.click();
  await page.waitForTimeout(2000);

  const all = ['inicio', 'sesiones', 'rutas', 'ajustes', 'player'];
  for (const palette of ['slate', 'teal']) {
    await screens(page, palette, 'light', all);
    await screens(page, palette, 'dark', ['inicio', 'player']);
  }
  return { errors };
}
