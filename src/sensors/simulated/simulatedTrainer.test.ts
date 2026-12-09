import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TrainerReading } from '../types';
import { realClock } from './clock';
import { SimulatedTrainer } from './simulatedTrainer';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => {
  vi.useRealTimers();
});

const controls = { cadenceRpm: 90, massKg: 80, wheelCircumferenceMm: 2155 };

async function ride(t: SimulatedTrainer, sec: number): Promise<TrainerReading> {
  const out: TrainerReading[] = [];
  const off = t.onReading((r) => out.push(r));
  vi.advanceTimersByTime(sec * 1000);
  off();
  return out.at(-1)!;
}

describe('SimulatedTrainer', () => {
  it('sends measured power, cadence and speed at 1 Hz through the FTMS codec', async () => {
    const t = new SimulatedTrainer(() => controls, realClock);
    await t.connect();
    expect(t.deviceName).toBe('Rodillo simulado');
    const r = await ride(t, 30);
    // 90 rpm on 50×17 with a 2155 mm wheel: 9.507 m/s = 34.23 km/h, flat: about 211 W.
    expect(r.cadenceRpm).toBeCloseTo(90, 0);
    expect(r.speedKmh).toBeCloseTo(34.2, 0);
    expect(r.powerW).toBeGreaterThan(200);
    expect(r.powerW).toBeLessThan(215);
  });

  it('gets harder uphill and easier downhill in simulation mode', async () => {
    const t = new SimulatedTrainer(() => controls, realClock);
    await t.connect();
    const flat = (await ride(t, 30)).powerW!;
    await t.setSimulation({ windMs: 0, gradePct: 5, crr: 0.005, cwa: 0.2 });
    const up = (await ride(t, 30)).powerW!;
    await t.setSimulation({ windMs: 0, gradePct: -5, crr: 0.005, cwa: 0.2 });
    const down = (await ride(t, 30)).powerW!;
    expect(up).toBeGreaterThan(flat + 200);
    expect(down).toBeLessThan(flat);
    expect(t.currentOrder).toMatchObject({ kind: 'simulation', params: { gradePct: -5 } });
  });

  it('follows the ERG target and lets go on release', async () => {
    const t = new SimulatedTrainer(() => controls, realClock);
    await t.connect();
    await t.setTargetPower(150);
    expect((await ride(t, 20)).powerW).toBeCloseTo(150, -1);
    await t.setTargetPower(300);
    const r = await ride(t, 20);
    expect(r.powerW).toBeGreaterThan(290);
    await t.release();
    expect(t.currentOrder).toMatchObject({ kind: 'simulation', params: { gradePct: 0 } });
  });

  it('asks no power when the rider stops pedalling in ERG', async () => {
    const stopped = { ...controls, cadenceRpm: 0 };
    const t = new SimulatedTrainer(() => stopped, realClock);
    await t.connect();
    await t.setTargetPower(250);
    expect((await ride(t, 20)).powerW).toBe(0);
  });
});
