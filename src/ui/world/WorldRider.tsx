import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BackSide,
  CanvasTexture,
  DoubleSide,
  type Group,
  type Mesh,
  Mesh as ThreeMesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  type PerspectiveCamera,
  RepeatWrapping,
  SRGBColorSpace,
  SkinnedMesh,
  Vector3,
} from 'three';
import { CHASE_CAMERAS, type WorldPath, chaseCamera, poseAt } from '../../domain/world/path';
import type { CameraDistance } from '../../storage/settings';
import { BIKE, WHEEL_RADIUS_M, pedalRpm, riderLife, riderPose } from '../../domain/world/rider';
import { spanRod } from './geometry';
import { bikeGeometries, buildBike } from './rider/bike';
import { bodyGeometries, buildBody } from './rider/body';
import { CAPTURE_CAMERAS, captureView } from './capture';
import { type HumanRig, type RiderModel, loadHumanRig } from './rider/human';
import { type SkyColours, skyEnvironment } from './rider/skyEnvironment';
import {
  KIT,
  jerseyTexture,
  shortsTexture,
  sleeveTexture,
  sockTexture,
  helmetTexture,
} from './rider/kit';

/** What the rider is doing, updated by the race view on every tick. */
export interface RiderMotion {
  distanceM: number;
  speedMs: number;
  cadenceRpm: number | null;
  running: boolean;
  /** performance.now() of the last update, to move smoothly between ticks. */
  atMs: number;
}

const WHEEL_R = WHEEL_RADIUS_M;
const v3 = (p: { x: number; y: number; z: number }) => new Vector3(p.x, p.y, p.z);
/** Pivots of the moving parts of the bike (model space: bike facing -z, tyres on y = 0). */
const P = {
  rearHub: v3(BIKE.rearHub),
  frontHub: v3(BIKE.frontHub),
  bb: v3(BIKE.bottomBracket),
};
/** Body parts stretched between two pose points every frame: shape and kit. */
const BODY_RODS = {
  torso: ['torso', 'jersey'],
  neck: ['neck', 'skin'],
  upperArmL: ['upperArm', 'sleeve'],
  upperArmR: ['upperArm', 'sleeve'],
  forearmL: ['forearm', 'skin'],
  forearmR: ['forearm', 'skin'],
  thighL: ['thigh', 'shorts'],
  thighR: ['thigh', 'shorts'],
  shinL: ['shin', 'sock'],
  shinR: ['shin', 'sock'],
} as const;
type BodyRod = keyof typeof BODY_RODS;
/** Round joints that cover the seams between parts: [radius in metres, colour]. */
const JOINTS = {
  kneeL: [0.045, KIT.skin],
  kneeR: [0.045, KIT.skin],
  shoulderL: [0.06, KIT.jersey],
  shoulderR: [0.06, KIT.jersey],
  elbowL: [0.036, KIT.skin],
  elbowR: [0.036, KIT.skin],
} as const;
/** The pelvis in bib shorts, sitting on the saddle: half sizes across, up and front to back. */
const PELVIS_SIZE = [0.15, 0.068, 0.13] as const;
type Joint = keyof typeof JOINTS;
const G = 9.81;
const GHOST_OFFSET_M = 1.3;
/** Wraps an angle difference to (-π, π]. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const FRAME = '#c8312b';

/** Colour of the ghost rider and of its marks on the profile. */
export const GHOST_COLOUR = '#22c7f0';

/** Width of the ghost's outline: this many metres up close… */
const GHOST_OUTLINE_M = 0.02;
/** …plus this much per metre away from the camera, so it still reads far ahead. */
const GHOST_OUTLINE_PER_M = 0.003;

/**
 * The ghost's outline (T25): each part drawn again from the back, pushed out along its
 * normals in the shader, in one plain colour. Only the edge shows round the ghost, like
 * a cartoon's, whatever is behind it.
 */
function ghostOutlineMaterial(): MeshBasicMaterial {
  const m = new MeshBasicMaterial({
    color: '#ffffff',
    side: BackSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      [
        '#include <begin_vertex>',
        '  float ghostDepth = -(modelViewMatrix * vec4(position, 1.0)).z;',
        `  transformed += normalize(normal) * (${GHOST_OUTLINE_M.toFixed(3)} + ${GHOST_OUTLINE_PER_M.toFixed(4)} * ghostDepth);`,
      ].join('\n'),
    );
  };
  // One program for every outline, not one per part.
  m.customProgramCacheKey = () => 'ghost-outline';
  return m;
}

/** A rounded label drawn on a canvas, used as a sprite texture. */
function labelCanvasTexture(text: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(8, 40, 56, 0.82)';
    ctx.beginPath();
    ctx.roundRect(4, 4, 504, 120, 60);
    ctx.fill();
    ctx.strokeStyle = GHOST_COLOUR;
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 68, 470);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * A soft dark ellipse for the contact shadow under the bike (T28): it keeps bike and rider
 * on the road where the sun's shadows are off (Baja) and darkens the ground right under
 * the tyres where they are on.
 */
/**
 * The wrap of the bar tape (T28): diagonal bands of two greys that, repeated along the
 * tape, turn into a spiral round the bar. Also its bump map.
 */
function barTapeTexture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2a2a2c';
    ctx.fillRect(0, 0, 32, 32);
    ctx.strokeStyle = '#111113';
    ctx.lineWidth = 5;
    for (let k = -32; k <= 64; k += 16) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k + 32, 32);
      ctx.stroke();
    }
  }
  const t = new CanvasTexture(canvas);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(70, 1);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function contactShadowTexture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(canvas);
}

/**
 * The cyclist on a detailed road bike, pedalling with the cadence and turning the wheels with the
 * speed, and the chase camera behind it. Between race-view ticks it keeps moving
 * at the last speed, so the picture is smooth.
 */
export default function WorldRider({
  path,
  motion,
  ghost = false,
  label,
  segments = 10,
  cameraLiftM = 0,
  model = 'medium',
  sky,
  cameraDistance = 'near',
}: {
  /** Chase camera close behind or further back (T28). */
  cameraDistance?: CameraDistance;
  /** Colours of the day's sky, reflected by the rider's model (T28). */
  sky?: SkyColours;
  /**
   * Detail of the rider's 3D model (T28). Until it loads, or if it cannot, the simple
   * rider made of shapes is drawn instead.
   */
  model?: RiderModel;
  path: WorldPath;
  /**
   * Metres the chase camera goes higher (T27): Google's landscape is made from aerial
   * photos and looks melted from road level.
   */
  cameraLiftM?: number;
  motion: RefObject<RiderMotion>;
  /** Sides of each round tube of the bike: the graphics quality. */
  segments?: number;
  /** A translucent rival a little to the left that does not drive the camera. */
  ghost?: boolean;
  /** Text floating over the rider (the ghost: "Tú · 22 nov"). */
  label?: string;
}) {
  const labelTexture = useMemo(() => (label ? labelCanvasTexture(label) : null), [label]);
  const tapeTexture = useMemo(() => barTapeTexture(), []);
  useEffect(() => () => tapeTexture.dispose(), [tapeTexture]);
  const shadowTexture = useMemo(() => (ghost ? null : contactShadowTexture()), [ghost]);
  useEffect(() => () => shadowTexture?.dispose(), [shadowTexture]);
  const bike = useRef<Group>(null);
  // The rider's model (T28), loaded in the background; `human` is the one for this level.
  const [loaded, setLoaded] = useState<{ level: RiderModel; rig: HumanRig } | null>(null);
  const human = loaded?.level === model ? loaded.rig : null;
  useEffect(() => {
    let rig: HumanRig | null = null;
    let cancelled = false;
    loadHumanRig(model)
      .then((r) => {
        if (cancelled || !bike.current) {
          // Came after the level changed or the view closed: give it straight back.
          r.dispose();
          return;
        }
        rig = r;
        bike.current.add(r.root);
        setLoaded({ level: model, rig: r });
      })
      .catch(() => {
        // No model (offline before it was ever loaded, or a bad file): the simple rider stays.
      });
    return () => {
      cancelled = true;
      // Frees this copy on the graphics card, and the level when nobody else uses it
      // (T26, 2: changing level used to add memory instead of freeing it).
      rig?.dispose();
    };
  }, [model]);
  // The day's sky as an environment map for the model's materials (not for the ghost).
  const gl = useThree((st) => st.gl);
  const skyTop = sky?.sky;
  const skyHorizon = sky?.horizon;
  const skyGround = sky?.ground;
  const env = useMemo(
    () =>
      skyTop && skyHorizon && skyGround
        ? skyEnvironment(gl, { sky: skyTop, horizon: skyHorizon, ground: skyGround })
        : null,
    [gl, skyTop, skyHorizon, skyGround],
  );
  // The render target, not only its texture: its framebuffer goes too.
  useEffect(() => () => env?.dispose(), [env]);
  useLayoutEffect(() => {
    if (!human || ghost) return;
    for (const m of human.materials()) {
      if ('envMap' in m) {
        const std = m as MeshStandardMaterial;
        std.envMap = env?.texture ?? null;
        std.envMapIntensity = 0.55;
        std.needsUpdate = true;
      }
    }
  }, [human, env, ghost]);
  const crank = useRef<Group>(null);
  // Moving parts, filled in by callback refs: wheels [rear, front], body segments, feet, head.
  const parts = useRef<{
    wheels: (Group | null)[];
    rods: Partial<Record<BodyRod, Mesh | null>>;
    joints: Partial<Record<Joint, Mesh | null>>;
    feet: (Mesh | null)[];
    gloves: (Mesh | null)[];
    pedals: (Mesh | null)[];
    head: Group | null;
    pelvis: Mesh | null;
  }>({
    wheels: [],
    rods: {},
    joints: {},
    feet: [],
    gloves: [],
    pedals: [],
    head: null,
    pelvis: null,
  });
  // The bike, merged by material: a handful of draw calls instead of one per part.
  const geo = useMemo(() => buildBike(segments), [segments]);
  useEffect(() => () => bikeGeometries(geo).forEach((g) => g.dispose()), [geo]);
  // The rider: smooth body parts and our own kit (no brands), drawn on canvases.
  const body = useMemo(() => buildBody(segments), [segments]);
  useEffect(() => () => bodyGeometries(body).forEach((g) => g.dispose()), [body]);
  const kit = useMemo(
    () => ({
      jersey: jerseyTexture(),
      sleeve: sleeveTexture(),
      shorts: shortsTexture(),
      sock: sockTexture(),
      helmet: helmetTexture(),
    }),
    [],
  );
  useEffect(() => () => Object.values(kit).forEach((t) => t.dispose()), [kit]);
  // Every part of the rider and bike casts a shadow on the road.
  // The ghost's outline (T25): an edge child on each of its parts.
  useLayoutEffect(() => {
    if (!ghost || !bike.current) return;
    const outline = ghostOutlineMaterial();
    const parts: ThreeMesh[] = [];
    bike.current.traverse((o) => {
      if (o instanceof ThreeMesh && !o.userData.outline && o.visible) parts.push(o);
    });
    const edges = parts.map((part) => {
      // A skinned part needs a skinned outline on the same skeleton, or it would stay still.
      let edge: ThreeMesh;
      if (part instanceof SkinnedMesh) {
        const skinned = new SkinnedMesh(part.geometry, outline);
        skinned.bind(part.skeleton, part.bindMatrix);
        skinned.frustumCulled = false;
        edge = skinned;
      } else edge = new ThreeMesh(part.geometry, outline);
      edge.userData.outline = true;
      edge.renderOrder = -1;
      part.add(edge);
      return edge;
    });
    return () => {
      for (const edge of edges) edge.removeFromParent();
      outline.dispose();
    };
  }, [ghost, geo, body, human]);
  useLayoutEffect(() => {
    bike.current?.traverse((o) => {
      o.castShadow = !ghost && !o.userData.noShadow;
      if (ghost && o instanceof ThreeMesh && !o.userData.outline) {
        // One colour of its own, lit from inside, so it stands out from the
        // scenery and from your rider even a long way ahead.
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          m.transparent = true;
          m.opacity = 0.6;
          m.depthWrite = false;
          if ('map' in m && m.map) {
            // The kit's colours would show through the ghost's own colour.
            m.map = null;
            m.needsUpdate = true;
          }
          if ('color' in m) m.color.set(GHOST_COLOUR);
          if ('emissive' in m) m.emissive.set(GHOST_COLOUR).multiplyScalar(0.45);
        }
      }
    });
  }, [ghost, geo, body, human]);
  const shown = useRef({ d: 0, crank: 0, wheel: 0, lean: 0, ready: false });
  const camPos = useRef(new Vector3());
  const camLook = useRef(new Vector3());
  const tmp = useMemo(
    () => ({ a: new Vector3(), b: new Vector3(), look: new Vector3(), cam: new Vector3() }),
    [],
  );

  useFrame(({ camera, clock }, dtRaw) => {
    const m = motion.current;
    const dt = Math.min(0.1, dtRaw);
    const s = shown.current;
    // Where the rider should be now: last tick plus the time since, at its speed.
    const since = m.running ? Math.min(0.5, (performance.now() - m.atMs) / 1000) : 0;
    const target = m.distanceM + m.speedMs * since;
    if (!s.ready || Math.abs(target - s.d) > 50) s.d = target;
    else s.d += (target - s.d) * (1 - Math.exp(-dt * 6));

    const pose = poseAt(path, s.d);
    // Pedalling: the measured cadence, or a natural one while the bike moves.
    const moving = m.running && m.speedMs > 0.3;
    const rpm = pedalRpm(moving, m.cadenceRpm);
    s.crank += (rpm / 60) * Math.PI * 2 * dt;
    const capture = captureView();
    if (capture?.crankRad !== undefined) s.crank = capture.crankRad;

    // Lean into corners as a real bike does: tan(lean) = v² / (g·R) = v · yaw rate / g.
    const turnPerM = wrap(poseAt(path, s.d + 4).heading - poseAt(path, s.d - 4).heading) / 8;
    const v = moving ? m.speedMs : 0;
    const leanTarget = Math.max(-0.4, Math.min(0.4, Math.atan((v * v * turnPerM) / G)));
    s.lean += (leanTarget - s.lean) * (1 - Math.exp(-dt * 3));
    // A little side-to-side rock with each pedal stroke.
    const rock = moving ? Math.sin(s.crank) * 0.025 : 0;
    // The ghost rides 1.3 m to the left so the two never overlap.
    const side = ghost ? -GHOST_OFFSET_M : 0;
    bike.current?.position.set(
      pose.position.x + Math.cos(pose.heading) * side,
      pose.position.y + 0.02,
      pose.position.z + Math.sin(pose.heading) * side,
    );
    bike.current?.rotation.set(pose.pitch, -pose.heading, -s.lean + rock, 'YXZ');
    s.wheel += (moving ? m.speedMs / WHEEL_R : 0) * dt;
    for (const w of parts.current.wheels) if (w) w.rotation.x = -s.wheel;
    if (crank.current) crank.current.rotation.x = -s.crank;

    // Body: the pose for this crank angle and the slope of the road under the bike.
    const rider = riderPose(s.crank, Math.tan(pose.pitch));
    const rods = parts.current.rods;
    const span = (name: BodyRod, a: { x: number; y: number; z: number }, b: typeof a) => {
      const mesh = rods[name];
      if (mesh) spanRod(mesh, tmp.a.set(a.x, a.y, a.z), tmp.b.set(b.x, b.y, b.z));
    };
    const [legL, legR] = rider.legs;
    const [armL, armR] = rider.arms;
    span('torso', rider.pelvis, rider.neck);
    span('neck', rider.neck, { x: rider.head.x, y: rider.head.y - 0.06, z: rider.head.z + 0.03 });
    span('upperArmL', armL.shoulder, armL.elbow);
    span('upperArmR', armR.shoulder, armR.elbow);
    span('forearmL', armL.elbow, armL.hand);
    span('forearmR', armR.elbow, armR.hand);
    span('thighL', legL.hip, legL.knee);
    span('thighR', legR.hip, legR.knee);
    span('shinL', legL.knee, legL.ankle);
    span('shinR', legR.knee, legR.ankle);
    const joints = parts.current.joints;
    const place = (name: Joint, p: { x: number; y: number; z: number }) =>
      joints[name]?.position.set(p.x, p.y, p.z);
    // The pelvis hangs a little below and behind the hip joints, onto the saddle.
    parts.current.pelvis?.position.set(
      rider.pelvis.x,
      rider.pelvis.y - 0.008,
      rider.pelvis.z + 0.012,
    );
    place('kneeL', legL.knee);
    place('kneeR', legR.knee);
    place('shoulderL', armL.shoulder);
    place('shoulderR', armR.shoulder);
    place('elbowL', armL.elbow);
    place('elbowR', armR.elbow);
    rider.arms.forEach((arm, i) => {
      parts.current.gloves[i]?.position.set(arm.hand.x, arm.hand.y - 0.012, arm.hand.z);
    });
    rider.legs.forEach((leg, i) => {
      // The pedal is clipped to the shoe, so it tilts with the foot.
      parts.current.pedals[i]?.position.set(leg.pedal.x * 1.05, leg.pedal.y, leg.pedal.z);
      parts.current.pedals[i]?.rotation.set(-leg.footRad, 0, 0);
      const foot = parts.current.feet[i];
      if (!foot) return;
      // The shoe runs from the heel, behind the ankle, to the toe, tilted with the foot.
      foot.position.set(leg.pedal.x, (leg.ankle.y + leg.toe.y) / 2, (leg.ankle.z + leg.toe.z) / 2);
      foot.rotation.set(-leg.footRad, 0, 0);
    });
    parts.current.head?.position.set(rider.head.x, rider.head.y, rider.head.z);
    if (human && bike.current) {
      const lifeT = capture?.timeSec ?? clock.elapsedTime;
      human.update(rider, riderLife(lifeT, s.crank, moving), bike.current);
    }

    if (ghost) return;
    // Chase camera, eased so corners and hills feel smooth.
    const cam = chaseCamera(path, s.d, CHASE_CAMERAS[cameraDistance]);
    cam.position.y += cameraLiftM;
    cam.target.y += cameraLiftM * 0.3;
    // The easing works on where the camera stands and looks *from the rider* (T28): eased in
    // world space, the camera fell a speed's worth behind (3 m at 30 km/h) and the rider
    // looked tiny.
    const base = pose.position;
    tmp.look.set(cam.target.x - base.x, cam.target.y - base.y, cam.target.z - base.z);
    tmp.cam.set(cam.position.x - base.x, cam.position.y - base.y, cam.position.z - base.z);
    if (!s.ready) {
      camPos.current.copy(tmp.cam);
      camLook.current.copy(tmp.look);
      s.ready = true;
    } else {
      // The look-at point eases more slowly than the position: through a bend the
      // view swings round gently instead of snapping to the road ahead.
      const kPos = 1 - Math.exp(-dt * 2.5);
      const kLook = 1 - Math.exp(-dt * 1.8);
      camPos.current.lerp(tmp.cam, kPos);
      camLook.current.lerp(tmp.look, kLook);
    }
    camera.position.set(base.x, base.y, base.z).add(camPos.current);
    camera.lookAt(tmp.look.set(base.x, base.y, base.z).add(camLook.current));
    const shot = capture?.camera ? CAPTURE_CAMERAS[capture.camera] : null;
    if (shot && bike.current) {
      camera.position.copy(bike.current.localToWorld(tmp.cam.set(...shot.at)));
      camera.lookAt(bike.current.localToWorld(tmp.look.set(...shot.look)));
      const c3 = camera as PerspectiveCamera;
      c3.fov = shot.fov;
      c3.updateProjectionMatrix();
      return;
    }
    // Bank a little with the bike, and widen the view slightly with speed.
    camera.rotateZ(-s.lean * 0.3);
    const cam3 = camera as PerspectiveCamera;
    const fov = 58 + Math.min(8, v * 0.35);
    if (Math.abs(cam3.fov - fov) > 0.05) {
      cam3.fov += (fov - cam3.fov) * (1 - Math.exp(-dt * 2));
      cam3.updateProjectionMatrix();
    }
  });

  return (
    <group ref={bike}>
      {labelTexture && (
        // On top, facing the camera and the same size on screen however far
        // ahead the ghost is (no size attenuation), so it always reads.
        <sprite position={[0, 2.3, 0]} scale={[0.2, 0.05, 1]} renderOrder={10}>
          <spriteMaterial
            map={labelTexture}
            depthTest={false}
            transparent
            sizeAttenuation={false}
          />
        </sprite>
      )}
      {shadowTexture && (
        <>
          {/* Contact shadow: a wide soft one under the whole bike and two small dark ones
              where the tyres touch the road. */}
          <mesh
            position={[0, 0.004, 0]}
            rotation-x={-Math.PI / 2}
            renderOrder={-2}
            userData={{ noShadow: true }}
          >
            <planeGeometry args={[0.55, 1.75]} />
            <meshBasicMaterial map={shadowTexture} transparent opacity={0.42} depthWrite={false} />
          </mesh>
          {[P.rearHub, P.frontHub].map((hub, i) => (
            <mesh
              key={i}
              position={[0, 0.005, hub.z]}
              rotation-x={-Math.PI / 2}
              renderOrder={-1}
              userData={{ noShadow: true }}
            >
              <planeGeometry args={[0.09, 0.3]} />
              <meshBasicMaterial
                map={shadowTexture}
                transparent
                opacity={0.65}
                depthWrite={false}
              />
            </mesh>
          ))}
        </>
      )}
      {[P.rearHub, P.frontHub].map((hub, i) => {
        const wheel = i === 0 ? geo.rearWheel : geo.frontWheel;
        return (
          <group
            key={i}
            ref={(el) => {
              parts.current.wheels[i] = el;
            }}
            position={hub}
          >
            {/* 32 mm tyre; rim, spokes, hub, rotor (and cassette) in one piece. */}
            <mesh geometry={wheel.rubber}>
              <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
            </mesh>
            <mesh geometry={wheel.metal}>
              <meshStandardMaterial color="#3a3d42" metalness={0.4} roughness={0.45} />
            </mesh>
          </group>
        );
      })}
      {/* Frame and fork; saddle, bar and contact points; chain and derailleurs. */}
      <mesh geometry={geo.paint}>
        <meshStandardMaterial color={FRAME} metalness={0.3} roughness={0.42} />
      </mesh>
      <mesh geometry={geo.black}>
        <meshStandardMaterial color="#1b1b1d" roughness={0.7} />
      </mesh>
      <mesh geometry={geo.tape}>
        <meshStandardMaterial
          map={tapeTexture}
          bumpMap={tapeTexture}
          bumpScale={1.5}
          roughness={0.85}
        />
      </mesh>
      <mesh geometry={geo.bottle}>
        <meshStandardMaterial color="#e9ecef" roughness={0.35} />
      </mesh>
      <mesh geometry={geo.metal}>
        <meshStandardMaterial color="#8d939a" metalness={0.5} roughness={0.4} />
      </mesh>
      {[0, 1].map((i) => (
        <mesh
          key={i}
          geometry={geo.pedal}
          ref={(el) => {
            parts.current.pedals[i] = el;
          }}
        >
          <meshStandardMaterial color="#2a2c30" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
      <group ref={crank} position={P.bb}>
        <mesh geometry={geo.crank}>
          <meshStandardMaterial color="#3a3d42" metalness={0.55} roughness={0.38} />
        </mesh>
      </group>
      {/* The simple rider made of shapes, until the 3D model (T28) has loaded. */}
      <group visible={!human}>
        {/* Shoes, moved with the pedals */}
        {[0, 1].map((i) => (
          <mesh
            geometry={body.shoe}
            key={i}
            ref={(el) => {
              parts.current.feet[i] = el;
            }}
          >
            <meshStandardMaterial color={KIT.shoe} roughness={0.45} />
          </mesh>
        ))}
        {(Object.keys(BODY_RODS) as BodyRod[]).map((name) => {
          const [shape, skin] = BODY_RODS[name];
          return (
            <mesh
              key={name}
              geometry={body[shape]}
              ref={(el) => {
                parts.current.rods[name] = el;
              }}
            >
              {skin === 'skin' ? (
                <meshStandardMaterial color={KIT.skin} roughness={0.75} />
              ) : (
                <meshStandardMaterial map={kit[skin]} roughness={0.7} />
              )}
            </mesh>
          );
        })}
        <mesh
          geometry={body.joint}
          scale={PELVIS_SIZE}
          ref={(el) => {
            parts.current.pelvis = el;
          }}
        >
          <meshStandardMaterial color={KIT.shorts} roughness={0.7} />
        </mesh>
        {(Object.keys(JOINTS) as Joint[]).map((name) => {
          const [r, color] = JOINTS[name];
          return (
            <mesh
              key={name}
              geometry={body.joint}
              scale={r}
              ref={(el) => {
                parts.current.joints[name] = el;
              }}
            >
              <meshStandardMaterial color={color} roughness={0.75} />
            </mesh>
          );
        })}
        {[0, 1].map((i) => (
          <mesh
            key={i}
            geometry={body.glove}
            ref={(el) => {
              parts.current.gloves[i] = el;
            }}
          >
            <meshStandardMaterial color={KIT.glove} roughness={0.8} />
          </mesh>
        ))}
        {/* Head with helmet and sunglasses, moved with the torso */}
        <group
          ref={(el) => {
            parts.current.head = el;
          }}
        >
          <mesh geometry={body.head}>
            <meshStandardMaterial color={KIT.skin} roughness={0.75} />
          </mesh>
          <mesh geometry={body.helmet}>
            <meshStandardMaterial map={kit.helmet} roughness={0.4} />
          </mesh>
          <mesh geometry={body.glasses}>
            <meshStandardMaterial
              color={KIT.glasses}
              metalness={0.6}
              roughness={0.15}
              side={DoubleSide}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}
