import { describe, expect, it } from 'vitest';
import {
  GRAPHICS_QUALITIES,
  QUALITY_PRESETS,
  isGraphicsQuality,
  livePreset,
  thin,
} from './quality';

describe('graphics quality presets', () => {
  it('draw more from low to high', () => {
    const { verylow, low, medium, high } = QUALITY_PRESETS;
    for (const key of [
      'propDensity',
      'crowdDensity',
      'farM',
      'maxDpr',
      'shadowMapPx',
      'realTerrainVertices',
      'realFarM',
      'imageryMaxPx',
      'maxBuildings',
      'maxTrees',
      'riderSegments',
      'orthoNearM',
      'orthoMidM',
      'fineGroundM',
      'fineGroundCells',
      'facadeTexturePx',
    ] as const) {
      // «Muy baja» draws no more than «Baja» (façades are already off there).
      expect(verylow[key]).toBeLessThanOrEqual(low[key]);
      expect(low[key]).toBeLessThan(medium[key]);
      expect(medium[key]).toBeLessThan(high[key]);
    }
    expect(verylow.maxDpr).toBeLessThan(low.maxDpr);
    // T26, 4: smaller orthophoto textures on the light levels, the photo's own on the others.
    expect([verylow, low, medium, high].map((p) => p.orthoBlockPx)).toEqual([256, 512, 1024, 1024]);
    expect(verylow.shadows).toBe(false);
    expect(low.shadows).toBe(false);
    expect(high.shadows).toBe(true);
    expect([low.riderModel, medium.riderModel, high.riderModel]).toEqual(['low', 'medium', 'high']);
  });

  it('keep the haze inside the far plane, so the world never ends in a hard edge', () => {
    for (const q of GRAPHICS_QUALITIES) {
      expect(QUALITY_PRESETS[q].fogEndM).toBeLessThan(QUALITY_PRESETS[q].farM);
      expect(QUALITY_PRESETS[q].realFogEndM).toBeLessThan(QUALITY_PRESETS[q].realFarM);
    }
  });

  it('high is what the 3D view drew before', () => {
    expect(QUALITY_PRESETS.high).toMatchObject({ propDensity: 1, crowdDensity: 1, farM: 8000 });
  });

  it('recognises only the three levels', () => {
    expect(isGraphicsQuality('medium')).toBe(true);
    expect(isGraphicsQuality('ultra')).toBe(false);
    expect(isGraphicsQuality(undefined)).toBe(false);
  });
});

describe('thin', () => {
  const items = Array.from({ length: 1000 }, (_, i) => i);

  it('keeps about the asked share', () => {
    expect(thin(items, 0.35).length).toBeGreaterThan(330);
    expect(thin(items, 0.35).length).toBeLessThan(370);
    expect(thin(items, 1)).toEqual(items);
    expect(thin(items, 0)).toEqual([]);
  });

  it('is deterministic and spread over the whole list', () => {
    const a = thin(items, 0.3);
    expect(a).toEqual(thin(items, 0.3));
    // Every tenth of the list keeps roughly its share (props along the whole road).
    for (let k = 0; k < 10; k++) {
      const n = a.filter((i) => i >= k * 100 && i < (k + 1) * 100).length;
      expect(n).toBeGreaterThan(20);
      expect(n).toBeLessThan(40);
    }
  });

  it('keeps what a lower level keeps (raising the level only adds props)', () => {
    const low = new Set(thin(items, 0.35));
    const medium = new Set(thin(items, 0.65));
    for (const i of low) expect(medium.has(i)).toBe(true);
  });
});

describe('livePreset', () => {
  it('is the chosen preset when the level is the chosen one', () => {
    for (const q of GRAPHICS_QUALITIES) expect(livePreset(q, q)).toEqual(QUALITY_PRESETS[q]);
  });

  it('takes from the running level only what changes without rebuilding', () => {
    const p = livePreset('high', 'low');
    const { high, low } = QUALITY_PRESETS;
    // Drawn: from «Baja».
    expect(p.shadows).toBe(false);
    expect(p.realFarM).toBe(low.realFarM);
    expect(p.fineGroundM).toBe(low.fineGroundM);
    expect(p.orthoNearM).toBe(low.orthoNearM);
    expect(p.crowdDensity).toBe(low.crowdDensity);
    // Built: still «Alta», so nothing is rebuilt.
    expect(p.realTerrainVertices).toBe(high.realTerrainVertices);
    expect(p.imageryMaxPx).toBe(high.imageryMaxPx);
    expect(p.fineGroundCells).toBe(high.fineGroundCells);
    expect(p.maxBuildings).toBe(high.maxBuildings);
    expect(p.shadowMapPx).toBe(high.shadowMapPx);
    expect(p.antialias).toBe(high.antialias);
  });

  it('never turns shadows on above what the canvas was made with', () => {
    expect(livePreset('low', 'high').shadows).toBe(false);
  });
});
