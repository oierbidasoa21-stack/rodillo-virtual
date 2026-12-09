// T23 · juego final de capturas para el usuario: cada pantalla a 1280×900, en oscuro.
// Recorre la app con t11-capturas-manual.mjs (sensores simulados, atleta de ejemplo y un
// historial inventado sembrado solo en el navegador de prueba) y añade las pantallas que el
// manual captura por partes o a página completa: Ajustes y Sensores, a 1280×900.
// Después, renombrar a docs/contexto/pruebas/capturas/t23-final-<pantalla>.png (ver
// docs/contexto/fases/t23-rediseno.md). Nada del usuario.
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> DSF=1 node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
import manual from './t11-capturas-manual.mjs';

const OUT = process.env.OUT ?? '.';
const tab = (page, name) => page.getByRole('tab', { name }).first();

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const result = await manual(page);

  await tab(page, 'Ajustes').click();
  await page.clock.runFor(500);
  await page.screenshot({ path: `${OUT}/ajustes.png` });

  await tab(page, 'Sensores').click();
  await page.clock.runFor(500);
  await page.screenshot({ path: `${OUT}/sensores.png` });

  return { ...result, errors };
}
