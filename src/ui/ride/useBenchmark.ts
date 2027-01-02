import { type RefObject, useEffect, useState } from 'react';
import {
  type PerfReportInput,
  describeBrowser,
  formatPerfReport,
  frameStats,
  isSoftwareRenderer,
} from '../../domain/world/perfReport';
import type { PerfProbeHandle } from '../world/PerfProbe';
import { loadPeaks } from '../world/perfLoad';

/** Seconds before recording: the world finishes loading and the first frames settle. */
export const BENCH_WARMUP_SEC = 3;
/** Seconds recorded. */
export const BENCH_RUN_SEC = 30;

export type BenchPhase =
  | { kind: 'waiting' }
  | { kind: 'warmup' | 'measuring'; secondsLeft: number }
  | { kind: 'done'; text: string; software: boolean }
  | { kind: 'failed' };

interface Options {
  active: boolean;
  /** What the report calls the route: never the name of one of the user's own. */
  routeLabel: string;
  /** The route has real landscape: the report says how much it drew. */
  realLandscape: boolean;
  qualityLabel: string;
}

/**
 * Runs «Medir rendimiento» (T26) over the 3D view: waits for the canvas, lets it warm
 * up, records BENCH_RUN_SEC seconds and builds the report. If the canvas goes away
 * mid-run (the view switched to 2D), it starts again when it is back.
 */
export function useBenchmark(
  probeRef: RefObject<PerfProbeHandle | null>,
  { active, routeLabel, realLandscape, qualityLabel }: Options,
): BenchPhase {
  const [phase, setPhase] = useState<BenchPhase>({ kind: 'waiting' });

  useEffect(() => {
    if (!active) return;
    let stage: 'waiting' | 'warmup' | 'measuring' | 'over' = 'waiting';
    let stageAt = 0;
    const tick = () => {
      if (stage === 'over') return;
      const probe = probeRef.current;
      const now = performance.now();
      if (!probe) {
        if (stage !== 'waiting') setPhase({ kind: 'waiting' });
        stage = 'waiting';
        return;
      }
      if (stage === 'waiting') {
        stage = 'warmup';
        stageAt = now;
      }
      const elapsedSec = (now - stageAt) / 1000;
      if (stage === 'warmup') {
        if (elapsedSec < BENCH_WARMUP_SEC) {
          setPhase({ kind: 'warmup', secondsLeft: Math.ceil(BENCH_WARMUP_SEC - elapsedSec) });
          return;
        }
        probe.start();
        stage = 'measuring';
        stageAt = now;
        setPhase({ kind: 'measuring', secondsLeft: BENCH_RUN_SEC });
        return;
      }
      if (elapsedSec < BENCH_RUN_SEC) {
        setPhase({ kind: 'measuring', secondsLeft: Math.ceil(BENCH_RUN_SEC - elapsedSec) });
        return;
      }
      stage = 'over';
      const stats = frameStats(probe.stop());
      if (!stats) {
        setPhase({ kind: 'failed' });
        return;
      }
      const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
      const input: PerfReportInput = {
        appVersion: __APP_VERSION__,
        date: new Date().toISOString().slice(0, 10),
        browser: describeBrowser(navigator.userAgent),
        cores: navigator.hardwareConcurrency || null,
        ...probe.gpu,
        routeLabel,
        landscape: realLandscape ? loadPeaks() : null,
        seconds: BENCH_RUN_SEC,
        qualityLabel,
        canvasPx: probe.canvas(),
        dpr: probe.canvas().dpr,
        screenDpr: window.devicePixelRatio || 1,
        stats,
        memory: probe.memory(),
        textureBytes: probe.textureBytes(),
        jsHeapBytes: heap?.usedJSHeapSize ?? null,
        longTasks: probe.longTasks(),
        pendingJobs: probe.pendingJobs(),
      };
      setPhase({
        kind: 'done',
        text: formatPerfReport(input),
        software: isSoftwareRenderer(probe.gpu.renderer),
      });
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [active, probeRef, routeLabel, realLandscape, qualityLabel]);

  return phase;
}
