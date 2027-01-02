import { describe, expect, it } from 'vitest';
import {
  type FrameSample,
  type PerfReportInput,
  describeBrowser,
  formatPerfReport,
  frameStats,
  isSoftwareRenderer,
  landscapeText,
  textureBytes,
} from './perfReport';

const frame = (intervalMs: number, cpuMs = 4, calls = 80, triangles = 100_000): FrameSample => ({
  intervalMs,
  cpuMs,
  calls,
  triangles,
});

describe('frameStats', () => {
  it('computes mean fps and the 1 % low by hand', () => {
    // 99 frames of 10 ms and one of 50 ms: 1040 ms for 100 frames.
    const samples = [...Array.from({ length: 99 }, () => frame(10)), frame(50)];
    const s = frameStats(samples)!;
    expect(s.frames).toBe(100);
    expect(s.fpsMean).toBeCloseTo(100_000 / 1040, 6); // 96.15 fps
    // The slowest 1 % of 100 frames is one frame, 50 ms: 20 fps.
    expect(s.fpsLow1).toBeCloseTo(20, 6);
    expect(s.intervalMedianMs).toBe(10);
    expect(s.intervalP95Ms).toBe(10);
  });

  it('uses at least one frame for the 1 % low of a short run', () => {
    const s = frameStats([frame(20), frame(40)])!;
    expect(s.fpsLow1).toBeCloseTo(25, 6);
    expect(s.fpsMean).toBeCloseTo(2000 / 60, 6);
  });

  it('summarises CPU time, draw calls and triangles', () => {
    const s = frameStats([
      frame(16, 2, 50, 1000),
      frame(16, 6, 70, 3000),
      frame(16, 10, 90, 5000),
    ])!;
    expect(s.cpuMeanMs).toBe(6);
    expect(s.cpuMaxMs).toBe(10);
    expect(s.cpuP95Ms).toBe(10);
    expect(s.callsMean).toBe(70);
    expect(s.callsMax).toBe(90);
    expect(s.trianglesMean).toBe(3000);
    expect(s.trianglesMax).toBe(5000);
  });

  it('splits the CPU into landscape work and the rest (T26, 2)', () => {
    // 10 frames: 8 of 4 ms with no landscape work, 2 of 10 ms of which 6 ms were work.
    const samples = [
      ...Array.from({ length: 8 }, () => frame(16, 4)),
      { ...frame(16, 10), jobsMs: 6 },
      { ...frame(16, 10), jobsMs: 6 },
    ];
    const s = frameStats(samples)!;
    expect(s.cpuMeanMs).toBeCloseTo(5.2, 9);
    expect(s.jobsMeanMs).toBeCloseTo(1.2, 9);
    expect(s.jobsMaxMs).toBe(6);
    expect(s.jobFrames).toBe(2);
    expect(s.renderMeanMs).toBeCloseTo(4, 9);
  });

  it('leaves stalls over half a second out of the fps but counts them', () => {
    const s = frameStats([frame(10), frame(2000, 30), frame(10), frame(700)])!;
    expect(s.frames).toBe(4);
    expect(s.fpsMean).toBeCloseTo(100, 6);
    // The stall's CPU spike counts: (4 + 30 + 4 + 4) / 4.
    expect(s.cpuMeanMs).toBeCloseTo(10.5, 9);
    expect(s.cpuMaxMs).toBe(30);
    expect(s.stalls).toBe(2);
    expect(s.longestStallMs).toBe(2000);
    expect(s.over50).toBe(2);
    expect(s.over100).toBe(2);
  });

  it('tells a hidden tab from a stall, and leaves it out of everything', () => {
    const s = frameStats([frame(10), { ...frame(3000), hidden: true }, frame(60), frame(120)])!;
    expect(s.stalls).toBe(0);
    expect(s.hiddenPauses).toBe(1);
    expect(s.frames).toBe(3);
    expect(s.fpsMean).toBeCloseTo(3000 / 190, 6);
    // 60 and 120 ms are over 50; only 120 is over 100.
    expect(s.over50).toBe(2);
    expect(s.over100).toBe(1);
  });

  it('works out the fps from the stalls when every frame was one', () => {
    const s = frameStats([frame(600), frame(900)])!;
    expect(s.stalls).toBe(2);
    expect(s.fpsMean).toBeCloseTo(2000 / 1500, 6);
  });

  it('returns nothing without frames in view', () => {
    expect(frameStats([])).toBeNull();
    expect(frameStats([{ ...frame(900), hidden: true }])).toBeNull();
  });
});

describe('isSoftwareRenderer', () => {
  it('recognises the usual software renderers', () => {
    for (const r of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
      'llvmpipe (LLVM 15.0.7, 256 bits)',
      'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)',
    ]) {
      expect(isSoftwareRenderer(r)).toBe(true);
    }
  });

  it('accepts a real graphics card', () => {
    expect(
      isSoftwareRenderer(
        'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      ),
    ).toBe(false);
  });
});

describe('landscapeText', () => {
  it('leaves out what the landscape does not have', () => {
    expect(landscapeText({ buildings: 2, trees: null, orthoBlocks: null, fineBlocks: 3 })).toBe(
      '2 edificios · 3 bloques de suelo fino',
    );
    expect(
      landscapeText({ buildings: null, trees: null, orthoBlocks: null, fineBlocks: null }),
    ).toBe('relieve y foto, sin más');
  });
});

describe('textureBytes', () => {
  it('counts 4 bytes a pixel, 16 for float, and a third more with mipmaps', () => {
    expect(textureBytes(1024, 1024)).toBe(4 * 1024 * 1024);
    expect(textureBytes(1024, 1024, { mipmaps: true })).toBe(Math.round((16 * 1024 * 1024) / 3));
    expect(textureBytes(256, 256, { float: true })).toBe(16 * 256 * 256);
  });
});

describe('describeBrowser', () => {
  it('keeps only browser, major version and system', () => {
    expect(
      describeBrowser(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.86 Safari/537.36',
      ),
    ).toBe('Chrome 131 · Windows');
    expect(
      describeBrowser(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) rodillo-virtual/0.9.0 Chrome/130.0.0.0 Electron/33.2.0 Safari/537.36',
      ),
    ).toBe('Electron 33 (Chromium 130) · Windows');
    expect(
      describeBrowser(
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/140.0.0.0 Safari/537.36',
      ),
    ).toBe('Chrome sin ventana 140 · Linux');
  });
});

describe('formatPerfReport', () => {
  const input = (renderer: string): PerfReportInput => ({
    appVersion: '0.9.0',
    date: '2027-01-01',
    browser: 'Chrome 131 · Windows',
    cores: 8,
    renderer,
    vendor: 'Google Inc. (Intel)',
    webgl2: true,
    maxTextureSize: 16384,
    routeLabel: 'Puerto de la Sierra Imaginaria (inventada)',
    landscape: null,
    seconds: 30,
    qualityLabel: 'Alta',
    canvasPx: { width: 1216, height: 560 },
    dpr: 1,
    screenDpr: 1.25,
    stats: frameStats(Array.from({ length: 100 }, () => frame(16)))!,
    memory: { geometries: 40, textures: 12, programs: 9 },
    textureBytes: 48 * 1024 * 1024,
    jsHeapBytes: 120 * 1024 * 1024,
  });

  it('lists the figures to compare', () => {
    const text = formatPerfReport(input('ANGLE (Intel, Intel(R) UHD Graphics 620, D3D11)'));
    expect(text).toContain(
      'Gráfica: ANGLE (Intel, Intel(R) UHD Graphics 620, D3D11) (Google Inc. (Intel))',
    );
    expect(text).toContain('Dibujo: con la tarjeta gráfica · WebGL 2');
    expect(text).toContain('media 63 · 1 % peor 63');
    expect(text).toContain('Draw calls: media 80');
    expect(text).toContain('40 geometrías, 12 texturas, 9 programas');
    expect(text).toContain('Memoria de JavaScript: 120 MB');
    expect(text).toContain('Texturas en la gráfica (estimado): 48 MB');
    expect(text).toContain('Paradas de más de 0,5 s: ninguna');
    expect(text).toContain('Fotogramas lentos: 0 de más de 50 ms · 0 de más de 100 ms');
    expect(text).not.toContain('por software');
    expect(text).not.toContain('Paisaje:');
  });

  it('gives the CPU split, the work left and the long tasks, to compare two reports', () => {
    const text = formatPerfReport({
      ...input('ANGLE (Intel, Intel(R) UHD Graphics 620, D3D11)'),
      longTasks: { count: 3, longestMs: 84 },
      pendingJobs: 0,
    });
    expect(text).toContain('Versión 0.9.0');
    expect(text).toContain('  · dibujo y escena: media 4,0 ms');
    expect(text).toContain(
      '  · trabajo del paisaje: media 0,0 ms · p95 0,0 ms · máximo 0,0 ms, en 0 de 100 fotogramas',
    );
    expect(text).toContain('Trabajo del paisaje pendiente al terminar: ninguno');
    expect(text).toContain(
      'Tareas largas del hilo principal (más de 50 ms): 3 (la más larga, 84 ms)',
    );
    const other = formatPerfReport({ ...input('x'), longTasks: null, pendingJobs: 5 });
    expect(other).toContain('Trabajo del paisaje pendiente al terminar: 5');
    expect(other).not.toContain('Tareas largas');
  });

  it('says what a route of your own had, never its name', () => {
    const text = formatPerfReport({
      ...input('ANGLE (Intel, Intel(R) UHD Graphics 620, D3D11)'),
      routeLabel: 'ruta propia con paisaje real',
      landscape: { buildings: 1234, trees: 5000, orthoBlocks: 14, fineBlocks: null },
      stats: frameStats([frame(16), frame(16), frame(1800), { ...frame(4000), hidden: true }])!,
    });
    expect(text).toContain('Prueba: ruta propia con paisaje real, 30 s');
    expect(text).toContain('Paisaje: 1234 edificios · 5000 árboles · 14 bloques de ortofoto');
    expect(text).toContain('Paradas de más de 0,5 s: 1 (la más larga, 1,8 s)');
    expect(text).toContain('Pestaña oculta 1 veces durante la prueba');
  });

  it('says clearly when the 3D runs by software, and how to fix it', () => {
    const text = formatPerfReport(input('SwiftShader Device'));
    expect(text).toContain('POR SOFTWARE');
    expect(text).toContain('chrome://settings/system');
    expect(text).toContain('chrome://gpu');
  });
});
