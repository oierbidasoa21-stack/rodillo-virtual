import { type OrthoBlock, ORTHO, composeBorder } from '../domain/geo/ortho';
import { TILE_SIZE } from '../domain/geo/mercator';
import { cachedTile } from './cache';

/**
 * One block of level 3 orthophoto (phase 12) from the tile cache, as one picture of
 * `ORTHO.blockTiles` × `ORTHO.blockTiles` tiles. A tile asked to both countries'
 * services is joined pixel by pixel (`composeBorder`). Tiles not in the cache stay
 * transparent, so the level 1 photo under them shows through: nothing is made up.
 * The picture has a transparent border of `ORTHO_PAD_PX`: the mesh under a block takes
 * whole terrain cells, a little past the block, and that border hides the overhang.
 * Null when the block has no tile in the cache at all.
 */
/** Transparent border around a block's picture, in pixels. */
export const ORTHO_PAD_PX = 1;

/**
 * `stopped` is asked before each tile: when it says yes (the block was left behind), the
 * rest of the work is skipped and null comes back.
 */
export async function loadOrthoBlock(
  block: OrthoBlock,
  stopped: () => boolean = () => false,
): Promise<OffscreenCanvas | null> {
  if (typeof caches === 'undefined') return null;
  const side = ORTHO.blockTiles * TILE_SIZE + 2 * ORTHO_PAD_PX;
  const canvas = new OffscreenCanvas(side, side);
  // A canvas in memory, not on the graphics card (T26, 2): the border tiles are read back
  // and written pixel by pixel, which on a GPU canvas means slow round trips.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  let drawn = 0;
  await Promise.all(
    block.tiles.map(async (t) => {
      const ox = (t.tile.x - block.bx * ORTHO.blockTiles) * TILE_SIZE + ORTHO_PAD_PX;
      const oy = (t.tile.y - block.by * ORTHO.blockTiles) * TILE_SIZE + ORTHO_PAD_PX;
      try {
        const bitmaps = await Promise.all(
          t.sources.map(async (layer) => {
            const blob = await cachedTile({ layer, tile: t.tile });
            return blob ? createImageBitmap(blob) : null;
          }),
        );
        if (stopped()) {
          for (const b of bitmaps) b?.close();
          return;
        }
        const composeStart = performance.now();
        const [first, second] = bitmaps;
        if (t.sources.length === 2 && first && second) {
          // Sources come Spain first, France second (see level3Sources).
          const spain = pixels(first);
          const france = pixels(second);
          if (spain && france) {
            const joined = composeBorder(france, spain, TILE_SIZE, TILE_SIZE);
            ctx.putImageData(new ImageData(joined, TILE_SIZE, TILE_SIZE), ox, oy);
            drawn++;
          }
        } else {
          const one = first ?? second;
          if (one) {
            ctx.drawImage(one, ox, oy, TILE_SIZE, TILE_SIZE);
            drawn++;
          }
        }
        for (const b of bitmaps) b?.close();
        // T24: how long laying one tile on the block takes (a border tile joins two photos).
        performance.measure('rv:ortho-tile', { start: composeStart, end: performance.now() });
      } catch {
        // A broken tile stays transparent.
      }
    }),
  );
  return drawn && !stopped() ? canvas : null;
}

/**
 * The block's picture as a bitmap (transferred, no copy) of at most `maxPx` a side (T26,
 * 4): the light quality levels keep smaller textures. The transparent border scales with
 * it, so the mesh reads the same share of the picture.
 */
export async function orthoBitmap(canvas: OffscreenCanvas, maxPx: number): Promise<ImageBitmap> {
  const side = canvas.width;
  const inner = side - 2 * ORTHO_PAD_PX;
  if (maxPx >= inner) return canvas.transferToImageBitmap();
  const out = Math.max(8, Math.round((maxPx * side) / inner));
  return createImageBitmap(canvas, {
    resizeWidth: out,
    resizeHeight: out,
    resizeQuality: 'medium',
  });
}

/** RGBA pixels of a tile image. */
function pixels(bitmap: ImageBitmap): Uint8ClampedArray | null {
  const c = new OffscreenCanvas(TILE_SIZE, TILE_SIZE);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, TILE_SIZE, TILE_SIZE);
  return ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
}
