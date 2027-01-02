import { describe, expect, it } from 'vitest';
import { WebGLLostError, describeError, errorDetail, isChunkLoadError } from './errorText';

describe('isChunkLoadError', () => {
  it('recognises how each browser words a failed dynamic import', () => {
    for (const message of [
      'Failed to fetch dynamically imported module: https://x/assets/RoutesView-abc.js',
      'error loading dynamically imported module',
      'Importing a module script failed.',
      'Unable to preload CSS for /assets/index.css',
    ]) {
      expect(isChunkLoadError(new TypeError(message))).toBe(true);
    }
  });

  it('leaves other errors alone', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkLoadError('boom')).toBe(false);
  });
});

describe('describeError', () => {
  it('says the graphics card lost the 3D, and lets it try again (T26, 5)', () => {
    const text = describeError(new WebGLLostError());
    expect(text.title).toMatch(/tarjeta gráfica/);
    expect(text.canRetry).toBe(true);
  });

  it('asks to reload when a part of the app failed to download', () => {
    const text = describeError(new TypeError('Failed to fetch dynamically imported module: x'));
    expect(text.canRetry).toBe(false);
    expect(text.detail).toMatch(/Recarga/);
  });

  it('says there is no connection when offline', () => {
    const text = describeError(new TypeError('Importing a module script failed.'), true);
    expect(text.detail).toMatch(/No hay conexión/);
  });

  it('offers to try again for any other error', () => {
    const text = describeError(new Error('x is undefined'));
    expect(text.canRetry).toBe(true);
    expect(text.detail).toMatch(/datos guardados no se han tocado/);
  });
});

describe('errorDetail', () => {
  it('keeps the name and message', () => {
    expect(errorDetail(new TypeError('bad'))).toBe('TypeError: bad');
    expect(errorDetail(42)).toBe('42');
  });
});
