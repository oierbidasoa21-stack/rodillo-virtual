// T26 · 5: la vista 3D se recupera si la tarjeta gráfica pierde el contexto WebGL.
// Con la demo 3D (ruta inventada, sensores simulados): pierde el contexto con
// WEBGL_lose_context, comprueba el aviso y que el lienzo se vuelve a crear; una segunda
// vez sin devolverlo (se rehace a los 5 s); a la tercera, el aviso de error con «Seguir
// en 2D», y que la demo sigue en 2D.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';

const lose = (page, restoreAfterMs) =>
  page
    .locator('canvas')
    .first()
    .evaluate((c, ms) => {
      const gl = c.getContext('webgl2') ?? c.getContext('webgl');
      const ext = gl?.getExtension('WEBGL_lose_context');
      if (!ext) return false;
      ext.loseContext();
      if (ms !== null) setTimeout(() => ext.restoreContext(), ms);
      return true;
    }, restoreAfterMs);

const mark = (page) =>
  page
    .locator('canvas')
    .first()
    .evaluate((c) => {
      c.dataset.old = '1';
    });

const rebuilt = (page) =>
  page.waitForFunction(
    () => {
      const c = document.querySelector('.world-stage canvas');
      return !!c && !c.dataset.old && c.width > 0;
    },
    undefined,
    { timeout: 20_000 },
  );

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  const skip = page.locator('.onboarding').getByRole('button', { name: 'Saltar' });
  if (await skip.isVisible({ timeout: 3000 }).catch(() => false)) await skip.click();
  await page.locator('.topnav').getByRole('tab', { name: 'Rutas' }).click();
  await page.getByRole('button', { name: 'Ver demo 3D' }).first().click();
  await page.locator('.world-stage canvas').waitFor({ timeout: 30_000 });
  await page.waitForTimeout(4000);
  const result = {};

  // 1: the browser gives the context back after 1 s.
  await mark(page);
  result.first = await lose(page, 1000);
  const notice = page.locator('.world-context-lost');
  result.noticeShown = await notice
    .waitFor({ timeout: 2000 })
    .then(() => true)
    .catch(() => false);
  result.noticeText = result.noticeShown ? await notice.innerText() : null;
  await page.screenshot({ path: `${OUT}/t26-contexto-aviso.png` });
  await rebuilt(page);
  result.rebuiltAfterRestore = true;
  result.noticeGone = await notice
    .waitFor({ state: 'hidden', timeout: 3000 })
    .then(() => true)
    .catch(() => false);
  const d1 = await page.locator('.world-hud').innerText();

  // 2: it never gives it back: rebuilt after 5 s anyway.
  await page.waitForTimeout(2000);
  await mark(page);
  const t0 = Date.now();
  result.second = await lose(page, null);
  await rebuilt(page);
  result.secondRebuiltAfterMs = Date.now() - t0;
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT}/t26-contexto-recuperada.png` });
  const d2 = await page.locator('.world-hud').innerText();
  result.rideWentOn = d1 !== d2;

  // 3: the third loss within 5 minutes gives up and offers 2D.
  result.third = await lose(page, null);
  const panel = page.locator('.world-stage .error-panel');
  await panel.waitFor({ timeout: 5000 });
  result.panelTitle = await panel.locator('h2').innerText();
  await page.screenshot({ path: `${OUT}/t26-contexto-error.png` });
  await panel.getByRole('button', { name: 'Seguir en 2D' }).click();
  result.in2d = await page.getByRole('button', { name: 'Vista 3D' }).isVisible();
  result.errors = errors;
  return result;
}
