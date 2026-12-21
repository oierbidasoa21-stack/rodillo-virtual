// T23 · propuesta «tipo juego»: barra superior fija, menú principal con escena 3D y
// tarjetas, oscuro por defecto. Capturas a 1280×900: inicio oscuro y claro, la barra con
// sensores sin conectar y conectados, Sesiones y el player en marcha; e inicio a
// 1920×1080. Sensores simulados y atleta de ejemplo; nada del usuario.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const nav = (page, name) => page.locator('.topnav').getByRole('tab', { name });
const theme = (page, t) => page.evaluate((v) => (document.documentElement.dataset.theme = v), t);

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.waitForTimeout(1500);

  await page.screenshot({ path: `${OUT}/t23-juego-inicio-oscuro.png` });
  await page.locator('.topbar').screenshot({ path: `${OUT}/t23-juego-barra-sin-sensores.png` });
  await page.locator('.tile').first().hover();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/t23-juego-inicio-hover.png` });
  await page.mouse.move(5, 5);

  await theme(page, 'light');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/t23-juego-inicio-claro.png` });
  await theme(page, 'dark');

  // Simulated sensors connected: the icons light up.
  await page.getByRole('tab', { name: 'Ajustes' }).click();
  await page.locator('#simulate').check();
  await page.getByRole('tab', { name: 'Sensores' }).click();
  {
    // Sections load on demand (T25): wait for the cards. Exact, so the top bar's
    // «…sin conectar» button does not match.
    const connect = page.getByRole('button', { name: 'Conectar', exact: true });
    await connect.first().waitFor();
    // Each click turns its button into «Desconectar»: always take the first one left.
    for (let i = 0; i < 3 && (await connect.count()); i++) await connect.first().click();
  }
  await page.waitForTimeout(3000);
  await page.locator('.topbar').screenshot({ path: `${OUT}/t23-juego-barra-con-sensores.png` });

  await nav(page, 'Sesiones').click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/t23-juego-sesiones.png` });
  await nav(page, 'Rodar').click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/t23-juego-rodar.png` });

  await nav(page, 'Sesiones').click();
  await page
    .locator('article.card', { has: page.locator('h3', { hasText: 'Umbral 3×10′' }) })
    .getByRole('button', { name: 'Empezar' })
    .click();
  await page.locator('.controls .btn.primary').click(); // the player's button (T25: own chunk)
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${OUT}/t23-juego-player.png` });
  await page.getByRole('button', { name: 'Terminar' }).dblclick();
  await page.waitForTimeout(800);
  const close = page.locator('.sheet-top .btn.primary').first();
  if (await close.count()) await close.click().catch(() => undefined);

  await page.setViewportSize({ width: 1920, height: 1080 });
  await nav(page, 'Inicio').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/t23-juego-inicio-1920.png` });
  return { errors };
}
