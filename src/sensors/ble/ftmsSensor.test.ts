import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FTMS,
  OP,
  RESULT,
  encodeControlResponse,
  encodeIndoorBikeData,
  parseControlOrder,
} from '../../domain/ftms/ftms';
import { realClock } from '../simulated/clock';
import type { TrainerReading } from '../types';
import { FtmsSensor } from './ftmsSensor';

/** A fake FTMS trainer: Indoor Bike Data, features, power range and a control point. */
class FakeChar extends EventTarget {
  value: DataView | undefined;
  startNotifications = vi.fn(async () => this);
  stopNotifications = vi.fn(async () => this);
  constructor(private readonly read: DataView | null = null) {
    super();
  }
  readValue = vi.fn(async () => this.read ?? new DataView(new ArrayBuffer(0)));
  notify(view: DataView) {
    this.value = view;
    this.dispatchEvent(new Event('characteristicvaluechanged'));
  }
}

class FakeTrainer extends EventTarget {
  name = 'Rodillo de prueba';
  bikeData = new FakeChar();
  written: DataView[] = [];
  /** Answer to Request Control. */
  controlResult: number = RESULT.success;
  controlPoint = new FakeChar();
  chars: Record<number, FakeChar> = {
    [FTMS.indoorBikeData]: this.bikeData,
    // Machine: cadence + power; target: power + simulation.
    [FTMS.feature]: new FakeChar(
      new DataView(new Uint8Array([2, 0x40, 0, 0, 8, 0x20, 0, 0]).buffer),
    ),
    [FTMS.supportedPowerRange]: new FakeChar(
      new DataView(new Uint8Array([0, 0, 0xdc, 0x05, 1, 0]).buffer),
    ),
    [FTMS.controlPoint]: this.controlPoint,
  };
  gatt = {
    connected: false,
    connect: vi.fn(async () => {
      this.gatt.connected = true;
      return {
        getPrimaryService: async () => ({
          getCharacteristic: async (id: number) => this.chars[id],
        }),
      };
    }),
    disconnect: vi.fn(() => {
      this.gatt.connected = false;
      this.dispatchEvent(new Event('gattserverdisconnected'));
    }),
  };
  constructor() {
    super();
    Object.assign(this.controlPoint, {
      writeValueWithResponse: vi.fn(async (v: DataView) => {
        this.written.push(v);
        const op = v.getUint8(0);
        const result = op === OP.requestControl ? this.controlResult : RESULT.success;
        // The trainer answers a moment later, as an indication.
        setTimeout(() => this.controlPoint.notify(encodeControlResponse(op, result)), 10);
      }),
    });
  }
  orders() {
    return this.written.map((v) => parseControlOrder(v).op);
  }
}

function setup(device = new FakeTrainer()) {
  const bluetooth = {
    getAvailability: vi.fn(async () => true),
    requestDevice: vi.fn(async () => device),
  } as unknown as Bluetooth;
  const sensor = new FtmsSensor({ bluetooth, clock: realClock });
  return { device, sensor };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(10_000);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('FtmsSensor', () => {
  it('connects, reads features and range, asks for control and starts', async () => {
    const { device, sensor } = setup();
    await sensor.connect();
    await vi.advanceTimersByTimeAsync(100);
    expect(sensor.status).toBe('connected');
    expect(sensor.features).toEqual({
      cadence: true,
      powerMeasurement: true,
      powerTarget: true,
      simulation: true,
    });
    expect(sensor.range).toEqual({ minW: 0, maxW: 1500, stepW: 1 });
    // Control, start, then the default (free: flat simulation), one at a time.
    expect(device.orders()).toEqual(['requestControl', 'start', 'simulation']);
  });

  it('emits measured readings from Indoor Bike Data', async () => {
    const { device, sensor } = setup();
    const readings: TrainerReading[] = [];
    sensor.onReading((r) => readings.push(r));
    await sensor.connect();
    device.bikeData.notify(encodeIndoorBikeData({ speedKmh: 30, cadenceRpm: 90, powerW: 205 }));
    expect(readings).toEqual([{ atMs: 10_000, powerW: 205, cadenceRpm: 90, speedKmh: 30 }]);
  });

  it('sends ERG and simulation orders in turn, each after the answer to the last', async () => {
    const { device, sensor } = setup();
    await sensor.connect();
    await vi.advanceTimersByTimeAsync(100);
    void sensor.setTargetPower(220);
    void sensor.setSimulation({ windMs: 0, gradePct: 4, crr: 0.005, cwa: 0.2 });
    await vi.advanceTimersByTimeAsync(5);
    // The second waits for the trainer to answer the first.
    expect(device.orders().slice(3)).toEqual(['targetPower']);
    await vi.advanceTimersByTimeAsync(100);
    expect(device.orders().slice(3)).toEqual(['targetPower', 'simulation']);
  });

  it('says so when the trainer does not let the app control it', async () => {
    const device = new FakeTrainer();
    device.controlResult = RESULT.notPermitted;
    const { sensor } = setup(device);
    await sensor.connect();
    await vi.advanceTimersByTimeAsync(100);
    expect(sensor.error).toMatch(/otra app/);
  });

  it('moves on when the trainer does not answer', async () => {
    const device = new FakeTrainer();
    Object.assign(device.controlPoint, {
      writeValueWithResponse: vi.fn(async (v: DataView) => void device.written.push(v)),
    });
    const { sensor } = setup(device);
    await sensor.connect();
    await vi.advanceTimersByTimeAsync(3100);
    expect(device.orders()).toEqual(['requestControl', 'start']);
    await vi.advanceTimersByTimeAsync(3100);
    expect(device.orders()).toEqual(['requestControl', 'start', 'simulation']);
  });
});
