// T19 · paso 4: recordatorio de copia por la interfaz.
// - Con el historial vacío, Inicio no avisa.
// - Con una sesión inventada sembrada en IndexedDB (solo en el navegador de prueba) y ninguna
//   copia, Inicio avisa; «Exportar ahora» lleva a Ajustes, donde también sale el aviso.
// - «Ahora no» lo esconde, también tras recargar.
// - Quitado el «Ahora no», exportar una copia lo hace desaparecer.
// Nada del usuario. Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';

const tab = (page, name) =>
  page
    .getByRole('tab', { name })
    .or(page.getByRole('button', { name, exact: true }))
    .first();

/** Seeds one invented session in the history (the CSP forbids eval: a real function). */
const seedSession = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('rodillo-virtual');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('history', 'readwrite');
          const zones = { Z1: 0, Z2: 1800, Z3: 0, Z4: 0, Z5: 0, Z6: 0 };
          tx.objectStore('history').put({
            id: 'seed-1',
            dateMs: Date.now() - 86_400_000,
            workoutName: 'Rodaje inventado',
            durationSec: 1800,
            load: 60,
            kcalEstimated: 270,
            plannedSecByZone: zones,
            actualSecByZone: zones,
            counts: [],
          });
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        };
      }),
  );

/** Takes the «Ahora no» away, as if the week had passed. */
const clearSnooze = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('rodillo-virtual');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite');
          const store = tx.objectStore('settings');
          const req = store.getAll();
          req.onsuccess = () => {
            for (const row of req.result) {
              row.backupReminderSnoozedUntilMs = null;
              store.put(row);
            }
          };
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        };
      }),
  );

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  const out = {};
  const reminder = page.locator('.backup-reminder');

  await tab(page, 'Inicio').click();
  await page.waitForTimeout(1000);
  out.emptyHistoryShows = await reminder.isVisible();

  await seedSession(page);
  await page.reload();
  await tab(page, 'Inicio').click();
  await reminder.waitFor({ timeout: 10_000 });
  out.homeText = (await reminder.innerText()).split('\n')[0];
  await reminder.screenshot({ path: `${OUT}/t19-recordatorio.png` });

  await reminder.getByRole('button', { name: 'Exportar ahora' }).click();
  await page.locator('.backup-reminder').waitFor({ timeout: 5_000 });
  out.settingsShows = await page.locator('.backup-reminder').isVisible();
  out.settingsHasExportButton = await page
    .locator('.backup-reminder')
    .getByRole('button', { name: 'Exportar ahora' })
    .isVisible();

  await page.locator('.backup-reminder').getByRole('button', { name: 'Ahora no' }).click();
  out.hiddenAfterSnooze = !(await page.locator('.backup-reminder').isVisible());
  await page.waitForTimeout(500); // the save to IndexedDB is asynchronous
  await page.reload();
  await tab(page, 'Inicio').click();
  await page.waitForTimeout(1000);
  out.hiddenAfterReload = !(await reminder.isVisible());

  // Take the snooze away (as if a week had passed), then export: the notice goes for good.
  await clearSnooze(page);
  await page.reload();
  await tab(page, 'Ajustes').click();
  await page.locator('.backup-reminder').waitFor({ timeout: 10_000 });
  out.backAfterSnooze = true;
  await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar copia', exact: true }).click(),
  ]);
  await page.reload();
  await tab(page, 'Inicio').click();
  await page.waitForTimeout(1000);
  out.hiddenAfterExport = !(await reminder.isVisible());
  return { ...out, errors };
}
