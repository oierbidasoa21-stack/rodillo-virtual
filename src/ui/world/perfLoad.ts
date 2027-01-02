/**
 * How much real landscape the 3D view has on screen, for «Medir rendimiento» (T26).
 * Each part reports its count when it changes; the measurement keeps the peak. Plain
 * module state: there is one 3D view at a time, and nothing here is personal.
 */
export type LoadKey = 'buildings' | 'trees' | 'orthoBlocks' | 'fineBlocks';

const peaks = new Map<LoadKey, number>();
const current = new Map<LoadKey, number>();

export function reportLoad(key: LoadKey, count: number): void {
  current.set(key, count);
  peaks.set(key, Math.max(peaks.get(key) ?? 0, count));
}

/** The part is gone (its view closed): it no longer counts. */
export function clearLoad(key: LoadKey): void {
  current.delete(key);
}

/** Starts the peaks again from what is on screen now. */
export function resetLoadPeaks(): void {
  peaks.clear();
  for (const [k, v] of current) peaks.set(k, v);
}

/** Peak of each part since the last reset; null for the parts the view does not have. */
export function loadPeaks(): Record<LoadKey, number | null> {
  return {
    buildings: peaks.get('buildings') ?? null,
    trees: peaks.get('trees') ?? null,
    orthoBlocks: peaks.get('orthoBlocks') ?? null,
    fineBlocks: peaks.get('fineBlocks') ?? null,
  };
}
