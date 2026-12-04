import { regionsAt } from './regions';

/**
 * Which level 3 data each stretch of a route has (phase 12): Spain's, France's, both
 * (near the border, where both are asked and joined), or none (levels 1 and 2 only).
 * For telling the user, before downloading, what each part of the ride will look like.
 * Uses the same coarse, buffered outlines as the download, so it says what is asked.
 */
export type StretchKind = 'es' | 'fr' | 'border' | 'none';

export interface Stretch {
  kind: StretchKind;
  fromM: number;
  toM: number;
}

export function kindAt(lon: number, lat: number): StretchKind {
  const r = regionsAt(lon, lat);
  const es = r.includes('es');
  const fr = r.includes('fr');
  return es && fr ? 'border' : es ? 'es' : fr ? 'fr' : 'none';
}

/**
 * The route cut into stretches of one kind, by its points' distances. A stretch shorter
 * than `minM` is merged into the one before (a point that dips in and out of a buffer
 * says nothing useful).
 */
export function level3Stretches(
  points: readonly { lat: number; lon: number; distanceM: number }[],
  minM = 200,
): Stretch[] {
  const out: Stretch[] = [];
  for (const p of points) {
    const kind = kindAt(p.lon, p.lat);
    const last = out.at(-1);
    if (last && last.kind === kind) last.toM = p.distanceM;
    else {
      if (last) last.toM = p.distanceM;
      out.push({ kind, fromM: p.distanceM, toM: p.distanceM });
    }
  }
  // Merge stretches too short to matter into the previous one, then rejoin equals.
  const merged: Stretch[] = [];
  for (const s of out) {
    const prev = merged.at(-1);
    if (prev && (s.toM - s.fromM < minM || prev.kind === s.kind)) prev.toM = s.toM;
    else merged.push({ ...s });
  }
  const first = merged[0];
  const second = merged[1];
  if (first && second && first.toM - first.fromM < minM) {
    second.fromM = first.fromM;
    merged.shift();
  }
  return merged;
}
