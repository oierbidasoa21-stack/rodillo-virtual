import { type RefObject, useEffect, useMemo } from 'react';
import type { OsmFeature } from '../../domain/osm/types';
import { forestTrees, lineRibbons, waterMesh } from '../../domain/world/osmNature';
import type { WorldPath } from '../../domain/world/path';
import {
  type RealGrid,
  type RealHeights,
  demWorldY,
  gridHeight,
} from '../../domain/world/realTerrain';
import { type RoadIndex, VERGE_M, roadNear } from '../../domain/world/terrain';
import WorldTrees from './WorldTrees';
import type { RiderMotion } from './WorldRider';
import { toGeometry } from './geometry';
import { clearLoad, reportLoad } from './perfLoad';

/** Trees nearer than this to the road are drawn at full density; beyond, they thin out. */
const DENSE_WITHIN_M = 400;
const TREE_SPACING_M = 9;

/**
 * OpenStreetMap nature on the real relief (phase 11): trees only inside mapped
 * woods (and single mapped trees), water areas, rivers and the roads around
 * the route. Water and lines are drawn just above the ground with a polygon
 * offset, so the terrain never shows through them.
 */
export default function WorldOsmNature({
  features,
  path,
  index,
  rh,
  grid,
  fineAt,
  maxTrees,
  motion,
}: {
  features: readonly OsmFeature[];
  path: WorldPath;
  index: RoadIndex;
  rh: RealHeights;
  /** The drawn near terrain: everything lies on it, not on the elevation model. */
  grid: RealGrid;
  /** The fine ground (phase 12), where it can be drawn: things lie on it there. */
  fineAt?: ((x: number, z: number) => number | null) | null;
  maxTrees: number;
  /** Where the rider is: the trees near it are drawn in full (T25). */
  motion?: RefObject<RiderMotion>;
}) {
  const opts = useMemo(
    () => ({
      frame: rh.frame,
      groundAt: (x: number, z: number) =>
        demWorldY(rh, x, z) === null ? null : (fineAt?.(x, z) ?? gridHeight(grid, x, z)),
      roadDistance: (x: number, z: number) => roadNear(index, x, z).distM,
      clearanceM: VERGE_M + 2,
    }),
    [rh, index, grid, fineAt],
  );
  const trees = useMemo(
    () =>
      forestTrees(features, {
        ...opts,
        spacingM: TREE_SPACING_M,
        denseWithinM: DENSE_WITHIN_M,
        maxTrees,
      }),
    [features, opts, maxTrees],
  );
  const water = useMemo(() => {
    const m = waterMesh(features, opts);
    return m.indices.length ? toGeometry(m, m.colors) : null;
  }, [features, opts]);
  const lines = useMemo(() => {
    const m = lineRibbons(features, opts);
    return m.indices.length ? toGeometry(m, m.colors) : null;
  }, [features, opts]);
  useEffect(() => () => water?.dispose(), [water]);
  // «Medir rendimiento» (T26): how many trees the mapped woods have.
  useEffect(() => {
    reportLoad('trees', trees.length);
    return () => clearLoad('trees');
  }, [trees]);
  useEffect(() => () => lines?.dispose(), [lines]);

  return (
    <>
      {water && (
        <mesh geometry={water} receiveShadow>
          <meshLambertMaterial vertexColors polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      )}
      {lines && (
        <mesh geometry={lines} receiveShadow>
          <meshLambertMaterial vertexColors polygonOffset polygonOffsetFactor={-3} />
        </mesh>
      )}
      {trees.length > 0 && <WorldTrees path={path} index={index} placed={trees} motion={motion} />}
    </>
  );
}
