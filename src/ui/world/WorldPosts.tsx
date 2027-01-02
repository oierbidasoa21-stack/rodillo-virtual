import { useEffect, useMemo } from 'react';
import { BoxGeometry, MeshLambertMaterial, Object3D } from 'three';
import type { WorldPath } from '../../domain/world/path';
import { roadsidePosts } from '../../domain/world/road';
import ChunkedInstances, { type PropInstance } from './ChunkedInstances';

/**
 * White delineator posts with a reflector, every 50 m on both sides. They reach
 * below the road level so they meet the ground on the verge. Drawn in chunks (T26).
 */
export default function WorldPosts({ path, farM }: { path: WorldPath; farM: number }) {
  const { posts, caps } = useMemo(() => {
    const o = new Object3D();
    const postItems: PropInstance[] = [];
    const capItems: PropInstance[] = [];
    for (const p of roadsidePosts(path)) {
      o.rotation.set(0, -p.heading, 0);
      o.position.set(p.x, p.y + 0.25, p.z);
      o.updateMatrix();
      postItems.push({ matrix: o.matrix.clone(), x: p.x, z: p.z });
      o.position.set(p.x, p.y + 0.85, p.z);
      o.updateMatrix();
      capItems.push({ matrix: o.matrix.clone(), x: p.x, z: p.z });
    }
    return { posts: postItems, caps: capItems };
  }, [path]);

  const parts = useMemo(
    () => ({
      post: new BoxGeometry(0.12, 1.7, 0.12),
      cap: new BoxGeometry(0.13, 0.2, 0.13),
      white: new MeshLambertMaterial({ color: '#f1f1ee' }),
      black: new MeshLambertMaterial({ color: '#1e1e1e' }),
    }),
    [],
  );
  useEffect(
    () => () => {
      for (const part of Object.values(parts)) part.dispose();
    },
    [parts],
  );

  return (
    <>
      <ChunkedInstances
        items={posts}
        geometry={parts.post}
        material={parts.white}
        castShadow
        farM={farM}
      />
      <ChunkedInstances items={caps} geometry={parts.cap} material={parts.black} farM={farM} />
    </>
  );
}
