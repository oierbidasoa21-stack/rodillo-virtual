import { describe, expect, it } from 'vitest';
import { chunkWithin, gridChunks, routeWindow } from './chunks';

describe('gridChunks', () => {
  it('groups points by cell with a circle that holds them', () => {
    const points = [
      { x: 10, z: 10 },
      { x: 30, z: 10 },
      { x: 260, z: 5 },
      { x: 20, z: 40 },
    ];
    const chunks = gridChunks(points, 250);
    expect(chunks).toHaveLength(2);
    const [a, b] = chunks;
    expect(a!.indices).toEqual([0, 1, 3]);
    // Centre (20, 20); the farthest point, (20, 40), is 20 m away.
    expect(a!.cx).toBeCloseTo(20, 9);
    expect(a!.cz).toBeCloseTo(20, 9);
    expect(a!.radiusM).toBeCloseTo(20, 9);
    expect(b).toEqual({ indices: [2], cx: 260, cz: 5, radiusM: 0 });
  });

  it('puts negative coordinates in their own cells', () => {
    const chunks = gridChunks(
      [
        { x: -1, z: 0 },
        { x: 1, z: 0 },
      ],
      250,
    );
    expect(chunks.map((c) => c.indices)).toEqual([[0], [1]]);
  });

  it('returns nothing for no points', () => {
    expect(gridChunks([], 100)).toEqual([]);
  });
});

describe('chunkWithin', () => {
  const chunk = { indices: [0], cx: 1000, cz: 0, radiusM: 100 };
  it('counts the radius: the near edge is 900 m away', () => {
    expect(chunkWithin(chunk, 0, 0, 901)).toBe(true);
    expect(chunkWithin(chunk, 0, 0, 899)).toBe(false);
  });
});

describe('routeWindow', () => {
  const ds = [0, 50, 100, 400, 900, 1950];
  it('keeps what lies from behind to ahead of the rider', () => {
    expect(routeWindow(ds, 100, 60, 800)).toEqual([1, 2, 3, 4]);
  });

  it('wraps round the start on a closed route', () => {
    // A 2000 m loop, rider at 20 m: 1950 is 70 m behind, past the 60 m behind it keeps.
    expect(routeWindow(ds, 20, 60, 100, 2000)).toEqual([0, 1, 2]);
    expect(routeWindow(ds, 20, 80, 100, 2000)).toEqual([0, 1, 2, 5]);
    // Rider at 1900 m: 0, 50 and 100 are 100–200 m ahead.
    expect(routeWindow(ds, 1900, 60, 200, 2000)).toEqual([0, 1, 2, 5]);
  });
});
