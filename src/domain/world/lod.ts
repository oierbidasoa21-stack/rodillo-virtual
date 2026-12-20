/**
 * Level of detail of the scattered props (T25): which ones are near enough to the rider
 * to draw in full. The rest are drawn as cheap impostors.
 */

/** Indices of the items within `radiusM` of (x, z), at most `max` of them, nearest first. */
export function nearIndices(
  items: readonly { x: number; z: number }[],
  x: number,
  z: number,
  radiusM: number,
  max = Infinity,
): number[] {
  const r2 = radiusM * radiusM;
  const near: { i: number; d2: number }[] = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it) continue;
    const dx = it.x - x;
    const dz = it.z - z;
    const d2 = dx * dx + dz * dz;
    if (d2 <= r2) near.push({ i, d2 });
  }
  if (near.length > max) near.sort((a, b) => a.d2 - b.d2).length = max;
  return near.map((n) => n.i).sort((a, b) => a - b);
}
