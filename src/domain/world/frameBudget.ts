/**
 * When a piece of landscape work (a fine ground block, an orthophoto block) may run in a
 * frame (T26, 2). The rule looks at the main-thread CPU time of the last frame (from its
 * first useFrame callback to the end of its render), not at the time between frames: a
 * laptop at 30 or 60 fps is always over 12 ms between frames, and the landscape would
 * never load.
 *
 * - The last frame used at most `budgetMs` of CPU: run.
 * - Otherwise wait, but never more than `maxSkippedFrames` frames nor `maxWaitMs`: the
 *   landscape always keeps coming in, if more slowly, on a computer that is always busy.
 */
export interface JobBudgetOptions {
  budgetMs: number;
  maxSkippedFrames: number;
  maxWaitMs: number;
}

export const JOB_BUDGET: JobBudgetOptions = { budgetMs: 12, maxSkippedFrames: 4, maxWaitMs: 250 };

export interface JobBudgetState {
  /** Frames in a row that wanted to run a job and did not. */
  skipped: number;
  /** performance.now() of the last job that ran (or of the start). */
  lastJobAtMs: number;
}

export function newJobBudget(nowMs: number): JobBudgetState {
  return { skipped: 0, lastJobAtMs: nowMs };
}

/**
 * Whether a job may run now, and the state updated for it (call once per frame that has
 * a job waiting).
 */
export function takeJob(
  state: JobBudgetState,
  lastFrameCpuMs: number,
  nowMs: number,
  opts: JobBudgetOptions = JOB_BUDGET,
): boolean {
  const run =
    lastFrameCpuMs <= opts.budgetMs ||
    state.skipped >= opts.maxSkippedFrames ||
    nowMs - state.lastJobAtMs >= opts.maxWaitMs;
  if (run) {
    state.skipped = 0;
    state.lastJobAtMs = nowMs;
  } else {
    state.skipped++;
  }
  return run;
}

/**
 * With an fps limit (T26, 3): whether the screen's refresh at `nowMs` should draw a frame,
 * the last one having been at `lastMs`. 2 ms of slack, so the 16.7 ms of a 60 Hz screen
 * does not skip every other turn at a limit of 60.
 */
export function frameDue(nowMs: number, lastMs: number, fps: number): boolean {
  return nowMs - lastMs >= 1000 / fps - 2;
}
