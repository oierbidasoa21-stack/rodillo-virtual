import { describe, expect, it } from 'vitest';
import {
  GEAR_MAX_STEP_W_PER_S,
  GEAR_MIN_CADENCE_RPM,
  GEAR_MIN_W,
  buildGears,
  gearSpeedMs,
  gearTargetPowerW,
  rampTargetW,
  shiftGear,
  startGear,
} from './gears';

describe('virtual gears', () => {
  const gears = buildGears();

  it('go from easiest to hardest, without near-duplicates', () => {
    expect(gears[0]).toEqual({ chainring: 34, cog: 34, ratio: 1 });
    expect(gears.at(-1)).toMatchObject({ chainring: 50, cog: 11 });
    for (let i = 1; i < gears.length; i++) {
      expect(gears[i]!.ratio).toBeGreaterThanOrEqual(gears[i - 1]!.ratio * 1.03);
    }
    // 24 combinations, fewer gears once the overlaps go.
    expect(gears.length).toBeGreaterThan(14);
    expect(gears.length).toBeLessThan(24);
  });

  it('start near 50×19 and never shift past the ends', () => {
    expect(gears[startGear(gears)]!.ratio).toBeCloseTo(50 / 19, 1);
    expect(shiftGear(0, -1, gears.length)).toBe(0);
    expect(shiftGear(gears.length - 1, 1, gears.length)).toBe(gears.length - 1);
    expect(shiftGear(5, 1, gears.length)).toBe(6);
    expect(shiftGear(3, 0, 0)).toBe(0);
  });

  it('give the speed of cadence × ratio × wheel, worked by hand', () => {
    // 90 rpm, 50×17, 2155 mm: 1.5 rev/s × 2.941 × 2.155 m = 9.507 m/s (34.2 km/h).
    expect(gearSpeedMs(90, 50 / 17, 2155)).toBeCloseTo(9.5074, 3);
    expect(gearSpeedMs(0, 50 / 17, 2155)).toBe(0);
  });

  it('ask for the power that speed costs, worked by hand', () => {
    const base = { wheelCircumferenceMm: 2155, massKg: 80 };
    // Flat, 9.507 m/s: (½·1.225·0.32·v³ + 0.005·80·9.81·v) / 0.975 = 211.0 W.
    expect(gearTargetPowerW({ ...base, cadenceRpm: 90, ratio: 50 / 17, gradePct: 0 })).toBe(211);
    // 6 %, 34×24 at 90 rpm: 4.579 m/s → 258.5 W.
    expect(gearTargetPowerW({ ...base, cadenceRpm: 90, ratio: 34 / 24, gradePct: 6 })).toBe(258);
  });

  it('make a harder gear cost more at the same cadence', () => {
    const at = (i: number) =>
      gearTargetPowerW({
        cadenceRpm: 85,
        ratio: gears[i]!.ratio,
        wheelCircumferenceMm: 2155,
        gradePct: 2,
        massKg: 80,
      })!;
    for (let i = 1; i < gears.length; i++) expect(at(i)).toBeGreaterThan(at(i - 1));
  });

  it('keep a little resistance downhill, stay in the trainer range, and ask nothing at 0 rpm', () => {
    const base = { wheelCircumferenceMm: 2155, massKg: 80, ratio: 50 / 17 };
    expect(gearTargetPowerW({ ...base, cadenceRpm: 90, gradePct: -8 })).toBe(GEAR_MIN_W);
    expect(
      gearTargetPowerW({ ...base, cadenceRpm: 110, gradePct: 12, range: { minW: 0, maxW: 600 } }),
    ).toBe(600);
    expect(gearTargetPowerW({ ...base, cadenceRpm: 0, gradePct: 0 })).toBeNull();
    expect(gearTargetPowerW({ ...base, cadenceRpm: null, gradePct: 0 })).toBeNull();
  });

  it('stay at the minimum while starting off or at a very low cadence', () => {
    const base = { wheelCircumferenceMm: 2155, massKg: 80, ratio: 50 / 11, gradePct: 8 };
    expect(gearTargetPowerW({ ...base, cadenceRpm: GEAR_MIN_CADENCE_RPM - 1 })).toBe(GEAR_MIN_W);
    expect(gearTargetPowerW({ ...base, cadenceRpm: 5, range: { minW: 40, maxW: 1500 } })).toBe(40);
    expect(gearTargetPowerW({ ...base, cadenceRpm: GEAR_MIN_CADENCE_RPM })).toBeGreaterThan(
      GEAR_MIN_W,
    );
  });

  it('ramp the target instead of jumping', () => {
    expect(rampTargetW(null, 300, 1)).toBe(300);
    expect(rampTargetW(150, 300, 1)).toBe(150 + GEAR_MAX_STEP_W_PER_S);
    expect(rampTargetW(300, 150, 0.5)).toBe(300 - GEAR_MAX_STEP_W_PER_S / 2);
    expect(rampTargetW(200, 210, 1)).toBe(210);
    expect(rampTargetW(200, 400, 0)).toBe(200);
  });
});
