import { GRAPHICS_QUALITIES, type GraphicsQuality, QUALITY_PRESETS } from './quality';

/**
 * Automatic quality of the 3D view (T24). Fed one frames-per-second sample a second,
 * it lowers the resolution first (cheap: the canvas just draws fewer pixels) and the
 * quality level after (it draws less: shadows, distance, crowd; see `livePreset`), and goes back
 * up when there is room to spare. Never above the level chosen in Ajustes.
 *
 * Against flip-flopping: a dead band between `LOW_FPS` and `HIGH_FPS`, several seconds
 * in a row before acting, a cool-down after each change, and a level it had to leave
 * needs a much longer spell of spare room before it is tried again; leaving it a
 * second time rules it out for the ride.
 */

/** Below this, the view is struggling (with the usual 60 fps target). */
export const LOW_FPS = 30;
/** At or above this, there is room to spare (a 60 Hz screen at full speed). */
export const HIGH_FPS = 50;
/**
 * The thresholds for an fps target (T26, 3). At 60 (or no limit): under 30 is slow, from 50
 * there is room. At a limit of 30 that would be 15 and 25, and a laptop stuck at 20 would
 * never come down; whoever sets 30 wants it steady: under 24 is slow, from 28 there is
 * room. In between, the two are blended.
 */
export function fpsThresholds(target: number): { low: number; high: number } {
  const t = Math.min(1, Math.max(0, (target - 30) / 30));
  const lowShare = 0.8 + (LOW_FPS / 60 - 0.8) * t;
  const highShare = 28 / 30 + (HIGH_FPS / 60 - 28 / 30) * t;
  return { low: target * lowShare, high: target * highShare };
}
/** The target without a limit: a 60 Hz screen. */
export const DEFAULT_FPS_TARGET = 60;
/** Seconds in a row below `LOW_FPS` before lowering something. */
export const LOW_RUN_S = 3;
/** Seconds in a row at or above `HIGH_FPS` before raising something. */
export const HIGH_RUN_S = 8;
/** …to go back to a level it already had to leave once. */
export const RETRY_RUN_S = 30;
/** Seconds ignored after each change (materials recompile when the shadows go). */
export const COOL_DOWN_S = 5;
/** Lowest resolution: 0.6 of the screen's pixels a side, still readable behind the HUD. */
export const MIN_DPR = 0.6;
/** Each step down keeps this share of the resolution; each step up undoes it. */
export const DPR_STEP = 0.8;

export interface AutoQualityState {
  /** Level chosen in Ajustes: the highest it may use. */
  ceiling: GraphicsQuality;
  /** Level being drawn. */
  quality: GraphicsQuality;
  /** Device pixel ratio being drawn. */
  dpr: number;
  /** The screen's own pixel ratio: no point drawing more than it shows. */
  deviceDpr: number;
  lowRunS: number;
  highRunS: number;
  coolDownS: number;
  /** How many times each level had to be left this ride. */
  demotions: Partial<Record<GraphicsQuality, number>>;
  /** Frames per second aimed at: the fps limit, or 60 without one (T26, 3). */
  fpsTarget: number;
}

const rank = (q: GraphicsQuality) => GRAPHICS_QUALITIES.indexOf(q);
const atRank = (r: number): GraphicsQuality => GRAPHICS_QUALITIES[r] ?? 'low';

/** Highest resolution for a level on this screen. */
export function maxDprFor(quality: GraphicsQuality, deviceDpr: number): number {
  return Math.max(MIN_DPR, Math.min(QUALITY_PRESETS[quality].maxDpr, deviceDpr));
}

/** Resolution a level starts at: its best, but no more than the screen's own (1 on most laptops). */
const startDpr = (quality: GraphicsQuality, deviceDpr: number) =>
  Math.min(maxDprFor(quality, deviceDpr), Math.max(1, MIN_DPR));

const round2 = (v: number) => Math.round(v * 100) / 100;

export function initialAutoQuality(
  ceiling: GraphicsQuality,
  deviceDpr: number,
  startAt: GraphicsQuality = ceiling,
  fpsTarget: number = DEFAULT_FPS_TARGET,
): AutoQualityState {
  const quality = rank(startAt) <= rank(ceiling) ? startAt : ceiling;
  return {
    ceiling,
    quality,
    dpr: startDpr(quality, deviceDpr),
    deviceDpr,
    lowRunS: 0,
    highRunS: 0,
    coolDownS: COOL_DOWN_S,
    demotions: {},
    fpsTarget,
  };
}

const settled = (s: AutoQualityState): AutoQualityState => ({
  ...s,
  lowRunS: 0,
  highRunS: 0,
  coolDownS: COOL_DOWN_S,
});

/** One second of the view: returns the new state (the same object if nothing changed). */
export function stepAutoQuality(s: AutoQualityState, fps: number): AutoQualityState {
  if (!Number.isFinite(fps) || fps < 0) return s;
  if (s.coolDownS > 0) return { ...s, coolDownS: s.coolDownS - 1 };

  const target = s.fpsTarget > 0 ? s.fpsTarget : DEFAULT_FPS_TARGET;
  const th = fpsThresholds(target);
  const low = fps < th.low;
  const high = fps >= th.high;
  const next: AutoQualityState = {
    ...s,
    lowRunS: low ? s.lowRunS + 1 : 0,
    highRunS: high ? s.highRunS + 1 : 0,
  };

  if (next.lowRunS >= LOW_RUN_S) {
    if (next.dpr > MIN_DPR + 1e-9) {
      return settled({ ...next, dpr: Math.max(MIN_DPR, round2(next.dpr * DPR_STEP)) });
    }
    const r = rank(next.quality);
    if (r > 0) {
      const down = atRank(r - 1);
      return settled({
        ...next,
        quality: down,
        dpr: startDpr(down, next.deviceDpr),
        demotions: { ...next.demotions, [next.quality]: (next.demotions[next.quality] ?? 0) + 1 },
      });
    }
    return { ...next, lowRunS: 0 };
  }

  if (next.highRunS >= HIGH_RUN_S) {
    const top = maxDprFor(next.quality, next.deviceDpr);
    if (next.dpr < top - 1e-9) {
      return settled({ ...next, dpr: Math.min(top, round2(next.dpr / DPR_STEP)) });
    }
    const r = rank(next.quality);
    if (r < rank(next.ceiling)) {
      const up = atRank(r + 1);
      const left = next.demotions[up] ?? 0;
      if (left >= 2) return next;
      if (left === 1 && next.highRunS < RETRY_RUN_S) return next;
      return settled({ ...next, quality: up, dpr: startDpr(up, next.deviceDpr) });
    }
    return next;
  }
  return next;
}

/** Frames per second over a window of frame times, in seconds. Gaps (a hidden tab) are left out. */
export function fpsOf(frameSeconds: readonly number[], maxGapS = 0.5): number | null {
  let frames = 0;
  let total = 0;
  for (const dt of frameSeconds) {
    if (!(dt > 0) || dt > maxGapS) continue;
    frames++;
    total += dt;
  }
  return total > 0 ? frames / total : null;
}
