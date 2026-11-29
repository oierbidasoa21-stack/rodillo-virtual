import { Decoder, Stream } from '@garmin/fitsdk';
import { describe, expect, it } from 'vitest';
import type { SessionSummary } from '../domain/metrics/summary';
import { emptySecByZone } from '../domain/metrics/timeInZone';
import { EMPTY_READING, type RecordSample } from './recording';
import { isSimulatedSession, sessionFile } from './sessionFile';

const samples: RecordSample[] = [0, 1, 2].map((t) => ({
  ...EMPTY_READING,
  t,
  hr: 130,
  powerW: 180,
  lat: 43.1,
  lon: -2.1,
}));

function summary(over: Partial<SessionSummary> = {}): SessionSummary {
  return {
    id: 's',
    dateMs: 0,
    workoutName: 'Puerto',
    durationSec: 3,
    load: 1,
    kcalEstimated: 1,
    plannedSecByZone: emptySecByZone(),
    actualSecByZone: emptySecByZone(),
    counts: [],
    ...over,
  };
}

const ride = (routeId: string) => ({
  routeId,
  routeName: 'R',
  distanceM: 10,
  ascentM: 0,
  avgSpeedKmh: 30,
  mode: 'power' as const,
  laps: 0,
});

describe('session file for Strava', () => {
  it('keeps the position on an imported route', () => {
    const f = sessionFile(summary({ ride: ride('mi-gpx') }), { startMs: 0, samples }, 'tcx');
    expect(f.content).toContain('<LatitudeDegrees>');
    expect(f.fileName).toMatch(/\.tcx$/);
  });

  it('leaves the position out on the made-up example routes', () => {
    const f = sessionFile(summary({ ride: ride('ej-puerto') }), { startMs: 0, samples }, 'tcx');
    expect(f.content).not.toContain('<LatitudeDegrees>');
    expect(f.content).toContain('<ns3:Watts>180</ns3:Watts>');
  });

  it('says the power is estimated only when there is power', () => {
    const power = {
      avgW: 180,
      maxW: 180,
      npW: 180,
      ifactor: null,
      tss: null,
      kJ: 1,
      coveredSec: 60,
      secByPowerZone: null,
      estimated: true as const,
      simulated: false,
    };
    expect(sessionFile(summary({ power }), { startMs: 0, samples }, 'tcx').content).toContain(
      'Potencia estimada',
    );
    expect(sessionFile(summary(), { startMs: 0, samples }, 'tcx').content).not.toContain(
      'Potencia estimada',
    );
  });

  it('is a FIT file by default, with the same name and no position on example routes', () => {
    const f = sessionFile(summary({ ride: ride('mi-gpx') }), { startMs: 0, samples });
    expect(f.fileName).toMatch(/\.fit$/);
    expect(f.type).toBe('application/vnd.ant.fit');
    expect(f.content).toBeInstanceOf(Uint8Array);
    const bytes = f.content as Uint8Array;
    expect(new TextDecoder().decode(bytes.slice(8, 12))).toBe('.FIT');
    const read = (content: string | Uint8Array) =>
      new Decoder(Stream.fromByteArray(Array.from(content as Uint8Array))).read()
        .messages as unknown as { recordMesgs: { positionLat?: number }[] };
    expect(read(bytes).recordMesgs[0]?.positionLat).toBeDefined();
    const builtin = sessionFile(summary({ ride: ride('ej-puerto') }), { startMs: 0, samples });
    expect(read(builtin.content).recordMesgs[0]?.positionLat).toBeUndefined();
  });

  it('puts the same totals in the FIT as in the TCX', () => {
    const long: RecordSample[] = Array.from({ length: 600 }, (_, t) => ({
      ...EMPTY_READING,
      t,
      hr: t < 5 ? null : 120 + (t % 30),
      powerW: 150 + (t % 50),
      distanceM: t * 7.9,
    }));
    const s = summary({ kcalEstimated: 210, durationSec: 600 });
    const rec = { startMs: Date.UTC(2026, 10, 29, 17, 30), samples: long };
    const tcx = sessionFile(s, rec, 'tcx').content as string;
    const fit = sessionFile(s, rec).content as Uint8Array;
    const decoder = new Decoder(Stream.fromByteArray(Array.from(fit)));
    expect(decoder.checkIntegrity()).toBe(true);
    const { sessionMesgs } = decoder.read().messages as unknown as {
      sessionMesgs: Record<string, number>[];
    };
    const session = sessionMesgs[0]!;
    const tag = (re: RegExp) => Number(re.exec(tcx)?.[1]);
    expect(session.totalElapsedTime).toBe(tag(/<TotalTimeSeconds>([\d.]+)</));
    expect(session.totalDistance).toBeCloseTo(
      tag(/<Lap[^>]*><TotalTimeSeconds>[^<]*<\/TotalTimeSeconds><DistanceMeters>([\d.]+)</),
      1,
    );
    expect(session.totalCalories).toBe(tag(/<Calories>(\d+)</));
    expect(session.avgHeartRate).toBe(tag(/<AverageHeartRateBpm><Value>(\d+)</));
    expect(session.maxHeartRate).toBe(tag(/<MaximumHeartRateBpm><Value>(\d+)</));
  });

  it('recognises a session with simulated readings', () => {
    expect(isSimulatedSession(summary())).toBe(false);
    const hrMeasured = {
      secByZone: emptySecByZone(),
      belowSec: 0,
      coveredSec: 60,
      avgBpm: 130,
      maxBpm: 140,
      simulated: true,
    };
    expect(isSimulatedSession(summary({ hrMeasured }))).toBe(true);
  });
});
