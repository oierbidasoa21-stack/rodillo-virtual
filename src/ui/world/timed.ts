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
    try {
      performance.measure(`rv:${name}`, { start, end: performance.now() });
    } catch {
      // An old browser without measure options: nothing to record.
    }
  }
}
