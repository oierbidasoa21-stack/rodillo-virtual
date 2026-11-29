import type { FlatLonLat } from './types';

/** ~0.1 m: enough for the world, and the stored data stays small. */
export const round6 = (v: number) => Math.round(v * 1e6) / 1e6;

/** Even–odd test: is (x, y) inside the closed ring [x0, y0, x1, y1, …]? */
export function pointInRing(x: number, y: number, ring: FlatLonLat): boolean {
  let inside = false;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = ring[2 * i]!;
    const yi = ring[2 * i + 1]!;
    const xj = ring[2 * j]!;
    const yj = ring[2 * j + 1]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const samePoint = (a: FlatLonLat, i: number, b: FlatLonLat, j: number) =>
  a[i] === b[j] && a[i + 1] === b[j + 1];

export const isClosed = (r: FlatLonLat) => r.length >= 8 && samePoint(r, 0, r, r.length - 2);

/** The same line, last point first. */
function reversed(line: FlatLonLat): FlatLonLat {
  const out: FlatLonLat = [];
  for (let i = line.length - 2; i >= 0; i -= 2) out.push(line[i]!, line[i + 1]!);
  return out;
}

/**
 * Joins the pieces of a multipolygon (ways that share end points) into rings.
 * A ring that cannot be closed (its ways were cut by the box Overpass clips
 * to, far from the route) is closed with a straight line if it still has an
 * area; anything smaller is dropped.
 */
export function joinRings(pieces: readonly FlatLonLat[]): FlatLonLat[] {
  const open = pieces.filter((p) => p.length >= 4).map((p) => [...p]);
  const rings: FlatLonLat[] = [];
  while (open.length) {
    let ring = open.shift()!;
    let grown = true;
    while (!isClosed(ring) && grown) {
      grown = false;
      const end = ring.length - 2;
      for (let k = 0; k < open.length; k++) {
        const p = open[k]!;
        const last = p.length - 2;
        let next: FlatLonLat | null = null;
        if (samePoint(ring, end, p, 0)) next = ring.concat(p.slice(2));
        else if (samePoint(ring, end, p, last)) next = ring.concat(reversed(p).slice(2));
        else if (samePoint(ring, 0, p, last)) next = p.concat(ring.slice(2));
        else if (samePoint(ring, 0, p, 0)) next = reversed(p).concat(ring.slice(2));
        if (next) {
          ring = next;
          open.splice(k, 1);
          grown = true;
          break;
        }
      }
    }
    if (!isClosed(ring) && ring.length >= 6) ring = ring.concat(ring.slice(0, 2));
    if (isClosed(ring)) rings.push(ring);
  }
  return rings;
}
