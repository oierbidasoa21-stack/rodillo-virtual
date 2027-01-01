import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import type { BufferGeometry, Color, InstancedMesh, Material, Matrix4 } from 'three';
import { chunkWithin, gridChunks } from '../../domain/world/chunks';

/** One copy of a prop: where it goes, its colour if it has one, and its ground position. */
export interface PropInstance {
  matrix: Matrix4;
  color?: Color;
  x: number;
  z: number;
}

interface Props {
  items: readonly PropInstance[];
  /** Shared by every chunk; the caller creates and disposes them. */
  geometry: BufferGeometry;
  material: Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Chunks entirely further than this from the camera are hidden, in metres. */
  farM: number;
  /** Side of the square cells, in metres. */
  cellM?: number;
}

/** How often the chunks' distance to the camera is checked, in seconds. */
const CHECK_SEC = 0.25;

/**
 * Props scattered along the route, drawn as one instanced mesh per square cell (T26)
 * instead of one for the whole route. The camera and the 80 m shadow box then skip the
 * cells they cannot see, and cells past `farM` are hidden.
 */
export default function ChunkedInstances({
  items,
  geometry,
  material,
  castShadow = false,
  receiveShadow = false,
  farM,
  cellM = 400,
}: Props) {
  const chunks = useMemo(() => gridChunks(items, cellM), [items, cellM]);
  const meshes = useRef<(InstancedMesh | null)[]>([]);
  const sinceCheck = useRef(CHECK_SEC);

  useLayoutEffect(() => {
    chunks.forEach((chunk, c) => {
      const mesh = meshes.current[c];
      if (!mesh) return;
      chunk.indices.forEach((item, slot) => {
        const it = items[item];
        if (!it) return;
        mesh.setMatrixAt(slot, it.matrix);
        if (it.color) mesh.setColorAt(slot, it.color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
    sinceCheck.current = CHECK_SEC;
  }, [chunks, items]);

  useFrame(({ camera }, delta) => {
    sinceCheck.current += delta;
    if (sinceCheck.current < CHECK_SEC) return;
    sinceCheck.current = 0;
    chunks.forEach((chunk, c) => {
      const mesh = meshes.current[c];
      if (mesh) mesh.visible = chunkWithin(chunk, camera.position.x, camera.position.z, farM);
    });
  });

  return (
    <>
      {chunks.map((chunk, c) => (
        <instancedMesh
          key={c}
          ref={(m) => {
            meshes.current[c] = m;
          }}
          args={[geometry, material, chunk.indices.length]}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        />
      ))}
    </>
  );
}
