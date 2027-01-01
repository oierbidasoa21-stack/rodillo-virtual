/**
 * «Medir rendimiento» (T26): statistics of a fixed 3D run and the report the user
 * copies. Pure: the samples come from the canvas (ui/world/PerfProbe).
 *
 * fps are only meaningful on the user's own computer. Where the 3D is drawn by
 * software (a cloud machine, or Chrome without hardware acceleration) the report says
 * so, and the figures to compare are draw calls, triangles, memory and CPU time.
 */

/** One frame, as the probe measured it. */
export interface FrameSample {
  /** Time since the previous frame started (what sets the fps), in ms. */
  intervalMs: number;
  /** Main-thread time of this frame: from the first useFrame callback to the end of the render call, in ms. */
  cpuMs: number;
  /** Draw calls of the frame (shadow map passes included). */
  calls: number;
  triangles: number;
}

export interface FrameStats {
  frames: number;
  /** Frames per second over the whole run: frames / total time. */
  fpsMean: number;
  /**
   * The «1 % low»: fps of the slowest 1 % of frames (the mean of their intervals).
   * What is felt as stutter, which the mean hides.
   */
  fpsLow1: number;
  intervalMedianMs: number;
  intervalP95Ms: number;
  cpuMeanMs: number;
  cpuP95Ms: number;
  cpuMaxMs: number;
  callsMean: number;
  callsMax: number;
  trianglesMean: number;
  trianglesMax: number;
}

/** Value at quantile q (0–1) of values already sorted, by nearest rank. */
function quantileSorted(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.ceil(q * sorted.length) - 1;
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank))] ?? 0;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/**
 * Statistics of a run. Intervals over half a second (a hidden tab, the canvas being
 * created) are left out, like in the fps counter, so they do not read as a slow
 * computer. Null without frames.
 */
export function frameStats(samples: readonly FrameSample[]): FrameStats | null {
  const frames = samples.filter((s) => s.intervalMs > 0 && s.intervalMs <= 500);
  if (frames.length === 0) return null;
  const intervals = frames.map((s) => s.intervalMs).sort((a, b) => a - b);
  const cpu = frames.map((s) => s.cpuMs).sort((a, b) => a - b);
  const totalMs = intervals.reduce((a, b) => a + b, 0);
  const worstCount = Math.max(1, Math.floor(intervals.length / 100));
  const worstMeanMs = mean(intervals.slice(intervals.length - worstCount));
  const calls = frames.map((s) => s.calls);
  const triangles = frames.map((s) => s.triangles);
  return {
    frames: frames.length,
    fpsMean: (frames.length * 1000) / totalMs,
    fpsLow1: 1000 / worstMeanMs,
    intervalMedianMs: quantileSorted(intervals, 0.5),
    intervalP95Ms: quantileSorted(intervals, 0.95),
    cpuMeanMs: mean(cpu),
    cpuP95Ms: quantileSorted(cpu, 0.95),
    cpuMaxMs: cpu[cpu.length - 1] ?? 0,
    callsMean: mean(calls),
    callsMax: Math.max(...calls),
    trianglesMean: mean(triangles),
    trianglesMax: Math.max(...triangles),
  };
}

// How browsers name a renderer that draws without the graphics card.
const SOFTWARE_RENDERERS = [
  /swiftshader/i,
  /llvmpipe/i,
  /softpipe/i,
  /microsoft basic render/i,
  /software/i,
];

/** The 3D is being drawn by the processor, not the graphics card. */
export function isSoftwareRenderer(renderer: string): boolean {
  return SOFTWARE_RENDERERS.some((re) => re.test(renderer));
}

export interface PerfReportInput {
  appVersion: string;
  /** The day of the run, as YYYY-MM-DD. */
  date: string;
  /** Browser and system, without anything personal: «Chrome 131 · Windows». */
  browser: string;
  cores: number | null;
  /** GPU as WebGL reports it (unmasked when the browser allows). */
  renderer: string;
  vendor: string;
  webgl2: boolean;
  maxTextureSize: number;
  routeName: string;
  seconds: number;
  /** The quality level the run used (its label), with the automatic quality off. */
  qualityLabel: string;
  canvasPx: { width: number; height: number };
  /** Pixel ratio the canvas drew at, and the screen's. */
  dpr: number;
  screenDpr: number;
  stats: FrameStats;
  memory: { geometries: number; textures: number; programs: number };
  /** JavaScript heap in use (Chrome only), in bytes. */
  jsHeapBytes: number | null;
}

const num = (x: number, digits = 0) =>
  x.toLocaleString('es-ES', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** What to do when the 3D runs by software. Chrome on Windows, the app's only target. */
export const SOFTWARE_HELP = [
  'El 3D se está dibujando por software, con el procesador y no con la tarjeta gráfica: así no puede ir fluido.',
  'Para activar la aceleración en Chrome:',
  '1. Abre chrome://settings/system y activa «Usar aceleración gráfica cuando esté disponible». Reinicia Chrome.',
  '2. Abre chrome://gpu: en «Graphics Feature Status», WebGL debe decir «Hardware accelerated».',
  '3. Si el portátil tiene dos gráficas, en Windows ve a Configuración → Sistema → Pantalla → Gráficos, elige Chrome y márcalo como «Alto rendimiento».',
  '4. Si sigue igual, actualiza el controlador de la tarjeta gráfica desde la web de su fabricante.',
];

/** The report as plain text, to copy and paste. Spanish, like the rest of the app. */
export function formatPerfReport(r: PerfReportInput): string {
  const s = r.stats;
  const software = isSoftwareRenderer(r.renderer);
  const lines = [
    'Rodillo Virtual · informe de rendimiento del 3D',
    `Versión ${r.appVersion} · ${r.date}`,
    '',
    `Navegador: ${r.browser}${r.cores ? ` · ${r.cores} núcleos` : ''}`,
    `Gráfica: ${r.renderer}${r.vendor && !r.renderer.includes(r.vendor) ? ` (${r.vendor})` : ''}`,
    `Dibujo: ${software ? 'POR SOFTWARE (sin la tarjeta gráfica)' : 'con la tarjeta gráfica'} · ${
      r.webgl2 ? 'WebGL 2' : 'WebGL 1'
    } · textura máxima ${num(r.maxTextureSize)} px`,
    '',
    `Prueba: ${r.routeName}, ${num(r.seconds)} s, calidad ${r.qualityLabel}, sin calidad automática`,
    `Lienzo: ${num(r.canvasPx.width)}×${num(r.canvasPx.height)} px a ${num(r.dpr, 2)}× (pantalla ${num(
      r.screenDpr,
      2,
    )}×)`,
    '',
    `Imágenes por segundo: media ${num(s.fpsMean)} · 1 % peor ${num(s.fpsLow1)} (${num(s.frames)} fotogramas)`,
    `Tiempo entre fotogramas: mediana ${num(s.intervalMedianMs, 1)} ms · p95 ${num(s.intervalP95Ms, 1)} ms`,
    `CPU por fotograma: media ${num(s.cpuMeanMs, 1)} ms · p95 ${num(s.cpuP95Ms, 1)} ms · máximo ${num(
      s.cpuMaxMs,
      1,
    )} ms`,
    `Draw calls: media ${num(s.callsMean)} · máximo ${num(s.callsMax)}`,
    `Triángulos: media ${num(s.trianglesMean)} · máximo ${num(s.trianglesMax)}`,
    `En la gráfica: ${num(r.memory.geometries)} geometrías, ${num(r.memory.textures)} texturas, ${num(
      r.memory.programs,
    )} programas`,
  ];
  if (r.jsHeapBytes !== null) {
    lines.push(`Memoria de JavaScript: ${num(r.jsHeapBytes / (1024 * 1024))} MB`);
  }
  if (software) {
    lines.push(
      '',
      'Con el dibujo por software, los fps no dicen cómo iría con la tarjeta gráfica.',
      ...SOFTWARE_HELP,
    );
  }
  return lines.join('\n');
}

/** «Chrome 131 · Windows» from the user agent: browser, major version and system, nothing else. */
export function describeBrowser(userAgent: string): string {
  const major = (re: RegExp) => re.exec(userAgent)?.[1] ?? null;
  const chrome = major(/Chrome\/(\d+)/);
  const edge = major(/Edg\/(\d+)/);
  const electron = major(/Electron\/(\d+)/);
  const firefox = major(/Firefox\/(\d+)/);
  let browser = 'Navegador desconocido';
  if (electron) browser = `Electron ${electron} (Chromium ${chrome ?? '?'})`;
  else if (edge) browser = `Edge ${edge}`;
  else if (chrome)
    browser = `${/HeadlessChrome/.test(userAgent) ? 'Chrome sin ventana' : 'Chrome'} ${chrome}`;
  else if (firefox) browser = `Firefox ${firefox}`;
  let system = 'sistema desconocido';
  if (/Windows/.test(userAgent)) system = 'Windows';
  else if (/Mac OS X/.test(userAgent)) system = 'macOS';
  else if (/Linux/.test(userAgent)) system = 'Linux';
  return `${browser} · ${system}`;
}
