import { Bone, Group, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../domain/world/path';
import {
  RIDER_BIND_CRANK_RAD,
  riderLife,
  riderPose,
  torsoAngleRad,
} from '../../../domain/world/rider';
import { HumanRig, SharedCache } from './human';

/**
 * A skeleton like the model's (same bone names and parents), with its joints where the
 * domain puts them at the bind pose. Built facing +z, as the .glb is.
 */
function fakeModel(): Group {
  const bind = riderPose(RIDER_BIND_CRANK_RAD, 0);
  const g = (p: Vec3) => new Vector3(-p.x, p.y, -p.z); // model space → the file's (+z ahead)
  const model = new Group();
  const bones = new Map<string, Bone>();
  const add = (name: string, parent: string | null, at: Vec3) => {
    const b = new Bone();
    b.name = name;
    const world = g(at);
    const p = parent ? bones.get(parent) : undefined;
    if (p) {
      p.updateMatrixWorld(true);
      b.position.copy(p.worldToLocal(world.clone()));
      p.add(b);
    } else {
      b.position.copy(world);
      model.add(b);
    }
    model.updateMatrixWorld(true);
    bones.set(name, b);
  };
  const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  });
  add('pelvis', null, bind.pelvis);
  add('spine_01', 'pelvis', lerp(bind.pelvis, bind.neck, 0.15));
  add('spine_02', 'spine_01', lerp(bind.pelvis, bind.neck, 0.35));
  add('spine_03', 'spine_02', lerp(bind.pelvis, bind.neck, 0.6));
  add('neck_01', 'spine_03', bind.neck);
  add('head', 'neck_01', bind.head);
  (['l', 'r'] as const).forEach((s, i) => {
    const leg = bind.legs[i === 0 ? 0 : 1];
    const arm = bind.arms[i === 0 ? 0 : 1];
    add(`thigh_${s}`, 'pelvis', leg.hip);
    add(`calf_${s}`, `thigh_${s}`, leg.knee);
    add(`foot_${s}`, `calf_${s}`, leg.ankle);
    add(`clavicle_${s}`, 'spine_03', bind.neck);
    add(`upperarm_${s}`, `clavicle_${s}`, arm.shoulder);
    add(`lowerarm_${s}`, `upperarm_${s}`, arm.elbow);
    add(`hand_${s}`, `lowerarm_${s}`, arm.hand);
  });
  return model;
}

/** The bike's group, somewhere on a road: moved, turned and tilted. */
function placedBike(rig: HumanRig): Group {
  const bike = new Group();
  bike.position.set(120, 14, -300);
  bike.rotation.set(0.04, -0.7, 0.03, 'YXZ');
  bike.add(rig.root);
  bike.updateMatrixWorld(true);
  return bike;
}

const world = (o: Bone) => o.getWorldPosition(new Vector3());

describe('the rider model follows the pedals and the bar (T28)', () => {
  it('keeps each pedal spindle under the ball of the foot all the way round: no sliding feet', () => {
    const rig = new HumanRig(fakeModel());
    // The spindle in each foot's frame, taken at the bind pose (as the solver does).
    const bind = riderPose(RIDER_BIND_CRANK_RAD, 0);
    const feet = ['l', 'r'].map((s) => rig.root.getObjectByName(`foot_${s}`)) as Bone[];
    rig.root.updateMatrixWorld(true);
    const spindles = feet.map((f, i) => {
      const p = bind.legs[i === 0 ? 0 : 1].pedal;
      return f.worldToLocal(new Vector3(p.x, p.y, p.z));
    });
    const bike = placedBike(rig);
    for (let k = 0; k < 24; k++) {
      const crank = (k / 24) * 2 * Math.PI;
      const pose = riderPose(crank, 0.02);
      rig.update(pose, riderLife(k * 0.7, crank, true), bike);
      feet.forEach((f, i) => {
        const p = pose.legs[i === 0 ? 0 : 1].pedal;
        const want = bike.localToWorld(new Vector3(p.x, p.y, p.z));
        const got = f.localToWorld(spindles[i]!.clone());
        expect(got.distanceTo(want)).toBeLessThan(0.002);
      });
    }
  });

  it('keeps the legs their own length and the knees in front', () => {
    const rig = new HumanRig(fakeModel());
    const bike = placedBike(rig);
    const bone = (n: string) => rig.root.getObjectByName(n) as Bone;
    const thigh = world(bone('thigh_l')).distanceTo(world(bone('calf_l')));
    for (let k = 0; k < 12; k++) {
      const crank = (k / 12) * 2 * Math.PI;
      rig.update(riderPose(crank, 0), riderLife(0, crank, true), bike);
      const hip = bike.worldToLocal(world(bone('thigh_l')));
      const knee = bike.worldToLocal(world(bone('calf_l')));
      const ankle = bike.worldToLocal(world(bone('foot_l')));
      expect(hip.distanceTo(knee)).toBeCloseTo(thigh, 4);
      // In front of the hip–ankle line (the bike faces -z).
      const t = (knee.y - hip.y) / (ankle.y - hip.y);
      expect(knee.z).toBeLessThan(hip.z + t * (ankle.z - hip.z));
    }
  });

  it('keeps the hands on the hoods while the body moves, also on a climb', () => {
    const rig = new HumanRig(fakeModel());
    const bone = (n: string) => rig.root.getObjectByName(n) as Bone;
    rig.root.updateMatrixWorld(true);
    const hands = ['hand_l', 'hand_r'].map((n) => world(bone(n)));
    const bike = placedBike(rig);
    for (const slope of [0, 0.05, 0.1]) {
      const pose = riderPose(1.1, slope);
      expect(pose.torsoRad).toBeGreaterThanOrEqual(torsoAngleRad(0));
      rig.update(pose, riderLife(17, 1.1, true), bike);
      ['hand_l', 'hand_r'].forEach((n, i) => {
        const want = bike.localToWorld(hands[i]!.clone());
        expect(world(bone(n)).distanceTo(want)).toBeLessThan(0.002);
      });
    }
  });
});

describe('the rider levels share and free their memory (T26, 2)', () => {
  it('loads a level once, shares it, and frees it only with its last user', async () => {
    const freed: string[] = [];
    let loads = 0;
    const cache = new SharedCache<string, string>(
      (k) => {
        loads++;
        return Promise.resolve(`model-${k}`);
      },
      (v) => freed.push(v),
    );
    // The rider on «Baja» and the ghost share «low».
    expect(await cache.acquire('low')).toBe('model-low');
    await cache.acquire('low');
    await cache.acquire('high');
    expect(loads).toBe(2);
    cache.release('low');
    await Promise.resolve();
    expect(freed).toEqual([]);
    cache.release('low');
    cache.release('high');
    await new Promise((r) => setTimeout(r, 0));
    expect(freed.sort()).toEqual(['model-high', 'model-low']);
    expect(cache.size).toBe(0);
    // High → medium → high: loaded again, not kept forever.
    await cache.acquire('high');
    expect(loads).toBe(3);
  });

  it('forgets a failed load so the next try loads again', async () => {
    let n = 0;
    const cache = new SharedCache<string, string>(
      () => (n++ === 0 ? Promise.reject(new Error('offline')) : Promise.resolve('ok')),
      () => undefined,
    );
    await expect(cache.acquire('low')).rejects.toThrow('offline');
    cache.release('low');
    await new Promise((r) => setTimeout(r, 0));
    expect(await cache.acquire('low')).toBe('ok');
  });

  it('frees its own materials and bone texture, and hands the level back once', () => {
    const rig = new HumanRig(fakeModel());
    let released = 0;
    rig.onDispose = () => released++;
    const parent = new Group();
    parent.add(rig.root);
    rig.dispose();
    rig.dispose();
    expect(released).toBe(1);
    expect(rig.root.parent).toBeNull();
  });
});
