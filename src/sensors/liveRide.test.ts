import { describe, expect, it } from 'vitest';
import { TRAINER_CURVES } from '../domain/trainer/curves';
import { liveRide } from './liveRide';

const curve = TRAINER_CURVES[0]!;
const now = 10_000;
const csc = { atMs: now - 500, speedKmh: 30, cadenceRpm: 85 };
const trainer = { atMs: now - 500, powerW: 230, cadenceRpm: 92, speedKmh: 33 };

describe('live ride numbers', () => {
  it('use the smart trainer first, measured', () => {
    const r = liveRide(
      { csc: { last: csc, source: 'ble' }, trainer: { last: trainer, source: 'ble' } },
      curve,
      now,
    );
    expect(r).toEqual({
      watts: 230,
      wattsMeasured: true,
      cadenceRpm: 92,
      speedKmh: 33,
      simulated: false,
    });
  });

  it('fall back to the estimate from the speed sensor without a trainer', () => {
    const r = liveRide(
      { csc: { last: csc, source: 'simulated' }, trainer: { last: null, source: null } },
      curve,
      now,
    );
    expect(r.wattsMeasured).toBe(false);
    expect(r.watts).toBeGreaterThan(0);
    expect(r).toMatchObject({ cadenceRpm: 85, speedKmh: 30, simulated: true });
  });

  it('ignore a stale trainer reading, and make nothing up with no sensors', () => {
    const stale = { ...trainer, atMs: now - 60_000 };
    const r = liveRide(
      { csc: { last: null, source: null }, trainer: { last: stale, source: 'ble' } },
      curve,
      now,
    );
    expect(r).toEqual({
      watts: null,
      wattsMeasured: false,
      cadenceRpm: null,
      speedKmh: null,
      simulated: false,
    });
  });

  it('fill what the trainer does not send from the speed sensor', () => {
    const noCadence = { ...trainer, cadenceRpm: null };
    const r = liveRide(
      { csc: { last: csc, source: 'ble' }, trainer: { last: noCadence, source: 'simulated' } },
      null,
      now,
    );
    expect(r).toMatchObject({ watts: 230, cadenceRpm: 85, simulated: true });
  });
});
