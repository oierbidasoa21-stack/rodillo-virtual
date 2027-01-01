// T26 · 1: «Medir rendimiento». Abre Ajustes, elige la calidad (QUALITY: low, medium o
// high; por defecto, la que haya), pulsa «Medir rendimiento» y espera al informe. Devuelve
// su texto y guarda t26-informe.png (1280×900). Sin sensores ni nada del usuario: la
// medición es una demo por una ruta inventada.
// En la nube no hay GPU: el informe dirá «POR SOFTWARE» y sus fps no valen como los de un
// portátil; lo que se compara son draw calls, triángulos, memoria y ms de CPU.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> [QUALITY=high] node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  const skip = page.locator('.onboarding').getByRole('button', { name: 'Saltar' });
  if (await skip.isVisible({ timeout: 3000 }).catch(() => false)) await skip.click();
  await page.getByRole('tab', { name: 'Ajustes' }).first().click();
  const button = page.getByRole('button', { name: 'Medir rendimiento' });
  await button.waitFor();
  if (process.env.QUALITY) await page.locator('#graphics').selectOption(process.env.QUALITY);
  const startedAt = Date.now();
  await button.click();
  const countdown = await page
    .locator('.bench-status')
    .innerText({ timeout: 20_000 })
    .catch(() => null);
  await page.locator('.perf-report').waitFor({ timeout: 120_000 });
  const text = await page.locator('.perf-text').innerText();
  await page.screenshot({ path: `${OUT}/t26-informe.png` });
  const software = await page.locator('.perf-report .msg.error').count();
  // «Copiar informe»: what lands in the clipboard is the report.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copiar informe' }).click();
  await page.getByText('Copiado.').waitFor();
  const copied = (await page.evaluate(() => navigator.clipboard.readText())) === text;
  await page.getByRole('button', { name: 'Cerrar' }).click();
  const closed = (await page.locator('.perf-report').count()) === 0;
  return {
    seconds: Math.round((Date.now() - startedAt) / 1000),
    countdown,
    software: software > 0,
    copied,
    closed,
    text,
    errors,
  };
}
