import type { OrthoBlock } from '../domain/geo/ortho';
import { loadOrthoBlock, orthoBitmap } from './ortho';

/**
 * The picture of an orthophoto block (T26, 2), made in a worker so the ride does not stall
 * while the landscape streams in.
 * - Without workers or OffscreenCanvas, or if the worker breaks, it is made on the main
 *   thread as before. If the worker is too slow with a block (a very busy computer), that
 *   block is made on the main thread too: the photo never stays with a hole.
 * - A block left behind can be cancelled: it comes back as null, and its picture, if it
 *   still arrives, is closed.
 * - The 3D view holds the worker while it is open (`retainOrthoWorker`) and it ends with
 *   the last one.
 */
export const WORKER_TIMEOUT_MS = 4000;

interface Job {
  resolve: (bitmap: ImageBitmap | null) => void;
  timer: ReturnType<typeof setTimeout>;
  /** Makes the block on the main thread instead (worker broken or too slow). */
  fallback: () => void;
}

/** Two blocks in a row too slow in the worker: it is left for this ride (see below). */
export const TIMEOUTS_TO_GIVE_UP = 2;
let timeoutsInARow = 0;
let givenUp = false;

let worker: Worker | null | undefined;
let users = 0;
let nextId = 1;
const jobs = new Map<number, Job>();

export interface OrthoPictureRequest {
  picture: Promise<ImageBitmap | null>;
  /** The block is no longer wanted. */
  cancel: () => void;
}

function finish(id: number, bitmap: ImageBitmap | null): void {
  const job = jobs.get(id);
  if (!job) {
    bitmap?.close();
    return;
  }
  jobs.delete(id);
  clearTimeout(job.timer);
  timeoutsInARow = 0;
  job.resolve(bitmap);
}

/** Every block the worker had in hand, made on the main thread now. */
function fallBackAll(): void {
  const pending = [...jobs.values()];
  jobs.clear();
  for (const job of pending) {
    clearTimeout(job.timer);
    job.fallback();
  }
}

function startWorker(): Worker | null {
  if (givenUp) return null;
  if (worker !== undefined) return worker;
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') {
    worker = null;
    return worker;
  }
  try {
    worker = new Worker(new URL('./orthoWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; bitmap: ImageBitmap | null }>) =>
      finish(e.data.id, e.data.bitmap);
    worker.onerror = () => {
      // Broken: stop using it. What it had in hand is made on the main thread, now.
      worker?.terminate();
      worker = null;
      fallBackAll();
    };
  } catch {
    worker = null;
  }
  return worker;
}

async function onMainThread(
  block: OrthoBlock,
  maxPx: number,
  stopped: () => boolean,
): Promise<ImageBitmap | null> {
  const canvas = await loadOrthoBlock(block, stopped);
  return canvas ? orthoBitmap(canvas, maxPx) : null;
}

/** The 3D view with orthophoto is open: keep the worker. */
export function retainOrthoWorker(): void {
  users++;
}

/** The view closed: the worker ends with the last one, and pending blocks come back empty. */
export function releaseOrthoWorker(): void {
  users = Math.max(0, users - 1);
  if (users > 0) return;
  worker?.terminate();
  worker = undefined;
  givenUp = false;
  timeoutsInARow = 0;
  for (const id of [...jobs.keys()]) finish(id, null);
}

export function loadOrthoPicture(block: OrthoBlock, maxPx = Infinity): OrthoPictureRequest {
  let cancelled = false;
  const stopped = () => cancelled;
  const w = startWorker();
  if (!w) {
    return { picture: onMainThread(block, maxPx, stopped), cancel: () => (cancelled = true) };
  }
  const id = nextId++;
  const picture = new Promise<ImageBitmap | null>((resolve) => {
    const fallback = () =>
      void onMainThread(block, maxPx, stopped).then(resolve, () => resolve(null));
    const timer = setTimeout(() => {
      // Too slow: this block on the main thread; a late picture from the worker is closed.
      jobs.delete(id);
      w.postMessage({ cancel: id });
      fallback();
      // Twice in a row: the computer is too busy for the worker; leave it for this ride,
      // or every new block would wait the whole time first.
      timeoutsInARow++;
      if (timeoutsInARow >= TIMEOUTS_TO_GIVE_UP) {
        givenUp = true;
        worker?.terminate();
        worker = undefined;
        fallBackAll();
      }
    }, WORKER_TIMEOUT_MS);
    jobs.set(id, { resolve, timer, fallback });
    w.postMessage({ id, block, maxPx });
  });
  return {
    picture,
    cancel: () => {
      cancelled = true;
      if (jobs.has(id)) {
        worker?.postMessage({ cancel: id });
        finish(id, null);
      }
    },
  };
}
