import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { MeshLambertMaterial } from 'three';
import type { OsmFeature } from '../../domain/osm/types';
import { BUILDING_GROUPS, buildingsMesh } from '../../domain/world/buildings';
import {
  type RealGrid,
  type RealHeights,
  demWorldY,
  gridHeight,
} from '../../domain/world/realTerrain';
import { ROAD_HALF_WIDTH_M } from '../../domain/world/road';
import { type RoadIndex, roadNear } from '../../domain/world/terrain';
import { facadeTexture } from './facadeTextures';
import { clearLoad, reportLoad } from './perfLoad';
import { toGeometry } from './geometry';

/**
 * OpenStreetMap and official buildings on the real relief (phases 11 and 12), in one
 * mesh: walls with a façade by use and flat roofs, nearest to the road first up to the
 * quality limit. A building is
 * left out where there is no real ground under it or where the GPX road runs
 * through it: nothing is made up to fill or hide a gap in the data.
 */
export default function WorldBuildings({
  features,
  index,
  rh,
  grid,
  fineAt,
  maxBuildings,
  facadeTexturePx,
}: {
  features: readonly OsmFeature[];
  index: RoadIndex;
  rh: RealHeights;
  /** The drawn near terrain: buildings stand on it, not on the elevation model. */
  grid: RealGrid;
  /** The fine ground (phase 12), where it can be drawn: they stand on it there. */
  fineAt?: ((x: number, z: number) => number | null) | null;
  maxBuildings: number;
  /** Façade textures' size in pixels (phase 12); 0 for plain colours. */
  facadeTexturePx: number;
}) {
  const mesh = useMemo(
    () =>
      buildingsMesh(features, {
        frame: rh.frame,
        groundAt: (x, z) =>
          demWorldY(rh, x, z) === null ? null : (fineAt?.(x, z) ?? gridHeight(grid, x, z)),
        roadDistance: (x, z) => roadNear(index, x, z).distM,
        clearanceM: ROAD_HALF_WIDTH_M + 1.5,
        maxBuildings,
      }),
    [features, index, rh, grid, fineAt, maxBuildings],
  );
  const geometry = useMemo(() => {
    const g = toGeometry(mesh, mesh.colors);
    for (const group of mesh.groups) g.addGroup(group.start, group.count, group.materialIndex);
    return g;
  }, [mesh]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // «Medir rendimiento» (T26): how many buildings are drawn.
  useEffect(() => {
    reportLoad('buildings', mesh.stats.drawn);
    return () => clearLoad('buildings');
  }, [mesh]);
  // Roofs plain; each façade pattern with its texture (phase 12), tinted by the
  // building's colour. Without textures (low quality), plain colours.
  const gl = useThree((s) => s.gl);
  const materials = useMemo(
    () =>
      BUILDING_GROUPS.map((g) =>
        g === 'roof' || !facadeTexturePx
          ? new MeshLambertMaterial({ vertexColors: true })
          : new MeshLambertMaterial({
              vertexColors: true,
              map: facadeTexture(g, facadeTexturePx, gl.capabilities.getMaxAnisotropy()),
            }),
      ),
    [facadeTexturePx, gl],
  );
  useEffect(
    () => () => {
      for (const m of materials) {
        m.map?.dispose();
        m.dispose();
      }
    },
    [materials],
  );
  if (!mesh.stats.drawn) return null;
  return <mesh geometry={geometry} material={materials} castShadow receiveShadow />;
}
