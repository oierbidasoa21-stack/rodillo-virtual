import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  type Group,
  Mesh,
  MeshLambertMaterial,
  SRGBColorSpace,
  type Texture,
} from 'three';
import {
  ORTHO,
  type OrthoBlock,
  orthoBlockKey,
  orthoBlocks,
  orthoPlan,
} from '../../domain/geo/ortho';
import type { OrthoSource } from '../../domain/geo/regions';
import type { Route } from '../../domain/route/route';
import { type WorldPath, pointAt } from '../../domain/world/path';
import { blocksNear, orthoBlockMesh } from '../../domain/world/orthoBlock';
import type { RealGrid, RealHeights } from '../../domain/world/realTerrain';
import { ORTHO_PAD_PX, loadOrthoBlock } from '../../tiles/ortho';
import type { RiderMotion } from './WorldRider';
import { type FineMask, maskMaterial } from './fineMask';

/**
 * Height over the drawn ground: zoom 18 above zoom 16 above the level 1 photo, all well
 * under the road (the ground is 0.6 m below it). Centimetres are enough: the depth buffer
 * of the real landscape is logarithmic, about a millimetre fine at a kilometre, and
 * `polygonOffset` does not work with it.
 */
const LIFT_M: Record<number, number> = { [ORTHO.nearZ]: 0.06, [ORTHO.midZ]: 0.03 };
/** How often the blocks around the rider are checked, in ms. */
const CHECK_MS = 1000;
/** Blocks are dropped a little further out than they are loaded, so they do not flicker. */
const KEEP_FACTOR = 1.3;
const MAX_LOADING = 2;

const blockKey = orthoBlockKey;

/**
 * Level 3 orthophoto (phase 12) along the road: blocks of the PNOA (Spain) and BD ORTHO
 * (France) photos laid on the drawn ground, only near the rider. Zoom 18 blocks within
 * `nearM`, zoom 16 within `midM`; further ones are freed, so the graphics card holds a
 * few dozen 1024 px textures at most. Where a tile was not downloaded the level 1 photo
 * shows through. Tells `onSources` which services it has drawn, for their credit.
 */
export default function WorldOrtho({
  route,
  path,
  rh,
  grid,
  motion,
  nearM,
  midM,
  mask,
  textures,
  onSources,
}: {
  route: Route;
  path: WorldPath;
  rh: RealHeights;
  grid: RealGrid;
  motion: RefObject<RiderMotion>;
  nearM: number;
  midM: number;
  /** Where the fine ground is drawn: these blocks are not drawn there (it carries the photo). */
  mask: FineMask;
  /** Each drawn block's texture, by `orthoBlockKey`, for the fine ground to lay it too. */
  textures: Map<string, Texture>;
  onSources?: (sources: OrthoSource[]) => void;
}) {
  const gl = useThree((s) => s.gl);
  const group = useRef<Group>(null);
  const blocks = useMemo(
    () => (route.source === 'gpx' ? orthoBlocks(orthoPlan(route.points)) : []),
    [route],
  );
  const near = useMemo(() => blocks.filter((b) => b.z === ORTHO.nearZ), [blocks]);
  const mid = useMemo(() => blocks.filter((b) => b.z === ORTHO.midZ), [blocks]);
  const live = useRef(new Map<string, Mesh | 'loading'>());
  const drawnSources = useRef(new Set<OrthoSource>());
  const lastCheck = useRef(-Infinity);

  useEffect(() => {
    const map = live.current;
    return () => {
      for (const [k, v] of map) {
        textures.delete(k);
        if (v !== 'loading') free(v);
      }
      map.clear();
    };
  }, [blocks, grid, textures]);

  useFrame(() => {
    const now = performance.now();
    if (now - lastCheck.current < CHECK_MS || !blocks.length) return;
    lastCheck.current = now;
    const p = pointAt(path, motion.current?.distanceM ?? 0);
    const frame = rh.frame;
    const keep = new Set(
      [
        ...blocksNear(near, frame, p.x, p.z, nearM * KEEP_FACTOR),
        ...blocksNear(mid, frame, p.x, p.z, midM * KEEP_FACTOR),
      ].map(blockKey),
    );
    for (const [k, v] of live.current) {
      if (keep.has(k)) continue;
      textures.delete(k);
      if (v !== 'loading') {
        group.current?.remove(v);
        free(v);
      }
      live.current.delete(k);
    }
    const wanted = [
      ...blocksNear(near, frame, p.x, p.z, nearM),
      ...blocksNear(mid, frame, p.x, p.z, midM),
    ];
    let loading = [...live.current.values()].filter((v) => v === 'loading').length;
    for (const b of wanted) {
      if (loading >= MAX_LOADING) break;
      const k = blockKey(b);
      if (live.current.has(k)) continue;
      live.current.set(k, 'loading');
      loading++;
      void loadOrthoBlock(b).then((canvas) => {
        // Dropped (rider moved on, or the view closed) while it loaded.
        if (live.current.get(k) !== 'loading') return;
        const mesh = canvas
          ? blockMesh(b, canvas, rh, grid, gl.capabilities.getMaxAnisotropy(), mask)
          : null;
        if (!mesh) {
          // Nothing downloaded there: remember it as done, an empty group.
          live.current.set(k, new Mesh());
          return;
        }
        live.current.set(k, mesh);
        group.current?.add(mesh);
        const m = mesh.material;
        if (m instanceof MeshLambertMaterial && m.map) textures.set(k, m.map);
        let added = false;
        for (const t of b.tiles)
          for (const s of t.sources)
            if (!drawnSources.current.has(s)) {
              drawnSources.current.add(s);
              added = true;
            }
        if (added) onSources?.([...drawnSources.current]);
      });
    }
  });

  return <group ref={group} />;
}

/** A block's mesh on the drawn ground, with its picture as texture. Null if no cell has ground. */
function blockMesh(
  b: OrthoBlock,
  canvas: OffscreenCanvas,
  rh: RealHeights,
  grid: RealGrid,
  anisotropy: number,
  mask: FineMask,
): Mesh | null {
  const data = orthoBlockMesh(b, rh.frame, grid, LIFT_M[b.z] ?? 0.05);
  if (!data) return null;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
  geometry.setAttribute('uv', new BufferAttribute(data.uvs, 2));
  geometry.setIndex(new BufferAttribute(data.indices, 1));
  geometry.computeVertexNormals();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  // v grows south from the block's top row (see orthoBlockMesh): no flip.
  texture.flipY = false;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.anisotropy = anisotropy;
  // The uvs run 0–1 over the block, the picture has a transparent border round it.
  const pad = ORTHO_PAD_PX / canvas.width;
  texture.repeat.set(1 - 2 * pad, 1 - 2 * pad);
  texture.offset.set(pad, pad);
  const material = maskMaterial(
    new MeshLambertMaterial({
      map: texture,
      // Tiles not downloaded, and the border, are cut out: the level 1 photo shows through.
      alphaTest: 0.5,
    }),
    mask,
  );
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

function free(mesh: Mesh) {
  mesh.geometry.dispose();
  const m = mesh.material;
  for (const mat of Array.isArray(m) ? m : [m]) {
    if (mat instanceof MeshLambertMaterial) mat.map?.dispose();
    mat.dispose();
  }
}
