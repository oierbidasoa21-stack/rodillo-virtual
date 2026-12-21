// T25 · cierre: la captura del juego final que no sale de otro script, el asistente de
// primera vez sobre Inicio, en una instalación nueva (oscuro, 1280×900). Las demás salen
// de otros scripts, a DSF=1, y se renombran a t25-final-*.png:
//   demo-paisaje   ← t25-demo-clara (t25-demo-paisaje.png)
//   fantasma       ← t25-fantasma
//   importar-ruta  ← t25-kml-tcx (t25-sin-altitud-pagina.png)
//   atajos         ← t25-atajos
//   edificios-osm  ← fase11-edificios (24-edificios-3d.png)
//   arboles        ← t25-arboles
//   error-3d       ← t25-errores
// Uso: npm run build && npx vite preview --port 4173
//      OUT=<carpeta> node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const OUT = process.env.OUT ?? '.';

export default async function run(page) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.reload();
  const guide = page.locator('.onboarding');
  await guide.waitFor();
  await page.waitForTimeout(1500); // the Home scene behind it
  await page.screenshot({ path: `${OUT}/t25-final-asistente.png` });
  return { steps: await guide.locator('.onboarding-steps li').count() };
}
