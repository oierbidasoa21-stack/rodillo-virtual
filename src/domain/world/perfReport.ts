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
  /** Of that, landscape work (fine ground, orthophoto) done in the frame, in ms (T26, 2). */
  jobsMs?: number;
  /** Draw calls of the frame (shadow map passes included). */
  calls: number;
  triangles: number;
  /** The tab was hidden during this interval: not a stall, and it does not count. */
  hidden?: boolean;
}

export interface FrameStats {
  /** Frames drawn with the tab in view, stalls included. */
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
  /** The CPU split (T26, 2): landscape work, and the rest (the render and the scene). */
  jobsMeanMs: number;
  jobsP95Ms: number;
  jobsMaxMs: number;
  /** Frames that did some landscape work. */
  jobFrames: number;
  renderMeanMs: number;
  renderP95Ms: number;
  callsMean: number;
  callsMax: number;
  trianglesMean: number;
  trianglesMax: number;
  /**
   * Intervals over half a second with the tab in view: real stalls. They are left out
   * of the means, so they are counted here, with the longest.
   */
  stalls: number;
  longestStallMs: number;
  /** Intervals during which the tab was hidden: left out of everything. */
  hiddenPauses: number;
  /** Frames (stalls included, hidden pauses not) that took longer than 50 and 100 ms. */
  over50: number;
  over100: number;
}

/** Value at quantile q (0–1) of values already sorted, by nearest rank. */
function quantileSorted(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.ceil(q * sorted.length) - 1;
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank))] ?? 0;
}

/** Longer than this between two frames is a stall, not a slow frame. */
export const STALL_MS = 500;

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/**
 * Statistics of a run. Intervals over half a second are left out of the fps, like in
 * the fps counter, but counted as stalls (with the longest), so a big hitch still shows;
 * CPU time, draw calls and triangles count every frame. Intervals with the tab hidden
 * are left out of everything. Null without frames in view.
 */
export function frameStats(samples: readonly FrameSample[]): FrameStats | null {
  const inView = samples.filter((s) => !s.hidden && s.intervalMs > 0);
  if (inView.length === 0) return null;
  const stalls = inView.filter((s) => s.intervalMs > STALL_MS);
  // fps without the stalls, so one hitch does not hide how it usually runs; if every
  // frame was a stall (a very slow computer), from all of them.
  const smooth = inView.filter((s) => s.intervalMs <= STALL_MS);
  const paced = smooth.length ? smooth : inView;
  const intervals = paced.map((s) => s.intervalMs).sort((a, b) => a - b);
  const totalMs = intervals.reduce((a, b) => a + b, 0);
  const worstCount = Math.max(1, Math.floor(intervals.length / 100));
  const worstMeanMs = mean(intervals.slice(intervals.length - worstCount));
  // Work per frame from every frame drawn: a stall is a frame too, and its CPU counts.
  const cpu = inView.map((s) => s.cpuMs).sort((a, b) => a - b);
  const jobs = inView.map((s) => s.jobsMs ?? 0).sort((a, b) => a - b);
  const render = inView.map((s) => Math.max(0, s.cpuMs - (s.jobsMs ?? 0))).sort((a, b) => a - b);
  const calls = inView.map((s) => s.calls);
  const triangles = inView.map((s) => s.triangles);
  return {
    frames: inView.length,
    fpsMean: (intervals.length * 1000) / totalMs,
    fpsLow1: 1000 / worstMeanMs,
    intervalMedianMs: quantileSorted(intervals, 0.5),
    intervalP95Ms: quantileSorted(intervals, 0.95),
    cpuMeanMs: mean(cpu),
    cpuP95Ms: quantileSorted(cpu, 0.95),
    cpuMaxMs: cpu[cpu.length - 1] ?? 0,
    jobsMeanMs: mean(jobs),
    jobsP95Ms: quantileSorted(jobs, 0.95),
    jobsMaxMs: jobs[jobs.length - 1] ?? 0,
    jobFrames: jobs.filter((j) => j > 0).length,
    renderMeanMs: mean(render),
    renderP95Ms: quantileSorted(render, 0.95),
    callsMean: mean(calls),
    callsMax: Math.max(...calls),
    trianglesMean: mean(triangles),
    trianglesMax: Math.max(...triangles),
    stalls: stalls.length,
    longestStallMs: stalls.reduce((m, st) => Math.max(m, st.intervalMs), 0),
    hiddenPauses: samples.filter((st) => st.hidden).length,
    over50: inView.filter((st) => st.intervalMs > 50).length,
    over100: inView.filter((st) => st.intervalMs > 100).length,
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

/** How much real landscape the run had on screen: peaks during the run. */
export interface LandscapeLoad {
  buildings: number | null;
  trees: number | null;
  orthoBlocks: number | null;
  fineBlocks: number | null;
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
  /**
   * What was ridden, without its name: the invented route's name, or «ruta propia con
   * paisaje real» (a route of the user's is personal, and the report is pasted elsewhere).
   */
  routeLabel: string;
  /** With real landscape: what it drew, as counts (peak during the run). */
  landscape: LandscapeLoad | null;
  seconds: number;
  /** The quality level the run used (its label), with the automatic quality off. */
  qualityLabel: string;
  canvasPx: { width: number; height: number };
  /** Pixel ratio the canvas drew at, and the screen's. */
  dpr: number;
  screenDpr: number;
  stats: FrameStats;
  memory: { geometries: number; textures: number; programs: number };
  /** Estimated size of the textures and the shadow map on the graphics card, in bytes. */
  textureBytes: number;
  /** JavaScript heap in use (Chrome only), in bytes. */
  jsHeapBytes: number | null;
  /** Main-thread tasks over 50 ms during the run (T26, 2); null where not reported. */
  longTasks?: { count: number; longestMs: number } | null;
  /** Landscape work still waiting when the run ended (T26, 2). */
  pendingJobs?: number;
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
    `Prueba: ${r.routeLabel}, ${num(r.seconds)} s, calidad ${r.qualityLabel}, sin calidad automática`,
    ...(r.landscape ? [`Paisaje: ${landscapeText(r.landscape)}`] : []),
    `Lienzo: ${num(r.canvasPx.width)}×${num(r.canvasPx.height)} px a ${num(r.dpr, 2)}× (pantalla ${num(
      r.screenDpr,
      2,
    )}×)`,
    '',
    `Imágenes por segundo: media ${num(s.fpsMean)} · 1 % peor ${num(s.fpsLow1)} (${num(s.frames)} fotogramas)`,
    `Tiempo entre fotogramas: mediana ${num(s.intervalMedianMs, 1)} ms · p95 ${num(s.intervalP95Ms, 1)} ms`,
    `Fotogramas lentos: ${num(s.over50)} de más de 50 ms · ${num(s.over100)} de más de 100 ms`,
    s.stalls
      ? `Paradas de más de 0,5 s: ${num(s.stalls)} (la más larga, ${num(s.longestStallMs / 1000, 1)} s)`
      : 'Paradas de más de 0,5 s: ninguna',
    `CPU por fotograma: media ${num(s.cpuMeanMs, 1)} ms · p95 ${num(s.cpuP95Ms, 1)} ms · máximo ${num(
      s.cpuMaxMs,
      1,
    )} ms`,
    `  · dibujo y escena: media ${num(s.renderMeanMs, 1)} ms · p95 ${num(s.renderP95Ms, 1)} ms`,
    `  · trabajo del paisaje: media ${num(s.jobsMeanMs, 1)} ms · p95 ${num(s.jobsP95Ms, 1)} ms · máximo ${num(
      s.jobsMaxMs,
      1,
    )} ms, en ${num(s.jobFrames)} de ${num(s.frames)} fotogramas`,
    ...(r.pendingJobs !== undefined
      ? [
          r.pendingJobs
            ? `Trabajo del paisaje pendiente al terminar: ${num(r.pendingJobs)}`
            : 'Trabajo del paisaje pendiente al terminar: ninguno',
        ]
      : []),
    ...(r.longTasks
      ? [
          r.longTasks.count
            ? `Tareas largas del hilo principal (más de 50 ms): ${num(r.longTasks.count)} (la más larga, ${num(
                r.longTasks.longestMs,
              )} ms)`
            : 'Tareas largas del hilo principal (más de 50 ms): ninguna',
        ]
      : []),
    `Draw calls: media ${num(s.callsMean)} · máximo ${num(s.callsMax)}`,
    `Triángulos: media ${num(s.trianglesMean)} · máximo ${num(s.trianglesMax)}`,
    `En la gráfica: ${num(r.memory.geometries)} geometrías, ${num(r.memory.textures)} texturas, ${num(
      r.memory.programs,
    )} programas`,
    `Texturas en la gráfica (estimado): ${num(r.textureBytes / (1024 * 1024))} MB, sombras incluidas`,
  ];
  if (s.hiddenPauses) {
    lines.push(
      `Pestaña oculta ${num(s.hiddenPauses)} veces durante la prueba: esas pausas no cuentan.`,
    );
  }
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

/** «1.234 edificios · 5.000 árboles · …», leaving out what the landscape does not have. */
export function landscapeText(l: LandscapeLoad): string {
  const parts = [
    l.buildings !== null ? `${num(l.buildings)} edificios` : null,
    l.trees !== null ? `${num(l.trees)} árboles` : null,
    l.orthoBlocks !== null ? `${num(l.orthoBlocks)} bloques de ortofoto` : null,
    l.fineBlocks !== null ? `${num(l.fineBlocks)} bloques de suelo fino` : null,
  ].filter((p) => p !== null);
  return parts.length ? parts.join(' · ') : 'relieve y foto, sin más';
}

/**
 * Estimated bytes of a texture of `width`×`height` on the graphics card: 4 bytes a
 * pixel (RGBA), 16 for float data, and a third more with mipmaps. An estimate: the
 * driver may pad or compress.
 */
export function textureBytes(
  width: number,
  height: number,
  { float = false, mipmaps = false }: { float?: boolean; mipmaps?: boolean } = {},
): number {
  const base = width * height * (float ? 16 : 4);
  return mipmaps ? Math.round((base * 4) / 3) : base;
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
