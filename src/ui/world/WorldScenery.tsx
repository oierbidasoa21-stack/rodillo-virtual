import { useEffect, useMemo } from 'react';
import {
  Color,
  DodecahedronGeometry,
  IcosahedronGeometry,
  Matrix4,
  MeshLambertMaterial,
} from 'three';
import type { WorldPath } from '../../domain/world/path';
import { thin } from '../../domain/world/quality';
import { scatterBushes, scatterRocks } from '../../domain/world/scenery';
import { type RoadIndex, rng } from '../../domain/world/terrain';
import ChunkedInstances, { type PropInstance } from './ChunkedInstances';
import { propMatrix } from './geometry';

/**
 * Bushes and rocks by the roadside, half sunk into the ground. Drawn in chunks (T26),
 * so only those near enough and in view are drawn, and only the nearest cast shadows.
 */
export default function WorldScenery({
  path,
  index,
  density = 1,
  farM,
}: {
  path: WorldPath;
  index: RoadIndex;
  density?: number;
  /** Past this distance from the camera they are not drawn, in metres. */
  farM: number;
}) {
  const { bushes, rocks } = useMemo(() => {
    const rand = rng(13);
    const bushItems: PropInstance[] = thin(scatterBushes(path, index), density).map((b) => {
      const s = b.sizeM / 2;
      return {
        matrix: propMatrix(new Matrix4(), b.x, b.y + s * 0.35, b.z, b.turn, s * 1.2, s * 0.8, s),
        color: new Color().setRGB(0.16 + rand() * 0.12, 0.32 + rand() * 0.12, 0.1 + rand() * 0.06),
        x: b.x,
        z: b.z,
      };
    });
    const rockItems: PropInstance[] = thin(scatterRocks(path, index), density).map((r) => {
      const s = r.sizeM / 2;
      const g = 0.45 + rand() * 0.2;
      return {
        matrix: propMatrix(
          new Matrix4(),
          r.x,
          r.y + s * 0.2,
          r.z,
          r.turn,
          s * 1.1,
          s * 0.65,
          s * 0.85,
        ),
        color: new Color().setRGB(g, g * 0.97, g * 0.92),
        x: r.x,
        z: r.z,
      };
    });
    return { bushes: bushItems, rocks: rockItems };
  }, [path, index, density]);

  const parts = useMemo(
    () => ({
      bush: new IcosahedronGeometry(1, 1),
      rock: new DodecahedronGeometry(1, 0),
      material: new MeshLambertMaterial({ flatShading: true }),
    }),
    [],
  );
  useEffect(
    () => () => {
      parts.bush.dispose();
      parts.rock.dispose();
      parts.material.dispose();
    },
    [parts],
  );

  return (
    <>
      <ChunkedInstances
        items={bushes}
        geometry={parts.bush}
        material={parts.material}
        castShadow
        receiveShadow
        farM={farM}
      />
      <ChunkedInstances
        items={rocks}
        geometry={parts.rock}
        material={parts.material}
        castShadow
        receiveShadow
        farM={farM}
      />
    </>
  );
}
