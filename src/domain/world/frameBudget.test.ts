import { describe, expect, it } from 'vitest';
import { JOB_BUDGET, newJobBudget, takeJob } from './frameBudget';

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
