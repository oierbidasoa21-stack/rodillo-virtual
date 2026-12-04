import { useEffect, useMemo } from 'react';
import { BufferAttribute, MeshLambertMaterial } from 'three';
import { mosaicUvs } from '../../domain/geo/imagery';
import { LANDSCAPE } from '../../domain/geo/landscape';
import type { Route } from '../../domain/route/route';
import type { WorldPath } from '../../domain/world/path';
import { type RealGrid, type RealHeights, realTerrainGrid } from '../../domain/world/realTerrain';
import type { RoadIndex } from '../../domain/world/terrain';
import { toGeometry } from './geometry';
import { paintBySlope } from './landColor';
import { type FineMask, maskMaterial } from './fineMask';
import { type MosaicTexture, useMosaicTexture } from './useMosaicTexture';

/**
 * Real relief around the route, up to 4 km, under the satellite photo when it
 * was downloaded (plain colour by slope if not); takes shadows.
 */
export default function WorldRealTerrain({
  route,
  path,
  index,
  rh,
  maxVertices,
  imageryMaxPx,
  mask,
  onGrid,
  onPhoto,
}: {
  route: Route;
  path: WorldPath;
  index: RoadIndex;
  rh: RealHeights;
  maxVertices: number;
  imageryMaxPx: number;
  /** Where the fine ground is drawn (phase 12): this terrain is not drawn there. */
  mask: FineMask;
  /** The near grid's extent, for the horizon to hide under it. */
  onGrid?: (grid: RealGrid) => void;
  /** The satellite photo once loaded, for the fine ground to use it too. */
  onPhoto?: (photo: MosaicTexture | null) => void;
}) {
  const grid = useMemo(
    () => realTerrainGrid(path, index, rh, { maxVertices }),
    [path, index, rh, maxVertices],
  );
  useEffect(() => onGrid?.(grid), [grid, onGrid]);
  const photo = useMosaicTexture(route, LANDSCAPE.imageryNearZ, imageryMaxPx);
  useEffect(() => onPhoto?.(photo), [photo, onPhoto]);
  const layout = photo?.layout ?? null;
  const geometry = useMemo(() => {
    const g = toGeometry(grid);
    if (layout)
      g.setAttribute('uv', new BufferAttribute(mosaicUvs(grid.positions, rh.frame, layout), 2));
    else paintBySlope(g, 200);
    return g;
  }, [grid, rh, layout]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const material = useMemo(
    () =>
      maskMaterial(
        photo
          ? new MeshLambertMaterial({ map: photo.texture })
          : new MeshLambertMaterial({ vertexColors: true }),
        mask,
      ),
    [photo, mask],
  );
  useEffect(() => () => material.dispose(), [material]);

  return <mesh geometry={geometry} material={material} receiveShadow />;
}
