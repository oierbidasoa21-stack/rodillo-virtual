import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PROFILES, TORSO_DEPTH, TORSO_WIDTH, bodyGeometries, buildBody } from './body';

describe('rider body geometry', () => {
  it('spans each limb over one unit along y, so it stretches between two joints', () => {
    const body = buildBody(10);
    for (const g of [body.torso, body.thigh, body.shin, body.upperArm, body.forearm]) {
      g.computeBoundingBox();
      const box = g.boundingBox ?? new Box3();
      expect(box.min.y).toBeCloseTo(-0.5, 6);
      expect(box.max.y).toBeCloseTo(0.5, 6);
    }
  });

  it('makes the calf fuller than the ankle and the thigh fuller than the knee', () => {
    const r = (p: readonly (readonly [number, number])[]) => p.map(([, radius]) => radius);
    expect(Math.max(...r(PROFILES.shin))).toBeGreaterThan(PROFILES.shin.at(-1)?.[1] ?? 1);
    expect(PROFILES.thigh[0][1]).toBeGreaterThan(PROFILES.thigh.at(-1)?.[1] ?? 1);
  });

  it('gives the torso a chest wider than deep', () => {
    const body = buildBody(10);
    body.torso.computeBoundingBox();
    const box = body.torso.boundingBox ?? new Box3();
    const chest = Math.max(...PROFILES.torso.map(([, radius]) => radius));
    expect(box.max.x).toBeCloseTo(chest * TORSO_WIDTH, 2);
    expect(box.max.z).toBeCloseTo(chest * TORSO_DEPTH, 2);
    expect(box.max.x).toBeGreaterThan(box.max.z);
  });

  it('has only finite positions and fewer vertices at lower detail', () => {
    const count = (seg: number) =>
      bodyGeometries(buildBody(seg)).reduce((n, g) => {
        const pos = g.getAttribute('position').array;
        for (let i = 0; i < pos.length; i++) expect(Number.isFinite(pos[i])).toBe(true);
        return n + g.getAttribute('position').count;
      }, 0);
    expect(count(6)).toBeLessThan(count(16));
  });
});
