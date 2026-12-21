// T25 · 10: errores y estados vacíos o cargando. Sin nada del usuario; rutas de ejemplo.
// - 3D que no se puede descargar en la demo: mensaje dentro de la vista, «Seguir en 2D»
//   y la salida sigue;
// - sección que no se puede descargar (Rutas): mensaje claro con «Recargar la app»;
// - almacenamiento bloqueado al abrir: mensaje con qué hacer y «Reintentar»;
// - estados vacíos en una instalación nueva: Inicio, Sesiones, Rutas e Historial.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const nav = (page, name) => page.locator('.topnav').getByRole('tab', { name });

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  // Parts of the app that «fail to download».
  await page.route('**/assets/World3D-*.js', (r) => r.abort());
  await page.route('**/assets/HistoryView-*.js', (r) => r.abort());
  await page.reload();
  const skip = page.locator('.onboarding').getByRole('button', { name: 'Saltar' });
  await skip.waitFor();
  await skip.click();

  // Empty states.
  const empty = {};
  await page.screenshot({ path: `${OUT}/vacio-inicio.png` });
  for (const [name, file] of [
    ['Sesiones', 'vacio-sesiones'],
    ['Rutas', 'vacio-rutas'],
  ]) {
    await nav(page, name).click();
    await page.locator('main h2, main h1').first().waitFor();
    await page.screenshot({ path: `${OUT}/${file}.png`, fullPage: true });
    empty[name] = await page.locator('main').innerText();
  }

  // 3D that cannot be downloaded, in the demo.
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  const panel3d = page.locator('.world-stage .error-panel');
  await panel3d.waitFor();
  const world = {
    title: await panel3d.locator('h2').innerText(),
    buttons: await panel3d.getByRole('button').allInnerTexts(),
  };
  await page.screenshot({ path: `${OUT}/error-3d.png` });
  await panel3d.getByRole('button', { name: 'Seguir en 2D' }).click();
  world.after = await page.getByRole('button', { name: /Vista (2D|3D)/ }).innerText();
  world.rideStillOpen = await page.locator('.sheet.ride').count();
  await page
    .getByRole('button', { name: /Salir|Terminar/ })
    .first()
    .click();
  const confirm = page.getByRole('button', { name: /Pulsa otra vez/ });
  if (await confirm.count()) await confirm.click();

  // A section that cannot be downloaded.
  await nav(page, 'Historial').click();
  const panel = page.locator('main .error-panel');
  await panel.waitFor();
  const section = {
    title: await panel.locator('h2').innerText(),
    buttons: await panel.getByRole('button').allInnerTexts(),
  };
  await page.screenshot({ path: `${OUT}/error-seccion.png` });

  // Storage blocked: a new page where IndexedDB cannot be opened.
  const blocked = await page.context().newPage();
  await blocked.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Blocked for the test', 'SecurityError');
    };
  });
  await blocked.goto(page.url());
  const storageMsg = blocked.locator('.wrap .msg.error');
  await storageMsg.waitFor();
  const storage = {
    text: await storageMsg.innerText(),
    buttons: await storageMsg.getByRole('button').allInnerTexts(),
  };
  await blocked.screenshot({ path: `${OUT}/error-datos.png` });
  await blocked.close();

  return { empty, world, section, storage, errors };
}
