import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrthoBlock } from '../domain/geo/ortho';

// The main-thread fallback: a fake block picture.
const mainThread = vi.fn(async () => ({ transferToImageBitmap: () => 'main-picture' }));
vi.mock('./ortho', () => ({
  loadOrthoBlock: (...a: unknown[]) => mainThread(...(a as [])),
  orthoBitmap: (c: { transferToImageBitmap: () => unknown }) => c.transferToImageBitmap(),
}));

/** A worker that answers only when told to. */
class FakeWorker {
  static last: FakeWorker | null = null;
  posted: unknown[] = [];
  terminated = false;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() {
    FakeWorker.last = this;
  }
  postMessage(m: unknown) {
    this.posted.push(m);
  }
  terminate() {
    this.terminated = true;
  }
  reply(id: number, bitmap: unknown) {
    this.onmessage?.({ data: { id, bitmap } });
  }
}

const block = { tiles: [] } as unknown as OrthoBlock;

describe('orthophoto pictures made in a worker (T26, 2)', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    mainThread.mockClear();
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('OffscreenCanvas', class {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('uses the worker when it answers in time', async () => {
    const c = await import('./orthoClient');
    c.retainOrthoWorker();
    const r = c.loadOrthoPicture(block);
    const w = FakeWorker.last!;
    const sent = w.posted[0] as { id: number };
    w.reply(sent.id, 'worker-picture');
    expect(await r.picture).toBe('worker-picture');
    expect(mainThread).not.toHaveBeenCalled();
    c.releaseOrthoWorker();
  });

  it('makes the block on the main thread when the worker is too slow, and closes a late answer', async () => {
    const c = await import('./orthoClient');
    c.retainOrthoWorker();
    const r = c.loadOrthoPicture(block);
    const w = FakeWorker.last!;
    const sent = w.posted[0] as { id: number };
    await vi.advanceTimersByTimeAsync(c.WORKER_TIMEOUT_MS + 1);
    expect(await r.picture).toBe('main-picture');
    expect(w.posted).toContainEqual({ cancel: sent.id });
    const late = { close: vi.fn() };
    w.reply(sent.id, late);
    expect(late.close).toHaveBeenCalled();
    c.releaseOrthoWorker();
  });

  it('gives back nothing for a block left behind, and ends the worker with the view', async () => {
    const c = await import('./orthoClient');
    c.retainOrthoWorker();
    const r = c.loadOrthoPicture(block);
    r.cancel();
    expect(await r.picture).toBeNull();
    const pending = c.loadOrthoPicture(block);
    c.releaseOrthoWorker();
    expect(FakeWorker.last!.terminated).toBe(true);
    expect(await pending.picture).toBeNull();
  });

  it('makes every block in hand on the main thread at once when the worker breaks', async () => {
    const c = await import('./orthoClient');
    c.retainOrthoWorker();
    const a = c.loadOrthoPicture(block);
    const b = c.loadOrthoPicture(block);
    FakeWorker.last!.onerror?.();
    expect(await a.picture).toBe('main-picture');
    expect(await b.picture).toBe('main-picture');
    // And the next ones too, without waiting for a timeout.
    expect(await c.loadOrthoPicture(block).picture).toBe('main-picture');
    c.releaseOrthoWorker();
  });

  it('leaves the worker after two blocks in a row too slow', async () => {
    const c = await import('./orthoClient');
    c.retainOrthoWorker();
    const first = FakeWorker.last;
    const a = c.loadOrthoPicture(block);
    await vi.advanceTimersByTimeAsync(c.WORKER_TIMEOUT_MS + 1);
    const b = c.loadOrthoPicture(block);
    await vi.advanceTimersByTimeAsync(c.WORKER_TIMEOUT_MS + 1);
    expect(await a.picture).toBe('main-picture');
    expect(await b.picture).toBe('main-picture');
    expect(first!.terminated).toBe(true);
    mainThread.mockClear();
    // The next block goes straight to the main thread.
    expect(await c.loadOrthoPicture(block).picture).toBe('main-picture');
    expect(mainThread).toHaveBeenCalledTimes(1);
    c.releaseOrthoWorker();
  });

  it('works on the main thread without workers', async () => {
    vi.stubGlobal('Worker', undefined);
    const c = await import('./orthoClient');
    expect(await c.loadOrthoPicture(block).picture).toBe('main-picture');
  });
});
