import { describe, expect, it } from 'vitest';
import { workboxOptions } from './workboxOptions';

describe('the service worker', () => {
  it('caches nothing at run time: no request to another site is stored by it', () => {
    for (const cloud of [false, true]) {
      const o = workboxOptions(cloud) as Record<string, unknown>;
      expect(o.runtimeCaching).toBeUndefined();
    }
  });

  it('precaches only the app’s own files, never Google’s or Cesium’s', () => {
    const text = JSON.stringify([workboxOptions(false), workboxOptions(true)]);
    expect(text).not.toMatch(/googleapis|cesium|https?:/i);
    expect(workboxOptions(false).globPatterns).toEqual([
      '**/*.{js,css,html,svg,png,jpg,woff2,glb}',
    ]);
    // The Draco decoder is only for the Google landscape: not downloaded by everyone.
    expect(workboxOptions(false).globIgnores).toContain('**/draco/**');
  });
});
