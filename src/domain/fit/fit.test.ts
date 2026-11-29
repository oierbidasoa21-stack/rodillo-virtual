import { Decoder, Stream } from '@garmin/fitsdk';
import { describe, expect, it } from 'vitest';
import { type FitSample, buildActivityFit, semicircles } from './activity';
import { fitCrc } from './crc';
import { FIT_EPOCH_S, FitWriter, fitTime } from './writer';

const ascii = (s: string) => new TextEncoder().encode(s);

describe('FIT CRC and header', () => {
  it('is CRC-16/ARC: "123456789" gives the standard check value 0xBB3D', () => {
    expect(fitCrc(ascii('123456789'))).toBe(0xbb3d);
    expect(fitCrc(new Uint8Array())).toBe(0);
  });

  it('writes the 14-byte header by hand: size, protocol 2.0, profile 21.222, length, ".FIT", CRC', () => {
    const w = new FitWriter();
    w.define(0, 0, [{ num: 0, type: 'enum' }]); // 6 + 3 bytes
    w.write(0, [4]); // 1 + 1 bytes
    const b = w.bytes();
    expect(b.length).toBe(14 + 11 + 2);
    // 21222 = 0x52E6, little endian; data size 11.
    expect(Array.from(b.slice(0, 12))).toEqual([
      14, 0x20, 0xe6, 0x52, 11, 0, 0, 0, 0x2e, 0x46, 0x49, 0x54,
    ]);
    expect(b[12]! | (b[13]! << 8)).toBe(fitCrc(b, 0, 12));
    // Definition: record header 0x40, reserved, little endian, global 0, 1 field (0, 1 byte, enum).
    expect(Array.from(b.slice(14, 23))).toEqual([0x40, 0, 0, 0, 0, 1, 0, 1, 0]);
    expect(Array.from(b.slice(23, 25))).toEqual([0, 4]);
    // A CRC-16/ARC over data followed by its own CRC (little endian) is 0.
    expect(fitCrc(b)).toBe(0);
  });

  it('counts time from 1989-12-31 and positions in semicircles', () => {
    expect(fitTime(FIT_EPOCH_S * 1000)).toBe(0);
    expect(fitTime(Date.UTC(1990, 0, 1))).toBe(86_400);
    expect(semicircles(90)).toBe(2 ** 30);
    expect(semicircles(-45)).toBe(-(2 ** 29));
  });

  it('writes «no value» instead of a number that does not fit its type', () => {
    const w = new FitWriter();
    w.define(0, 20, [
      { num: 3, type: 'uint8' },
      { num: 7, type: 'uint16' },
    ]);
    w.write(0, [300, null]);
    const b = w.bytes();
    expect(Array.from(b.slice(14 + 12, 14 + 16))).toEqual([0, 0xff, 0xff, 0xff]);
  });
});

/** 10 minutes on a made-up route: heart rate, power, cadence, speed, distance, altitude, position. */
const START = Date.UTC(2026, 10, 29, 17, 30, 0);
const samples: FitSample[] = Array.from({ length: 600 }, (_, t) => ({
  t,
  hr: t < 5 ? null : 120 + (t % 30),
  powerW: 150 + (t % 50),
  speedKmh: 28 + (t % 10) / 10,
  cadenceRpm: 85 + (t % 7),
  distanceM: t * 7.9,
  altitudeM: 400 + t * 0.05,
  lat: 42.6 + t * 1e-5,
  lon: 0.03 + t * 1e-5,
}));

/** Decoded messages by kind; the decoder's own types leave every list optional. */
type Msg = Record<string, unknown> & { timestamp?: Date };

function decode(bytes: Uint8Array) {
  const decoder = new Decoder(Stream.fromByteArray(Array.from(bytes)));
  expect(decoder.isFIT()).toBe(true);
  expect(decoder.checkIntegrity()).toBe(true);
  const { messages, errors } = decoder.read();
  expect(errors).toEqual([]);
  const all = messages as unknown as Record<string, Msg[] | undefined>;
  const list = (kind: string): Msg[] => all[kind] ?? [];
  /** Message `i` of a kind (it must exist). */
  const msg = (kind: string, i = 0): Msg => {
    const m = list(kind)[i];
    if (!m) throw new Error(`no ${kind}[${i}]`);
    return m;
  };
  return { list, msg };
}

describe('FIT activity, checked with Garmin’s own decoder', () => {
  it('decodes with every record and the right totals', () => {
    const fit = buildActivityFit({ startMs: START, samples, kcal: 210 });
    const m = decode(fit);
    expect(m.msg('fileIdMesgs')).toMatchObject({
      type: 'activity',
      productName: 'Rodillo Virtual',
    });
    expect(m.list('recordMesgs')).toHaveLength(600);
    const r = m.msg('recordMesgs', 100);
    expect(r.timestamp?.getTime()).toBe(START + 100_000);
    expect(r.heartRate).toBe(130);
    expect(r.power).toBe(150);
    expect(r.cadence).toBe(87);
    expect(r.distance).toBeCloseTo(790, 2);
    expect(r.altitude).toBeCloseTo(405, 1);
    expect(r.speed).toBeCloseTo(28 / 3.6, 3);
    expect(r.positionLat).toBe(semicircles(42.601));
    // Seconds with no heart rate have none in the file either.
    expect(m.msg('recordMesgs', 0).heartRate).toBeUndefined();

    const session = m.msg('sessionMesgs');
    // 600 s; last distance 599 × 7.9 = 4732.1 m; heart rate from t = 5: 120 + (t mod 30),
    // whose mean over t = 5…599 is 134.5 → 135 (rounded) and maximum 149.
    expect(session.totalElapsedTime).toBe(600);
    expect(session.totalDistance).toBeCloseTo(4732.1, 1);
    expect(session.totalCalories).toBe(210);
    expect(session.avgHeartRate).toBe(135);
    expect(session.maxHeartRate).toBe(149);
    expect(session).toMatchObject({ sport: 'cycling', subSport: 'indoorCycling', numLaps: 1 });
    expect(session.avgPower).toBe(175); // 150 + mean of 0…49 = 174.5 → 175 (rounded)
    expect(session.maxPower).toBe(199);
    expect(m.list('lapMesgs')).toHaveLength(1);
    expect(m.msg('activityMesgs')).toMatchObject({ numSessions: 1, totalTimerTime: 600 });
    expect(m.list('eventMesgs').map((e) => e.eventType)).toEqual(['start', 'stopAll']);
  });

  it('leaves out the position of the made-up example routes, and survives an empty session', () => {
    const m = decode(
      buildActivityFit({ startMs: START, samples, kcal: null, includePosition: false }),
    );
    expect(m.msg('recordMesgs', 50).positionLat).toBeUndefined();
    expect(m.msg('sessionMesgs').totalCalories).toBeUndefined();
    const empty = decode(buildActivityFit({ startMs: START, samples: [], kcal: null }));
    expect(empty.list('recordMesgs')).toHaveLength(0);
    expect(empty.msg('sessionMesgs').totalElapsedTime).toBe(0);
  });
});
