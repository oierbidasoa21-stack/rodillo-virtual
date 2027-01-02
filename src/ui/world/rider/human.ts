import {
  type Bone,
  type Material,
  type Mesh,
  type Object3D,
  Group,
  Quaternion,
  SkinnedMesh,
  Texture,
  Vector3,
} from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  RIDER_BIND_CRANK_RAD,
  type RiderLife,
  type RiderPose,
  riderPose,
  torsoAngleRad,
  twoBone,
} from '../../../domain/world/rider';

/** Detail of the rider's 3D model (T28): one file per graphics quality. */
export type RiderModel = 'high' | 'medium' | 'low';

/** The rider's model files, made by `scripts/rider/` (MakeHuman CC0 body, our own kit). */
export function riderModelUrl(level: RiderModel): string {
  return `${import.meta.env.BASE_URL}rider/rider-${level}.glb`;
}

const SIDES = ['l', 'r'] as const;
/** How a climb's upright torso is shared along the spine, and how the neck gives it back. */
const SPINE_SHARE = { spine_01: 0.3, spine_02: 0.35, spine_03: 0.35 } as const;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

interface BindBone {
  bone: Bone;
  position: Vector3;
  quaternion: Quaternion;
}

interface LegBind {
  thigh: Bone;
  calf: Bone;
  foot: Bone;
  thighM: number;
  calfM: number;
  /** The pedal spindle in the foot bone's own frame. */
  spindle: Vector3;
  /** Foot orientation in model space, and the sole angle it had then. */
  footQ: Quaternion;
  footRad: number;
  side: number;
}

interface ArmBind {
  upper: Bone;
  lower: Bone;
  hand: Bone;
  upperM: number;
  lowerM: number;
  /** Wrist on the hood, hand orientation and the way the elbow points, in model space. */
  wrist: Vector3;
  handQ: Quaternion;
  pole: Vector3;
}

/**
 * The rider's skinned model and the solver that bends it every frame (T28).
 *
 * The model's rest pose is the riding pose for `RIDER_BIND_CRANK_RAD` on the flat. Each frame
 * starts again from it: the spine rises on climbs and leans against the bike's rock, the
 * shoulders and head move a little, the feet follow the pedals (the spindle stays under the
 * ball of the foot, so nothing slides) with the knees solved as two-bone chains, and the
 * hands stay on the hoods with the elbows solved the same way.
 */
export class HumanRig {
  /** Add this to the bike's group: it turns the model (which faces +z) to face -z. */
  readonly root = new Group();
  readonly meshes: SkinnedMesh[] = [];
  private readonly bind: BindBone[] = [];
  private readonly bones = new Map<string, Bone>();
  private readonly legs: LegBind[] = [];
  private readonly arms: ArmBind[] = [];
  private readonly bindTorsoRad = torsoAngleRad(0);
  private readonly t = {
    bq: new Quaternion(),
    bqi: new Quaternion(),
    q: new Quaternion(),
    q2: new Quaternion(),
    pw: new Quaternion(),
    a: new Vector3(),
    b: new Vector3(),
    c: new Vector3(),
    d: new Vector3(),
    dp: new Vector3(),
    ds: new Vector3(),
  };

  constructor(model: Object3D) {
    this.root.name = 'rider-human';
    this.root.rotation.y = Math.PI;
    this.root.add(model);
    model.traverse((o) => {
      if ((o as Bone).isBone) {
        const b = o as Bone;
        this.bones.set(b.name, b);
        this.bind.push({ bone: b, position: b.position.clone(), quaternion: b.quaternion.clone() });
      }
      if ((o as SkinnedMesh).isSkinnedMesh) {
        const m = o as SkinnedMesh;
        // The pose moves far from the bind pose's bounds: never cull the rider by them.
        m.frustumCulled = false;
        m.castShadow = true;
        this.meshes.push(m);
      }
    });
    // Measure the rest pose in model space (the root has no parent yet).
    this.root.updateMatrixWorld(true);
    const bindPose = riderPose(RIDER_BIND_CRANK_RAD, 0);
    SIDES.forEach((s, i) => {
      const thigh = this.bone(`thigh_${s}`);
      const calf = this.bone(`calf_${s}`);
      const foot = this.bone(`foot_${s}`);
      const bl = bindPose.legs[i === 0 ? 0 : 1];
      const p = bl.pedal;
      this.legs.push({
        thigh,
        calf,
        foot,
        thighM: this.pos(thigh).distanceTo(this.pos(calf)),
        calfM: this.pos(calf).distanceTo(this.pos(foot)),
        spindle: foot.worldToLocal(new Vector3(p.x, p.y, p.z)),
        footQ: foot.getWorldQuaternion(new Quaternion()),
        footRad: bl.footRad,
        side: i === 0 ? -1 : 1,
      });
      const upper = this.bone(`upperarm_${s}`);
      const lower = this.bone(`lowerarm_${s}`);
      const hand = this.bone(`hand_${s}`);
      const shoulder = this.pos(upper);
      const wrist = this.pos(hand);
      this.arms.push({
        upper,
        lower,
        hand,
        upperM: shoulder.distanceTo(this.pos(lower)),
        lowerM: this.pos(lower).distanceTo(wrist),
        wrist,
        handQ: hand.getWorldQuaternion(new Quaternion()),
        pole: this.pos(lower).sub(shoulder.clone().add(wrist).multiplyScalar(0.5)),
      });
    });
  }

  private bone(name: string): Bone {
    const b = this.bones.get(name);
    if (!b) throw new Error(`rider model: no bone ${name}`);
    return b;
  }

  /**
   * World position and orientation straight from the world matrix: every change below
   * refreshes the changed bone and its children, so the matrices are always current and
   * there is no need to walk up to the scene each time.
   */
  private pos(o: Object3D, out = new Vector3()): Vector3 {
    return out.setFromMatrixPosition(o.matrixWorld);
  }

  private worldQ(o: Object3D, out: Quaternion): Quaternion {
    o.matrixWorld.decompose(this.t.dp, out, this.t.ds);
    return out;
  }

  /** Turns a bone by `delta` given in world space, about its own joint. */
  private turnWorld(bone: Bone, delta: Quaternion): void {
    const { q, pw } = this.t;
    this.worldQ(bone, q);
    q.premultiply(delta);
    if (bone.parent) this.worldQ(bone.parent, pw);
    else pw.identity();
    bone.quaternion.copy(pw.invert().multiply(q));
    bone.updateMatrixWorld(true);
  }

  /** Turns a bone by `delta` given in the bike's model space. */
  private turnModel(bone: Bone, axis: Vector3, angle: number): void {
    if (angle === 0) return;
    const { bq, bqi, q2 } = this.t;
    q2.setFromAxisAngle(axis, angle);
    q2.premultiply(bq).multiply(bqi);
    this.turnWorld(bone, q2);
  }

  /** Sets a bone's orientation in world space. */
  private setWorld(bone: Bone, world: Quaternion): void {
    const { pw } = this.t;
    if (bone.parent) this.worldQ(bone.parent, pw);
    else pw.identity();
    bone.quaternion.copy(pw.invert().multiply(world));
    bone.updateMatrixWorld(true);
  }

  /** Turns `bone` so that its child joint lands on `target` (world), by the least rotation. */
  private aim(bone: Bone, child: Bone, target: Vector3): void {
    const { a, b, c, q2 } = this.t;
    this.pos(bone, a);
    this.pos(child, b).sub(a).normalize();
    c.copy(target).sub(a).normalize();
    q2.setFromUnitVectors(b, c);
    this.turnWorld(bone, q2);
  }

  /**
   * Bends the model for a pose of the domain (`riderPose`) and the small movements of
   * `riderLife`. `bike` is the group the model hangs from, already placed for this frame.
   */
  update(pose: RiderPose, life: RiderLife, bike: Object3D): void {
    const { bq, bqi, a, b, c, d } = this.t;
    for (const k of this.bind) {
      k.bone.position.copy(k.position);
      k.bone.quaternion.copy(k.quaternion);
    }
    // One pass down from the bike refreshes every bone's world matrix.
    bike.updateMatrixWorld(true);
    this.worldQ(bike, bq);
    bqi.copy(bq).invert();

    // Spine: up on climbs, steadier than the rocking bike; the neck gives the rise back so
    // the eyes stay on the road.
    const rise = pose.torsoRad - this.bindTorsoRad;
    for (const [name, share] of Object.entries(SPINE_SHARE)) {
      this.turnModel(this.bone(name), X, rise * share);
    }
    this.turnModel(this.bone('spine_01'), Z, life.spineRoll);
    this.turnModel(this.bone('neck_01'), X, -rise * 0.6 - life.headPitch * 0.4);
    this.turnModel(this.bone('neck_01'), Y, -life.headYaw * 0.4);
    this.turnModel(this.bone('head'), X, -rise * 0.4 - life.headPitch * 0.6);
    this.turnModel(this.bone('head'), Y, -life.headYaw * 0.6);
    this.turnModel(this.bone('clavicle_l'), Z, life.shoulderDrop[0]);
    this.turnModel(this.bone('clavicle_r'), Z, -life.shoulderDrop[1]);

    // Legs: the foot turns with the sole angle about the crank axis and keeps the spindle
    // under the ball of the foot; thigh and calf reach it.
    this.legs.forEach((leg, i) => {
      const lp = pose.legs[i === 0 ? 0 : 1];
      const footW = this.t.q.copy(this.t.q2.setFromAxisAngle(X, -(lp.footRad - leg.footRad)));
      footW.multiply(leg.footQ).premultiply(bq);
      const pedal = bike.localToWorld(a.set(lp.pedal.x, lp.pedal.y, lp.pedal.z));
      const ankle = b.copy(leg.spindle).applyQuaternion(footW).negate().add(pedal);
      const hip = this.pos(leg.thigh, c);
      const pole = d.set(leg.side * 0.08, 0, -1).applyQuaternion(bq);
      const k = twoBone(hip, ankle, leg.thighM, leg.calfM, pole);
      const footWorld = footW.clone();
      const ankleW = ankle.clone();
      this.aim(leg.thigh, leg.calf, d.set(k.x, k.y, k.z));
      this.aim(leg.calf, leg.foot, ankleW);
      this.setWorld(leg.foot, footWorld);
    });

    // Arms: hands stay on the hoods; elbows bend out and back as the body moves.
    for (const arm of this.arms) {
      const wrist = bike.localToWorld(a.copy(arm.wrist));
      const shoulder = this.pos(arm.upper, b);
      const pole = c.copy(arm.pole).applyQuaternion(bq);
      const e = twoBone(shoulder, wrist, arm.upperM, arm.lowerM, pole);
      const wristW = wrist.clone();
      this.aim(arm.upper, arm.lower, d.set(e.x, e.y, e.z));
      this.aim(arm.lower, arm.hand, wristW);
      this.setWorld(arm.hand, this.t.q2.copy(arm.handQ).premultiply(bq));
    }
  }

  /** Every mesh and material of the model, for colouring the ghost. */
  materials(): Material[] {
    return this.meshes.flatMap((m) => (Array.isArray(m.material) ? m.material : [m.material]));
  }

  /** The skinned meshes, to give the ghost an outline that moves with them. */
  parts(): Mesh[] {
    return this.meshes;
  }

  /** Set by `loadHumanRig`: hands the level's shared geometry and textures back. */
  onDispose: (() => void) | null = null;

  /**
   * Frees what this copy owns on the graphics card (T26, 2): its own materials and the
   * skeleton's bone texture. The level's geometry and textures, shared by every copy of
   * that level, go when the last copy is freed.
   */
  dispose(): void {
    this.root.removeFromParent();
    for (const m of this.materials()) m.dispose();
    const skeletons = new Set(this.meshes.map((m) => m.skeleton));
    for (const sk of skeletons) sk.dispose();
    this.onDispose?.();
    this.onDispose = null;
  }
}

/**
 * A resource loaded once per key and shared while anyone uses it (T26, 2): `acquire` counts
 * a user in, `release` counts one out and frees the resource with `free` when it was the
 * last. A load that fails is forgotten, so the next acquire tries again.
 */
export class SharedCache<K, T> {
  private readonly entries = new Map<K, { value: Promise<T>; users: number }>();

  constructor(
    private readonly load: (key: K) => Promise<T>,
    private readonly free: (value: T) => void,
  ) {}

  acquire(key: K): Promise<T> {
    let e = this.entries.get(key);
    if (!e) {
      const value = this.load(key);
      e = { value, users: 0 };
      this.entries.set(key, e);
      value.catch(() => {
        if (this.entries.get(key)?.value === value) this.entries.delete(key);
      });
    }
    e.users++;
    return e.value;
  }

  release(key: K): void {
    const e = this.entries.get(key);
    if (!e) return;
    e.users--;
    if (e.users > 0) return;
    this.entries.delete(key);
    void e.value.then(this.free, () => undefined);
  }

  /** How many keys are loaded or loading (for tests). */
  get size(): number {
    return this.entries.size;
  }
}

/** Frees the geometry and textures of a loaded level. */
function freeGltf(gltf: GLTF): void {
  gltf.scene.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      for (const v of Object.values(m)) if (v instanceof Texture) v.dispose();
      m.dispose();
    }
  });
}

let levels: SharedCache<RiderModel, GLTF> | null = null;

/**
 * Loads a level of the rider's model once per session and gives each caller its own copy
 * (own skeleton and materials: the ghost recolours its copy).
 */
export async function loadHumanRig(level: RiderModel): Promise<HumanRig> {
  const [{ GLTFLoader }, { clone }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/utils/SkeletonUtils.js'),
  ]);
  levels ??= new SharedCache(
    (l: RiderModel) => new GLTFLoader().loadAsync(riderModelUrl(l)),
    freeGltf,
  );
  const cache = levels;
  let gltf: GLTF;
  try {
    gltf = await cache.acquire(level);
  } catch (e) {
    cache.release(level);
    throw e;
  }
  const scene = clone(gltf.scene);
  scene.traverse((o) => {
    const m = o as SkinnedMesh;
    if (m.isSkinnedMesh) {
      m.material = Array.isArray(m.material)
        ? m.material.map((x) => x.clone())
        : m.material.clone();
    }
  });
  const rig = new HumanRig(scene);
  rig.onDispose = () => cache.release(level);
  return rig;
}
