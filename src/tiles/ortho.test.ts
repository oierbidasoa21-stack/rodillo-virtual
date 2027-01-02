import { afterEach, describe, expect, it, vi } from 'vitest';
import { ORTHO } from '../domain/geo/ortho';
import { TILE_SIZE } from '../domain/geo/mercator';
import { ORTHO_PAD_PX, orthoBitmap } from './ortho';

const side = ORTHO.blockTiles * TILE_SIZE + 2 * ORTHO_PAD_PX;
const canvas = (): OffscreenCanvas =>
  ({
    width: side,
    height: side,
    transferToImageBitmap: () => 'whole',
  }) as unknown as OffscreenCanvas;

describe('orthophoto block picture size (T26, 4)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('hands the whole picture over when the level takes it', async () => {
    const make = vi.fn();
    vi.stubGlobal('createImageBitmap', make);
    expect(await orthoBitmap(canvas(), 1024)).toBe('whole');
    expect(await orthoBitmap(canvas(), Infinity)).toBe('whole');
    expect(make).not.toHaveBeenCalled();
  });

  it('scales it down, border included, for the light levels', async () => {
    const make = vi.fn(async () => 'small');
    vi.stubGlobal('createImageBitmap', make);
    expect(await orthoBitmap(canvas(), 256)).toBe('small');
    const inner = side - 2 * ORTHO_PAD_PX;
    const out = Math.round((256 * side) / inner);
    expect(make).toHaveBeenCalledWith(expect.anything(), {
      resizeWidth: out,
      resizeHeight: out,
      resizeQuality: 'medium',
    });
  });
});
