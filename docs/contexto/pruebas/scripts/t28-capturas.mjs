// T28 · Ciclista realista: capturas dentro de la app (Demo 3D) desde vistas fijas y una
// secuencia de pedaleo, para la aprobación visual. Necesita el build de capturas, que añade
// las vistas fijas (`src/ui/world/capture.ts`); el build normal no las tiene.
// Uso: npx vite build --mode capture && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
// Variables: CALIDAD (Alta, Media o Baja; Alta por defecto), PREFIJO (t28), FORMATO (jpg
// para JPG de calidad 92 a tamaño completo; PNG si no).
const tab = (page, name) =>
  page
    .getByRole('tab', { name })
    .or(page.getByRole('button', { name, exact: true }))
    .first();

export default async function run(page) {
  const out = process.env.OUT ?? '.';
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const quality = process.env.CALIDAD ?? 'Alta';
  const prefix = process.env.PREFIJO ?? 't28';
  await tab(page, 'Ajustes').click();
  await page.locator('#graphics').selectOption({ label: quality });
  await tab(page, 'Rutas').click();
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('canvas').waitFor({ timeout: 30_000 });
  // The model loads in the background; give it and the landscape time.
  await page.waitForTimeout(9_000);
  const shots = [];
  const shoot = async (name, view, waitMs = 900) => {
    await page.evaluate((v) => {
      window.__rvCapture = v;
    }, view);
    await page.waitForTimeout(waitMs);
    const jpg = process.env.FORMATO === 'jpg';
    const file = `${out}/${prefix}-${name}.${jpg ? 'jpg' : 'png'}`;
    await page
      .locator('canvas')
      .first()
      .screenshot(jpg ? { path: file, type: 'jpeg', quality: 92 } : { path: file });
    shots.push(file);
  };
  const still = { timeSec: 4 };
  // What the rider sees: the ride camera, with the HUD.
  await shoot('marcha', { ...still });
  // The fixed views without the HUD, so nothing covers the rider.
  // (Through the CSSOM: the CSP blocks inline style tags.)
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('.world-hud, .ride-badges')) {
      el.style.visibility = 'hidden';
    }
  });
  await shoot('marcha-sin-hud', { ...still });
  await shoot('lado', { ...still, camera: 'side', crankRad: Math.PI / 2 });
  await shoot('tres-cuartos', { ...still, camera: 'threeQuarter', crankRad: Math.PI / 2 });
  await shoot('espalda-cerca', { ...still, camera: 'backClose', crankRad: Math.PI / 2 });
  await shoot('cara', { ...still, camera: 'face', crankRad: Math.PI / 2 });
  await shoot('manos', { ...still, camera: 'hands', crankRad: Math.PI / 2 });
  for (let k = 0; k < 8; k++) {
    await shoot(`pedaleo-${k}`, { ...still, camera: 'legs', crankRad: (k / 8) * 2 * Math.PI }, 500);
  }
  await page.evaluate(() => {
    window.__rvCapture = undefined;
  });
  return { quality, shots, errors };
}
