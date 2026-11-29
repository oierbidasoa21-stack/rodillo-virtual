import { describe, expect, it } from 'vitest';
import { RPE_VALUES, isRpe, rpeLabel } from './rpe';

describe('perceived effort (RPE)', () => {
  it('accepts only whole numbers from 1 to 10', () => {
    expect(RPE_VALUES.every(isRpe)).toBe(true);
    for (const bad of [0, 11, 7.5, '7', null, undefined, NaN]) expect(isRpe(bad)).toBe(false);
  });

  it('names each value', () => {
    expect(rpeLabel(1)).toBe('Muy suave');
    expect(rpeLabel(5)).toBe('Duro');
    expect(rpeLabel(7)).toBe('Muy duro');
    expect(rpeLabel(10)).toBe('Máximo');
  });
});
