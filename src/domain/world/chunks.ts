/**
 * Splitting what is scattered along a route so the 3D view draws only what it can see
 * (T26). An instanced mesh is culled as a whole, by one sphere around all its
 * instances: spread along 20 km, that sphere always touches the view and the 80 m
 * shadow box, so everything was drawn every frame, twice with shadows.
 */

/** Items in one square cell of the ground, with a circle that holds them all. */
export interface Chunk {
  /** Positions in the original list, in order. */
  indices: number[];
  /** Centre of the circle, in world metres (x and z). */
  cx: number;
  cz: number;
  /** Radius of the circle around the items' positions, in metres. */
  radiusM: number;
}

/**
 * Groups points into square cells of `cellM` a side. Cells with nothing are left out;
 * the order follows the first point of each cell, so it is stable for the same list.
 */
export function gridChunks(points: readonly { x: number; z: number }[], cellM: number): Chunk[] {
  const cells = new Map<string, number[]>();
  points.forEach((p, i) => {
    const key = `${Math.floor(p.x / cellM)},${Math.floor(p.z / cellM)}`;
    const cell = cells.get(key);
    if (cell) cell.push(i);
    else cells.set(key, [i]);
  });
  return [...cells.values()].map((indices) => {
    let sx = 0;
    let sz = 0;
    for (const i of indices) {
      sx += points[i]!.x;
      sz += points[i]!.z;
    }
    const cx = sx / indices.length;
    const cz = sz / indices.length;
    let r2 = 0;
    for (const i of indices) {
      const dx = points[i]!.x - cx;
      const dz = points[i]!.z - cz;
      r2 = Math.max(r2, dx * dx + dz * dz);
    }
    return { indices, cx, cz, radiusM: Math.sqrt(r2) };
  });
}

/**
 * Whether any of a chunk is closer than `farM` to (x, z), counting the chunk's radius.
 * What lies past the haze is not seen: it need not be drawn.
 */
export function chunkWithin(chunk: Chunk, x: number, z: number, farM: number): boolean {
  return Math.hypot(chunk.cx - x, chunk.cz - z) - chunk.radiusM < farM;
}

/**
 * Indices of the items whose distance along the route `ds[i]` lies from `behindM`
 * behind to `aheadM` ahead of `atD`, in their original order. On a closed route of
 * `loopM` metres the window wraps round the start.
 */
export function routeWindow(
  ds: readonly number[],
  atD: number,
  behindM: number,
  aheadM: number,
  loopM: number | null = null,
): number[] {
  const out: number[] = [];
  ds.forEach((d, i) => {
    let ahead = d - atD;
    if (loopM) {
      ahead = ((ahead % loopM) + loopM) % loopM;
      if (ahead > loopM - behindM) ahead -= loopM;
    }
    if (ahead >= -behindM && ahead <= aheadM) out.push(i);
  });
  return out;
}
