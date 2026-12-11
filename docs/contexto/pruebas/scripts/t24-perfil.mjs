// T24 · 3: perfil de la vista 3D con paisaje real de nivel 3 (ortofoto, relieve fino y
// edificios oficiales). Importa una ruta INVENTADA de unos 4 km por la costa de Hendaya
// (nunca un GPX del usuario), descarga su paisaje, abre la demo 3D en «Alta» con la calidad
// automática apagada y, durante `PERF_SECONDS` segundos, anota el tiempo de cada fotograma y las
// tareas largas del hilo principal (más de 50 ms). Devuelve p50, p95, p99 y máximo, y
// cuántos fotogramas pasan de 50 y de 100 ms. Después borra el paisaje y la ruta.
// En Chrome headless el 3D va por software: lo que importa es comparar antes y después
// con la misma máquina, no la cifra absoluta.
// Necesita conexión. Uso: npm run build && npx vite preview --port 4173
//      PERF_SECONDS=90 node <runner> http://localhost:4173/rodillo-virtual/ <este archivo>
const SECONDS = Number(process.env.PERF_SECONDS ?? 90);
// PERF_PROFILE=1: also a CPU profile of the measured seconds (best with a build without
// minifying, `npx vite build --minify false`), summed by function: the top self times.
const PROFILE = process.env.PERF_PROFILE === '1';
const NAME = 'Costa de Hendaya (inventada)';

const gpx = (name, pts) =>
  `<?xml version="1.0"?><gpx version="1.1" creator="prueba"><trk><name>${name}</name><trkseg>${pts
    .map(
      ([lat, lon, ele]) =>
        `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${ele}</ele></trkpt>`,
    )
    .join('')}</trkseg></trk></gpx>`;

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
const r1 = (v) => Math.round(v * 10) / 10;

function stats(values) {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return null;
  return {
    n: s.length,
    p50: r1(pct(s, 0.5)),
    p95: r1(pct(s, 0.95)),
    p99: r1(pct(s, 0.99)),
    max: r1(s[s.length - 1]),
    over50: s.filter((v) => v > 50).length,
    over100: s.filter((v) => v > 100).length,
  };
}

/** Self time (ms) by function name and file over a CPU profile, largest first. */
function topSelf(profile, n) {
  const byId = new Map(profile.nodes.map((node) => [node.id, node]));
  const self = new Map();
  const deltas = profile.timeDeltas;
  for (let i = 0; i < profile.samples.length; i++) {
    const node = byId.get(profile.samples[i]);
    if (!node) continue;
    const f = node.callFrame;
    const file = f.url.split('/').pop() || '';
    const key = `${f.functionName || '(anónima)'} · ${file}:${f.lineNumber + 1}`;
    self.set(key, (self.get(key) ?? 0) + (deltas[i] ?? 0) / 1000);
  }
  return [...self.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, ms]) => `${Math.round(ms)} ms · ${k}`);
}

export default async function run(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();

  // Quality «Alta», automatic quality off (when the app has it).
  await page.getByRole('tab', { name: 'Ajustes' }).first().click();
  await page.locator('#graphics').selectOption('high');
  const auto = page.locator('#auto-quality');
  if (await auto.count()) await auto.uncheck();

  // About 4 km east along the Hendaye coast, gently curved.
  const pts = [];
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    pts.push([43.3727 + 0.006 * t + 0.0008 * Math.sin(t * 9), -1.7794 + 0.045 * t, 8]);
  }
  await page.getByRole('tab', { name: 'Rutas' }).first().click();
  await page.locator('input[type=file][accept*=".gpx"]').setInputFiles({
    name: 'ruta.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(gpx(NAME, pts)),
  });
  const card = page.locator('article.card', { has: page.locator('h3', { hasText: NAME }) }).first();
  await card.waitFor();
  await card.getByRole('button', { name: 'Descargar paisaje real' }).click();
  await card.getByRole('button', { name: 'Descargar', exact: true }).click();
  await card.getByText('descargado el').waitFor({ timeout: 600_000 });
  const landscape = await card.locator('.landscape').innerText();

  await page.getByLabel('Ruta de la demo').selectOption({ label: NAME });
  await page.getByRole('button', { name: 'Ver demo 3D' }).click();
  await page.locator('canvas').first().waitFor({ timeout: 60_000 });
  // Software 3D in headless Chrome takes most of a second a frame at 1280×900, hiding
  // the spikes: PERF_VIEW=WxH measures with a smaller window (the canvas follows it).
  const view = /^(\d+)x(\d+)$/.exec(process.env.PERF_VIEW ?? '');
  if (view) await page.setViewportSize({ width: Number(view[1]), height: Number(view[2]) });
  // Let the first blocks and textures settle before measuring.
  await page.waitForTimeout(8_000);

  const cdp = PROFILE ? await page.context().newCDPSession(page) : null;
  if (cdp) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
    await cdp.send('Profiler.start');
  }
  await page.evaluate(() => {
    const w = window;
    w.__frames = [];
    w.__t0 = performance.now();
    w.__long = [];
    let last = performance.now();
    const tick = (t) => {
      w.__frames.push(t - last);
      last = t;
      w.__raf = requestAnimationFrame(tick);
    };
    w.__raf = requestAnimationFrame(tick);
    w.__obs = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__long.push(e.duration);
    });
    w.__obs.observe({ type: 'longtask', buffered: false });
  });
  await page.waitForTimeout(SECONDS * 1000);
  // PERF_SHOT=<file.png>: a picture of the view, to see that it still draws everything.
  if (process.env.PERF_SHOT) await page.screenshot({ path: process.env.PERF_SHOT });
  const raw = await page.evaluate(() => {
    const w = window;
    cancelAnimationFrame(w.__raf);
    w.__obs.disconnect();
    // The app's own measures of each piece of work (`rv:…`, T24), by name.
    const work = {};
    for (const m of performance.getEntriesByType('measure')) {
      if (!m.name.startsWith('rv:') || m.startTime < w.__t0) continue;
      (work[m.name.slice(3)] ??= []).push(m.duration);
    }
    return { frames: w.__frames.slice(1), long: w.__long, work };
  });
  let top = null;
  if (cdp) {
    const { profile } = await cdp.send('Profiler.stop');
    top = topSelf(profile, 25);
  }
  const distance = await page.locator('.hud-cell', { hasText: 'Distancia' }).innerText();

  await page.getByRole('button', { name: 'Salir de la demo' }).click();
  await page.getByRole('tab', { name: 'Rutas' }).first().click();
  const again = page
    .locator('article.card', { has: page.locator('h3', { hasText: NAME }) })
    .first();
  await again.getByRole('button', { name: 'Borrar paisaje' }).click();
  await again.getByRole('button', { name: /Pulsa otra vez/ }).click();

  return {
    seconds: SECONDS,
    view: process.env.PERF_VIEW ?? '1280x900',
    landscape,
    distance,
    frames: stats(raw.frames),
    longTasks: { count: raw.long.length, ...stats(raw.long) },
    work: Object.fromEntries(Object.entries(raw.work).map(([k, v]) => [k, stats(v)])),
    top,
    errors,
  };
}
