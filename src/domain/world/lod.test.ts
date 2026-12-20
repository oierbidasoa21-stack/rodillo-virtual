import { describe, expect, it } from 'vitest';
import { nearIndices } from './lod';

describe('nearIndices', () => {
  const items = [
    { x: 0, z: 0 },
    { x: 30, z: 40 }, // 50 m away
    { x: 300, z: 0 },
    { x: -10, z: 0 },
  ];

  it('keeps the items within the radius, in their own order', () => {
    expect(nearIndices(items, 0, 0, 50)).toEqual([0, 1, 3]);
    expect(nearIndices(items, 0, 0, 49.9)).toEqual([0, 3]);
  });

  it('keeps the nearest ones when there are more than allowed', () => {
    expect(nearIndices(items, 0, 0, 1000, 2)).toEqual([0, 3]);
  });
});
