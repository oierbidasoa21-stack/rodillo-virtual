// Fase 15b · exportar FIT (#61). Hace una sesión de la biblioteca con el reloj adelantado
// (sin sensores; atleta de ejemplo), abre su detalle en el historial, pulsa «Descargar FIT»
// y «Exportar TCX», y decodifica el FIT con el SDK oficial de Garmin (dependencia de
// desarrollo, solo aquí): integridad, número de registros y totales frente al TCX.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const OUT = process.env.OUT ?? '.';
const require = createRequire(new URL('../../../../package.json', import.meta.url));

async function download(page, button) {
  const [dl] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const path = `${OUT}/${dl.suggestedFilename()}`;
  await dl.saveAs(path);
  return { name: dl.suggestedFilename(), bytes: await readFile(path) };
}

export default async function run(page) {
  const { Decoder, Stream } = await import(require.resolve('@garmin/fitsdk'));
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.clock.install();
  await page.reload();
  await page.clock.runFor(1_000);

  await page.getByRole('tab', { name: 'Sesiones' }).click();
  await page.clock.runFor(300);
  await page.getByRole('button', { name: 'Empezar' }).first().click();
  await page.locator('.controls .btn.primary').click();
  await page.clock.runFor(180_000);
  await page.getByRole('button', { name: 'Terminar' }).click();
  await page.getByRole('button', { name: /Terminar\? Pulsa otra vez/ }).click();
  await page.clock.runFor(1_000);
  await page.locator('.sheet-top .btn.primary').first().click();

  await page.getByRole('tab', { name: 'Historial' }).click();
  await page.clock.runFor(500);
  await page.locator('tr.clickable').first().click();
  const fit = await download(page, page.getByRole('button', { name: 'Descargar FIT' }));
  const tcx = await download(page, page.getByRole('button', { name: 'Exportar TCX' }));

  const decoder = new Decoder(Stream.fromByteArray(Array.from(fit.bytes)));
  const isFit = decoder.isFIT();
  const integrity = decoder.checkIntegrity();
  const { messages, errors: decodeErrors } = decoder.read();
  const session = messages.sessionMesgs?.[0] ?? {};
  const text = tcx.bytes.toString('utf8');
  return {
    fitName: fit.name,
    tcxName: tcx.name,
    isFit,
    integrity,
    decodeErrors: decodeErrors.map(String),
    records: messages.recordMesgs?.length ?? 0,
    tcxTrackpoints: (text.match(/<Trackpoint>/g) ?? []).length,
    fitElapsed: session.totalElapsedTime,
    tcxElapsed: Number(/<TotalTimeSeconds>(\d+)</.exec(text)?.[1]),
    fitKcal: session.totalCalories,
    tcxKcal: Number(/<Calories>(\d+)</.exec(text)?.[1]),
    sport: session.sport,
    errors,
  };
}
