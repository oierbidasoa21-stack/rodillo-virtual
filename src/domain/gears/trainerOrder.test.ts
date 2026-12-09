import { describe, expect, it } from 'vitest';
import { GEAR_MAX_STEP_W_PER_S } from './gears';
import { planTrainerOrder, samePlan } from './trainerOrder';

const base = {
  ergTargetW: null,
  gradePct: null,
  virtualGears: false,
  gearRatio: 50 / 17,
  cadenceRpm: 90,
  massKg: 80,
  wheelCircumferenceMm: 2155,
  range: { minW: 0, maxW: 1500 },
  prevGearW: null,
  dtSec: 1,
};

describe('what the app asks the trainer', () => {
  it('follows an ERG block, inside the trainer range', () => {
    expect(
      planTrainerOrder({ ...base, ergTargetW: 230.4, virtualGears: true, gradePct: 5 }),
    ).toEqual({
      kind: 'erg',
      powerW: 230,
    });
    expect(planTrainerOrder({ ...base, ergTargetW: 2000 })).toEqual({ kind: 'erg', powerW: 1500 });
  });

  it('sends the grade on a route without virtual gears', () => {
    expect(planTrainerOrder({ ...base, gradePct: 4.27 })).toEqual({
      kind: 'simulation',
      gradePct: 4.3,
    });
  });

  it('turns the gear into power with virtual gears (90 rpm, 50×17, flat: 211 W)', () => {
    expect(planTrainerOrder({ ...base, virtualGears: true, gradePct: 0 })).toEqual({
      kind: 'erg',
      powerW: 211,
    });
    // Off a route the road is flat.
    expect(planTrainerOrder({ ...base, virtualGears: true })).toEqual({ kind: 'erg', powerW: 211 });
  });

  it('ramps a gear change instead of jumping', () => {
    const up = planTrainerOrder({ ...base, virtualGears: true, gradePct: 6, prevGearW: 211 });
    expect(up).toEqual({ kind: 'erg', powerW: 211 + GEAR_MAX_STEP_W_PER_S });
  });

  it('lets the trainer go when the rider stops pedalling', () => {
    expect(
      planTrainerOrder({ ...base, virtualGears: true, cadenceRpm: 0, prevGearW: 180 }),
    ).toEqual({
      kind: 'free',
    });
    expect(planTrainerOrder({ ...base, virtualGears: true, cadenceRpm: null })).toEqual({
      kind: 'free',
    });
  });

  it('is free in a heart rate session without gears', () => {
    expect(planTrainerOrder(base)).toEqual({ kind: 'free' });
  });

  it('only resends what changed', () => {
    expect(samePlan(null, { kind: 'free' })).toBe(false);
    expect(samePlan({ kind: 'erg', powerW: 200 }, { kind: 'erg', powerW: 200 })).toBe(true);
    expect(samePlan({ kind: 'erg', powerW: 200 }, { kind: 'erg', powerW: 201 })).toBe(false);
    expect(
      samePlan({ kind: 'simulation', gradePct: 3.1 }, { kind: 'simulation', gradePct: 3.1 }),
    ).toBe(true);
    expect(samePlan({ kind: 'simulation', gradePct: 3.1 }, { kind: 'erg', powerW: 3 })).toBe(false);
  });
});
