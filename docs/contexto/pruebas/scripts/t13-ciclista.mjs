// T13 · Ciclista realista: rendimiento de la Demo 3D en las tres calidades, para
// comparar una versión con otra (la misma medida antes y después del cambio).
// Mide los fotogramas por segundo durante 5 s tras 6 s de calentamiento, con sensores
// de demo y nada guardado. En un navegador headless sin GPU la cifra es baja (render
// por software): sirve para comparar, no como valor absoluto.
// Uso: npm run build && npx vite preview --port 4173
//      node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const tab = (page, name) =>
  page
    .getByRole('tab', { name })
    .or(page.getByRole('button', { name, exact: true }))
    .first();

async function fps(page, ms) {
  return page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        let frames = 0;
        const start = performance.now();
        const step = () => {
          frames++;
          if (performance.now() - start < ms) requestAnimationFrame(step);
          else resolve(Math.round((frames / (performance.now() - start)) * 10_000) / 10);
        };
        requestAnimationFrame(step);
      }),
    ms,
  );
}

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  const result = {};
  for (const quality of ['Alta', 'Media', 'Baja']) {
    await tab(page, 'Ajustes').click();
    await page.locator('#graphics').selectOption({ label: quality });
    await tab(page, 'Rutas').click();
    await page.getByRole('button', { name: 'Ver demo 3D' }).click();
    await page.locator('canvas').waitFor({ timeout: 30_000 });
    await page.waitForTimeout(6_000);
    result[quality] = await fps(page, 5_000);
    await page.getByRole('button', { name: 'Salir de la demo' }).click();
  }
  return { fps: result, errors };
}
