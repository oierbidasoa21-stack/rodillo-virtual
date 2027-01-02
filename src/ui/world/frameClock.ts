/**
 * The main-thread time of the current and the last frame (T26, 2), for the landscape
 * work's budget and for «Medir rendimiento». `FrameClock` (in the 3D view) marks where a
 * frame starts and where its render ends; `timed` adds each piece of landscape work.
 * Plain module state: there is one 3D view at a time.
 */
let frameStartMs = 0;
let jobsMs = 0;
let lastCpuMs = 0;

/** Start of a frame: its first useFrame callback. */
export function beginFrame(nowMs: number): void {
  frameStartMs = nowMs;
  jobsMs = 0;
}

/** End of the frame's render. */
export function endFrame(nowMs: number): void {
  lastCpuMs = nowMs - frameStartMs;
}

/** A piece of landscape work took `ms` in this frame. */
export function addJobMs(ms: number): void {
  jobsMs += ms;
}

/** Landscape work done so far in this frame, in ms. */
export function frameJobsMs(): number {
  return jobsMs;
}

/** CPU time of the last whole frame, from its first callback to the end of its render. */
export function lastFrameCpuMs(): number {
  return lastCpuMs;
}

/**
 * Landscape work still waiting (T26, 2): each part says how much it has queued, and
 * «Medir rendimiento» says how much was left when it finished.
 */
const pending = new Map<string, number>();

export function reportPending(part: string, count: number): void {
  if (count > 0) pending.set(part, count);
  else pending.delete(part);
}

export function pendingJobs(): number {
  let n = 0;
  for (const v of pending.values()) n += v;
  return n;
}
