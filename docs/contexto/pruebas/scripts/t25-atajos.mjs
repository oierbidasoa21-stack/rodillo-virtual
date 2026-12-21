// T25 · 7: atajos de teclado y accesibilidad básica. Con sensores simulados y el reloj
// simulado:
// - player: Espacio empieza y pausa (también con el foco en el botón, sin hacerlo dos
//   veces), C abre el contador de pulso, Esc lo cierra, «?» abre la ayuda y Esc la cierra;
// - vista de una ruta: Espacio empieza y V cambia entre 2D y 3D;
// - barra superior: las pestañas de Sensores y Ajustes están dentro de una lista de
//   pestañas, y el botón de los sensores dice el estado de cada uno.
// Atleta y rutas de ejemplo; nada del usuario.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const nav = (page, name) => page.locator('.topnav').getByRole('tab', { name });

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.install();
  await page.reload();
  await page.clock.runFor(1_000);
  const skip = page.locator('.onboarding').getByRole('button', { name: 'Saltar' });
  if (await skip.count()) await skip.click();

  // Top bar.
  const tablists = await page.getByRole('tablist').count();
  const settingsInList = await page
    .getByRole('tablist', { name: 'Sensores y ajustes' })
    .getByRole('tab', { name: 'Ajustes' })
    .count();
  const sensorsLabel = await page.locator('.sensor-icons').getAttribute('aria-label');

  // Player.
  await page.getByRole('tab', { name: 'Ajustes' }).first().click();
  await page.locator('#simulate').check();
  await page.getByRole('tab', { name: 'Sensores' }).first().click();
  {
    // Sections load on demand (T25): wait for the cards. Exact, so the top bar's
    // «…sin conectar» button does not match.
    const connect = page.getByRole('button', { name: 'Conectar', exact: true });
    await connect.first().waitFor();
    // Each click turns its button into «Desconectar»: always take the first one left.
    for (let i = 0; i < 3 && (await connect.count()); i++) await connect.first().click();
  }
  await page.clock.runFor(2_000);
  await nav(page, 'Sesiones').click();
  await page.getByRole('button', { name: 'Empezar' }).first().click();
  const play = page.locator('.controls .btn.primary');
  await play.waitFor(); // the player is its own chunk (T25)
  await page.keyboard.press(' ');
  await page.clock.runFor(1_000);
  const afterSpace = await play.innerText();
  await play.click(); // pause with the mouse: the button keeps the focus
  await page.keyboard.press(' '); // resume once, not twice
  await page.clock.runFor(1_000);
  const focusedSpace = await play.innerText();
  await page.keyboard.press('c');
  const counter = await page.locator('.modal').count();
  await page.keyboard.press('Escape');
  const counterClosed = (await page.locator('.modal').count()) === 0;
  await page.keyboard.press('?');
  const help = await page.getByRole('dialog', { name: 'Atajos de teclado' }).innerText();
  await page.screenshot({ path: `${OUT}/t25-atajos.png` });
  await page.keyboard.press('Escape');
  const helpClosed = (await page.getByRole('dialog').count()) === 0;
  await page.getByRole('button', { name: 'Terminar' }).click();
  await page.getByRole('button', { name: /Terminar\? Pulsa otra vez/ }).click();
  await page.clock.runFor(1_000);
  await page.locator('.sheet-top .btn.primary').first().click();

  // Race view.
  await nav(page, 'Rutas').click();
  await page.getByRole('button', { name: 'Rodar', exact: true }).first().click();
  await page.locator('.controls .btn.primary').waitFor();
  await page.keyboard.press(' ');
  await page.clock.runFor(500);
  const rideAfterSpace = await page.locator('.controls .btn.primary').innerText();
  const viewBefore = await page.getByRole('button', { name: /Vista (2D|3D)/ }).innerText();
  await page.keyboard.press('v');
  const viewAfter = await page.getByRole('button', { name: /Vista (2D|3D)/ }).innerText();

  return {
    tablists,
    settingsInList,
    sensorsLabel,
    afterSpace,
    focusedSpace,
    counter,
    counterClosed,
    help: help.split('\n').slice(0, 3),
    helpClosed,
    rideAfterSpace,
    viewBefore,
    viewAfter,
    errors,
  };
}
