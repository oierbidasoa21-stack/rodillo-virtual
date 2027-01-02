import { addJobMs } from './frameClock';

/**
 * Runs `fn` and records how long it took as a `performance.measure` named `rv:<name>`
 * (T24), so a profile can tell which piece of work makes a frame long. Measures are
 * cheap.
 */
export function timed<T>(name: string, fn: () => T): T {
  const start = performance.now();
  try {
    return fn();
  } finally {
    const end = performance.now();
    // T26, 2: it counts as landscape work of this frame, for the budget and the report.
    addJobMs(end - start);
    try {
      performance.measure(`rv:${name}`, { start, end });
    } catch {
      // An old browser without measure options: nothing to record.
    }
  }
}
