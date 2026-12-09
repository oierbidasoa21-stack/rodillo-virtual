import { REGION_RINGS } from './regionData';
import { inRing, regionsAt } from './regions';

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

type Ring = readonly (readonly [number, number])[];
type Segment = readonly [number, number, number, number];

/**
 * The part of one country's buffered outline that lies inside the other's: the edge of
 * the overlap on each side. Its sea coasts and far borders are left out.
 */
function edgeInside(of: readonly Ring[], other: readonly Ring[]): Segment[] {
  const out: Segment[] = [];
  for (const ring of of) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      if (!a || !b) continue;
      const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (other.some((r) => inRing(mid[0], mid[1], r))) out.push([a[0], a[1], b[0], b[1]]);
    }
  }
  return out;
}

let edges: { es: Segment[]; fr: Segment[] } | null = null;
const overlapEdges = () =>
  (edges ??= {
    es: edgeInside(REGION_RINGS.es ?? [], REGION_RINGS.fr ?? []),
    fr: edgeInside(REGION_RINGS.fr ?? [], REGION_RINGS.es ?? []),
  });

/** Shortest distance from a point to some segments, in degrees of latitude. */
function distanceTo(lon: number, lat: number, segments: readonly Segment[]): number {
  const k = Math.cos((lat * Math.PI) / 180);
  let best = Infinity;
  for (const [x1, y1, x2, y2] of segments) {
    const ax = (x1 - lon) * k;
    const ay = y1 - lat;
    const dx = (x2 - x1) * k;
    const dy = y2 - y1;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/**
 * Which side of the border a point of the overlap zone is on. Both countries are
 * buffered the same (about 5 km), so the border runs halfway across the overlap: a
 * point nearer the edge of France's buffer than of Spain's is in Spain. Coarse (the
 * outlines can be a couple of kilometres off), enough to tell a stretch kilometres from
 * the border from one that crosses it.
 */
export function sideAt(lon: number, lat: number): 'es' | 'fr' {
  const e = overlapEdges();
  return distanceTo(lon, lat, e.fr) <= distanceTo(lon, lat, e.es) ? 'es' : 'fr';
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
  const raw: Stretch[] = [];
  const sides: Set<'es' | 'fr'>[] = [];
  for (const p of points) {
    const kind = kindAt(p.lon, p.lat);
    const last = raw.at(-1);
    if (last && last.kind === kind) last.toM = p.distanceM;
    else {
      if (last) last.toM = p.distanceM;
      raw.push({ kind, fromM: p.distanceM, toM: p.distanceM });
      sides.push(new Set());
    }
    if (kind === 'border') sides.at(-1)?.add(sideAt(p.lon, p.lat));
  }
  // A border-zone stretch that never crosses the border is just that country's: both
  // services are still asked, but only one has data there.
  const out: Stretch[] = [];
  raw.forEach((r, i) => {
    const side = sides[i];
    const kind = r.kind === 'border' && side?.size === 1 ? [...side][0]! : r.kind;
    const last = out.at(-1);
    if (last && last.kind === kind) last.toM = r.toM;
    else out.push({ ...r, kind });
  });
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
