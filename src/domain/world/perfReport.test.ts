import { describe, expect, it } from 'vitest';
import {
  type FrameSample,
  type PerfReportInput,
  describeBrowser,
  formatPerfReport,
  frameStats,
  isSoftwareRenderer,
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

  it('leaves out pauses over half a second and empty runs', () => {
    const s = frameStats([frame(10), frame(2000), frame(10)])!;
    expect(s.frames).toBe(2);
    expect(s.fpsMean).toBeCloseTo(100, 6);
    expect(frameStats([])).toBeNull();
    expect(frameStats([frame(900)])).toBeNull();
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
    routeName: 'Puerto de la Sierra Imaginaria',
    seconds: 30,
    qualityLabel: 'Alta',
    canvasPx: { width: 1216, height: 560 },
    dpr: 1,
    screenDpr: 1.25,
    stats: frameStats(Array.from({ length: 100 }, () => frame(16)))!,
    memory: { geometries: 40, textures: 12, programs: 9 },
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
    expect(text).not.toContain('por software');
  });

  it('says clearly when the 3D runs by software, and how to fix it', () => {
    const text = formatPerfReport(input('SwiftShader Device'));
    expect(text).toContain('POR SOFTWARE');
    expect(text).toContain('chrome://settings/system');
    expect(text).toContain('chrome://gpu');
  });
});
