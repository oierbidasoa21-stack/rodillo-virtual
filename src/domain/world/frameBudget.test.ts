import { describe, expect, it } from 'vitest';
import { JOB_BUDGET, limitFrame, newJobBudget, takeJob } from './frameBudget';

describe('landscape work per frame (T26, 2)', () => {
  it('runs a job after a frame that used little CPU, whatever the time between frames', () => {
    // A laptop at 30 fps: 33 ms between frames, but only 6 ms of CPU each.
    const s = newJobBudget(0);
    let ran = 0;
    for (let f = 1; f <= 30; f++) if (takeJob(s, 6, f * 33)) ran++;
    expect(ran).toBe(30);
  });

  it('waits after heavy frames, but never more than 4 frames', () => {
    // Every frame 20 ms of CPU at 60 fps: a job at least every fifth frame.
    const s = newJobBudget(0);
    const runs: number[] = [];
    for (let f = 1; f <= 20; f++) if (takeJob(s, 20, f * 16.7)) runs.push(f);
    expect(runs).toEqual([5, 10, 15, 20]);
    expect(JOB_BUDGET.maxSkippedFrames).toBe(4);
  });

  it('never waits more than 250 ms, even at very few frames a second', () => {
    // 2 fps and every frame heavy: each frame is 500 ms after the last job, so it runs.
    const s = newJobBudget(0);
    expect(takeJob(s, 40, 500)).toBe(true);
    expect(takeJob(s, 40, 1000)).toBe(true);
    // And 100 ms later, still within the wait, it holds.
    expect(takeJob(s, 40, 1100)).toBe(false);
  });
});

describe('the fps limit (T26, 3)', () => {
  const rate = (limit: number, screenHz: number, seconds = 20) => {
    const state = { nextMs: null };
    let frames = 0;
    for (let k = 0; k < screenHz * seconds; k++) {
      if (limitFrame(state, (k * 1000) / screenHz, limit)) frames++;
    }
    return frames / seconds;
  };

  it('keeps the limit on average on any screen, multiple of it or not', () => {
    for (const hz of [60, 75, 90, 120, 144]) {
      expect(rate(60, hz)).toBeGreaterThan(59);
      expect(rate(60, hz)).toBeLessThanOrEqual(60.1);
      expect(rate(30, hz)).toBeGreaterThan(29.5);
      expect(rate(30, hz)).toBeLessThanOrEqual(30.1);
    }
  });

  it('does not rush to catch up after a pause', () => {
    const state = { nextMs: null };
    expect(limitFrame(state, 0, 30)).toBe(true);
    // A hidden tab for 2 s: one frame, then the grid starts again from there.
    expect(limitFrame(state, 2000, 30)).toBe(true);
    expect(limitFrame(state, 2016.7, 30)).toBe(false);
    expect(limitFrame(state, 2033.3, 30)).toBe(true);
  });
});
