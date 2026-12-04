import { pointInRing } from '../osm/geometry';
import type { FlatLonLat, OsmAreaFeature, OsmFeature } from '../osm/types';

/**
 * Joins the official buildings (phase 12) with the OpenStreetMap objects (phase 11).
 * An OpenStreetMap building that stands where an official one does is dropped, so
 * none is drawn twice: it counts as the same if its centre falls inside the official
 * footprint, or the official one's centre inside it. The rest of OpenStreetMap stays:
 * woods, water, roads, and every building where the official services have none
 * (beyond 300 m of the road, where a request failed or was too big, or a building the
 * cadastre misses). Between two official services the first one listed wins, by the
 * same rule; within one service nothing is dropped.
 */
export function mergeBuildings(
  official: readonly OsmAreaFeature[],
  osm: readonly OsmFeature[],
): OsmFeature[] {
  const kept: OsmAreaFeature[] = [];
  const index = new CellIndex();
  for (const b of official) {
    // Only against other services: the parts of one Catastro building touch each other
    // (a U around a tower), and they are not duplicates.
    if (index.overlaps(b, sourceOf(b))) continue;
    index.add(b);
    kept.push(b);
  }
  const out: OsmFeature[] = [...kept];
  for (const f of osm) {
    if (f.kind === 'building' && index.overlaps(f, null)) continue;
    out.push(f);
  }
  return out;
}

/** The service in an official building's id (`gipuzkoa:…`). */
const sourceOf = (b: OsmAreaFeature) => b.id.slice(0, b.id.indexOf(':'));

/** Centre of a ring: the mean of its points (the last one repeats the first). */
function centre(ring: FlatLonLat): [number, number] {
  let x = 0;
  let y = 0;
  const n = Math.max(1, ring.length / 2 - 1);
  for (let i = 0; i < ring.length - 2; i += 2) {
    x += ring[i] ?? 0;
    y += ring[i + 1] ?? 0;
  }
  return [x / n, y / n];
}

/** About 50 m at 43°: a building is looked for only in the cells its box touches. */
const CELL_DEG = 0.0005;

interface Entry {
  source: string;
  outer: FlatLonLat;
  centre: [number, number];
}

/** Footprints by grid cell, to find overlaps without comparing every pair. */
class CellIndex {
  private cells = new Map<string, Entry[]>();

  private keys(ring: FlatLonLat): string[] {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < ring.length; i += 2) {
      const x = ring[i] ?? 0;
      const y = ring[i + 1] ?? 0;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    const out: string[] = [];
    for (let cx = Math.floor(minX / CELL_DEG); cx <= Math.floor(maxX / CELL_DEG); cx++)
      for (let cy = Math.floor(minY / CELL_DEG); cy <= Math.floor(maxY / CELL_DEG); cy++)
        out.push(`${cx}/${cy}`);
    return out;
  }

  add(b: OsmAreaFeature) {
    for (const p of b.polygons) {
      const entry = { source: sourceOf(b), outer: p.outer, centre: centre(p.outer) };
      for (const k of this.keys(p.outer)) {
        const list = this.cells.get(k);
        if (list) list.push(entry);
        else this.cells.set(k, [entry]);
      }
    }
  }

  /** Whether b stands where an indexed footprint does; `skip` leaves out one service's. */
  overlaps(b: OsmAreaFeature, skip: string | null): boolean {
    for (const p of b.polygons) {
      const [cx, cy] = centre(p.outer);
      for (const k of this.keys(p.outer)) {
        for (const e of this.cells.get(k) ?? []) {
          if (e.source === skip) continue;
          if (pointInRing(cx, cy, e.outer) || pointInRing(e.centre[0], e.centre[1], p.outer))
            return true;
        }
      }
    }
    return false;
  }
}
