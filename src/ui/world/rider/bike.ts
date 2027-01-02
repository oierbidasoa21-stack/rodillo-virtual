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
  /** Bar tape over the bar, from beside the stem to the ends of the drops (T28). */
  tape: BufferGeometry;
  /** Bottle on the down tube (T28). */
  bottle: BufferGeometry;
}

const v = (p: Vec3) => new Vector3(p.x, p.y, p.z);
const UP = new Vector3(0, 1, 0);

/**
 * A straight tube from `a` to `b`, tapering from radius `ra` to `rb`; `flat` squeezes its
 * section across (x before it is turned), for crank arms.
 */
function rod(a: Vec3, b: Vec3, ra: number, rb: number, seg: number, flat = 1): BufferGeometry {
  const A = v(a);
  const B = v(b);
  const dir = B.clone().sub(A);
  const len = dir.length() || 1e-6;
  const g = new CylinderGeometry(rb, ra, len, seg, 1);
  if (flat !== 1) g.scale(flat, 1, 1);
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
    bent(barPath, 0.0118, s),
  ];
  for (const side of [-1, 1]) {
    // Brake hood (T28): the rubber body the palm rests on, from the bend of the bar forwards
    // and a little up, taller than wide, with the horn at its front.
    const top = { ...HOOD_RIGHT, x: side * HOOD_RIGHT.x };
    const hoodBody = new CapsuleGeometry(0.0175, 0.08, 4, Math.max(8, s));
    hoodBody.scale(1, 1, 1.3);
    hoodBody.rotateX(Math.PI / 2 - 0.22);
    hoodBody.translate(top.x, top.y - 0.021, top.z - 0.02);
    black.push(hoodBody);
    // The horn sticks out in front of the fingers.
    const horn = new CapsuleGeometry(0.012, 0.018, 3, Math.max(6, s));
    horn.rotateX(0.5);
    horn.translate(top.x, top.y - 0.002, top.z - 0.07);
    black.push(horn);
    // Brake lever: a flat blade from the front of the hood down in front of the drop.
    const blade = [
      at(top, 0, -0.03, -0.068),
      at(top, side * 0.002, -0.07, -0.074),
      at(top, side * 0.004, -0.115, -0.064),
      at(top, side * 0.005, -0.14, -0.047),
    ];
    const lever = bent(blade, 0.0068, Math.max(6, s));
    black.push(lever);
  }
  // Bar tape: a little thicker than the bar, from beside the stem to the bar ends; its
  // wrap is drawn by a texture (see WorldRider).
  const tapeHalf = HANDLEBAR_RIGHT.slice(1);
  const tape = merge(
    [1, -1].map((side) =>
      bent(
        tapeHalf.map((p) => ({ ...p, x: side * p.x })).filter((p) => Math.abs(p.x) > 0.045),
        0.0136,
        s,
      ),
    ),
  );
  // Cables (T28): brake and gear housings out of the hoods, under the tape, looping forwards
  // and into the down tube; the rear brake line along the left chainstay.
  for (const side of [-1, 1]) {
    const exit = at({ ...BIKE.bar, x: side * 0.06 }, 0, -0.012, 0.004);
    black.push(
      bent(
        [
          exit,
          at(exit, -side * 0.02, -0.06, -0.05),
          at(BIKE.headTop, side * 0.018, -0.05, -0.045),
          at(lerp(BIKE.headBottom, bb, 0.12), side * 0.012, 0.005, 0.0),
        ],
        0.0026,
        4,
      ),
    );
  }
  black.push(
    bent(
      [
        at(bb, -0.028, -0.012, 0.03),
        at(lerp(bb, rear, 0.5), -0.042, -0.004),
        at(rear, -0.058, 0.03, -0.06),
      ],
      0.0024,
      4,
    ),
  );
  // Bottle cage on the down tube and its bottle.
  const dtDir = new Vector3(
    BIKE.headBottom.x - bb.x,
    BIKE.headBottom.y - bb.y,
    BIKE.headBottom.z - bb.z,
  ).normalize();
  const upFromTube = new Vector3(0, dtDir.z, -dtDir.y).multiplyScalar(-1);
  if (upFromTube.y < 0) upFromTube.negate();
  const cageAt = (t: number, lift: number): Vec3 => {
    const b = lerp(bb, BIKE.headBottom, t);
    return { x: 0, y: b.y + upFromTube.y * lift, z: b.z + upFromTube.z * lift };
  };
  for (const side of [-1, 1]) {
    black.push(
      bent(
        [cageAt(0.2, 0.026), { ...cageAt(0.3, 0.06), x: side * 0.03 }, cageAt(0.44, 0.066)],
        0.0022,
        4,
      ),
    );
  }
  const bottleC = cageAt(0.33, 0.062);
  const bottle = new CapsuleGeometry(0.036, 0.15, 4, Math.max(10, s));
  bottle.applyMatrix4(
    new Matrix4().compose(
      new Vector3(bottleC.x, bottleC.y, bottleC.z),
      new Quaternion().setFromUnitVectors(UP, dtDir),
      new Vector3(1, 1, 1),
    ),
  );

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
    // Crank arms with some body: wide at the spindle, narrower at the pedal, flat.
    ...[-1, 1].map((side) => {
      return rod(
        { x: side * 0.075, y: 0, z: 0 },
        { x: side * 0.078, y: -side * BIKE.crankM, z: 0 },
        0.019,
        0.013,
        Math.max(8, s),
        0.55,
      );
    }),
    // Teeth round the big ring (50).
    ...Array.from({ length: 50 }, (_, k) => {
      const t = (k / 50) * 2 * Math.PI;
      const r0 = BIKE.chainringM - 0.001;
      const r1 = BIKE.chainringM + 0.004;
      return bar(
        { x: cl, y: Math.cos(t) * r0, z: Math.sin(t) * r0 },
        { x: cl, y: Math.cos(t) * r1, z: Math.sin(t) * r1 },
        0.0022,
      );
    }),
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
    tape,
    bottle: merge([bottle]),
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
    b.tape,
    b.bottle,
  ];
}
