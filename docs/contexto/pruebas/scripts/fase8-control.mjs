// Fase 8 · paso 5: el rodillo FTMS simulado controlado por la app.
// 1) Ruta con cambios virtuales: aparece el control de marchas, ↑ sube la marcha y la
//    potencia medida sube; ↓ la baja.
// 2) Cambios virtuales apagados en Ajustes: no hay control de marchas y el rodillo recibe
//    la pendiente de la ruta.
// 3) Sesión por potencia con FTP: el rodillo lleva la potencia del bloque (ERG) y no se
//    ven las marchas.
// Atleta de ejemplo, rutas y sesiones de la app; nada del usuario.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const tab = (page, name) => page.getByRole('tab', { name }).first();
const hudWatts = async (page) =>
  Number(
    (await page.locator('.hud-cell', { hasText: 'Potencia' }).locator('.hud-v').innerText()).trim(),
  );

async function startRoute(page) {
  await tab(page, 'Rutas').click();
  await page.getByRole('button', { name: 'Rodar' }).first().click();
  await page.locator('.controls .btn.primary').first().click();
  await page.locator('.hud').waitFor({ timeout: 30_000 });
}

async function leave(page) {
  await page.getByRole('button', { name: 'Terminar' }).dblclick();
  await page.waitForTimeout(500);
  const close = page.locator('.sheet-top .btn.primary').first();
  if (await close.count()) await close.click().catch(() => undefined);
}

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.waitForTimeout(1000);
  const out = {};

  await tab(page, 'Ajustes').click();
  await page.locator('#simulate').check();
  out.gearsDefault = await page.locator('#virtual-gears').isChecked();
  await tab(page, 'Sensores').click();
  await page
    .locator('article.sensor-card', { hasText: 'Rodillo inteligente (FTMS)' })
    .getByRole('button', { name: 'Conectar' })
    .click();
  await page.waitForTimeout(3000);

  // 1) Virtual gears on a route.
  await startRoute(page);
  await page.waitForTimeout(12_000);
  out.gearText = await page.locator('.gears').innerText();
  out.wattsStart = await hudWatts(page);
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(15_000);
  out.gearTextUp = await page.locator('.gears').innerText();
  out.wattsHarder = await hudWatts(page);
  await page.locator('.gears').screenshot({ path: `${OUT}/fase8-marchas.png` });
  await page.screenshot({ path: `${OUT}/fase8-marchas-ruta.png` });
  for (let i = 0; i < 8; i++)
    await page.getByRole('button', { name: 'Bajar marcha (más suave)' }).click();
  await page.waitForTimeout(15_000);
  out.wattsEasier = await hudWatts(page);
  await leave(page);

  // 2) Virtual gears off: the grade goes to the trainer.
  await tab(page, 'Ajustes').click();
  await page.locator('#virtual-gears').uncheck();
  await startRoute(page);
  await page.waitForTimeout(10_000);
  out.gearsShownWhenOff = (await page.locator('.gears').count()) > 0;
  out.wattsGradeMode = await hudWatts(page);
  await leave(page);

  // 3) ERG in a power session.
  await tab(page, 'Ajustes').click();
  await page.locator('#virtual-gears').check();
  await page.locator('#ftp').fill('200');
  await page.locator('#ftp').press('Enter');
  await tab(page, 'Sesiones').click();
  await page
    .locator('article.card', { has: page.locator('h3', { hasText: 'Sweet spot 3×12′' }) })
    .getByRole('button', { name: 'Empezar' })
    .click();
  // The player is its own chunk (T25): its button, not a library card's behind it.
  await page.locator('.controls .btn.primary').click();
  await page.waitForTimeout(20_000);
  out.ergTarget = await page.locator('.zonecard').innerText();
  out.ergLive = await page.locator('.live-power').innerText();
  out.gearsShownInErg = (await page.locator('.gears').count()) > 0;
  return { ...out, errors };
}
