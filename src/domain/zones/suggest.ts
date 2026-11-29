import { isRpe } from '../metrics/rpe';
import { type HrZone, type ZoneId, ZONE_IDS, findZone } from './zones';

/**
 * Zone suggestions (phase 15b, T20). The app never changes the zones by
 * itself: these functions only work out what a suggestion would be and why;
 * the user decides. Nothing here is made up: without measured heart rate
 * there is no threshold and no suggestion.
 */

/** One second of heart rate, as recorded (null: no reading that second). */
export interface HrSecond {
  t: number;
  hr: number | null;
}

/** The test: the threshold is the mean heart rate of its last 20 minutes. */
export const TEST_WINDOW_SEC = 20 * 60;
/** At least this share of the window must have a reading, or the mean says little. */
export const MIN_COVERAGE = 0.9;

export interface ThresholdEstimate {
  /** Mean heart rate, in beats per minute. */
  bpm: number;
  /** The same, in beats counted over 10 seconds (how the zones are written). */
  per10s: number;
  /** Seconds of the window with a reading. */
  coveredSec: number;
}

const estimate = (sum: number, n: number): ThresholdEstimate => ({
  bpm: sum / n,
  per10s: sum / n / 6,
  coveredSec: n,
});

/**
 * Threshold from a guided test block running from `startSec` for `durationSec`
 * (30 minutes): mean heart rate of its last 20 minutes, if at least 90 % of
 * them have a reading. Null otherwise (too short, or the strap dropped out).
 */
export function thresholdFromTest(
  samples: readonly HrSecond[],
  startSec: number,
  durationSec: number,
): ThresholdEstimate | null {
  if (durationSec < TEST_WINDOW_SEC) return null;
  const from = startSec + durationSec - TEST_WINDOW_SEC;
  const to = startSec + durationSec;
  let sum = 0;
  let n = 0;
  for (const s of samples) {
    if (s.t >= from && s.t < to && s.hr !== null) {
      sum += s.hr;
      n++;
    }
  }
  return n >= TEST_WINDOW_SEC * MIN_COVERAGE ? estimate(sum, n) : null;
}

/**
 * Best mean heart rate held for 20 minutes anywhere in a session (sliding
 * window over the seconds, each window with at least 90 % readings), or null.
 */
export function bestSustainedHr(
  samples: readonly HrSecond[],
  windowSec = TEST_WINDOW_SEC,
): ThresholdEstimate | null {
  const byT = [...samples].sort((a, b) => a.t - b.t);
  let best: ThresholdEstimate | null = null;
  let sum = 0;
  let n = 0;
  let lo = 0;
  for (let hi = 0; hi < byT.length; hi++) {
    const s = byT[hi]!;
    if (s.hr !== null) {
      sum += s.hr;
      n++;
    }
    while (byT[lo]!.t <= s.t - windowSec) {
      const old = byT[lo]!;
      if (old.hr !== null) {
        sum -= old.hr;
        n--;
      }
      lo++;
    }
    const spanFull = s.t - byT[0]!.t >= windowSec - 1;
    if (spanFull && n >= windowSec * MIN_COVERAGE && (!best || sum / n > best.bpm)) {
      best = estimate(sum, n);
    }
  }
  return best;
}

/**
 * Threshold from a ridden guided test: the last 20′ of its 30′ block when the
 * session lasted exactly as planned (no skipped blocks, no added minutes);
 * otherwise the hardest 20′ of the session, which in a test are those same
 * minutes wherever they ended up.
 */
export function testThreshold(
  samples: readonly HrSecond[],
  durationSec: number,
  layout: { blockStartSec: number; blockSec: number; totalSec: number },
): ThresholdEstimate | null {
  if (Math.abs(durationSec - layout.totalSec) <= 1) {
    return thresholdFromTest(samples, layout.blockStartSec, layout.blockSec);
  }
  return bestSustainedHr(samples);
}

/** The threshold the zones say now: where Z4 (umbral) starts, in beats per 10 s. */
export const currentThreshold = (zones: readonly HrZone[]) => findZone(zones, 'Z4').min;

/**
 * The user's zones moved to a new threshold: every limit multiplied by
 * new / current threshold (start of Z4), rounded to whole beats per 10 s, and
 * kept back to back (each zone starts just after the previous one ends). The
 * shape of the zones (the coach's) stays; only the threshold moves.
 */
export function scaleZones(zones: readonly HrZone[], newThresholdPer10s: number): HrZone[] {
  const factor = newThresholdPer10s / currentThreshold(zones);
  const out: HrZone[] = [];
  for (const z of zones) {
    const prev = out[out.length - 1];
    const min = prev?.max != null ? prev.max + 1 : Math.max(1, Math.round(z.min * factor));
    const max = z.max === null ? null : Math.max(min, Math.round(z.max * factor));
    out.push({ ...z, min, max });
  }
  return out;
}

/** Seconds per zone of a session (measured heart rate when there is, else the blocks). */
export interface SessionForHints {
  dateMs: number;
  rpe?: number;
  secByZone: Record<ZoneId, number>;
}

/** «Z2 felt hard»: in so many of the last Z2 sessions with a rating, the effort was 7 or more. */
export interface EffortHint {
  hard: number;
  rated: number;
}

export const HARD_RPE = 7;
const HINT_LOOKBACK = 5;
const HINT_MIN_HARD = 3;

/** Mostly Z1–Z2: at least 70 % of the time in those zones. */
function isEasySession(s: SessionForHints): boolean {
  const total = ZONE_IDS.reduce((a, id) => a + s.secByZone[id], 0);
  return total > 0 && (s.secByZone.Z1 + s.secByZone.Z2) / total >= 0.7;
}

/**
 * If in at least 3 of the last 5 easy (Z1–Z2) sessions the user rated the
 * effort 7 or more, the easy zones may be set too high (or the user is tired):
 * a hint to check them with the test, never a change by itself.
 */
export function effortHint(sessions: readonly SessionForHints[]): EffortHint | null {
  const rated = sessions
    .filter((s) => isEasySession(s) && isRpe(s.rpe))
    .sort((a, b) => b.dateMs - a.dateMs)
    .slice(0, HINT_LOOKBACK);
  const hard = rated.filter((s) => (s.rpe ?? 0) >= HARD_RPE).length;
  return hard >= HINT_MIN_HARD ? { hard, rated: rated.length } : null;
}

export type ZoneSuggestion =
  | {
      kind: 'test' | 'history';
      /** The new threshold, in beats per 10 s (fractional). */
      thresholdPer10s: number;
      /** Mean heart rate it comes from, in bpm. */
      bpm: number;
      /** When the session it comes from was ridden. */
      dateMs: number;
      zones: HrZone[];
    }
  | { kind: 'effort'; hint: EffortHint };

/** A history estimate must beat the current threshold by this much (in beats per 10 s) to count. */
const HISTORY_MARGIN_PER10S = 0.5;

/**
 * The one suggestion to show, if any, in order of trust:
 * 1. the latest guided test, if its zones differ from the current ones;
 * 2. a 20-minute effort in the history clearly above the current threshold
 *    (only upwards: an easy ride says nothing about the threshold);
 * 3. the effort hint (no numbers: it suggests doing the test).
 */
export function zoneSuggestion(input: {
  zones: readonly HrZone[];
  test?: { estimate: ThresholdEstimate; dateMs: number } | null;
  bestRecent?: { estimate: ThresholdEstimate; dateMs: number } | null;
  hint?: EffortHint | null;
}): ZoneSuggestion | null {
  const { zones } = input;
  const differs = (next: HrZone[]) =>
    next.some((z, i) => z.min !== zones[i]?.min || z.max !== zones[i]?.max);
  if (input.test) {
    const next = scaleZones(zones, input.test.estimate.per10s);
    if (differs(next)) {
      return {
        kind: 'test',
        thresholdPer10s: input.test.estimate.per10s,
        bpm: input.test.estimate.bpm,
        dateMs: input.test.dateMs,
        zones: next,
      };
    }
    return null; // The latest test agrees with the zones: nothing else to say.
  }
  const best = input.bestRecent;
  if (best && best.estimate.per10s >= currentThreshold(zones) + HISTORY_MARGIN_PER10S) {
    const next = scaleZones(zones, best.estimate.per10s);
    if (differs(next)) {
      return {
        kind: 'history',
        thresholdPer10s: best.estimate.per10s,
        bpm: best.estimate.bpm,
        dateMs: best.dateMs,
        zones: next,
      };
    }
  }
  return input.hint ? { kind: 'effort', hint: input.hint } : null;
}
