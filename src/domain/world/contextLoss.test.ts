import { describe, expect, it } from 'vitest';
import {
  CONTEXT_LOSS_WINDOW_MS,
  CONTEXT_MAX_LOSSES,
  type ContextLosses,
  noteContextLoss,
} from './contextLoss';

describe('WebGL context losses (T26, 5)', () => {
  it('rebuilds after one or two losses and gives up on the third within five minutes', () => {
    expect(CONTEXT_MAX_LOSSES).toBe(3);
    let losses: ContextLosses = { atMs: [] };
    const results: boolean[] = [];
    for (const t of [0, 60_000, 120_000]) {
      const r = noteContextLoss(losses, t);
      losses = r.losses;
      results.push(r.giveUp);
    }
    expect(results).toEqual([false, false, true]);
  });

  it('forgets losses older than the window', () => {
    let losses: ContextLosses = { atMs: [] };
    losses = noteContextLoss(losses, 0).losses;
    losses = noteContextLoss(losses, 1000).losses;
    const r = noteContextLoss(losses, CONTEXT_LOSS_WINDOW_MS + 500);
    // The first one (at 0) has gone: two left, not three.
    expect(r.losses.atMs).toEqual([1000, CONTEXT_LOSS_WINDOW_MS + 500]);
    expect(r.giveUp).toBe(false);
  });
});
