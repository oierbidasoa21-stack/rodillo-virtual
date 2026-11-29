import earcut from 'earcut';
import { type LocalFrame, toLocal } from '../geo/localFrame';
import { pointInRing } from '../osm/geometry';
import type { OsmFeature, OsmPolygon } from '../osm/types';
import type { MeshData } from './road';
import type { Prop } from './scenery';
import { rng } from './terrain';

/**
 * Nature and roads from OpenStreetMap on the real relief (phase 11): trees only
 * inside mapped woods (and single mapped trees), water areas, rivers and the
 * roads around the route. Nothing outside the data is added.
 */
export interface NatureOptions {
  frame: LocalFrame;
  /** Real ground height at (x, z), null where there is no real data. */
  groundAt: (x: number, z: number) => number | null;
  /** Distance from (x, z) to the route's road, in metres. */
  roadDistance: (x: number, z: number) => number;
  /** Nothing closer than this to the route's centre line (its verge is there). */
  clearanceM: number;
}

type Ring = number[]; // x0, z0, … closed (last = first), in local metres

interface LocalPolygon {
  outer: Ring;
  holes: Ring[];
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

function projectRing(frame: LocalFrame, flat: readonly number[]): Ring {
  const out: Ring = [];
  for (let i = 0; i < flat.length; i += 2) {
    const p = toLocal(frame, flat[i]!, flat[i + 1]!);
    out.push(p.x, p.z);
  }
  return out;
}

function localPolygon(frame: LocalFrame, p: OsmPolygon): LocalPolygon {
  const outer = projectRing(frame, p.outer);
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < outer.length; i += 2) {
    minX = Math.min(minX, outer[i]!);
    maxX = Math.max(maxX, outer[i]!);
    minZ = Math.min(minZ, outer[i + 1]!);
    maxZ = Math.max(maxZ, outer[i + 1]!);
  }
  return { outer, holes: p.holes.map((h) => projectRing(frame, h)), minX, minZ, maxX, maxZ };
}

const inside = (p: LocalPolygon, x: number, z: number) =>
  x >= p.minX &&
  x <= p.maxX &&
  z >= p.minZ &&
  z <= p.maxZ &&
  pointInRing(x, z, p.outer) &&
  !p.holes.some((h) => pointInRing(x, z, h));

/** Polygons bucketed in 100 m cells, to ask «is this point inside any?» quickly. */
class PolygonGrid {
  private cells = new Map<string, LocalPolygon[]>();
  constructor(
    polygons: readonly LocalPolygon[],
    private cellM = 100,
  ) {
    for (const p of polygons) {
      for (let cx = Math.floor(p.minX / cellM); cx <= Math.floor(p.maxX / cellM); cx++) {
        for (let cz = Math.floor(p.minZ / cellM); cz <= Math.floor(p.maxZ / cellM); cz++) {
          const k = `${cx},${cz}`;
          const list = this.cells.get(k);
          if (list) list.push(p);
          else this.cells.set(k, [p]);
        }
      }
    }
  }
  has(x: number, z: number): boolean {
    const list = this.cells.get(`${Math.floor(x / this.cellM)},${Math.floor(z / this.cellM)}`);
    return !!list?.some((p) => inside(p, x, z));
  }
}

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Tree variant from OSM's leaf_type: needle-leaved → conifer, broad-leaved → leafy; else mixed. */
function treeKind(leafType: string | undefined, rand: () => number): number {
  if (leafType === 'needleleaved') return 0;
  if (leafType === 'broadleaved') return 1;
  return rand() < 0.5 ? 0 : 1;
}

export interface ForestOptions extends NatureOptions {
  /** Distance between trees near the road, in metres (a jittered grid). */
  spacingM: number;
  /** Beyond this distance from the road, trees thin out (∝ 1/d²): far away they are tiny. */
  denseWithinM: number;
  maxTrees: number;
}

/**
 * Trees inside OpenStreetMap woods, each wood with its own fixed seed (always
 * the same trees), never on the route, in water or inside a building, and
 * mapped single trees where they are. The position of each tree in a wood is
 * approximate (OSM maps the wood, not its trees); the wood itself is data.
 */
export function forestTrees(features: readonly OsmFeature[], o: ForestOptions): Prop[] {
  const blockers = new PolygonGrid(
    features.flatMap((f) =>
      f.kind === 'water' || f.kind === 'building'
        ? f.polygons.map((p) => localPolygon(o.frame, p))
        : [],
    ),
  );
  const out: (Prop & { distM: number })[] = [];
  const place = (x: number, z: number, kind: number, rand: () => number) => {
    const distM = o.roadDistance(x, z);
    if (distM < o.clearanceM || blockers.has(x, z)) return;
    const y = o.groundAt(x, z);
    if (y === null) return;
    out.push({ x, y, z, kind, sizeM: 8 + rand() * 12, turn: rand() * Math.PI * 2, distM });
  };
  for (const f of features) {
    if (f.kind === 'tree') {
      const rand = rng(hashSeed(f.id));
      const p = toLocal(o.frame, f.lon, f.lat);
      place(p.x, p.z, treeKind(f.tags.leaf_type, rand), rand);
      continue;
    }
    if (f.kind !== 'wood') continue;
    f.polygons.forEach((poly, k) => {
      const lp = localPolygon(o.frame, poly);
      const rand = rng(hashSeed(`${f.id}:${k}`));
      const s = o.spacingM;
      for (let gx = Math.floor(lp.minX / s) * s; gx <= lp.maxX; gx += s) {
        for (let gz = Math.floor(lp.minZ / s) * s; gz <= lp.maxZ; gz += s) {
          const x = gx + (rand() - 0.5) * s * 0.8;
          const z = gz + (rand() - 0.5) * s * 0.8;
          const keep = rand();
          if (!inside(lp, x, z)) continue;
          // Thin out far from the road before the costlier checks.
          const d = o.roadDistance(x, z);
          if (d > o.denseWithinM && keep > (o.denseWithinM / d) ** 2) continue;
          place(x, z, treeKind(f.tags.leaf_type, rand), rand);
        }
      }
    });
  }
  out.sort((a, b) => a.distM - b.distM);
  return out
    .slice(0, Math.max(0, o.maxTrees))
    .map((t) => ({ x: t.x, y: t.y, z: t.z, sizeM: t.sizeM, turn: t.turn, kind: t.kind }));
}

export interface ColoredMesh extends MeshData {
  colors: Float32Array;
}

class MeshBuilder {
  pos: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  vertex(x: number, y: number, z: number, c: readonly number[]): number {
    this.pos.push(x, y, z);
    this.col.push(c[0]!, c[1]!, c[2]!);
    return this.pos.length / 3 - 1;
  }
  /** Adds the triangle wound so that it faces up (+y). */
  triangleUp(a: number, b: number, c: number): void {
    const p = this.pos;
    const ny =
      (p[3 * b + 2]! - p[3 * a + 2]!) * (p[3 * c]! - p[3 * a]!) -
      (p[3 * b]! - p[3 * a]!) * (p[3 * c + 2]! - p[3 * a + 2]!);
    if (ny >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }
  done(): ColoredMesh {
    return {
      positions: new Float32Array(this.pos),
      indices: new Uint32Array(this.idx),
      colors: new Float32Array(this.col),
    };
  }
}

/** Water sits this much above the ground under it, and under the road (0.6 m above its ground). */
export const WATER_LIFT_M = 0.3;
/** A lake whose shore varies less than this is drawn flat at its lowest shore. */
const FLAT_LAKE_RANGE_M = 3;
/** Sloping water is split into triangles about this size, to follow the ground. */
const WATER_STEP_M = 10;
const WATER = [0.16, 0.33, 0.45];

/**
 * Water areas (lakes, reservoirs, wide rivers): flat at the lowest shore when
 * the shore is level, else split into small triangles that follow the ground
 * (a river running downhill).
 * An area with any shore point outside the real relief is left out.
 */
export function waterMesh(features: readonly OsmFeature[], o: NatureOptions): ColoredMesh {
  const b = new MeshBuilder();
  for (const f of features) {
    if (f.kind !== 'water') continue;
    for (const poly of f.polygons) {
      const lp = localPolygon(o.frame, poly);
      // Open rings for earcut (the closing point is not repeated).
      const flat = lp.outer.slice(0, -2);
      const holes: number[] = [];
      for (const h of lp.holes) {
        holes.push(flat.length / 2);
        flat.push(...h.slice(0, -2));
      }
      const ys: number[] = [];
      for (let i = 0; i < flat.length; i += 2) {
        const y = o.groundAt(flat[i]!, flat[i + 1]!);
        if (y === null) break;
        ys.push(y);
      }
      if (ys.length !== flat.length / 2 || ys.length < 3) continue;
      const lo = Math.min(...ys);
      const tris = earcut(flat, holes, 2);
      if (Math.max(...ys) - lo <= FLAT_LAKE_RANGE_M) {
        // A lake: one flat surface at its lowest shore.
        const base = b.pos.length / 3;
        for (let i = 0; i < ys.length; i++) {
          b.vertex(flat[2 * i]!, lo + WATER_LIFT_M, flat[2 * i + 1]!, WATER);
        }
        for (let t = 0; t < tris.length; t += 3) {
          b.triangleUp(base + tris[t]!, base + tris[t + 1]!, base + tris[t + 2]!);
        }
        continue;
      }
      // Sloping water (a wide river): each triangle split into small ones that
      // follow the ground, so it never runs under the hillside between corners.
      for (let t = 0; t < tris.length; t += 3) {
        const [p, q, r] = [tris[t]!, tris[t + 1]!, tris[t + 2]!];
        const P = [flat[2 * p]!, flat[2 * p + 1]!];
        const Q = [flat[2 * q]!, flat[2 * q + 1]!];
        const R = [flat[2 * r]!, flat[2 * r + 1]!];
        const edge = Math.max(
          Math.hypot(Q[0]! - P[0]!, Q[1]! - P[1]!),
          Math.hypot(R[0]! - Q[0]!, R[1]! - Q[1]!),
          Math.hypot(P[0]! - R[0]!, P[1]! - R[1]!),
        );
        const n = Math.max(1, Math.ceil(edge / WATER_STEP_M));
        // Barycentric lattice: vertex (i, j) = P + i/n·(Q − P) + j/n·(R − P).
        const id = new Map<string, number | null>();
        const at = (i: number, j: number): number | null => {
          const k = `${i},${j}`;
          if (id.has(k)) return id.get(k)!;
          const x = P[0]! + ((Q[0]! - P[0]!) * i + (R[0]! - P[0]!) * j) / n;
          const z = P[1]! + ((Q[1]! - P[1]!) * i + (R[1]! - P[1]!) * j) / n;
          const y = o.groundAt(x, z);
          const v = y === null ? null : b.vertex(x, y + WATER_LIFT_M, z, WATER);
          id.set(k, v);
          return v;
        };
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n - i; j++) {
            const a = at(i, j);
            const c = at(i + 1, j);
            const d = at(i, j + 1);
            if (a !== null && c !== null && d !== null) b.triangleUp(a, c, d);
            if (j < n - i - 1) {
              const e = at(i + 1, j + 1);
              if (c !== null && e !== null && d !== null) b.triangleUp(c, e, d);
            }
          }
        }
      }
    }
  }
  return b.done();
}

/** Width of each road class, in metres (OSM's `width` wins when mapped). */
const ROAD_WIDTH_M: Record<string, number> = {
  motorway: 12,
  trunk: 10,
  primary: 8,
  secondary: 7,
  tertiary: 6,
  unclassified: 5,
  residential: 5,
  living_street: 4,
  service: 3.5,
  track: 3,
};
const WATERWAY_WIDTH_M: Record<string, number> = { river: 8, canal: 6, stream: 2 };
const ASPHALT = [0.3, 0.3, 0.31];
const DIRT = [0.52, 0.45, 0.35];
const UNPAVED = new Set([
  'unpaved',
  'gravel',
  'dirt',
  'ground',
  'compacted',
  'fine_gravel',
  'grass',
]);

/** Lines lie this much above the ground (a hair over the water, under the route's road). */
export const LINE_LIFT_M = 0.35;
/** Lines are resampled every this many metres, so they follow the terrain mesh. */
const LINE_STEP_M = 5;

export function lineWidthM(f: OsmFeature): number | null {
  if (f.kind !== 'road' && f.kind !== 'waterway') return null;
  const mapped = Number((f.tags.width ?? '').replace(',', '.'));
  if (Number.isFinite(mapped) && mapped > 0) return Math.min(40, mapped);
  if (f.kind === 'road') {
    const base = (f.tags.highway ?? '').replace(/_link$/, '');
    return ROAD_WIDTH_M[base] ?? null;
  }
  return WATERWAY_WIDTH_M[f.tags.waterway ?? ''] ?? null;
}

/**
 * Roads around the route and rivers as ribbons on the relief. Tunnels and
 * bridges are left out (their height is not in the data: a bridge draped over
 * its valley would be wrong), and so is any stretch on the route's own road.
 */
export function lineRibbons(features: readonly OsmFeature[], o: NatureOptions): ColoredMesh {
  const b = new MeshBuilder();
  for (const f of features) {
    if (f.kind !== 'road' && f.kind !== 'waterway') continue;
    if (f.tags.tunnel && f.tags.tunnel !== 'no') continue;
    if (f.tags.bridge && f.tags.bridge !== 'no') continue;
    const width = lineWidthM(f);
    if (!width) continue;
    const colour =
      f.kind === 'waterway'
        ? WATER
        : f.tags.highway === 'track' || UNPAVED.has(f.tags.surface ?? '')
          ? DIRT
          : ASPHALT;
    const pts = projectRing(o.frame, f.line);
    // Resample every LINE_STEP_M so the ribbon follows the ground between OSM nodes.
    const dense: number[] = [];
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const [x0, z0, x1, z1] = [pts[i]!, pts[i + 1]!, pts[i + 2]!, pts[i + 3]!];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / LINE_STEP_M));
      for (let k = 0; k < n; k++) dense.push(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n);
    }
    dense.push(pts[pts.length - 2]!, pts[pts.length - 1]!);
    const half = width / 2;
    let prev: [number, number] | null = null;
    for (let i = 0; i < dense.length; i += 2) {
      const x = dense[i]!;
      const z = dense[i + 1]!;
      const y = o.groundAt(x, z);
      const onRoute = o.roadDistance(x, z) < o.clearanceM + half;
      if (y === null || onRoute) {
        prev = null;
        continue;
      }
      // Direction from the neighbours, normal to the right.
      const ax = dense[Math.max(0, i - 2)]!;
      const az = dense[Math.max(1, i - 1)]!;
      const bx = dense[Math.min(dense.length - 2, i + 2)]!;
      const bz = dense[Math.min(dense.length - 1, i + 3)]!;
      const len = Math.hypot(bx - ax, bz - az) || 1;
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      const l = b.vertex(x - nx * half, y + LINE_LIFT_M, z - nz * half, colour);
      const r = b.vertex(x + nx * half, y + LINE_LIFT_M, z + nz * half, colour);
      if (prev) {
        const [pl, pr] = prev;
        // l is left of travel, r right: (pl, pr, l) and (pr, r, l) face up.
        b.idx.push(pl, pr, l, pr, r, l);
      }
      prev = [l, r];
    }
  }
  return b.done();
}
