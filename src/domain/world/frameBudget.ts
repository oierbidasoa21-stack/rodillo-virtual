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

/** When the next frame is due under an fps limit (T26, 3); null before the first. */
export interface FrameLimitState {
  nextMs: number | null;
}

/** Slack for the screen's own timing: a refresh this early still draws. */
const LIMIT_SLACK_MS = 2;

/**
 * With an fps limit (T26, 3): whether the screen's refresh at `nowMs` draws a frame.
 * The turns keep to a fixed grid (each due time is the last plus one interval), so on a
 * screen whose rate is not a multiple of the limit (75, 90, 144 Hz) the average is still
 * the limit: starting the count again at each frame lost the remainder, and a 75 Hz screen
 * drew 37 fps at a limit of 60. After a pause (hidden tab, a long frame) it starts again
 * from now instead of rushing to catch up.
 */
export function limitFrame(state: FrameLimitState, nowMs: number, fps: number): boolean {
  const interval = 1000 / fps;
  const next = state.nextMs;
  if (next === null || nowMs - next > interval) {
    state.nextMs = nowMs + interval;
    return true;
  }
  if (nowMs < next - LIMIT_SLACK_MS) return false;
  state.nextMs = next + interval;
  return true;
}
