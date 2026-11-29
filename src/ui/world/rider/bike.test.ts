import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BIKE, WHEEL_RADIUS_M } from '../../../domain/world/rider';
import { bikeGeometries, buildBike } from './bike';

const vertices = (seg: number) =>
  bikeGeometries(buildBike(seg)).reduce((n, g) => n + g.getAttribute('position').count, 0);

describe('bike geometry', () => {
  it('has tyres whose outer edge is the wheel radius, so they touch the road at the hub height', () => {
    const bike = buildBike(10);
    for (const wheel of [bike.frontWheel, bike.rearWheel]) {
      const box = wheel.rubber.boundingBox ?? new Box3();
      expect(box.max.y).toBeCloseTo(WHEEL_RADIUS_M, 3);
      expect(box.min.y).toBeCloseTo(-WHEEL_RADIUS_M, 3);
      // 32 mm tyre section (a little less across the flats of a low-poly tube).
      expect(box.max.x - box.min.x).toBeLessThanOrEqual(BIKE.tyreM + 1e-9);
      expect(box.max.x - box.min.x).toBeGreaterThan(BIKE.tyreM * 0.9);
    }
  });

  it('fits a road bike: about 1.7 m long, 1.1 m high and half a metre wide at the bar', () => {
    const bike = buildBike(10);
    const box = new Box3();
    for (const g of [bike.paint, bike.black, bike.metal]) box.union(g.boundingBox ?? new Box3());
    expect(box.max.z - box.min.z).toBeLessThan(1.8);
    expect(box.max.y).toBeLessThan(1.1);
    expect(box.min.y).toBeGreaterThan(0);
    expect(box.max.x - box.min.x).toBeLessThan(0.5);
  });

  it('has only finite positions', () => {
    for (const g of bikeGeometries(buildBike(6))) {
      const pos = g.getAttribute('position').array;
      for (let i = 0; i < pos.length; i++) expect(Number.isFinite(pos[i])).toBe(true);
    }
  });

  it('draws fewer vertices at low quality than at high', () => {
    expect(vertices(6)).toBeLessThan(vertices(10));
    expect(vertices(10)).toBeLessThan(vertices(16));
  });
});
