// Fase 15b · esfuerzo percibido (#62, paso a). Hace una sesión de la biblioteca con el
// reloj adelantado (sin sensores: más de 1 minuto para que se guarde), marca «7» en
// «¿Cómo de duro ha sido?», recarga y comprueba en el detalle del historial que sigue
// marcado; después lo quita pulsando otra vez. Atleta de ejemplo, nada personal.
// Guarda la captura del manual 26-esfuerzo (la tarjeta del resumen).
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';

const storedRpe = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('rodillo-virtual');
        open.onsuccess = () => {
          const all = open.result.transaction('history').objectStore('history').getAll();
          all.onsuccess = () => resolve(all.result.map((s) => s.rpe ?? null));
        };
      }),
  );

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.install();
  await page.reload();
  await page.clock.runFor(1_000);

  // Una sesión de la biblioteca, 7 minutos, y terminar.
  await page.getByRole('tab', { name: 'Sesiones' }).click();
  await page.clock.runFor(300);
  await page.getByRole('button', { name: 'Empezar' }).first().click();
  await page.locator('.controls .btn.primary').click();
  await page.clock.runFor(420_000);
  await page.getByRole('button', { name: 'Terminar' }).click();
  await page.getByRole('button', { name: /Terminar\? Pulsa otra vez/ }).click();
  await page.clock.runFor(1_000);

  const picker = page.getByRole('group', { name: 'Esfuerzo percibido' });
  await picker.waitFor();
  const before = await picker.innerText();
  await picker.getByRole('button', { name: /^7:/ }).click();
  await page.clock.runFor(500);
  // La tarjeta de Strava también sale; la captura es solo la del esfuerzo.
  await picker.screenshot({ path: `${OUT}/26-esfuerzo.png` });
  const after = await picker.innerText();
  await page.locator('.sheet-top .btn.primary').first().click();

  // Tras recargar, en el detalle del historial sigue marcado.
  await page.reload();
  await page.clock.runFor(1_500);
  await page.getByRole('tab', { name: 'Historial' }).click();
  await page.clock.runFor(500);
  await page.locator('tr.clickable').first().click();
  const detail = page.getByRole('group', { name: 'Esfuerzo percibido' });
  await detail.waitFor();
  const pressed = await detail.locator('[aria-pressed="true"]').innerText();
  const storedAfterReload = await storedRpe(page);
  // Pulsar otra vez lo quita.
  await detail.getByRole('button', { name: /^7:/ }).click();
  await page.clock.runFor(500);
  const storedAfterClear = await storedRpe(page);
  return { before, after, pressed, storedAfterReload, storedAfterClear, errors };
}
