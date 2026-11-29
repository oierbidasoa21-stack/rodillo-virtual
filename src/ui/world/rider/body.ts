import {
  type BufferGeometry,
  CapsuleGeometry,
  LatheGeometry,
  SphereGeometry,
  Vector2,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Body parts of the rider. Limbs and torso are unit-length shapes along y, from
 * y = -0.5 (the joint nearest the body: hip, knee, shoulder, elbow, pelvis) to
 * y = +0.5, so `spanRod` can stretch them between two pose points every frame.
 * Their texture coordinate v runs from 0 at y = -0.5 to 1 at y = +0.5.
 */
export interface BodyGeometry {
  torso: BufferGeometry;
  thigh: BufferGeometry;
  shin: BufferGeometry;
  upperArm: BufferGeometry;
  forearm: BufferGeometry;
  neck: BufferGeometry;
  /** Round joints (knee, shoulder) and the pelvis, radius 1: scaled per part. */
  joint: BufferGeometry;
  shoe: BufferGeometry;
  glove: BufferGeometry;
  head: BufferGeometry;
  helmet: BufferGeometry;
  glasses: BufferGeometry;
}

/** A profile of radii along the unit length: [y from -0.5 to 0.5, radius in metres]. */
type Profile = readonly (readonly [number, number])[];

/**
 * A round shape from a profile, closed at both ends, optionally flattened
 * (`sx` across, `sz` front to back) for the torso.
 */
export function lathe(profile: Profile, seg: number, sx = 1, sz = 1): BufferGeometry {
  const pts = [
    new Vector2(0, profile[0]?.[0] ?? -0.5),
    ...profile.map(([y, r]) => new Vector2(r, y)),
    new Vector2(0, profile.at(-1)?.[0] ?? 0.5),
  ];
  const g = new LatheGeometry(pts, Math.max(6, seg));
  if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
  g.computeVertexNormals();
  return g;
}

/** Radii, in metres, of each body part along its length. */
export const PROFILES = {
  // Pelvis to the base of the neck: hips, waist, chest and shoulders.
  torso: [
    [-0.5, 0.13],
    [-0.35, 0.135],
    [-0.15, 0.125],
    [0.1, 0.145],
    [0.32, 0.15],
    [0.45, 0.12],
    [0.5, 0.06],
  ],
  // Hip to knee: a strong thigh narrowing to the knee.
  thigh: [
    [-0.5, 0.07],
    [-0.3, 0.075],
    [0.1, 0.06],
    [0.42, 0.047],
    [0.5, 0.042],
  ],
  // Knee to ankle: the calf is fullest a third of the way down.
  shin: [
    [-0.5, 0.042],
    [-0.25, 0.052],
    [0.1, 0.04],
    [0.4, 0.028],
    [0.5, 0.026],
  ],
  upperArm: [
    [-0.5, 0.05],
    [-0.2, 0.046],
    [0.3, 0.038],
    [0.5, 0.034],
  ],
  forearm: [
    [-0.5, 0.034],
    [-0.25, 0.036],
    [0.35, 0.026],
    [0.5, 0.024],
  ],
  neck: [
    [-0.5, 0.062],
    [0.5, 0.055],
  ],
} as const satisfies Record<string, Profile>;

/** Torso cross-section: wider than deep. */
export const TORSO_WIDTH = 1.25;
export const TORSO_DEPTH = 0.78;

/** Every part of the rider's body for a level of detail (`seg` sides per round part). */
export function buildBody(seg: number): BodyGeometry {
  const s = Math.max(6, Math.round(seg));

  // Cycling shoe: a rounded shape along -z (the toe), a little wider at the front.
  const shoe = new CapsuleGeometry(0.042, 0.17, 4, s);
  shoe.rotateX(Math.PI / 2);
  shoe.scale(1.05, 0.75, 1);

  const glove = new SphereGeometry(0.036, s, Math.max(4, Math.round(s / 2)));
  glove.scale(1, 0.8, 1.3);

  const head = new SphereGeometry(0.1, s + 2, Math.max(6, Math.round(s / 2) + 2));
  head.scale(0.92, 1.05, 1.08);

  // Helmet: the top of an egg, longer than wide, tipped a little forward.
  const helmet = new SphereGeometry(
    0.122,
    s + 4,
    Math.max(6, Math.round(s / 2) + 2),
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.55,
  );
  helmet.scale(0.95, 0.85, 1.25);
  helmet.rotateX(-0.12);
  helmet.translate(0, 0.02, 0.012);

  // Sunglasses: a band round the front of the face, at eye level.
  // Wraparound sunglasses: two lenses cut from a sphere round the front of the face
  // (phi = 1.5π is straight ahead, -z), about 4 cm tall, with a gap for the nose.
  const lens = (phiStart: number) =>
    new SphereGeometry(0.112, Math.max(8, s), 4, phiStart, Math.PI * 0.3, Math.PI / 2 - 0.17, 0.34);
  const glasses = mergeGeometries([lens(Math.PI * 1.18), lens(Math.PI * 1.52)], false);
  if (!glasses) throw new Error('glasses could not be merged');
  glasses.scale(0.92, 1, 1.02);
  glasses.translate(0, -0.03, 0);

  return {
    torso: lathe(PROFILES.torso, s + 4, TORSO_WIDTH, TORSO_DEPTH),
    thigh: lathe(PROFILES.thigh, s),
    shin: lathe(PROFILES.shin, s),
    upperArm: lathe(PROFILES.upperArm, s),
    forearm: lathe(PROFILES.forearm, s),
    neck: lathe(PROFILES.neck, s),
    joint: new SphereGeometry(1, s, Math.max(4, Math.round(s / 2))),
    shoe,
    glove,
    head,
    helmet,
    glasses,
  };
}

/** Every geometry of a body, to free them when the rider goes away. */
export function bodyGeometries(b: BodyGeometry): BufferGeometry[] {
  return Object.values(b);
}
