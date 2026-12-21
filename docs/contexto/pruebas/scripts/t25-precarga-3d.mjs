// T25 · Precarga del 3D al entrar en «Rodar»: tiempo desde «Empezar» (sesión libre)
// hasta que desaparece «Cargando el mundo 3D…» (el código del 3D ya está), y hasta ver
// el lienzo. Entra en Rodar, espera PAUSA ms (lo que tarda en elegir) y empieza. Sin
// service worker (como en la primera visita, antes de que se instale, que si no ya
// descarga el 3D por su cuenta) y con la CPU 4× más lenta. Con sensores simulados (Ajustes → Desarrollo), sin nada del usuario.
// Uso: [MBPS=10] [PAUSA=3000] node t25-precarga-3d.mjs <url> [veces]
import { chromium } from 'playwright';

const url = process.argv[2];
const runs = Number(process.argv[3] ?? 5);
const pause = Number(process.env.PAUSA ?? 3000);
const browser = await chromium.launch();
const times = [];
const codes = [];
for (let i = 0; i < runs; i++) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (process.env.MBPS) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 40,
      downloadThroughput: (Number(process.env.MBPS) * 1e6) / 8,
      uploadThroughput: 5e6 / 8,
    });
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(url);
  const skip = page.locator('.onboarding').getByRole('button', { name: 'Saltar' });
  if (await skip.isVisible({ timeout: 3000 }).catch(() => false)) await skip.click();
  await page.getByRole('tab', { name: 'Ajustes' }).first().click();
  await page.locator('#simulate').check();
  await page.getByRole('tab', { name: 'Sensores' }).first().click();
  {
    // Sections load on demand (T25): wait for the cards. Exact, so the top bar's
    // «…sin conectar» button does not match.
    const connect = page.getByRole('button', { name: 'Conectar', exact: true });
    await connect.first().waitFor();
    // Each click turns its button into «Desconectar»: always take the first one left.
    for (let i = 0; i < 3 && (await connect.count()); i++) await connect.first().click();
  }
  await page.waitForTimeout(1500);
  await page.getByRole('tab', { name: 'Rodar' }).click();
  await page.waitForTimeout(pause);
  const t0 = Date.now();
  await page.getByRole('button', { name: /Sesión libre/ }).click();
  await page.locator('.world-stage').waitFor({ timeout: 60000 });
  await page.locator('.world-loading').waitFor({ state: 'detached', timeout: 60000 });
  codes.push(Date.now() - t0);
  await page.locator('.world-stage canvas').first().waitFor({ timeout: 60000 });
  times.push(Date.now() - t0);
  await context.close();
}
await browser.close();
times.sort((a, b) => a - b);
codes.sort((a, b) => a - b);
console.log(
  JSON.stringify({
    runs,
    pause,
    codeMedianMs: codes[Math.floor(runs / 2)],
    canvasMedianMs: times[Math.floor(runs / 2)],
  }),
);
