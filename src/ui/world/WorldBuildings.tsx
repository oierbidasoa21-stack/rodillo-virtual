import { useEffect, useMemo } from 'react';
import type { OsmFeature } from '../../domain/osm/types';
import { buildingsMesh } from '../../domain/world/buildings';
import {
  type RealGrid,
  type RealHeights,
  demWorldY,
  gridHeight,
} from '../../domain/world/realTerrain';
import { ROAD_HALF_WIDTH_M } from '../../domain/world/road';
import { type RoadIndex, roadNear } from '../../domain/world/terrain';
import { toGeometry } from './geometry';

/**
 * OpenStreetMap buildings on the real relief (phase 11), in one mesh: walls and
 * flat roofs, nearest to the road first up to the quality limit. A building is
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
}: {
  features: readonly OsmFeature[];
  index: RoadIndex;
  rh: RealHeights;
  /** The drawn near terrain: buildings stand on it, not on the elevation model. */
  grid: RealGrid;
  /** The fine ground (phase 12), where it can be drawn: they stand on it there. */
  fineAt?: ((x: number, z: number) => number | null) | null;
  maxBuildings: number;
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
  const geometry = useMemo(() => toGeometry(mesh, mesh.colors), [mesh]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (!mesh.stats.drawn) return null;
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshLambertMaterial vertexColors />
    </mesh>
  );
}
