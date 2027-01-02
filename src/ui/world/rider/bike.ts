import {
  type BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Matrix4,
  Quaternion,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BIKE, HANDLEBAR_RIGHT, HOOD_RIGHT, WHEEL_RADIUS_M } from '../../../domain/world/rider';
import type { Vec3 } from '../../../domain/world/path';

/** One wheel, drawn around its hub (origin) in the y–z plane: it spins about x. */
export interface WheelGeometry {
  rubber: BufferGeometry;
  /** Rim, spokes, hub and brake rotor (and the cassette on the rear wheel). */
  metal: BufferGeometry;
}

/**
 * The bike, merged by material so it costs a handful of draw calls. Fixed parts are in
 * model space (bike facing -z, tyres on y = 0); the moving ones are drawn around their
 * own pivot: wheels around the hub, the crankset around the bottom bracket, the pedal
 * around its spindle.
 */
export interface BikeGeometry {
  /** Frame and fork, in the frame colour. */
  paint: BufferGeometry;
  /** Saddle, seatpost, stem, bar tape, hoods, levers and brake calipers. */
  black: BufferGeometry;
  /** Chain and derailleurs. */
  metal: BufferGeometry;
  frontWheel: WheelGeometry;
  rearWheel: WheelGeometry;
  /** Spindle, chainrings and both crank arms (left arm up, right arm down). */
  crank: BufferGeometry;
  /** One pedal body, centred on its spindle. */
  pedal: BufferGeometry;
}

const v = (p: Vec3) => new Vector3(p.x, p.y, p.z);
const UP = new Vector3(0, 1, 0);

/** A straight tube from `a` to `b`, tapering from radius `ra` to `rb`. */
function rod(a: Vec3, b: Vec3, ra: number, rb: number, seg: number): BufferGeometry {
  const A = v(a);
  const B = v(b);
  const dir = B.clone().sub(A);
  const len = dir.length() || 1e-6;
  const g = new CylinderGeometry(rb, ra, len, seg, 1);
  const q = new Quaternion().setFromUnitVectors(UP, dir.divideScalar(len));
  g.applyMatrix4(new Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new Vector3(1, 1, 1)));
  return g;
}

/** A tube of constant radius along a smooth curve through `points`. */
function bent(points: Vec3[], r: number, seg: number, closed = false): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map(v), closed);
  return new TubeGeometry(curve, Math.max(8, points.length * 8), r, seg, closed);
}

/** A disc (short cylinder) whose axis is x, centred at `c`. */
function disc(c: Vec3, radius: number, thickness: number, seg: number): BufferGeometry {
  const g = new CylinderGeometry(radius, radius, thickness, Math.max(12, seg * 2), 1);
  g.rotateZ(Math.PI / 2);
  g.translate(c.x, c.y, c.z);
  return g;
}

/** A ring in the y–z plane (around the x axis), centred at `c`. */
function ring(c: Vec3, radius: number, tube: number, seg: number): BufferGeometry {
  const g = new TorusGeometry(
    radius,
    tube,
    Math.max(4, Math.round(seg / 2)),
    Math.max(24, seg * 4),
  );
  g.rotateY(Math.PI / 2);
  g.translate(c.x, c.y, c.z);
  return g;
}

/** A small box, as a cylinder with 4 sides, from `a` to `b` (levers, derailleurs, arms). */
function bar(a: Vec3, b: Vec3, r: number): BufferGeometry {
  return rod(a, b, r, r, 4);
}

/** Merges parts into one geometry (all made non-indexed so they always combine). */
function merge(parts: BufferGeometry[]): BufferGeometry {
  const flat = parts.map((g) => {
    const out = g.index ? g.toNonIndexed() : g;
    if (out !== g) g.dispose();
    out.clearGroups();
    return out;
  });
  const merged = mergeGeometries(flat, false);
  for (const g of flat) g.dispose();
  if (!merged) throw new Error('bike parts could not be merged');
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

const mirror = (p: Vec3): Vec3 => ({ x: -p.x, y: p.y, z: p.z });
const at = (p: Vec3, dx = 0, dy = 0, dz = 0): Vec3 => ({ x: p.x + dx, y: p.y + dy, z: p.z + dz });
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

/** Saddle seen from above: wide at the back, narrow nose; extruded and laid flat. */
function saddle(seg: number): BufferGeometry {
  const s = new Shape();
  s.moveTo(0, -0.135);
  s.bezierCurveTo(0.075, -0.135, 0.072, -0.06, 0.04, -0.01);
  s.bezierCurveTo(0.022, 0.03, 0.02, 0.1, 0.016, 0.135);
  s.lineTo(-0.016, 0.135);
  s.bezierCurveTo(-0.02, 0.1, -0.022, 0.03, -0.04, -0.01);
  s.bezierCurveTo(-0.072, -0.06, -0.075, -0.135, 0, -0.135);
  const g = new ExtrudeGeometry(s, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: Math.max(1, Math.round(seg / 6)),
    curveSegments: Math.max(4, seg),
  });
  // Shape y forwards becomes -z; the extrusion becomes the saddle's thickness (up).
  g.rotateX(-Math.PI / 2);
  g.translate(BIKE.seat.x, BIKE.seat.y + 0.02, BIKE.seat.z - 0.01);
  return g;
}

function buildWheel(rear: boolean, seg: number): WheelGeometry {
  const R = WHEEL_RADIUS_M;
  const t = BIKE.tyreM;
  const o = { x: 0, y: 0, z: 0 };
  const rubber = merge([ring(o, R - t / 2, t / 2, seg)]);

  const metal: BufferGeometry[] = [];
  // Rim: a slim band under the tyre, about 21 mm wide and 30 mm deep.
  const rim = ring(o, R - t - 0.014, 0.014, seg);
  rim.scale(0.75, 1, 1);
  metal.push(rim);
  // Hub with its flanges, and 24 spokes laced from both flanges to the rim.
  const hubHalf = rear ? 0.066 : 0.05;
  metal.push(rod({ x: -hubHalf, y: 0, z: 0 }, { x: hubHalf, y: 0, z: 0 }, 0.012, 0.012, 8));
  metal.push(disc({ x: -0.032, y: 0, z: 0 }, 0.028, 0.004, seg));
  metal.push(disc({ x: 0.032, y: 0, z: 0 }, 0.028, 0.004, seg));
  const rimInner = R - t - 0.028;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * 2 * Math.PI;
    const side = k % 2 === 0 ? -0.032 : 0.032;
    const hubAt = { x: side, y: Math.sin(a + 0.25) * 0.026, z: Math.cos(a + 0.25) * 0.026 };
    const rimAt = { x: 0, y: Math.sin(a) * rimInner, z: Math.cos(a) * rimInner };
    metal.push(rod(hubAt, rimAt, 0.0012, 0.0012, 3));
  }
  // Disc brake rotor on the left.
  metal.push(disc({ x: -0.055, y: 0, z: 0 }, rear ? 0.07 : 0.08, 0.002, seg));
  if (rear) {
    // Cassette: 11 cogs on the right, the small ones outboard.
    for (let k = 0; k < 11; k++) {
      const r = 0.06 - k * 0.0034;
      metal.push(disc({ x: 0.022 + k * 0.0037, y: 0, z: 0 }, r, 0.0018, seg));
    }
  }
  return { rubber, metal: merge(metal) };
}

/** The whole bike for a tube detail (`seg` sides per round tube: the quality setting). */
export function buildBike(seg: number): BikeGeometry {
  const s = Math.max(4, Math.round(seg));
  const bb = BIKE.bottomBracket;
  const rear = BIKE.rearHub;
  const front = BIKE.frontHub;
  const headJoin = lerp(BIKE.headTop, BIKE.headBottom, 0.18);

  const paint: BufferGeometry[] = [
    rod(BIKE.headBottom, BIKE.headTop, 0.024, 0.02, s),
    rod(bb, BIKE.headBottom, 0.024, 0.021, s),
    rod(BIKE.seatCluster, headJoin, 0.016, 0.017, s),
    rod(bb, at(BIKE.seatCluster, 0, 0.02, 0), 0.017, 0.016, s),
    disc(bb, 0.023, 0.074, s),
  ];
  for (const side of [-1, 1]) {
    const hub = at(rear, side * 0.066);
    paint.push(rod(at(bb, side * 0.03, 0, 0.02), hub, 0.011, 0.008, s));
    paint.push(rod(hub, at(BIKE.seatCluster, side * 0.022, -0.035, 0.01), 0.008, 0.01, s));
    // Fork blades, with a little rake forwards near the dropout.
    const crown = at(BIKE.headBottom, side * 0.032, -0.01);
    const dropout = at(front, side * 0.05);
    const mid = at(lerp(crown, dropout, 0.55), 0, 0, -0.012);
    paint.push(bent([crown, mid, dropout], 0.012, s));
  }
  paint.push(
    rod(at(BIKE.headBottom, -0.04, -0.012), at(BIKE.headBottom, 0.04, -0.012), 0.016, 0.016, s),
  );

  // Bar: one tube from the left end, through the stem clamp, to the right end.
  const barPath = [...HANDLEBAR_RIGHT.slice(1).reverse().map(mirror), ...HANDLEBAR_RIGHT];
  const black: BufferGeometry[] = [
    saddle(s),
    rod(BIKE.seatCluster, at(BIKE.seat, 0, 0.005), 0.0135, 0.0135, s),
    rod(at(BIKE.headTop, 0, -0.01), at(BIKE.headTop, 0, 0.03, -0.005), 0.018, 0.018, s),
    rod(at(BIKE.headTop, 0, 0.02, -0.005), BIKE.bar, 0.016, 0.017, s),
    bent(barPath, 0.0125, s),
  ];
  for (const side of [-1, 1]) {
    const hood = at({ ...HOOD_RIGHT, x: side * HOOD_RIGHT.x }, 0, -0.018);
    const hoodBody = new CapsuleGeometry(0.014, 0.05, 3, Math.max(6, s));
    hoodBody.rotateX(Math.PI / 2 - 0.25);
    hoodBody.translate(hood.x, hood.y, hood.z);
    black.push(hoodBody);
    // Brake lever, curving down in front of the drop.
    black.push(
      bent(
        [
          at(hood, 0, -0.01, -0.03),
          at(hood, side * 0.004, -0.06, -0.04),
          at(hood, side * 0.006, -0.11, -0.03),
        ],
        0.006,
        Math.max(4, s / 2),
      ),
    );
  }
  // Disc calipers: on the left fork blade and the left chainstay, by the rotors.
  black.push(bar(at(front, -0.055, 0.06, 0.03), at(front, -0.055, 0.075, -0.02), 0.012));
  black.push(bar(at(rear, -0.055, 0.06, -0.02), at(rear, -0.055, 0.03, -0.065), 0.012));

  // Chain: round the front of the big ring, straight to the cog, round its back.
  const cl = BIKE.chainlineM;
  const chainPts: Vec3[] = [];
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI / 2 - (k / 8) * Math.PI;
    chainPts.push({
      x: cl,
      y: bb.y + Math.sin(a) * BIKE.chainringM,
      z: bb.z - Math.cos(a) * BIKE.chainringM,
    });
  }
  for (let k = 0; k <= 6; k++) {
    const a = -Math.PI / 2 - (k / 6) * Math.PI;
    chainPts.push({
      x: cl,
      y: rear.y + Math.sin(a) * BIKE.cogM,
      z: rear.z - Math.cos(a) * BIKE.cogM,
    });
  }
  const metal: BufferGeometry[] = [
    bent(chainPts, 0.0035, 4, true),
    // Rear derailleur hanging under the cassette, front derailleur above the rings.
    bar(at(rear, 0.06, -0.02, 0.0), at(rear, 0.065, -0.085, 0.02), 0.012),
    bar(at(rear, 0.065, -0.085, 0.02), at(rear, 0.063, -0.11, -0.01), 0.008),
    bar(
      at(lerp(bb, BIKE.seatCluster, 0.28), 0.04, 0, -0.01),
      at(lerp(bb, BIKE.seatCluster, 0.28), 0.04, 0, -0.06),
      0.01,
    ),
  ];

  // Crankset around the bottom bracket: left arm up, right arm down (pose angle 0).
  const o = { x: 0, y: 0, z: 0 };
  const crank = merge([
    rod({ x: -0.078, y: 0, z: 0 }, { x: 0.078, y: 0, z: 0 }, 0.011, 0.011, s),
    ring({ x: cl, y: 0, z: 0 }, BIKE.chainringM - 0.004, 0.004, s),
    // Four spider arms hold the rings (T28: a solid disc looked like a wheel cover).
    ...[0, 1, 2, 3].map((k) => {
      const t = Math.PI / 4 + (k * Math.PI) / 2;
      const r = BIKE.chainringM - 0.006;
      return bar({ x: cl, y: 0, z: 0 }, { x: cl, y: Math.cos(t) * r, z: Math.sin(t) * r }, 0.0055);
    }),
    disc({ x: cl, y: 0, z: 0 }, 0.028, 0.006, s),
    ring({ x: cl - 0.006, y: 0, z: 0 }, 0.068, 0.0035, s),
    bar({ x: -0.075, y: 0, z: 0 }, { x: -0.075, y: BIKE.crankM, z: 0 }, 0.013),
    bar({ x: 0.075, y: 0, z: 0 }, { x: 0.075, y: -BIKE.crankM, z: 0 }, 0.013),
    disc(o, 0.02, 0.16, s),
  ]);

  const pedal = merge([bar({ x: -0.035, y: 0, z: 0 }, { x: 0.035, y: 0, z: 0 }, 0.022)]);

  return {
    paint: merge(paint),
    black: merge(black),
    metal: merge(metal),
    frontWheel: buildWheel(false, s),
    rearWheel: buildWheel(true, s),
    crank,
    pedal,
  };
}

/** Every geometry of a bike, to free them when the rider goes away. */
export function bikeGeometries(b: BikeGeometry): BufferGeometry[] {
  return [
    b.paint,
    b.black,
    b.metal,
    b.frontWheel.rubber,
    b.frontWheel.metal,
    b.rearWheel.rubber,
    b.rearWheel.metal,
    b.crank,
    b.pedal,
  ];
}
