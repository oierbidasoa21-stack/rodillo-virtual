import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useRef } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  type Texture,
} from 'three';
import { mosaicUvs } from '../../domain/geo/imagery';
import type { TileId } from '../../domain/geo/mercator';
import { ORTHO, orthoBlockKey } from '../../domain/geo/ortho';
import {
  type FineBlockData,
  type OpenSides,
  blendFineBlock,
  fineBlockData,
  fineBlockKey,
  fineBlockRect,
  fineBlocksNear,
  openSides,
} from '../../domain/world/fineGround';
import { type WorldPath, pointAt } from '../../domain/world/path';
import { type RealGrid, type RealHeights, gridHeight } from '../../domain/world/realTerrain';
import type { RiderMotion } from './WorldRider';
import { type FineMask, setFineMask } from './fineMask';
import { paintBySlope } from './landColor';
import { timed } from './timed';
import type { MosaicTexture } from './useMosaicTexture';

/** How often the blocks around the rider are checked, in ms. */
const CHECK_MS = 700;
/** Blocks are dropped a little further out than they are drawn, so they do not flicker. */
const KEEP_FACTOR = 1.3;
/** Time spent building blocks in one frame, in ms: the rest of the frame is the 3D view's. */
const BUILD_BUDGET_MS = 12;
/** Orthophoto over the fine ground: zoom 18 above zoom 16, a few centimetres up. */
const LIFT_M = { [ORTHO.nearZ]: 0.06, [ORTHO.midZ]: 0.03 } as const;

interface Block {
  tile: TileId;
  data: FineBlockData;
  open: OpenSides;
  position: BufferAttribute;
  group: Group;
  base: Mesh;
  /** Orthophoto laid on it, by zoom, with the texture it shows. */
  overlays: Map<number, { mesh: Mesh; texture: Texture }>;
}

/**
 * Fine ground (phase 12, 3c): blocks of about 450 m with the level 3 fine relief, only
 * near the rider, much finer than the near terrain (`cells` per side). Each carries the
 * level 1 photo and, where it was drawn, the orthophoto (sharing their textures, so
 * nothing is loaded twice). The near terrain and the orthophoto on it are not drawn
 * under them (`mask`); where a block has no fine neighbour its edge eases into the near
 * terrain, so there is no step.
 */
export default function WorldFineGround({
  path,
  rh,
  grid,
  blocks,
  height,
  motion,
  photo,
  textures,
  mask,
  radiusM,
  cells,
}: {
  path: WorldPath;
  rh: RealHeights;
  grid: RealGrid;
  /** The blocks that have fine relief along the route. */
  blocks: readonly TileId[];
  /** Height of the fine ground (the same function as the near terrain, with the fine relief). */
  height: (x: number, z: number) => number;
  motion: RefObject<RiderMotion>;
  photo: MosaicTexture | null;
  textures: ReadonlyMap<string, Texture>;
  mask: FineMask;
  radiusM: number;
  cells: number;
}) {
  const group = useRef<Group>(null);
  const live = useRef(new Map<string, Block>());
  const queue = useRef<TileId[]>([]);
  const lastCheck = useRef(-Infinity);

  // Everything is rebuilt when what it depends on changes.
  useEffect(() => {
    const map = live.current;
    return () => {
      for (const b of map.values()) freeBlock(b);
      map.clear();
      setFineMask(mask, []);
    };
  }, [blocks, height, photo, cells, mask]);

  useFrame(() => {
    const now = performance.now();
    if (!blocks.length) return;
    if (now - lastCheck.current >= CHECK_MS) {
      lastCheck.current = now;
      timed('fine-check', () => {
        const p = pointAt(path, motion.current?.distanceM ?? 0);
        const keep = new Set(
          fineBlocksNear(blocks, rh.frame, p.x, p.z, radiusM * KEEP_FACTOR).map(fineBlockKey),
        );
        let changed = false;
        for (const [k, b] of live.current) {
          if (keep.has(k)) continue;
          group.current?.remove(b.group);
          freeBlock(b);
          live.current.delete(k);
          changed = true;
        }
        queue.current = fineBlocksNear(blocks, rh.frame, p.x, p.z, radiusM).filter(
          (t) => !live.current.has(fineBlockKey(t)),
        );
        if (changed) reblend(live.current);
        for (const b of live.current.values()) syncOverlays(b, textures);
      });
    }
    // Build from the queue, nearest first, within the frame's budget.
    const start = performance.now();
    let built = false;
    while (queue.current.length && performance.now() - start < BUILD_BUDGET_MS) {
      const tile = queue.current.shift();
      if (!tile || live.current.has(fineBlockKey(tile))) continue;
      const b = timed('fine-build', () => buildBlock(tile, rh, grid, height, cells, photo));
      live.current.set(fineBlockKey(tile), b);
      group.current?.add(b.group);
      syncOverlays(b, textures);
      built = true;
    }
    if (built) timed('fine-reblend', () => reblend(live.current));
    if (built || now === lastCheck.current) {
      setFineMask(
        mask,
        [...live.current.values()].map((b) => fineBlockRect(b.tile, rh.frame)),
      );
    }
  });

  return <group ref={group} />;
}

function buildBlock(
  tile: TileId,
  rh: RealHeights,
  grid: RealGrid,
  height: (x: number, z: number) => number,
  cells: number,
  photo: MosaicTexture | null,
): Block {
  const data = fineBlockData(tile, rh.frame, cells, height, (x, z) => gridHeight(grid, x, z));
  const open = openSides(tile, new Set());
  blendFineBlock(data, open);
  const position = new BufferAttribute(data.positions, 3);
  const index = new BufferAttribute(data.indices, 1);
  const base = new BufferGeometry();
  base.setAttribute('position', position);
  base.setIndex(index);
  base.computeVertexNormals();
  let material: MeshLambertMaterial;
  if (photo) {
    base.setAttribute(
      'uv',
      new BufferAttribute(mosaicUvs(data.positions, rh.frame, photo.layout), 2),
    );
    material = new MeshLambertMaterial({ map: photo.texture });
  } else {
    paintBySlope(base, 200);
    material = new MeshLambertMaterial({ vertexColors: true });
  }
  const mesh = new Mesh(base, material);
  mesh.receiveShadow = true;
  const g = new Group();
  g.add(mesh);
  return { tile, data, open, position, group: g, base: mesh, overlays: new Map() };
}

/** Re-eases each block's edges to whatever is drawn next to it now. */
function reblend(live: ReadonlyMap<string, Block>) {
  const drawn = new Set(live.keys());
  for (const b of live.values()) {
    const open = openSides(b.tile, drawn);
    if (sameSides(open, b.open)) continue;
    b.open = open;
    blendFineBlock(b.data, open);
    b.position.needsUpdate = true;
    b.base.geometry.computeVertexNormals();
  }
}

const sameSides = (a: OpenSides, b: OpenSides) =>
  a.n === b.n &&
  a.ne === b.ne &&
  a.e === b.e &&
  a.se === b.se &&
  a.s === b.s &&
  a.sw === b.sw &&
  a.w === b.w &&
  a.nw === b.nw;

/**
 * Lays on a block the orthophoto blocks drawn at the moment: the zoom 18 one with the
 * same footprint, and the zoom 16 one that holds it (a quarter of it a side). Removes
 * the ones that are no longer drawn.
 */
function syncOverlays(b: Block, textures: ReadonlyMap<string, Texture>) {
  const wanted: [number, string, number][] = [
    [ORTHO.nearZ, orthoBlockKey({ z: ORTHO.nearZ, bx: b.tile.x, by: b.tile.y }), 0],
    [
      ORTHO.midZ,
      orthoBlockKey({
        z: ORTHO.midZ,
        bx: Math.floor(b.tile.x / ORTHO.blockTiles),
        by: Math.floor(b.tile.y / ORTHO.blockTiles),
      }),
      ORTHO.blockTiles,
    ],
  ];
  for (const [z, key, per] of wanted) {
    const texture = textures.get(key);
    const have = b.overlays.get(z);
    if (have && have.texture === texture) continue;
    if (have) {
      b.group.remove(have.mesh);
      have.mesh.geometry.dispose();
      (have.mesh.material as MeshLambertMaterial).dispose();
      b.overlays.delete(z);
    }
    if (!texture) continue;
    const g = new BufferGeometry();
    g.setAttribute('position', b.position);
    g.setIndex(b.base.geometry.getIndex());
    g.setAttribute('normal', b.base.geometry.getAttribute('normal'));
    if (per) {
      // This block is one of the zoom 16 block's per × per tiles.
      const ox = b.tile.x - Math.floor(b.tile.x / per) * per;
      const oy = b.tile.y - Math.floor(b.tile.y / per) * per;
      const uv = new Float32Array(b.data.uvs.length);
      for (let i = 0; i < uv.length; i += 2) {
        uv[i] = (ox + (b.data.uvs[i] ?? 0)) / per;
        uv[i + 1] = (oy + (b.data.uvs[i + 1] ?? 0)) / per;
      }
      g.setAttribute('uv', new BufferAttribute(uv, 2));
    } else {
      g.setAttribute('uv', new BufferAttribute(b.data.uvs, 2));
    }
    const mesh = new Mesh(g, new MeshLambertMaterial({ map: texture, alphaTest: 0.5 }));
    mesh.position.y = LIFT_M[z as keyof typeof LIFT_M] ?? 0.03;
    mesh.receiveShadow = true;
    b.group.add(mesh);
    b.overlays.set(z, { mesh, texture });
  }
}

function freeBlock(b: Block) {
  for (const o of b.overlays.values()) {
    o.mesh.geometry.dispose();
    (o.mesh.material as MeshLambertMaterial).dispose();
  }
  b.base.geometry.dispose();
  // The photo's texture is shared with the near terrain: only the material goes.
  (b.base.material as MeshLambertMaterial).dispose();
}
