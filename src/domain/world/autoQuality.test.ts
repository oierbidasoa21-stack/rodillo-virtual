import { describe, expect, it } from 'vitest';
import {
  type AutoQualityState,
  COOL_DOWN_S,
  HIGH_RUN_S,
  LOW_RUN_S,
  fpsThresholds,
  MIN_DPR,
  RETRY_RUN_S,
  fpsOf,
  initialAutoQuality,
  maxDprFor,
  stepAutoQuality,
} from './autoQuality';

/** Feeds the same fps for `seconds` seconds. */
function run(s: AutoQualityState, fps: number, seconds: number): AutoQualityState {
  let state = s;
  for (let i = 0; i < seconds; i++) state = stepAutoQuality(state, fps);
  return state;
}

/** Skips the cool-down after a change with neutral seconds (inside the dead band). */
const cool = (s: AutoQualityState) => run(s, 40, COOL_DOWN_S);

describe('initialAutoQuality', () => {
  it('starts at the chosen level, at the resolution of an ordinary screen', () => {
    const s = initialAutoQuality('high', 1);
    expect(s.quality).toBe('high');
    expect(s.dpr).toBe(1);
    expect(s.coolDownS).toBe(COOL_DOWN_S);
  });

  it('never starts above the chosen level', () => {
    expect(initialAutoQuality('medium', 1, 'high').quality).toBe('medium');
    expect(initialAutoQuality('high', 1, 'low').quality).toBe('low');
  });
});

describe('maxDprFor', () => {
  it('is the level’s limit, but no more than the screen shows', () => {
    expect(maxDprFor('high', 2)).toBe(1.5);
    expect(maxDprFor('high', 1)).toBe(1);
    expect(maxDprFor('low', 2)).toBe(1);
  });
});

describe('stepAutoQuality', () => {
  it('waits out the cool-down before judging', () => {
    const s = run(initialAutoQuality('high', 1), 10, COOL_DOWN_S);
    expect(s.quality).toBe('high');
    expect(s.dpr).toBe(1);
    expect(s.coolDownS).toBe(0);
  });

  it('lowers the resolution first, after LOW_RUN_S slow seconds in a row', () => {
    let s = cool(initialAutoQuality('high', 1));
    s = run(s, 20, LOW_RUN_S - 1);
    expect(s.dpr).toBe(1);
    s = stepAutoQuality(s, 20);
    // 1 × 0.8 = 0.8, worked out by hand.
    expect(s.dpr).toBe(0.8);
    expect(s.quality).toBe('high');
    expect(s.coolDownS).toBe(COOL_DOWN_S);
  });

  it('one fast second breaks a slow run', () => {
    let s = cool(initialAutoQuality('high', 1));
    s = run(s, 20, LOW_RUN_S - 1);
    s = stepAutoQuality(s, 45);
    s = run(s, 20, LOW_RUN_S - 1);
    expect(s.dpr).toBe(1);
  });

  it('then the level, once the resolution is at its lowest', () => {
    let s = cool(initialAutoQuality('high', 1));
    // 1 → 0.8 → 0.64 → 0.6 (floor), then the level.
    for (const want of [0.8, 0.64, MIN_DPR]) {
      s = cool(run(s, 20, LOW_RUN_S));
      expect(s.dpr).toBe(want);
    }
    s = run(s, 20, LOW_RUN_S);
    expect(s.quality).toBe('medium');
    expect(s.dpr).toBe(1);
    expect(s.demotions.high).toBe(1);
  });

  it('stays at the lowest level and resolution when nothing is left to lower', () => {
    let s = cool({ ...initialAutoQuality('verylow', 1), dpr: MIN_DPR });
    s = run(s, 5, 60);
    expect(s.quality).toBe('verylow');
    expect(s.dpr).toBe(MIN_DPR);
  });

  it('does nothing inside the dead band', () => {
    const start = cool({ ...initialAutoQuality('high', 1), dpr: 0.8 });
    const s = run(start, 40, 120);
    expect(s.dpr).toBe(0.8);
    expect(s.quality).toBe('high');
  });

  it('raises the resolution back with HIGH_RUN_S fast seconds', () => {
    let s = cool({ ...initialAutoQuality('high', 1), dpr: 0.64 });
    s = run(s, 60, HIGH_RUN_S - 1);
    expect(s.dpr).toBe(0.64);
    s = stepAutoQuality(s, 60);
    // 0.64 / 0.8 = 0.8.
    expect(s.dpr).toBe(0.8);
  });

  it('raises the level up to the chosen one, never above', () => {
    let s = cool(initialAutoQuality('medium', 1, 'low'));
    s = run(s, 60, HIGH_RUN_S);
    expect(s.quality).toBe('medium');
    s = cool(s);
    s = run(s, 60, HIGH_RUN_S * 5);
    expect(s.quality).toBe('medium');
  });

  it('needs a long spell to retry a level it had to leave, and gives up after the second time', () => {
    let s = cool({ ...initialAutoQuality('high', 1), dpr: MIN_DPR });
    s = cool(run(s, 20, LOW_RUN_S));
    expect(s.quality).toBe('medium');

    s = run(s, 60, HIGH_RUN_S);
    expect(s.quality).toBe('medium');
    s = run(s, 60, RETRY_RUN_S - HIGH_RUN_S);
    expect(s.quality).toBe('high');

    // Slow again at «Alta»: down to its lowest resolution, then out for good.
    s = cool(s);
    while (s.quality === 'high') s = cool(run(s, 20, LOW_RUN_S));
    expect(s.demotions.high).toBe(2);
    s = run(s, 60, RETRY_RUN_S * 4);
    expect(s.quality).toBe('medium');
  });

  it('ignores samples that are not numbers', () => {
    const s = cool(initialAutoQuality('high', 1));
    expect(stepAutoQuality(s, Number.NaN)).toBe(s);
    expect(stepAutoQuality(s, -1)).toBe(s);
  });
});

describe('fpsOf', () => {
  it('counts frames over the time they took', () => {
    // 30 frames of 1/30 s: 30 fps.
    expect(fpsOf(Array.from({ length: 30 }, () => 1 / 30))).toBeCloseTo(30, 6);
  });

  it('leaves out gaps such as a hidden tab', () => {
    expect(fpsOf([0.02, 0.02, 3, 0.02])).toBeCloseTo(50, 6);
  });

  it('is null without frames', () => {
    expect(fpsOf([])).toBeNull();
    expect(fpsOf([5])).toBeNull();
  });
});

describe('automatic quality with an fps limit (T26, 3)', () => {
  it('goes down from «Baja» to «Muy baja» when still slow at the lowest resolution', () => {
    let s = cool({ ...initialAutoQuality('low', 1), dpr: MIN_DPR });
    s = run(s, 20, LOW_RUN_S);
    expect(s.quality).toBe('verylow');
  });

  it('uses 30 and 50 with the usual target, and 24 and 28 with a limit of 30', () => {
    expect(fpsThresholds(60).low).toBeCloseTo(30, 9);
    expect(fpsThresholds(60).high).toBeCloseTo(50, 9);
    expect(fpsThresholds(30).low).toBeCloseTo(24, 9);
    expect(fpsThresholds(30).high).toBeCloseTo(28, 9);
  });

  it('with a 30 fps limit, 26 fps is fine and a laptop stuck at 20 comes down', () => {
    let s = cool(initialAutoQuality('high', 1, 'high', 30));
    s = run(s, 26, 20);
    expect(s.quality).toBe('high');
    expect(s.dpr).toBe(1);
    s = run(s, 20, LOW_RUN_S);
    expect(s.dpr).toBeLessThan(1);
  });

  it('with a 30 fps limit, 28 fps counts as room to spare', () => {
    let s = cool({ ...initialAutoQuality('high', 1, 'high', 30), dpr: 0.8 });
    s = run(s, 28, HIGH_RUN_S);
    expect(s.dpr).toBeGreaterThan(0.8);
  });

  it('with a 30 fps limit, settles instead of going up and down between two levels', () => {
    // «Alta» gives 20 fps and «Media» 29: it may try «Alta» again once, then stays on «Media».
    const fpsAt = (q: string, dpr: number) =>
      q === 'high' && dpr >= 0.99 ? 20 : q === 'high' ? 22 : 29;
    let s = cool(initialAutoQuality('high', 1, 'high', 30));
    const levels: string[] = [];
    for (let sec = 0; sec < 600; sec++) {
      s = stepAutoQuality(s, fpsAt(s.quality, s.dpr));
      if (levels.at(-1) !== s.quality) levels.push(s.quality);
    }
    expect(s.quality).toBe('medium');
    expect(levels.length).toBeLessThanOrEqual(4);
  });
});
