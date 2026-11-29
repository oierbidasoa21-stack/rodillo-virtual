import { describe, expect, it } from 'vitest';
import {
  type HrSecond,
  type SessionForHints,
  bestSustainedHr,
  currentThreshold,
  effortHint,
  scaleZones,
  testThreshold,
  thresholdFromTest,
  zoneSuggestion,
} from './suggest';
import type { HrZone } from './zones';

// The example athlete's zones (beats per 10 s), not anyone's real ones.
const zones: HrZone[] = [
  { id: 'Z1', label: 'Z1', min: 20, max: 21 },
  { id: 'Z2', label: 'Z2', min: 22, max: 23 },
  { id: 'Z3', label: 'Z3', min: 24, max: 25 },
  { id: 'Z4', label: 'Z4 (umbral)', min: 26, max: 27 },
  { id: 'Z5', label: 'Z5', min: 28, max: 28 },
  { id: 'Z6', label: 'Z6', min: 29, max: null },
];

/** Seconds from `from` to `to` (exclusive) at a steady heart rate. */
const steady = (from: number, to: number, hr: number | null): HrSecond[] =>
  Array.from({ length: to - from }, (_, i) => ({ t: from + i, hr }));

describe('threshold from the guided test', () => {
  it('is the mean of the last 20 of the 30 minutes', () => {
    // 10′ at 150, then 20′ at 165: the threshold is 165 bpm = 27.5 beats per 10 s.
    const test = [...steady(0, 600, 150), ...steady(600, 1800, 165)];
    expect(thresholdFromTest(test, 0, 1800)).toEqual({ bpm: 165, per10s: 27.5, coveredSec: 1200 });
    // Same block starting 15 minutes into the session (after a warm-up).
    const late = test.map((s) => ({ ...s, t: s.t + 900 }));
    expect(thresholdFromTest(late, 900, 1800)?.bpm).toBe(165);
  });

  it('gives nothing if the strap dropped out for more than 10 % of the window, or the test was short', () => {
    // 3 minutes without readings out of 20: 85 % covered.
    const gappy = [
      ...steady(0, 1000, 160),
      ...steady(1000, 1180, null),
      ...steady(1180, 1800, 160),
    ];
    expect(thresholdFromTest(gappy, 0, 1800)).toBeNull();
    expect(thresholdFromTest(steady(0, 900, 160), 0, 900)).toBeNull();
  });
});

describe('threshold of a ridden test session', () => {
  const layout = { blockStartSec: 900, blockSec: 1800, totalSec: 3300 };
  // 15′ warm-up at 120, 10′ at 150, 20′ at 165, 10′ cool-down at 110.
  const ridden = [
    ...steady(0, 900, 120),
    ...steady(900, 1500, 150),
    ...steady(1500, 2700, 165),
    ...steady(2700, 3300, 110),
  ];

  it('uses the last 20′ of the block when it was ridden as planned', () => {
    expect(testThreshold(ridden, 3300, layout)?.bpm).toBe(165);
  });

  it('falls back to the hardest 20′ when blocks were skipped or minutes added', () => {
    // The warm-up was cut short: everything starts 5 minutes earlier.
    const early = ridden.slice(300).map((s) => ({ ...s, t: s.t - 300 }));
    expect(testThreshold(early, 3000, layout)?.bpm).toBe(165);
  });
});

describe('best 20 minutes in the history', () => {
  it('finds the hardest 20 minutes of a session', () => {
    const ride = [...steady(0, 1200, 140), ...steady(1200, 2400, 165), ...steady(2400, 3600, 150)];
    expect(bestSustainedHr(ride)?.bpm).toBe(165);
  });

  it('needs 20 full minutes with readings', () => {
    expect(bestSustainedHr(steady(0, 1000, 170))).toBeNull();
    expect(bestSustainedHr([...steady(0, 600, 170), ...steady(600, 1200, null)])).toBeNull();
  });
});

describe('scaling the zones to a new threshold', () => {
  it('multiplies every limit by new / current threshold and keeps the zones back to back', () => {
    expect(currentThreshold(zones)).toBe(26);
    // 27.5 / 26 = 1.0577: Z1 20→21.2→21, 21→22.2→22; Z2 starts at 23, 23→24.3→24;
    // Z3 25, 25→26.4→26; Z4 27, 27→28.6→29; Z5 30, 28→29.6→30 (≥ its start); Z6 31.
    expect(scaleZones(zones, 27.5).map((z) => [z.id, z.min, z.max])).toEqual([
      ['Z1', 21, 22],
      ['Z2', 23, 24],
      ['Z3', 25, 26],
      ['Z4', 27, 29],
      ['Z5', 30, 30],
      ['Z6', 31, null],
    ]);
    // Same threshold: same zones.
    expect(scaleZones(zones, 26)).toEqual(zones);
  });
});

describe('effort hint', () => {
  const easy = (dateMs: number, rpe?: number): SessionForHints => ({
    dateMs,
    ...(rpe ? { rpe } : {}),
    secByZone: { Z1: 600, Z2: 3000, Z3: 0, Z4: 0, Z5: 0, Z6: 0 },
  });
  const hard = (dateMs: number, rpe: number): SessionForHints => ({
    dateMs,
    rpe,
    secByZone: { Z1: 600, Z2: 600, Z3: 0, Z4: 2400, Z5: 0, Z6: 0 },
  });

  it('shows when 3 of the last 5 rated easy sessions felt 7 or harder', () => {
    const sessions = [easy(1, 8), easy(2, 7), easy(3, 9), easy(4, 4), easy(5), hard(6, 9)];
    expect(effortHint(sessions)).toEqual({ hard: 3, rated: 4 });
  });

  it('stays quiet otherwise, and only the last five rated easy sessions count', () => {
    expect(effortHint([easy(1, 8), easy(2, 7), easy(3, 5)])).toBeNull();
    // Three hard ratings long ago, then five easy-feeling sessions.
    const old = [easy(1, 9), easy(2, 9), easy(3, 9)];
    const recent = [4, 5, 6, 7, 8].map((d) => easy(d, 3));
    expect(effortHint([...old, ...recent])).toBeNull();
  });
});

describe('which suggestion to show', () => {
  const est = (per10s: number) => ({ bpm: per10s * 6, per10s, coveredSec: 1200 });

  it('trusts the latest test first, and says nothing if it agrees with the zones', () => {
    const s = zoneSuggestion({ zones, test: { estimate: est(27.5), dateMs: 9 } });
    expect(s).toMatchObject({ kind: 'test', bpm: 165, dateMs: 9 });
    expect(s?.kind === 'test' && s.zones[3]).toMatchObject({ min: 27, max: 29 });
    expect(
      zoneSuggestion({
        zones,
        test: { estimate: est(26.1), dateMs: 9 },
        bestRecent: { estimate: est(29), dateMs: 8 },
      }),
    ).toBeNull();
  });

  it('uses the history only to raise the threshold, by at least half a beat per 10 s', () => {
    expect(zoneSuggestion({ zones, bestRecent: { estimate: est(27), dateMs: 7 } })).toMatchObject({
      kind: 'history',
      bpm: 162,
    });
    expect(zoneSuggestion({ zones, bestRecent: { estimate: est(26.3), dateMs: 7 } })).toBeNull();
    expect(zoneSuggestion({ zones, bestRecent: { estimate: est(24), dateMs: 7 } })).toBeNull();
  });

  it('falls back to the effort hint, with no numbers', () => {
    expect(zoneSuggestion({ zones, hint: { hard: 3, rated: 5 } })).toEqual({
      kind: 'effort',
      hint: { hard: 3, rated: 5 },
    });
    expect(zoneSuggestion({ zones })).toBeNull();
  });
});
