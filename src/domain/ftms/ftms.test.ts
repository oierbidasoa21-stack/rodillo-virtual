import { describe, expect, it } from 'vitest';
import {
  OP,
  RESULT,
  encodeControlResponse,
  encodeIndoorBikeData,
  encodeSimulation,
  encodeStop,
  encodeTargetPower,
  parseControlOrder,
  parseControlResponse,
  parseFeatures,
  parseIndoorBikeData,
  parsePowerRange,
  resultMessage,
} from './ftms';

const view = (...b: number[]) => new DataView(new Uint8Array(b).buffer);
const hex = (v: DataView) =>
  [...new Uint8Array(v.buffer)].map((b) => b.toString(16).padStart(2, '0')).join(' ');

describe('FTMS Indoor Bike Data', () => {
  it('reads speed, cadence and power from a packet made by hand', () => {
    // Flags 0x0044: bit 0 = 0 (speed present), bit 2 cadence, bit 6 power.
    // Speed 3250 × 0.01 = 32.5 km/h (0x0CB2), cadence 180 × 0.5 = 90 rpm (0x00B4), power 215 W (0x00D7).
    const d = parseIndoorBikeData(view(0x44, 0x00, 0xb2, 0x0c, 0xb4, 0x00, 0xd7, 0x00));
    expect(d).toEqual({ speedKmh: 32.5, cadenceRpm: 90, powerW: 215, heartRateBpm: null });
  });

  it('skips the fields it does not use, by their size', () => {
    // Flags: speed (bit 0 = 0), avg speed (1), cadence (2), total distance (4, 3 bytes),
    // resistance (5), power (6), expended energy (8, 5 bytes), heart rate (9).
    const flags = (1 << 1) | (1 << 2) | (1 << 4) | (1 << 5) | (1 << 6) | (1 << 8) | (1 << 9);
    const d = parseIndoorBikeData(
      view(
        flags & 0xff,
        flags >> 8,
        0x10,
        0x27, // speed 100.00 km/h
        0x00,
        0x00, // average speed
        0x50,
        0x00, // cadence 40 rpm
        0x01,
        0x02,
        0x03, // distance
        0x0a,
        0x00, // resistance
        0x2c,
        0x01, // power 300 W
        0,
        0,
        0,
        0,
        0, // energy
        0x8c, // heart rate 140
      ),
    );
    expect(d).toEqual({ speedKmh: 100, cadenceRpm: 40, powerW: 300, heartRateBpm: 140 });
  });

  it('has no speed when «More Data» is set, and keeps negative power', () => {
    // Flags 0x0041: bit 0 = 1 (no speed), power −5 W.
    expect(parseIndoorBikeData(view(0x41, 0x00, 0xfb, 0xff))).toEqual({
      speedKmh: null,
      cadenceRpm: null,
      powerW: -5,
      heartRateBpm: null,
    });
  });

  it('gives what it read from a packet cut short', () => {
    expect(parseIndoorBikeData(view(0x44, 0x00, 0xb2, 0x0c, 0xb4))).toMatchObject({
      speedKmh: 32.5,
      cadenceRpm: null,
    });
    expect(parseIndoorBikeData(view(0x44))).toMatchObject({ speedKmh: null });
  });

  it('decodes what the simulated trainer encodes', () => {
    expect(
      parseIndoorBikeData(
        encodeIndoorBikeData({ speedKmh: 28.37, cadenceRpm: 87.5, powerW: 180.4 }),
      ),
    ).toEqual({
      speedKmh: 28.37,
      cadenceRpm: 87.5,
      powerW: 180,
      heartRateBpm: null,
    });
  });
});

describe('FTMS features and power range', () => {
  it('reads cadence, power, ERG and simulation support', () => {
    // Machine: bit 1 cadence, bit 14 power → 0x00004002. Target: bit 3 power, bit 13 simulation → 0x00002008.
    expect(parseFeatures(view(0x02, 0x40, 0x00, 0x00, 0x08, 0x20, 0x00, 0x00))).toEqual({
      cadence: true,
      powerMeasurement: true,
      powerTarget: true,
      simulation: true,
    });
    expect(parseFeatures(view(0x02, 0x00, 0x00, 0x00))).toEqual({
      cadence: true,
      powerMeasurement: false,
      powerTarget: false,
      simulation: false,
    });
  });

  it('reads the supported power range', () => {
    // 0 to 2000 W (0x07D0), step 1.
    expect(parsePowerRange(view(0x00, 0x00, 0xd0, 0x07, 0x01, 0x00))).toEqual({
      minW: 0,
      maxW: 2000,
      stepW: 1,
    });
    expect(parsePowerRange(view(0x00))).toBeNull();
  });
});

describe('FTMS Control Point', () => {
  it('encodes target power and simulation by hand', () => {
    expect(hex(encodeTargetPower(250))).toBe('05 fa 00');
    // Wind 0, grade 5.5 % → 550 (0x0226), Crr 0.005 → 50 (0x32), CwA 0.2 → 20 (0x14).
    expect(hex(encodeSimulation({ windMs: 0, gradePct: 5.5, crr: 0.005, cwa: 0.2 }))).toBe(
      '11 00 00 26 02 32 14',
    );
    // A descent: −3 % → −300 (0xFED4).
    expect(hex(encodeSimulation({ windMs: -1.5, gradePct: -3, crr: 0.004, cwa: 0.51 }))).toBe(
      '11 24 fa d4 fe 28 33',
    );
    expect(hex(encodeStop(true))).toBe('08 02');
  });

  it('clips values outside a field', () => {
    expect(hex(encodeSimulation({ windMs: 0, gradePct: 0, crr: 0.1, cwa: 9 }))).toBe(
      '11 00 00 00 00 ff ff',
    );
  });

  it('decodes the orders it encodes (the simulated trainer reads them)', () => {
    expect(parseControlOrder(encodeTargetPower(180))).toEqual({ op: 'targetPower', powerW: 180 });
    expect(
      parseControlOrder(encodeSimulation({ windMs: 0, gradePct: -2.5, crr: 0.005, cwa: 0.2 })),
    ).toEqual({
      op: 'simulation',
      params: { windMs: 0, gradePct: -2.5, crr: 0.005, cwa: 0.2 },
    });
    expect(parseControlOrder(view(OP.requestControl))).toEqual({ op: 'requestControl' });
    expect(parseControlOrder(view(0x42))).toEqual({ op: 'unknown', code: 0x42 });
  });

  it('reads responses and explains the result', () => {
    expect(parseControlResponse(view(0x80, 0x05, 0x01))).toEqual({
      requestOp: 5,
      result: 1,
      ok: true,
    });
    expect(
      parseControlResponse(encodeControlResponse(OP.requestControl, RESULT.notPermitted)),
    ).toEqual({
      requestOp: 0,
      result: 5,
      ok: false,
    });
    expect(parseControlResponse(view(0x05, 0x01))).toBeNull();
    expect(resultMessage(RESULT.notPermitted)).toMatch(/otra app/);
  });
});
