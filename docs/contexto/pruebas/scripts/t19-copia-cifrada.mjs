// T19 · paso 3: copia cifrada por la interfaz. Exporta una copia cifrada con una contraseña
// inventada, comprueba que el archivo no deja leer nada (y que lleva sal, IV y 600 000
// iteraciones), la importa con una contraseña mal escrita (error claro) y con la buena (sale
// el resumen de la copia), y cancela sin reemplazar nada. Datos de la app recién abierta:
// nada del usuario.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
import { readFile } from 'node:fs/promises';

const OUT = process.env.OUT ?? '.';
const PASSWORD = 'contraseña de prueba';

const tab = (page, name) =>
  page
    .getByRole('tab', { name })
    .or(page.getByRole('button', { name, exact: true }))
    .first();

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  const out = {};

  await tab(page, 'Ajustes').click();
  await page.getByLabel('Cifrar con contraseña').check();
  const exportBtn = page.getByRole('button', { name: /Exportar copia cifrada/ });
  // Too short, then different: the button stays off and says why.
  await page.locator('#backup-password').fill('corta');
  out.shortDisabled = await exportBtn.isDisabled();
  await page.locator('#backup-password').fill(PASSWORD);
  await page.locator('#backup-password-again').fill(PASSWORD + 'x');
  out.mismatchDisabled = await exportBtn.isDisabled();
  await page.locator('#backup-password-again').fill(PASSWORD);
  await page.locator('#backup-password').scrollIntoViewIfNeeded();
  await page
    .locator('section, .card')
    .filter({ has: page.locator('#backup-password') })
    .first()
    .screenshot({ path: `${OUT}/t19-copia-cifrada.png` });

  const [download] = await Promise.all([page.waitForEvent('download'), exportBtn.click()]);
  out.fileName = download.suggestedFilename();
  const path = `${OUT}/${out.fileName}`;
  await download.saveAs(path);
  const text = await readFile(path, 'utf8');
  const env = JSON.parse(text);
  out.envelope = {
    format: env.format,
    kdf: env.kdf,
    iterations: env.iterations,
    saltBytes: Buffer.from(env.salt, 'base64').length,
    ivBytes: Buffer.from(env.iv, 'base64').length,
  };
  // Nothing of the backup is readable in the file (its usual fields would show).
  out.readable = /workouts|history|settings/.test(text);
  out.passwordsCleared = (await page.locator('#backup-password').inputValue()) === '';

  // Import: wrong password, then the right one.
  // The file input next to «Importar copia» (Ajustes has another one, for athlete.json).
  await page
    .locator('.actions', { has: page.getByRole('button', { name: 'Importar copia' }) })
    .locator('input[type=file]')
    .setInputFiles(path);
  await page.locator('#backup-unlock').fill('mal escrita');
  await page.getByRole('button', { name: 'Abrir', exact: true }).click();
  out.wrong = await page.locator('.msg.error').first().innerText();
  await page.locator('#backup-unlock').fill(PASSWORD);
  await page.getByRole('button', { name: 'Abrir', exact: true }).click();
  const summary = page.locator('.msg[role=status]').filter({ hasText: 'Copia' }).first();
  await summary.waitFor({ timeout: 30_000 });
  out.summary = (await summary.innerText()).slice(0, 160);
  await summary.getByRole('button', { name: 'Cancelar' }).click();
  return { ...out, errors };
}
