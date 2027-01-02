import { describe, expect, it } from 'vitest';
import { countFor, isGoogleRootRequest, monthKey, quotaLevel } from './googleQuota';

describe('quotaLevel', () => {
  it('warns at 80 % and stops at 95 % of 1,000', () => {
    expect(quotaLevel(0)).toBe('ok');
    expect(quotaLevel(799)).toBe('ok');
    expect(quotaLevel(800)).toBe('warn');
    expect(quotaLevel(949)).toBe('warn');
    expect(quotaLevel(950)).toBe('stop');
    expect(quotaLevel(2000)).toBe('stop');
  });
});

describe('monthKey and countFor', () => {
  it('starts again each month (UTC)', () => {
    expect(monthKey(new Date('2027-01-31T23:59:00Z'))).toBe('2027-01');
    expect(countFor({ month: '2027-01', count: 12 }, '2027-01')).toBe(12);
    expect(countFor({ month: '2026-12', count: 900 }, '2027-01')).toBe(0);
    expect(countFor(null, '2027-01')).toBe(0);
  });
});

describe('isGoogleRootRequest', () => {
  it('counts the root tileset, whatever its query', () => {
    expect(isGoogleRootRequest('https://tile.googleapis.com/v1/3dtiles/root.json?key=k')).toBe(
      true,
    );
    expect(
      isGoogleRootRequest(
        'https://tile.googleapis.com/v1/3dtiles/datasets/x/files/y.glb?session=s',
      ),
    ).toBe(false);
    expect(isGoogleRootRequest('https://api.cesium.com/v1/assets/2275207/endpoint')).toBe(false);
    expect(isGoogleRootRequest('not a url')).toBe(false);
  });
});
