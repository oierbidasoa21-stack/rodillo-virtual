import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  type InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  SRGBColorSpace,
} from 'three';
import { nearIndices } from '../../domain/world/lod';
import { type WorldPath, pointAt } from '../../domain/world/path';
import { thin } from '../../domain/world/quality';
import { type Prop, scatterTrees } from '../../domain/world/scenery';
import { type RoadIndex, rng } from '../../domain/world/terrain';
import type { RiderMotion } from './WorldRider';
import { propMatrix } from './geometry';

/** Trees within this distance of the rider are drawn in full, with shadows (T25). */
const NEAR_M = 250;
/** Impostors hide within this distance of the camera: a band where both draw, no gap. */
const IMPOSTOR_HIDE_M = NEAR_M - 25;
/** Most trees drawn in full at once (a dense wood near the road). */
const MAX_NEAR = 3000;
/** How often the near trees are worked out, in ms. */
const CHECK_MS = 800;

const KINDS = ['conifer', 'leafy', 'poplar'] as const;
type Kind = (typeof KINDS)[number];
/** Width of each kind's impostor, as a share of the tree's height. */
const IMPOSTOR_WIDTH: Record<Kind, number> = { conifer: 0.62, leafy: 0.8, poplar: 0.3 };

/**
 * Trees (T25): in full near the rider (tiered conifers, leafy trees with three clumps,
 * poplars, all with shadows) and, further away, as impostors: two crossed planes with the
 * tree's outline, four triangles each and no shadow. A few draw calls for thousands of
 * trees either way; each one turned and tinted a little differently, the same in both.
 */
export default function WorldTrees({
  path,
  index,
  density = 1,
  placed,
  motion,
}: {
  path: WorldPath;
  index: RoadIndex;
  density?: number;
  /** Trees already placed (phase 11: inside OpenStreetMap woods) instead of scattered ones. */
  placed?: readonly Prop[];
  /** Where the rider is: the trees near it are drawn in full. */
  motion?: RefObject<RiderMotion>;
}) {
  const trees = useMemo(
    () => (placed ? placed.slice() : thin(scatterTrees(path, index), density)),
    [path, index, density, placed],
  );
  /** Each tree's tint, the same for its impostor and its full model. */
  const tints = useMemo(() => {
    const rand = rng(7);
    return trees.map((t) => {
      if (t.kind === 0)
        return new Color(0.09 + rand() * 0.05, 0.24 + rand() * 0.1, 0.13 + rand() * 0.05);
      if (t.kind === 1)
        return new Color(0.22 + rand() * 0.14, 0.4 + rand() * 0.14, 0.15 + rand() * 0.06);
      return new Color(0.34 + rand() * 0.1, 0.5 + rand() * 0.1, 0.18 + rand() * 0.05);
    });
  }, [trees]);
  const byKind = useMemo(() => {
    const out: Record<Kind, number[]> = { conifer: [], leafy: [], poplar: [] };
    trees.forEach((t, i) => out[KINDS[t.kind] ?? 'leafy'].push(i));
    return out;
  }, [trees]);

  // Impostors: every tree, once.
  const coniferImpostorRef = useRef<InstancedMesh>(null);
  const leafyImpostorRef = useRef<InstancedMesh>(null);
  const poplarImpostorRef = useRef<InstancedMesh>(null);
  const impostorGeometry = useMemo(() => crossedPlanes(), []);
  const impostorMaterials = useMemo(
    () =>
      Object.fromEntries(KINDS.map((k) => [k, impostorMaterial(k)])) as Record<
        Kind,
        MeshLambertMaterial
      >,
    [],
  );
  useEffect(
    () => () => {
      impostorGeometry.dispose();
      for (const m of Object.values(impostorMaterials)) {
        m.map?.dispose();
        m.dispose();
      }
    },
    [impostorGeometry, impostorMaterials],
  );
  useLayoutEffect(() => {
    const m = new Matrix4();
    const refs = [
      ['conifer', coniferImpostorRef],
      ['leafy', leafyImpostorRef],
      ['poplar', poplarImpostorRef],
    ] as const;
    for (const [k, ref] of refs) {
      const mesh = ref.current;
      if (!mesh) continue;
      byKind[k].forEach((ti, i) => {
        const t = trees[ti];
        const tint = tints[ti];
        if (!t || !tint) return;
        const w = t.sizeM * IMPOSTOR_WIDTH[k];
        mesh.setMatrixAt(i, propMatrix(m, t.x, t.y, t.z, t.turn, w, t.sizeM, w));
        mesh.setColorAt(i, tint);
      });
      mesh.count = byKind[k].length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [trees, tints, byKind]);

  // Full models: only the trees near the rider, worked out every CHECK_MS.
  const cone = useRef<InstancedMesh>(null);
  const cone2 = useRef<InstancedMesh>(null);
  const cone3 = useRef<InstancedMesh>(null);
  const crown = useRef<InstancedMesh>(null);
  const crown2 = useRef<InstancedMesh>(null);
  const crown3 = useRef<InstancedMesh>(null);
  const poplar = useRef<InstancedMesh>(null);
  const trunk = useRef<InstancedMesh>(null);
  const lastCheck = useRef(-Infinity);
  const lastAt = useRef<{ x: number; z: number } | null>(null);

  useEffect(() => {
    lastCheck.current = -Infinity;
    lastAt.current = null;
  }, [trees]);

  useFrame(() => {
    const now = performance.now();
    if (now - lastCheck.current < CHECK_MS) return;
    lastCheck.current = now;
    const p = pointAt(path, motion?.current?.distanceM ?? 0);
    // Only when the rider has moved a bit: the set barely changes from one check to the next.
    const was = lastAt.current;
    if (was && Math.hypot(p.x - was.x, p.z - was.z) < 15) return;
    lastAt.current = { x: p.x, z: p.z };
    const near = nearIndices(trees, p.x, p.z, NEAR_M, MAX_NEAR);

    const m = new Matrix4();
    const n = { conifer: 0, leafy: 0, poplar: 0 };
    near.forEach((ti, j) => {
      const t = trees[ti];
      const tint = tints[ti];
      if (!t || !tint) return;
      const h = t.sizeM;
      if (t.kind === 0) {
        const i = n.conifer++;
        cone.current?.setMatrixAt(
          i,
          propMatrix(m, t.x, t.y + h * 0.42, t.z, t.turn, h * 0.31, h * 0.56),
        );
        cone2.current?.setMatrixAt(
          i,
          propMatrix(m, t.x, t.y + h * 0.66, t.z, t.turn + 0.4, h * 0.23, h * 0.44),
        );
        cone3.current?.setMatrixAt(
          i,
          propMatrix(m, t.x, t.y + h * 0.86, t.z, t.turn + 0.8, h * 0.14, h * 0.3),
        );
        cone.current?.setColorAt(i, tint);
        cone2.current?.setColorAt(i, tmp.copy(tint).offsetHSL(0, 0, 0.025));
        cone3.current?.setColorAt(i, tmp.copy(tint).offsetHSL(0, 0, 0.05));
      } else if (t.kind === 1) {
        const i = n.leafy++;
        const ox = Math.cos(t.turn) * h * 0.16;
        const oz = Math.sin(t.turn) * h * 0.16;
        crown.current?.setMatrixAt(
          i,
          propMatrix(m, t.x, t.y + h * 0.6, t.z, t.turn, h * 0.33, h * 0.34, h * 0.3),
        );
        crown2.current?.setMatrixAt(
          i,
          propMatrix(m, t.x + ox, t.y + h * 0.78, t.z + oz, -t.turn, h * 0.22, h * 0.22),
        );
        crown3.current?.setMatrixAt(
          i,
          propMatrix(m, t.x - oz, t.y + h * 0.7, t.z + ox, t.turn * 2, h * 0.2, h * 0.19),
        );
        crown.current?.setColorAt(i, tint);
        crown2.current?.setColorAt(i, tmp.copy(tint).offsetHSL(0.01, 0, 0.04));
        crown3.current?.setColorAt(i, tmp.copy(tint).offsetHSL(-0.01, 0, -0.03));
      } else {
        const i = n.poplar++;
        poplar.current?.setMatrixAt(
          i,
          propMatrix(m, t.x, t.y + h * 0.58, t.z, t.turn, h * 0.13, h * 0.42),
        );
        poplar.current?.setColorAt(i, tint);
      }
      const thick = t.kind === 2 ? 0.16 : 0.2 + h * 0.012;
      trunk.current?.setMatrixAt(
        j,
        propMatrix(m, t.x, t.y + h * 0.2, t.z, t.turn, thick, h * 0.42),
      );
      trunk.current?.setColorAt(j, t.kind === 2 ? tmp.set('#d9d4c8') : tmp.set('#5e4330'));
    });
    const counts: [RefObject<InstancedMesh | null>, number][] = [
      [cone, n.conifer],
      [cone2, n.conifer],
      [cone3, n.conifer],
      [crown, n.leafy],
      [crown2, n.leafy],
      [crown3, n.leafy],
      [poplar, n.poplar],
      [trunk, near.length],
    ];
    for (const [ref, count] of counts) {
      const mesh = ref.current;
      if (!mesh) continue;
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  });

  const cap = Math.max(1, Math.min(MAX_NEAR, trees.length));
  const args = [undefined, undefined, cap] as const;
  return (
    <>
      {(
        [
          ['conifer', coniferImpostorRef],
          ['leafy', leafyImpostorRef],
          ['poplar', poplarImpostorRef],
        ] as const
      ).map(([k, ref]) => (
        <instancedMesh
          key={k}
          ref={ref}
          args={[impostorGeometry, impostorMaterials[k], Math.max(1, byKind[k].length)]}
          frustumCulled={false}
        />
      ))}
      <instancedMesh ref={cone} args={args} count={0} castShadow>
        <coneGeometry args={[1, 1, 12]} />
        <meshLambertMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={cone2} args={args} count={0} castShadow>
        <coneGeometry args={[1, 1, 12]} />
        <meshLambertMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={cone3} args={args} count={0} castShadow>
        <coneGeometry args={[1, 1, 10]} />
        <meshLambertMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={crown} args={args} count={0} castShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshLambertMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={crown2} args={args} count={0} castShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshLambertMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={crown3} args={args} count={0} castShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshLambertMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={poplar} args={args} count={0} castShadow>
        <icosahedronGeometry args={[1, 1]} />
        <meshLambertMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={trunk} args={args} count={0} castShadow>
        <cylinderGeometry args={[0.7, 1, 1, 7]} />
        <meshLambertMaterial />
      </instancedMesh>
    </>
  );
}

const tmp = new Color();

/**
 * Two planes crossed at right angles, 1 wide and 1 tall from the ground, each with a face
 * either way (8 triangles): one-sided, so both faces keep the upward normal and are lit
 * alike (double-sided materials flip the normal of the back face, which then went black).
 */
function crossedPlanes(): BufferGeometry {
  // prettier-ignore
  const positions = new Float32Array([
    -0.5, 0, 0,  0.5, 0, 0,  0.5, 1, 0,  -0.5, 1, 0,
    0, 0, -0.5,  0, 0, 0.5,  0, 1, 0.5,  0, 1, -0.5,
  ]);
  // prettier-ignore
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1]);
  // Normals point up-ish, so the light falls on the impostors like on the canopy.
  const normals = new Float32Array(8 * 3);
  for (let i = 0; i < 8; i++) normals.set([0, 1, 0], i * 3);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(positions, 3));
  g.setAttribute('uv', new BufferAttribute(uvs, 2));
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 2, 1, 0, 3, 2, 0, 6, 5, 4, 7, 6, 4]);
  return g;
}

/** A tree's outline on a canvas: white canopy (tinted per tree), grey trunk, clear around. */
function outlineTexture(kind: Kind): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#6a5a4a';
    const trunkW = kind === 'poplar' ? 8 : 10;
    ctx.fillRect(32 - trunkW / 2, 96, trunkW, 32);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    if (kind === 'conifer') {
      // Three tiers, as the full model.
      for (const [top, base, half] of [
        [0, 48, 14],
        [22, 80, 22],
        [46, 112, 31],
      ] as const) {
        ctx.moveTo(32, top);
        ctx.lineTo(32 + half, base);
        ctx.lineTo(32 - half, base);
        ctx.closePath();
      }
    } else if (kind === 'leafy') {
      ctx.ellipse(32, 62, 30, 38, 0, 0, Math.PI * 2);
      ctx.ellipse(40, 34, 20, 20, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(32, 56, 14, 50, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The impostors' material: the outline, tinted per tree, hidden near the camera. */
function impostorMaterial(kind: Kind): MeshLambertMaterial {
  const m = new MeshLambertMaterial({
    map: outlineTexture(kind),
    alphaTest: 0.5,
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      [
        '#include <project_vertex>',
        // Near the camera the full tree is drawn instead: this one goes off screen.
        '  vec4 rvTree = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);',
        `  if (distance(rvTree.xyz, cameraPosition) < ${IMPOSTOR_HIDE_M.toFixed(1)}) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`,
      ].join('\n'),
    );
  };
  m.customProgramCacheKey = () => 'tree-impostor';
  return m;
}
