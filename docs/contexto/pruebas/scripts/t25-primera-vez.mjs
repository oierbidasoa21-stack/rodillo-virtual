// T25 · 3: asistente de la primera vez en Inicio. En un navegador nuevo sale; el paso 1
// guarda el peso, el 2 activa los sensores simulados, «Terminar» lo cierra y, tras
// recargar, no vuelve. Atleta de ejemplo; nada del usuario.
// Uso: npm run build && npx vite preview --port 4173
//      node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
// Settings are written to IndexedDB a moment after each click: wait before reloading.
export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.waitForTimeout(1000);
  const shown = await page.locator('.onboarding').count();
  await page.locator('#onb-weight').fill('72');
  await page.locator('#onb-weight').blur();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page
    .locator('.onboarding')
    .screenshot({ path: `${process.env.OUT ?? '.'}/t25-primera-vez.png` });
  await page.getByRole('button', { name: 'Usar sensores simulados' }).click();
  const step3 = await page.locator('.onboarding h2').innerText();
  await page.getByRole('button', { name: 'Terminar' }).click();
  await page.waitForTimeout(500);
  await page.reload();
  await page.waitForTimeout(1000);
  const after = await page.locator('.onboarding').count();
  await page.getByRole('tab', { name: 'Ajustes' }).first().click();
  const weight = await page.locator('#weight').inputValue();
  const sim = await page.locator('#simulate').isChecked();
  return { shown, step3, after, weight, sim, errors };
}
