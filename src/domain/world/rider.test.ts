import { describe, expect, it } from 'vitest';
import {
  BIKE,
  BODY,
  HANDLEBAR_RIGHT,
  HOOD_RIGHT,
  NATURAL_CADENCE_RPM,
  distance,
  pedalRpm,
  riderLife,
  riderPose,
  torsoAngleRad,
  twoBone,
  wheelRadiusM,
} from './rider';

const DEG = Math.PI / 180;
const turn = Array.from({ length: 72 }, (_, i) => (i / 72) * 2 * Math.PI);

describe('wheel radius', () => {
  it('comes from the circumference: 2155 mm → 2.155 / 2π = 0.34298 m', () => {
    expect(wheelRadiusM(2155)).toBeCloseTo(0.342979, 5);
    expect(wheelRadiusM()).toBeCloseTo(0.342979, 5);
    expect(BIKE.rearHub.y).toBeCloseTo(0.342979, 5);
  });
});

describe('bike geometry (an endurance road bike, about a 56 cm frame)', () => {
  it('has a head angle of about 72° and a fork that reaches the front hub', () => {
    const dy = BIKE.headTop.y - BIKE.headBottom.y;
    const dz = BIKE.headBottom.z - BIKE.headTop.z;
    const deg = Math.atan2(dy, -dz) / DEG;
    expect(Math.abs(deg)).toBeGreaterThan(70);
    expect(Math.abs(deg)).toBeLessThan(74);
    expect(BIKE.headBottom.y).toBeGreaterThan(BIKE.frontHub.y);
  });

  it('puts the seat cluster on the seat tube, below the saddle', () => {
    const t = (BIKE.seatCluster.y - BIKE.bottomBracket.y) / (BIKE.seat.y - BIKE.bottomBracket.y);
    const zOnTube = BIKE.bottomBracket.z + t * (BIKE.seat.z - BIKE.bottomBracket.z);
    expect(BIKE.seatCluster.z).toBeCloseTo(zOnTube, 3);
    expect(BIKE.seatCluster.y).toBeLessThan(BIKE.seat.y);
  });

  it('has a road wheelbase and chainstays (about 1.02 m and 0.44 m)', () => {
    expect(BIKE.rearHub.z - BIKE.frontHub.z).toBeCloseTo(1.02, 2);
    expect(distance(BIKE.rearHub, BIKE.bottomBracket)).toBeCloseTo(0.442, 2);
  });

  it('puts the saddle top about 11 cm under the hip joints, 0.70 m from the bottom bracket', () => {
    const top = BIKE.seat.y + 0.046;
    expect(BODY.hip.y - top).toBeCloseTo(0.113, 3);
    expect(distance({ ...BIKE.seat, y: top }, BIKE.bottomBracket)).toBeCloseTo(0.71, 2);
  });

  it('keeps the chainring well clear of the road', () => {
    expect(BIKE.bottomBracket.y - BIKE.chainringM).toBeGreaterThan(0.15);
  });

  it('starts the bar at the stem clamp and ends it at the bar width', () => {
    expect(HANDLEBAR_RIGHT[0]).toEqual(BIKE.bar);
    const widest = Math.max(...HANDLEBAR_RIGHT.map((p) => p.x));
    expect(widest).toBeCloseTo(BIKE.barHalfWidthM, 2);
  });

  it('rests the hands on the hoods on the flat, 2 cm above them', () => {
    const hand = riderPose(0, 0).arms[1].hand;
    expect(hand.x).toBeCloseTo(HOOD_RIGHT.x, 9);
    expect(hand.y - HOOD_RIGHT.y).toBeCloseTo(0.02, 9);
    expect(hand.z).toBeCloseTo(HOOD_RIGHT.z, 9);
  });
});

describe('twoBone', () => {
  it('solves a hand-worked knee: ends 1.2 m apart, bones of 1 m → 0.6 along, 0.8 out', () => {
    const k = twoBone({ x: 0, y: 0, z: 0 }, { x: 0, y: -1.2, z: 0 }, 1, 1, { x: 0, y: 0, z: -1 });
    expect(k.x).toBeCloseTo(0, 9);
    expect(k.y).toBeCloseTo(-0.6, 9);
    expect(k.z).toBeCloseTo(-0.8, 9);
  });

  it('stretches straight at a point out of reach', () => {
    const k = twoBone({ x: 0, y: 0, z: 0 }, { x: 0, y: -5, z: 0 }, 1, 1, { x: 0, y: 0, z: -1 });
    expect(k.y).toBeCloseTo(-1, 9);
    expect(k.z).toBeCloseTo(0, 9);
  });
});

describe('rider pose over a pedal stroke', () => {
  it('keeps the ball of the foot on the pedal circle, the pedals opposite', () => {
    for (const a of turn) {
      const [l, r] = riderPose(a, 0).legs;
      for (const leg of [l, r]) {
        const r2 = Math.hypot(
          leg.pedal.y - BIKE.bottomBracket.y,
          leg.pedal.z - BIKE.bottomBracket.z,
        );
        expect(r2).toBeCloseTo(BIKE.crankM, 9);
        expect(distance(leg.ankle, leg.pedal)).toBeCloseTo(BODY.footM, 9);
      }
      expect(l.pedal.y + r.pedal.y).toBeCloseTo(2 * BIKE.bottomBracket.y, 9);
      expect(l.pedal.z + r.pedal.z).toBeCloseTo(2 * BIKE.bottomBracket.z, 9);
    }
  });

  it('reaches the pedal all the way round: thigh and shin never change length', () => {
    for (const a of turn) {
      for (const leg of riderPose(a, 0).legs) {
        expect(distance(leg.hip, leg.knee)).toBeCloseTo(BODY.thighM, 9);
        expect(distance(leg.knee, leg.ankle)).toBeCloseTo(BODY.shinM, 9);
      }
    }
  });

  it('bends the knee forwards, in front of the hip–ankle line', () => {
    for (const a of turn) {
      for (const leg of riderPose(a, 0).legs) {
        const t = (leg.knee.y - leg.hip.y) / (leg.ankle.y - leg.hip.y);
        const lineZ = leg.hip.z + t * (leg.ankle.z - leg.hip.z);
        expect(leg.knee.z).toBeLessThan(lineZ);
      }
    }
  });

  it('keeps some bend at the bottom of the stroke (knee angle between 140° and 165°)', () => {
    const leg = riderPose(Math.PI, 0).legs[0];
    const u = { x: 0, y: leg.hip.y - leg.knee.y, z: leg.hip.z - leg.knee.z };
    const v = { x: 0, y: leg.ankle.y - leg.knee.y, z: leg.ankle.z - leg.knee.z };
    const cos = (u.y * v.y + u.z * v.z) / (Math.hypot(u.y, u.z) * Math.hypot(v.y, v.z));
    const deg = Math.acos(cos) / DEG;
    expect(deg).toBeGreaterThan(140);
    expect(deg).toBeLessThan(165);
  });

  it('points the toe down most on the back of the stroke and least over the top', () => {
    const foot = (a: number) => riderPose(a, 0).legs[0].footRad / DEG;
    expect(foot(Math.PI * 1.25)).toBeCloseTo(BODY.footMeanDeg + BODY.footSwingDeg, 9);
    expect(foot(Math.PI * 0.25)).toBeCloseTo(BODY.footMeanDeg - BODY.footSwingDeg, 9);
  });
});

describe('torso and arms', () => {
  it('sits at 41° on the flat, rises up to 8° more on a 10 % climb, and no lower downhill', () => {
    expect(torsoAngleRad(0) / DEG).toBeCloseTo(41, 9);
    expect(torsoAngleRad(0.05) / DEG).toBeCloseTo(45, 9);
    expect(torsoAngleRad(0.1) / DEG).toBeCloseTo(49, 9);
    expect(torsoAngleRad(0.2) / DEG).toBeCloseTo(49, 9);
    expect(torsoAngleRad(-0.1) / DEG).toBeCloseTo(41, 9);
  });

  it('moves the hands from the hoods on the flat to the tops on a steep climb', () => {
    const flat = riderPose(0, 0).arms[1].hand;
    const climb = riderPose(0, 0.12).arms[1].hand;
    expect(flat).toEqual({ x: BODY.hand.halfWidthM, y: BODY.hand.y, z: BODY.hand.z });
    expect(climb.x).toBeCloseTo(BODY.handClimb.halfWidthM, 9);
    expect(climb.z).toBeCloseTo(BODY.handClimb.z, 9);
  });

  it('reaches the bar at every slope: arm lengths never change', () => {
    for (const slope of [-0.1, 0, 0.05, 0.1, 0.15]) {
      for (const a of [0, 1, 2, 3]) {
        const pose = riderPose(a, slope);
        expect(distance(pose.neck, pose.pelvis)).toBeCloseTo(BODY.torsoM, 2);
        for (const [i, arm] of pose.arms.entries()) {
          expect(Math.sign(arm.hand.x)).toBe(i === 0 ? -1 : 1);
          expect(distance(arm.shoulder, arm.elbow)).toBeCloseTo(BODY.upperArmM, 9);
          expect(distance(arm.elbow, arm.hand)).toBeCloseTo(BODY.forearmM, 9);
          // Elbows bend outwards, never in towards the top tube.
          expect(Math.abs(arm.elbow.x)).toBeGreaterThan(Math.abs(arm.hand.x));
        }
      }
    }
  });

  it('puts the head ahead of and above the shoulders', () => {
    const pose = riderPose(0, 0);
    expect(pose.head.y).toBeGreaterThan(pose.neck.y);
    expect(pose.head.z).toBeLessThan(pose.neck.z);
  });
});

describe('pedalling cadence for the 3D legs', () => {
  it('uses the measured cadence, a natural one without sensor, and none when stopped', () => {
    expect(pedalRpm(true, 92)).toBe(92);
    expect(pedalRpm(true, null)).toBe(NATURAL_CADENCE_RPM);
    expect(pedalRpm(false, 92)).toBe(0);
  });
});

describe('the rider looks alive (T28)', () => {
  it('glances to alternate sides every 17 s and looks ahead again in between', () => {
    const at = (t: number) => riderLife(t, 0, true);
    expect(at(17).headYaw).toBeLessThan(-0.25);
    expect(at(34).headYaw).toBeGreaterThan(0.25);
    expect(Math.abs(at(25).headYaw)).toBeLessThan(0.08);
  });

  it('moves the shoulders and steadies the upper body with the pedal strokes, not when stopped', () => {
    const push = riderLife(3, Math.PI / 2, true);
    expect(push.shoulderDrop[0]).toBeCloseTo(0.03, 9);
    expect(push.shoulderDrop[1]).toBe(0);
    // The bike rocks by 0.025·sin(crank); the upper body leans back against 60 % of it.
    expect(push.spineRoll).toBeCloseTo(-0.015, 9);
    const still = riderLife(3, Math.PI / 2, false);
    expect(still.shoulderDrop).toEqual([0, 0]);
    expect(still.spineRoll).toBeCloseTo(0, 12);
  });

  it('keeps every movement small', () => {
    for (let t = 0; t < 60; t += 0.25) {
      const l = riderLife(t, t * 8, true);
      expect(Math.abs(l.headYaw)).toBeLessThan(0.42);
      expect(Math.abs(l.headPitch)).toBeLessThan(0.05);
    }
  });
});
