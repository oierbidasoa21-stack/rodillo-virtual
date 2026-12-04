import earcut from 'earcut';
import { type LocalFrame, toLocal } from '../geo/localFrame';
import { buildingHeight } from '../osm/buildingHeight';
import type { OsmFeature } from '../osm/types';
import { BAY_M, type FacadePattern, buildingStyle, floorHeightM } from './buildingStyle';
import type { MeshData } from './road';

/**
 * OpenStreetMap and official buildings as one mesh (phases 11 and 12): each footprint
 * extruded from the lowest ground under it to its height, walls and a flat roof. Flat
 * roofs because OSM rarely says the roof shape; the footprint and height are data, the
 * colours and façades by use only their look.
 */
/** Parts of the mesh drawn with their own material (phase 12): roofs, then each façade pattern. */
export const BUILDING_GROUPS = ['roof', 'windows', 'panels', 'plain'] as const;
export type BuildingGroup = (typeof BUILDING_GROUPS)[number];

export interface BuildingsMesh extends MeshData {
  /** r, g, b per vertex: the building's colour by its use (phase 12). */
  colors: Float32Array;
  /**
   * u, v per vertex, in façade units: u along the wall in window bays (`BAY_M`), v up
   * the wall in floors from the ground, so a texture repeated once per unit puts a window
   * per bay and floor. Roofs have 0, 0.
   */
  uvs: Float32Array;
  /** Index ranges of each group, in `BUILDING_GROUPS` order (material index = position). */
  groups: { start: number; count: number; materialIndex: number }[];
  stats: {
    drawn: number;
    /** Height estimated from the kind of building (no height or levels mapped). */
    approximate: number;
    /** Part of the footprint has no real ground under it: not drawn, nothing is made up. */
    noGround: number;
    /** Footprint on the road as the GPX draws it (GPS or mapping offset): not drawn. */
    onRoad: number;
    /** Beyond the quality limit (the farthest ones go first). */
    overLimit: number;
  };
}

export interface BuildingOptions {
  frame: LocalFrame;
  /** Real ground height at (x, z), null where there is no real data. */
  groundAt: (x: number, z: number) => number | null;
  /** Distance from (x, z) to the road, in metres. */
  roadDistance: (x: number, z: number) => number;
  /** No part of a building closer than this to the road's centre line. */
  clearanceM: number;
  maxBuildings: number;
}

/**
 * Walls standing on the ground go this far into it, so neither a slope nor the
 * terrain mesh (sampled every 20–30 m, so a little off the model between its
 * vertices) ever shows a gap under a building.
 */
export const SINK_M = 2;

type Ring = number[]; // x0, z0, x1, z1, … (open: the first point is not repeated)

function area2(r: Ring): number {
  let s = 0;
  for (let i = 0, n = r.length / 2; i < n; i++) {
    const j = (i + 1) % n;
    s += r[2 * i]! * r[2 * j + 1]! - r[2 * j]! * r[2 * i + 1]!;
  }
  return s;
}

function reverse(r: Ring): Ring {
  const out: Ring = [];
  for (let i = r.length - 2; i >= 0; i -= 2) out.push(r[i]!, r[i + 1]!);
  return out;
}

/**
 * Walls face outwards when the outer ring runs with negative area and holes
 * with positive area in (x, z), with x east and z south.
 */
const oriented = (r: Ring, outer: boolean) => (area2(r) < 0 === outer ? r : reverse(r));

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

interface Candidate {
  id: string;
  tags: Readonly<Record<string, string>>;
  outer: Ring;
  holes: Ring[];
  baseY: number;
  bottomM: number;
  topM: number;
  approximate: boolean;
  distM: number;
}

function project(frame: LocalFrame, flat: readonly number[]): Ring {
  const out: Ring = [];
  // Rings are closed (last = first): the repeated point is left out.
  for (let i = 0; i < flat.length - 2; i += 2) {
    const p = toLocal(frame, flat[i]!, flat[i + 1]!);
    out.push(p.x, p.z);
  }
  return out;
}

export function buildingsMesh(features: readonly OsmFeature[], o: BuildingOptions): BuildingsMesh {
  const stats = { drawn: 0, approximate: 0, noGround: 0, onRoad: 0, overLimit: 0 };
  const candidates: Candidate[] = [];
  for (const f of features) {
    if (f.kind !== 'building') continue;
    const h = buildingHeight(f.tags);
    f.polygons.forEach((poly, k) => {
      const outer = project(o.frame, poly.outer);
      if (outer.length < 6) return;
      const holes = poly.holes.map((r) => project(o.frame, r)).filter((r) => r.length >= 6);
      let baseY = Infinity;
      let minRoad = Infinity;
      let sx = 0;
      let sz = 0;
      const n = outer.length / 2;
      for (let i = 0; i < outer.length; i += 2) {
        const x = outer[i]!;
        const z = outer[i + 1]!;
        sx += x;
        sz += z;
        const y = o.groundAt(x, z);
        baseY = y === null ? NaN : Math.min(baseY, y);
        minRoad = Math.min(minRoad, o.roadDistance(x, z));
      }
      const cx = sx / n;
      const cz = sz / n;
      minRoad = Math.min(minRoad, o.roadDistance(cx, cz));
      if (Number.isNaN(baseY)) {
        stats.noGround++;
        return;
      }
      if (minRoad < o.clearanceM) {
        stats.onRoad++;
        return;
      }
      candidates.push({
        id: `${f.id}:${k}`,
        tags: f.tags,
        outer: oriented(outer, true),
        holes: holes.map((r) => oriented(r, false)),
        baseY,
        bottomM: h.minHeightM,
        topM: h.heightM,
        approximate: h.source === 'type',
        distM: minRoad,
      });
    });
  }
  candidates.sort((a, b) => a.distM - b.distM);
  const kept = candidates.slice(0, Math.max(0, o.maxBuildings));
  stats.overLimit = candidates.length - kept.length;

  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: Record<BuildingGroup, number[]> = { roof: [], windows: [], panels: [], plain: [] };
  const vertex = (x: number, y: number, z: number, c: readonly number[], u = 0, v = 0) => {
    pos.push(x, y, z);
    col.push(c[0]!, c[1]!, c[2]!);
    uv.push(u, v);
    return pos.length / 3 - 1;
  };

  for (const b of kept) {
    stats.drawn++;
    if (b.approximate) stats.approximate++;
    const style = buildingStyle(b.tags, hash(b.id));
    const floorM = floorHeightM(b.tags, b.topM);
    const walls: number[] = idx[style.pattern satisfies FacadePattern];
    const y0 = b.baseY + (b.bottomM > 0 ? b.bottomM : -SINK_M);
    const y1 = b.baseY + b.topM;
    const v0 = (y0 - b.baseY) / floorM;
    const v1 = (y1 - b.baseY) / floorM;
    for (const ring of [b.outer, ...b.holes]) {
      const n = ring.length / 2;
      let along = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const px = ring[2 * i]!;
        const pz = ring[2 * i + 1]!;
        const qx = ring[2 * j]!;
        const qz = ring[2 * j + 1]!;
        const u0 = along / BAY_M;
        along += Math.hypot(qx - px, qz - pz);
        const u1 = along / BAY_M;
        const a = vertex(px, y0, pz, style.wall, u0, v0);
        const c = vertex(qx, y0, qz, style.wall, u1, v0);
        const d = vertex(qx, y1, qz, style.wall, u1, v1);
        const e = vertex(px, y1, pz, style.wall, u0, v1);
        walls.push(a, c, d, a, d, e);
      }
    }
    // Flat roof (and an underside for raised parts), triangulated with its holes.
    const flat = [...b.outer];
    const holeStarts: number[] = [];
    for (const h of b.holes) {
      holeStarts.push(flat.length / 2);
      flat.push(...h);
    }
    const tris = earcut(flat, holeStarts, 2);
    const faces: [number, 1 | -1][] = [[y1, 1]];
    if (b.bottomM > 0) faces.push([y0, -1]);
    for (const [y, up] of faces) {
      const base = pos.length / 3;
      for (let i = 0; i < flat.length; i += 2) vertex(flat[i]!, y, flat[i + 1]!, style.roof);
      for (let t = 0; t < tris.length; t += 3) {
        const [a, c, d] = [tris[t]!, tris[t + 1]!, tris[t + 2]!];
        // Normal's y = (c−a) × (d−a) in (x, z); flip so the face looks up (or down).
        const ny =
          (flat[2 * c + 1]! - flat[2 * a + 1]!) * (flat[2 * d]! - flat[2 * a]!) -
          (flat[2 * c]! - flat[2 * a]!) * (flat[2 * d + 1]! - flat[2 * a + 1]!);
        if (ny * up >= 0) idx.roof.push(base + a, base + c, base + d);
        else idx.roof.push(base + a, base + d, base + c);
      }
    }
  }

  const all: number[] = [];
  const groups: BuildingsMesh['groups'] = [];
  BUILDING_GROUPS.forEach((g, materialIndex) => {
    if (idx[g].length) groups.push({ start: all.length, count: idx[g].length, materialIndex });
    for (const i of idx[g]) all.push(i);
  });

  return {
    positions: new Float32Array(pos),
    indices: new Uint32Array(all),
    colors: new Float32Array(col),
    uvs: new Float32Array(uv),
    groups,
    stats,
  };
}
