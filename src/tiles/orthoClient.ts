import type { OrthoBlock } from '../domain/geo/ortho';
import { loadOrthoBlock } from './ortho';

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
}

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
  job.resolve(bitmap);
}

function startWorker(): Worker | null {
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
      // Broken: stop using it. What it had in hand is made on the main thread.
      worker?.terminate();
      worker = null;
    };
  } catch {
    worker = null;
  }
  return worker;
}

async function onMainThread(
  block: OrthoBlock,
  stopped: () => boolean,
): Promise<ImageBitmap | null> {
  return (await loadOrthoBlock(block, stopped))?.transferToImageBitmap() ?? null;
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
  for (const id of [...jobs.keys()]) finish(id, null);
}

export function loadOrthoPicture(block: OrthoBlock): OrthoPictureRequest {
  let cancelled = false;
  const stopped = () => cancelled;
  const w = startWorker();
  if (!w) {
    return { picture: onMainThread(block, stopped), cancel: () => (cancelled = true) };
  }
  const id = nextId++;
  const picture = new Promise<ImageBitmap | null>((resolve) => {
    const timer = setTimeout(() => {
      // Too slow: this block on the main thread; a late picture from the worker is closed.
      jobs.delete(id);
      w.postMessage({ cancel: id });
      void onMainThread(block, stopped).then(resolve, () => resolve(null));
    }, WORKER_TIMEOUT_MS);
    jobs.set(id, { resolve, timer });
    w.postMessage({ id, block });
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
