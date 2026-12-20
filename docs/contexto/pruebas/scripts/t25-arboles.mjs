// T25 · 8: árboles mejores y ligeros. Con el contador de fps de T24 (Ajustes → Mostrar
// fps) y la calidad automática apagada, abre la demo 3D del puerto de ejemplo en «Alta»
// y anota los fps de cada segundo durante SECONDS segundos; devuelve la media y la
// mediana, y guarda una captura. Para comparar antes y después en la misma máquina: en
// Chrome headless el 3D va por software, así que la cifra absoluta no dice nada.
// Rutas de ejemplo; nada del usuario.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> TREE_SECONDS=40 TREE_VIEW=480x420 node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';
const SECONDS = Number(process.env.TREE_SECONDS ?? 40);

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  const skip = page.locator('.onboarding').getByRole('button', { name: 'Saltar' });
  if (await skip.count()) await skip.click();
  await page.getByRole('tab', { name: 'Ajustes' }).first().click();
  await page.locator('#graphics').selectOption('high');
  await page.locator('#auto-quality').uncheck();
  await page.locator('#show-fps').check();
  await page.locator('.topnav').getByRole('tab', { name: 'Rutas' }).click();
  await page.getByLabel('Ruta de la demo').selectOption('ej-puerto');
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('.fps-badge b', { hasText: /^\d+$/ }).waitFor({ timeout: 60_000 });
  // TREE_VIEW=WxH: a smaller window, where software 3D runs fast enough for the fps to
  // show a difference (at 1280×900 it stays at about 3).
  const view = /^(\d+)x(\d+)$/.exec(process.env.TREE_VIEW ?? '');
  if (view) await page.setViewportSize({ width: Number(view[1]), height: Number(view[2]) });
  // Let the first frames (shaders, textures) pass.
  await page.waitForTimeout(5_000);
  const fps = [];
  for (let i = 0; i < SECONDS; i++) {
    await page.waitForTimeout(1_000);
    const v = Number(await page.locator('.fps-badge b').innerText());
    if (Number.isFinite(v)) fps.push(v);
  }
  await page.screenshot({ path: `${OUT}/t25-arboles.png` });
  const sorted = [...fps].sort((a, b) => a - b);
  const mean = fps.reduce((s, v) => s + v, 0) / Math.max(1, fps.length);
  return {
    samples: fps.length,
    mean: Math.round(mean * 10) / 10,
    median: sorted[Math.floor(sorted.length / 2)] ?? null,
    min: sorted[0] ?? null,
    errors,
  };
}
