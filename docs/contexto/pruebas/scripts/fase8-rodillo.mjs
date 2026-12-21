// Fase 8 · paso 4: rodillo FTMS simulado. Activa los sensores simulados, conecta la
// tarjeta «Rodillo inteligente (FTMS)» y comprueba que su potencia sale medida (sin
// «est.») en la tarjeta, el icono encendido de la barra superior, en el player y en la vista de
// carrera de una ruta. Atleta de ejemplo; nada del usuario.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const tab = (page, name) => page.getByRole('tab', { name }).first();

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.waitForTimeout(1000);

  await tab(page, 'Ajustes').click();
  await page.locator('#simulate').check();
  await tab(page, 'Sensores').click();
  const card = page.locator('article.sensor-card', { hasText: 'Rodillo inteligente (FTMS)' });
  await card.getByRole('button', { name: 'Conectar' }).click();
  await page.waitForTimeout(6000);
  const cardText = await card.locator('.sensor-live').innerText();
  await card.screenshot({ path: `${OUT}/fase8-rodillo-tarjeta.png` });
  // T23: the top bar shows the trainer as a monochrome icon that lights up.
  const chips = await page.locator('.sensor-icon.si-on').count();

  await tab(page, 'Sesiones').click();
  await page.getByRole('button', { name: 'Empezar' }).first().click();
  await page.locator('.controls .btn.primary').click(); // the player's button (T25: own chunk)
  await page.waitForTimeout(4000);
  const live = await page.locator('.live').innerText();
  await page.getByRole('button', { name: 'Terminar' }).dblclick();
  await page
    .locator('.sheet-top .btn.primary')
    .first()
    .click()
    .catch(() => undefined);

  await tab(page, 'Rutas').click();
  await page.getByRole('button', { name: 'Rodar' }).first().click();
  await page.waitForTimeout(1000);
  const start = page.locator('.controls .btn.primary');
  if (await start.count()) await start.first().click();
  else
    await page
      .getByRole('button', { name: /Empezar|Salir/ })
      .last()
      .click();
  await page.locator('.hud').waitFor({ timeout: 30_000 });
  await page.waitForTimeout(4000);
  const hud = await page.locator('.hud').innerText();
  await page.screenshot({ path: `${OUT}/fase8-rodillo-ruta.png` });
  return { cardText, chips, live, hud, errors };
}
