// T25 · Rendimiento de carga: tiempo hasta ver Inicio, en frío, con la CPU 4× más lenta.
// Uso: [MBPS=10] node t25-carga.mjs <url> [veces]   (p. ej. http://localhost:4173/rodillo-virtual/)
// MBPS limita la bajada (megabits/s, con 40 ms de ida y vuelta); sin él, red sin límite.
// Sirve los dos builds con el mismo servidor estático, sin compresión, para comparar.
// Cada carga, en un contexto nuevo (sin caché ni service worker). Mide:
//  - home: desde la navegación hasta que se ve la portada de Inicio;
//  - js: bytes de JavaScript descargados hasta ese momento.
import { chromium } from 'playwright';

const url = process.argv[2];
const runs = Number(process.argv[3] ?? 7);
const browser = await chromium.launch();
const homes = [];
let bytes = 0;
for (let i = 0; i < runs; i++) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  if (process.env.MBPS) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 40,
      downloadThroughput: (Number(process.env.MBPS) * 1e6) / 8,
      uploadThroughput: 5e6 / 8,
    });
  }
  let js = 0;
  let done = false;
  // Size from the header (the static server sends it, without compression), counted
  // as each response arrives, so nothing after Home sneaks in.
  page.on('response', (r) => {
    if (done || !r.url().endsWith('.js')) return;
    js += Number(r.headers()['content-length'] ?? 0);
  });
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'commit' });
  await page.locator('#hero-title').first().waitFor();
  homes.push(Date.now() - t0);
  done = true;
  bytes = js;
  await context.close();
}
await browser.close();
homes.sort((a, b) => a - b);
console.log(
  JSON.stringify({
    runs,
    medianMs: homes[Math.floor(runs / 2)],
    minMs: homes[0],
    maxMs: homes[runs - 1],
    jsKB: Math.round(bytes / 1024),
  }),
);
