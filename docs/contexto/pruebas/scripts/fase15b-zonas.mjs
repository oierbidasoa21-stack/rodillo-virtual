// Fase 15b · sugerencias de zonas (#62, paso c). Siembra en el navegador de prueba
// (nunca en datos reales) una sesión INVENTADA del «Test de umbral 30′» con pulso
// «medido» (no simulado): 15′ a 120, 10′ a 150, 20′ a 165 y 10′ a 110 ppm. Con las
// zonas del atleta de ejemplo (Z4 empieza en 26 /10″ = 156 ppm), la tarjeta de Ajustes
// debe proponer las zonas escaladas a 27,5 /10″. «Aplicar» las guarda y la tarjeta se va.
// Después, cinco sesiones suaves con esfuerzo 8: sale la pista por esfuerzo; «Descartar»
// la quita y no vuelve tras recargar. Guarda la captura del manual 27-sugerencia-zonas.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';

const seed = (page, sessions, recordings) =>
  page.evaluate(
    ({ sessions, recordings }) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('rodillo-virtual');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['history', 'recordings'], 'readwrite');
          for (const s of sessions) tx.objectStore('history').put(s);
          for (const r of recordings) tx.objectStore('recordings').put(r);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        };
      }),
    { sessions, recordings },
  );

const zonesShown = (page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('input[aria-label$=" desde"]')).map((i) => i.value),
  );

const empty = { Z1: 0, Z2: 0, Z3: 0, Z4: 0, Z5: 0, Z6: 0 };

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.waitForTimeout(500);

  // 1 · Un test de umbral inventado, de ayer.
  const startMs = Date.now() - 86_400_000;
  const hrAt = (t) => (t < 900 ? 120 : t < 1500 ? 150 : t < 2700 ? 165 : 110);
  const samples = Array.from({ length: 3300 }, (_, t) => ({
    t,
    hr: hrAt(t),
    powerW: null,
    speedKmh: null,
    cadenceRpm: null,
    distanceM: null,
    altitudeM: null,
    lat: null,
    lon: null,
  }));
  await seed(
    page,
    [
      {
        id: 'prueba-test',
        dateMs: startMs,
        workoutName: 'Test de umbral 30′',
        durationSec: 3300,
        load: 200,
        kcalEstimated: 700,
        plannedSecByZone: { ...empty, Z1: 1200, Z2: 300, Z4: 1800 },
        actualSecByZone: { ...empty, Z1: 1200, Z2: 300, Z4: 1800 },
        counts: [],
        hrMeasured: {
          secByZone: { ...empty, Z1: 900, Z3: 600, Z5: 1200 },
          belowSec: 600,
          coveredSec: 3300,
          avgBpm: 144,
          maxBpm: 165,
          simulated: false,
        },
      },
    ],
    [{ sessionId: 'prueba-test', startMs, samples }],
  );
  await page.reload();
  await page.waitForTimeout(800);
  await page.getByRole('tab', { name: 'Ajustes' }).click();
  const card = page.getByRole('region', { name: 'Sugerencia de zonas' });
  await card.waitFor({ timeout: 10_000 });
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: `${OUT}/27-sugerencia-zonas.png` });
  const testText = await card.innerText();
  const before = await zonesShown(page);
  await card.getByRole('button', { name: 'Aplicar' }).click();
  await page.waitForTimeout(500);
  const after = await zonesShown(page);
  const cardAfterApply = await card.count();
  await page.reload();
  await page.waitForTimeout(800);
  await page.getByRole('tab', { name: 'Ajustes' }).click();
  await page.waitForTimeout(800);
  const cardAfterApplyReload = await card.count();

  // 2 · Cinco sesiones suaves con esfuerzo 8 (sin pulso medido): pista por esfuerzo.
  await seed(
    page,
    [1, 2, 3, 4, 5].map((d) => ({
      id: `prueba-suave-${d}`,
      dateMs: Date.now() - d * 3_600_000,
      workoutName: 'Fondo Z2',
      durationSec: 3600,
      load: 120,
      kcalEstimated: 500,
      plannedSecByZone: { ...empty, Z1: 600, Z2: 3000 },
      actualSecByZone: { ...empty, Z1: 600, Z2: 3000 },
      counts: [],
      rpe: 8,
    })),
    [],
  );
  // El test (ya aplicado) va primero y taparía la pista: se quita para verla sola.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('rodillo-virtual');
        open.onsuccess = () => {
          const tx = open.result.transaction('history', 'readwrite');
          tx.objectStore('history').delete('prueba-test');
          tx.oncomplete = () => resolve(true);
        };
      }),
  );
  await page.reload();
  await page.waitForTimeout(800);
  await page.getByRole('tab', { name: 'Ajustes' }).click();
  await card.waitFor({ timeout: 10_000 });
  const effortText = await card.innerText();
  const effortHasApply = await card.getByRole('button', { name: 'Aplicar' }).count();
  await card.getByRole('button', { name: 'Descartar' }).click();
  await page.waitForTimeout(500);
  await page.reload();
  await page.waitForTimeout(800);
  await page.getByRole('tab', { name: 'Ajustes' }).click();
  await page.waitForTimeout(800);
  const cardAfterDismiss = await card.count();

  return {
    testText,
    before,
    after,
    cardAfterApply,
    cardAfterApplyReload,
    effortText,
    effortHasApply,
    cardAfterDismiss,
    errors,
  };
}
