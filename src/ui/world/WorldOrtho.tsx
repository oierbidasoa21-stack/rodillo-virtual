import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  type Group,
  Mesh,
  MeshLambertMaterial,
  SRGBColorSpace,
  Texture,
} from 'three';
import {
  ORTHO,
  type OrthoBlock,
  orthoBlockKey,
  orthoBlocks,
  orthoPlan,
} from '../../domain/geo/ortho';
import { TILE_SIZE } from '../../domain/geo/mercator';
import type { OrthoSource } from '../../domain/geo/regions';
import type { Route } from '../../domain/route/route';
import { type WorldPath, pointAt } from '../../domain/world/path';
import { blocksNear, orthoBlockMesh } from '../../domain/world/orthoBlock';
import type { RealGrid, RealHeights } from '../../domain/world/realTerrain';
import { ORTHO_PAD_PX } from '../../tiles/ortho';
import { loadOrthoPicture, releaseOrthoWorker, retainOrthoWorker } from '../../tiles/orthoClient';
import { newJobBudget, takeJob } from '../../domain/world/frameBudget';
import { lastFrameCpuMs, reportPending } from './frameClock';
import type { RiderMotion } from './WorldRider';
import { type FineMask, maskMaterial } from './fineMask';
import { timed } from './timed';
import { clearLoad, reportLoad } from './perfLoad';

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
/**
 * Blocks put on the ground and sent to the graphics card per frame (T24): one, so two
 * pictures that finish loading together do not both land in the same frame.
 */
const ADD_PER_FRAME = 1;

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
  blockPx = 1024,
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
  /** Largest side, in pixels, of a block's picture (see `QualityPreset.orthoBlockPx`). */
  blockPx?: number;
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
  /** Pictures loaded and waiting for their turn to be put on the ground. */
  const ready = useRef<{ key: string; block: OrthoBlock; picture: ImageBitmap | null }[]>([]);
  /** How to call off each block still loading (T26, 2). */
  const cancels = useRef(new Map<string, () => void>());
  const budget = useRef(newJobBudget(0));

  // The worker that makes the pictures lives while this view does (T26, 2).
  useEffect(() => {
    retainOrthoWorker();
    return () => {
      releaseOrthoWorker();
      reportPending('ortho', 0);
    };
  }, []);

  useEffect(() => {
    const map = live.current;
    const calls = cancels.current;
    return () => {
      for (const cancel of calls.values()) cancel();
      calls.clear();
      for (const [k, v] of map) {
        textures.delete(k);
        if (v !== 'loading') free(v);
      }
      map.clear();
      for (const r of ready.current) r.picture?.close();
      ready.current = [];
      clearLoad('orthoBlocks');
    };
  }, [blocks, grid, textures]);

  useFrame(() => {
    // One loaded picture a frame: its mesh, and its upload to the graphics card now,
    // measured, instead of unseen inside the render.
    const loadingNow = [...live.current.values()].filter((v) => v === 'loading').length;
    reportPending('ortho', loadingNow);
    // Not after a heavy frame (T26, 2), but never held back for long (see takeJob).
    const mayWork =
      ready.current.length > 0 && takeJob(budget.current, lastFrameCpuMs(), performance.now());
    for (let n = 0; mayWork && n < ADD_PER_FRAME && ready.current.length; n++) {
      const r = ready.current.shift();
      if (!r) break;
      if (live.current.get(r.key) !== 'loading') {
        r.picture?.close();
        continue;
      }
      const picture = r.picture;
      const mesh = picture
        ? timed('ortho-mesh', () =>
            blockMesh(r.block, picture, rh, grid, gl.capabilities.getMaxAnisotropy(), mask),
          )
        : null;
      if (!mesh) {
        // Nothing downloaded there: remember it as done, an empty group.
        picture?.close();
        live.current.set(r.key, new Mesh());
        continue;
      }
      live.current.set(r.key, mesh);
      const m = mesh.material;
      if (m instanceof MeshLambertMaterial && m.map) {
        const map = m.map;
        timed('ortho-upload', () => gl.initTexture(map));
        textures.set(r.key, map);
      }
      group.current?.add(mesh);
      let added = false;
      for (const t of r.block.tiles)
        for (const src of t.sources)
          if (!drawnSources.current.has(src)) {
            drawnSources.current.add(src);
            added = true;
          }
      if (added) onSources?.([...drawnSources.current]);
    }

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
      } else {
        // Left behind while it loads: the worker skips the rest of it (T26, 2).
        cancels.current.get(k)?.();
      }
      cancels.current.delete(k);
      live.current.delete(k);
    }
    // «Medir rendimiento» (T26): blocks drawn now, not those still loading.
    reportLoad('orthoBlocks', [...live.current.values()].filter((v) => v !== 'loading').length);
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
      // Made in a worker (T26, 2) and handed over as a bitmap: no copy, and the fastest
      // kind of picture to upload.
      const request = loadOrthoPicture(b, blockPx);
      cancels.current.set(k, request.cancel);
      void request.picture.then((picture) => {
        cancels.current.delete(k);
        // Dropped (rider moved on, or the view closed) while it loaded.
        if (live.current.get(k) !== 'loading') {
          picture?.close();
          return;
        }
        ready.current.push({ key: k, block: b, picture });
      });
    }
  });

  return <group ref={group} />;
}

/** A block's mesh on the drawn ground, with its picture as texture. Null if no cell has ground. */
function blockMesh(
  b: OrthoBlock,
  picture: ImageBitmap,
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
  const texture = new Texture(picture);
  texture.needsUpdate = true;
  texture.colorSpace = SRGBColorSpace;
  // v grows south from the block's top row (see orthoBlockMesh): no flip.
  texture.flipY = false;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.anisotropy = anisotropy;
  // The uvs run 0–1 over the block, the picture has a transparent border round it.
  // A fraction of the whole picture, so it holds when the picture was scaled down.
  const pad = ORTHO_PAD_PX / (ORTHO.blockTiles * TILE_SIZE + 2 * ORTHO_PAD_PX);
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
    if (mat instanceof MeshLambertMaterial && mat.map) {
      const img: unknown = mat.map.image;
      if (img instanceof ImageBitmap) img.close();
      mat.map.dispose();
    }
    mat.dispose();
  }
}
