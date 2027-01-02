import { DEFAULT_WHEEL_CIRCUMFERENCE_MM } from '../zones/athleteConfig';
import type { Vec3 } from './path';

/**
 * The rider and bike of the 3D view, worked out without Three.js so it can be tested.
 *
 * Model space, in metres: the bike faces -z, x is to the rider's right, y is up and
 * the tyres touch y = 0. Every pose is a set of points; the 3D view only draws them.
 */

/** Wheel radius from the wheel circumference (the app's setting, 2155 mm for 700×32). */
export function wheelRadiusM(circumferenceMm: number = DEFAULT_WHEEL_CIRCUMFERENCE_MM): number {
  return circumferenceMm / 1000 / (2 * Math.PI);
}

export const WHEEL_RADIUS_M = wheelRadiusM();

/**
 * Fixed points of an endurance road bike (about a 56 cm frame): hubs, bottom bracket,
 * saddle, the two ends of the head tube, where the top tube meets the seat tube, and
 * the stem clamp on the bar.
 */
export const BIKE = {
  rearHub: { x: 0, y: WHEEL_RADIUS_M, z: 0.5 },
  frontHub: { x: 0, y: WHEEL_RADIUS_M, z: -0.52 },
  bottomBracket: { x: 0, y: 0.3, z: 0.06 },
  /**
   * Saddle clamp (T28): the saddle top (4.6 cm over the clamp) is where the rider's
   * buttocks rest, about 13 cm under the hip joints of the rider's model. It sits on the
   * line of the seat tube, 0.70 m from the bottom bracket, for a rider of 1.78 m.
   */
  seat: { x: 0, y: 0.953, z: 0.2011 },
  /** Top of the seat tube, where the top tube and the seat stays meet it. */
  seatCluster: { x: 0, y: 0.8, z: 0.168 },
  headTop: { x: 0, y: 0.92, z: -0.4 },
  /** Bottom of the head tube, where the fork crown sits (head angle about 72°). */
  headBottom: { x: 0, y: 0.76, z: -0.452 },
  /** Stem clamp: the middle of the bar tops. */
  bar: { x: 0, y: 1.025, z: -0.465 },
  barHalfWidthM: 0.215,
  crankM: 0.17,
  /** Big chainring and the cog in use: radii in metres (about 50 and 17 teeth). */
  chainringM: 0.1,
  cogM: 0.036,
  /** The drivetrain is on the right (x > 0). */
  chainlineM: 0.044,
  /** Tyre section: 32 mm. */
  tyreM: 0.032,
} as const;

/**
 * Right half of a drop bar, from the stem clamp: the tops, the bend forward to the
 * hoods, the drop and the end. The left half is the mirror image (x → -x).
 */
export const HANDLEBAR_RIGHT: readonly Vec3[] = [
  { x: 0, y: 1.025, z: -0.465 },
  { x: 0.15, y: 1.025, z: -0.465 },
  { x: 0.205, y: 1.025, z: -0.485 },
  { x: 0.21, y: 1.015, z: -0.535 },
  { x: 0.212, y: 0.975, z: -0.575 },
  { x: 0.215, y: 0.915, z: -0.575 },
  { x: 0.215, y: 0.885, z: -0.535 },
  { x: 0.215, y: 0.895, z: -0.475 },
];

/**
 * Top of the right brake hood, where the hand rests on the flat. Since T28 the bar sits
 * 2.5 cm higher and 2.5 cm nearer (spacers and a shorter stem), for the reach of the
 * rider's model.
 */
export const HOOD_RIGHT: Vec3 = { x: 0.21, y: 1.03, z: -0.555 };

/**
 * Body sizes, in metres, and angles of the riding position. Since T28 they are those of the
 * rider's 3D model (a man of 1.78 m made with MakeHuman, see `scripts/rider/`), measured on
 * its skeleton; the generator poses the model with these same numbers.
 */
export const BODY = {
  /** Hip joint height and position over the saddle, and the feet's half width on the pedals. */
  hip: { y: 1.112, z: 0.225 },
  hipHalfWidthM: 0.095,
  thighM: 0.4386,
  shinM: 0.449,
  /**
   * Ankle to the pedal spindle (which sits 3.4 cm under the ball of the foot, through sole
   * and cleat), and how far that line rises over the sole.
   */
  footM: 0.154,
  ankleRiseDeg: 40.5,
  /** Spindle to the toe of the shoe. */
  toeM: 0.11,
  /** Hip to the point between the shoulders. */
  torsoM: 0.55,
  shoulderHalfWidthM: 0.196,
  /** Shoulder to elbow, and elbow to the palm on the hood (forearm and hand). */
  upperArmM: 0.28,
  forearmM: 0.33,
  /** Hands on the brake hoods on the flat (the palm just above the hood)… */
  hand: { halfWidthM: HOOD_RIGHT.x, y: HOOD_RIGHT.y + 0.02, z: HOOD_RIGHT.z },
  /** …and on the tops of the bar on a climb, where the torso sits up. */
  handClimb: { halfWidthM: 0.15, y: 1.045, z: -0.465 },
  /** From the point between the shoulders to the centre of the head. */
  head: { y: 0.13, z: -0.12 },
  /** Torso angle over the horizontal on the flat, and how much it rises on a climb. */
  torsoDeg: 41,
  climbExtraDeg: 8,
  /** Slope (rise over run) at which the torso is fully up. */
  climbFullSlope: 0.1,
  /** Sole angle, toe down from horizontal: mean and swing over a pedal stroke. */
  footMeanDeg: 18,
  footSwingDeg: 12,
  /** Side-to-side sway of hips and shoulders with each pedal stroke. */
  hipSwayM: 0.008,
  shoulderSwayM: 0.012,
} as const;

/** Cadence drawn when the bike moves but no cadence sensor is connected (visual only). */
export const NATURAL_CADENCE_RPM = 80;

/**
 * Cadence the legs turn at. This only moves the 3D legs: the HUD still shows no
 * cadence when there is no sensor.
 */
export function pedalRpm(moving: boolean, cadenceRpm: number | null): number {
  if (!moving) return 0;
  return cadenceRpm ?? NATURAL_CADENCE_RPM;
}

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const len = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
export const distance = (a: Vec3, b: Vec3): number => len(sub(a, b));

/**
 * Middle joint of a two-bone limb (knee or elbow), from its two ends and bone lengths:
 * law of cosines along the line from `a` to `b`, bent towards `pole`. When `b` is out
 * of reach the limb points straight at it (fully stretched).
 */
export function twoBone(a: Vec3, b: Vec3, l1: number, l2: number, pole: Vec3): Vec3 {
  const ab = sub(b, a);
  const raw = len(ab) || 1e-9;
  const dir = scale(ab, 1 / raw);
  const d = Math.min(l1 + l2, Math.max(Math.abs(l1 - l2), raw));
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  // The pole without its part along the limb: the direction the joint bends to.
  let n = sub(pole, scale(dir, dot(pole, dir)));
  const nLen = len(n);
  n = nLen > 1e-9 ? scale(n, 1 / nLen) : { x: 0, y: 0, z: -1 };
  return add(add(a, scale(dir, along)), scale(n, h));
}

export interface LegPose {
  hip: Vec3;
  knee: Vec3;
  ankle: Vec3;
  /** Ball of the foot, on the pedal spindle. */
  pedal: Vec3;
  toe: Vec3;
  /** Foot angle, toe down from horizontal (radians). */
  footRad: number;
}

export interface ArmPose {
  shoulder: Vec3;
  elbow: Vec3;
  hand: Vec3;
}

export interface RiderPose {
  /** Left leg first (x < 0), then right; the right crank is half a turn on. */
  legs: [LegPose, LegPose];
  arms: [ArmPose, ArmPose];
  /** Centre of the pelvis and the point between the shoulders. */
  pelvis: Vec3;
  neck: Vec3;
  head: Vec3;
  /** Torso angle over the horizontal (radians). */
  torsoRad: number;
}

const DEG = Math.PI / 180;
/** Knees bend forwards; elbows out, down and back. */
const KNEE_POLE: Vec3 = { x: 0, y: 0, z: -1 };

/** How much of the climbing position to take for a road slope: 0 flat or downhill, 1 steep. */
export function climbShare(slope: number): number {
  return Math.min(1, Math.max(0, slope / BODY.climbFullSlope));
}

/** Torso angle for a road slope (rise over run): more upright on climbs, never lower. */
export function torsoAngleRad(slope: number): number {
  return (BODY.torsoDeg + BODY.climbExtraDeg * climbShare(slope)) * DEG;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Pose of the rider for a crank angle and the road slope. Crank angle 0 puts the
 * left pedal at the top, π/2 forwards (pushing), π at the bottom.
 */
export function riderPose(crankRad: number, slope: number): RiderPose {
  const sway = Math.sin(crankRad);
  const bb = BIKE.bottomBracket;

  const legs = [0, 1].map((side): LegPose => {
    const x = (side === 0 ? -1 : 1) * BODY.hipHalfWidthM;
    const a = crankRad + side * Math.PI;
    const hip = { x: x + sway * BODY.hipSwayM, y: BODY.hip.y, z: BODY.hip.z };
    const pedal = {
      x,
      y: bb.y + Math.cos(a) * BIKE.crankM,
      z: bb.z - Math.sin(a) * BIKE.crankM,
    };
    // Toe down most on the back of the stroke, flattest coming over the top.
    const footRad = (BODY.footMeanDeg - BODY.footSwingDeg * Math.cos(a - Math.PI / 4)) * DEG;
    const back = { x: 0, y: Math.sin(footRad), z: Math.cos(footRad) };
    const rise = footRad + BODY.ankleRiseDeg * DEG;
    const ankle = add(pedal, scale({ x: 0, y: Math.sin(rise), z: Math.cos(rise) }, BODY.footM));
    const toe = add(pedal, scale(back, -BODY.toeM));
    const knee = twoBone(hip, ankle, BODY.thighM, BODY.shinM, KNEE_POLE);
    return { hip, knee, ankle, pedal, toe, footRad };
  }) as [LegPose, LegPose];

  const torsoRad = torsoAngleRad(slope);
  const pelvis = { x: sway * BODY.hipSwayM, y: BODY.hip.y, z: BODY.hip.z };
  const neck = {
    x: sway * BODY.shoulderSwayM,
    y: pelvis.y + Math.sin(torsoRad) * BODY.torsoM,
    z: pelvis.z - Math.cos(torsoRad) * BODY.torsoM,
  };
  const arms = [0, 1].map((side): ArmPose => {
    const s = side === 0 ? -1 : 1;
    const shoulder = { x: neck.x + s * BODY.shoulderHalfWidthM, y: neck.y - 0.02, z: neck.z };
    const c = climbShare(slope);
    const hand = {
      x: s * mix(BODY.hand.halfWidthM, BODY.handClimb.halfWidthM, c),
      y: mix(BODY.hand.y, BODY.handClimb.y, c),
      z: mix(BODY.hand.z, BODY.handClimb.z, c),
    };
    const elbow = twoBone(shoulder, hand, BODY.upperArmM, BODY.forearmM, {
      x: s * 0.6,
      y: -0.5,
      z: 0.6,
    });
    return { shoulder, elbow, hand };
  }) as [ArmPose, ArmPose];
  const head = { x: neck.x, y: neck.y + BODY.head.y, z: neck.z + BODY.head.z };

  return { legs, arms, pelvis, neck, head, torsoRad };
}

/**
 * Crank angle at which the rider's 3D model was posed (T28): the left pedal forwards. The
 * model's rest pose is `riderPose(RIDER_BIND_CRANK_RAD, 0)`; the 3D view bends it from there.
 */
export const RIDER_BIND_CRANK_RAD = Math.PI / 2;

/** Small movements that make the rider look alive, in radians (T28). */
export interface RiderLife {
  /** Head turned to the rider's right (+) or left, and tipped down (+) or up. */
  headYaw: number;
  headPitch: number;
  /** Upper body leaning against the bike's rock, about the bike's long axis. */
  spineRoll: number;
  /** Each shoulder dropping a little (+) as its leg pushes down: [left, right]. */
  shoulderDrop: [number, number];
}

/** A smooth bump from 0 up to 1 and back over `width` seconds, centred on 0. */
function bump(t: number, width: number): number {
  const x = Math.abs(t) / (width / 2);
  return x >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * x);
}

/**
 * The rider's small movements at a time (seconds) and crank angle: the head drifts a little
 * and every 17 s glances to one side; the shoulders move with the pedal strokes and the
 * upper body stays steadier than the rocking bike. Deterministic, so it can be tested and
 * looks the same on every computer. `moving` is false when the bike stands still.
 */
export function riderLife(timeSec: number, crankRad: number, moving: boolean): RiderLife {
  const t = timeSec;
  // A glance every 17 s, alternating sides, 1.6 s long.
  const period = 17;
  const k = Math.round(t / period);
  const glance = bump(t - k * period, 1.6) * (k % 2 === 0 ? 1 : -1) * 0.32;
  const drift = 0.05 * Math.sin(t * 0.31) + 0.025 * Math.sin(t * 0.87 + 1.3);
  const stroke = moving ? 1 : 0;
  return {
    headYaw: drift + glance,
    headPitch: 0.03 * Math.sin(t * 0.53 + 0.4) + stroke * 0.012 * Math.sin(2 * crankRad),
    spineRoll: stroke * -0.6 * 0.025 * Math.sin(crankRad),
    shoulderDrop: [
      stroke * 0.03 * Math.max(0, Math.sin(crankRad)),
      stroke * 0.03 * Math.max(0, -Math.sin(crankRad)),
    ],
  };
}
