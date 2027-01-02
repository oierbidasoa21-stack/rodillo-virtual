/// <reference lib="webworker" />
/**
 * Lays the orthophoto tiles of a block on one picture away from the main thread (T26, 2):
 * reading the tiles from the cache, decoding them and joining the border ones pixel by
 * pixel took up to 10 ms at a time on the main thread, in the middle of the ride. The
 * picture comes back as an ImageBitmap, transferred (no copy). A block can be cancelled
 * (left behind): its remaining tiles are skipped.
 */
import type { OrthoBlock } from '../domain/geo/ortho';
import { loadOrthoBlock, orthoBitmap } from './ortho';

type Request = { id: number; block: OrthoBlock; maxPx: number } | { cancel: number };

const cancelled = new Set<number>();

self.onmessage = async (e: MessageEvent<Request>) => {
  // Only the page that started this worker can talk to it; anything else is ignored.
  if (e.origin && e.origin !== self.location.origin) return;
  if ('cancel' in e.data) {
    cancelled.add(e.data.cancel);
    return;
  }
  const { id, block, maxPx } = e.data;
  let bitmap: ImageBitmap | null;
  try {
    const canvas = await loadOrthoBlock(block, () => cancelled.has(id));
    bitmap = canvas ? await orthoBitmap(canvas, maxPx) : null;
  } catch {
    bitmap = null;
  }
  if (cancelled.delete(id) && bitmap) {
    bitmap.close();
    bitmap = null;
  }
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(
    { id, bitmap },
    bitmap ? [bitmap] : [],
  );
};
