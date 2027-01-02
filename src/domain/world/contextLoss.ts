/**
 * What to do when the graphics card takes the 3D view's WebGL context away (T26, 5):
 * a driver reset, the laptop switching cards, too much memory. The view waits a moment
 * for the browser to give it back and then builds the 3D again; if it keeps happening,
 * it stops trying and the ride goes on in 2D.
 */

/** How long the view waits for the context to come back before building it anyway. */
export const CONTEXT_RESTORE_WAIT_MS = 5000;
/** How many losses in `CONTEXT_LOSS_WINDOW_MS` it puts up with before giving up. */
export const CONTEXT_MAX_LOSSES = 3;
export const CONTEXT_LOSS_WINDOW_MS = 5 * 60_000;

export interface ContextLosses {
  /** When each recent loss happened, oldest first. */
  atMs: number[];
}

/**
 * Notes a loss at `nowMs`. Returns the losses still in the window and whether the view
 * should give up (this is the `CONTEXT_MAX_LOSSES`th loss within it).
 */
export function noteContextLoss(
  losses: ContextLosses,
  nowMs: number,
): { losses: ContextLosses; giveUp: boolean } {
  const atMs = [...losses.atMs.filter((t) => nowMs - t < CONTEXT_LOSS_WINDOW_MS), nowMs];
  return { losses: { atMs }, giveUp: atMs.length >= CONTEXT_MAX_LOSSES };
}
