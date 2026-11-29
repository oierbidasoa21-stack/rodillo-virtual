import { FitWriter, fitTime } from './writer';

/** One second of a session, as recorded (the fields the TCX also carries). */
export interface FitSample {
  /** Seconds from the start. */
  t: number;
  hr: number | null;
  powerW: number | null;
  speedKmh: number | null;
  cadenceRpm: number | null;
  distanceM: number | null;
  altitudeM: number | null;
  lat: number | null;
  lon: number | null;
}

export interface FitActivityInput {
  startMs: number;
  samples: readonly FitSample[];
  kcal: number | null;
  /** False for the made-up example routes: their coordinates are not real places. */
  includePosition?: boolean;
}

// Global message numbers and enum values from the FIT profile.
const MSG = { fileId: 0, session: 18, lap: 19, record: 20, event: 21, activity: 34 } as const;
const FILE_ACTIVITY = 4;
const MANUFACTURER_DEVELOPMENT = 255;
const EVENT_TIMER = 0;
const EVENT_LAP = 9;
const EVENT_SESSION = 8;
const EVENT_ACTIVITY = 26;
const EVENT_TYPE_START = 0;
const EVENT_TYPE_STOP = 1;
const EVENT_TYPE_STOP_ALL = 4;
const SPORT_CYCLING = 2;
const SUB_SPORT_INDOOR_CYCLING = 6;
const ACTIVITY_MANUAL = 0;

/** Degrees to FIT semicircles (2³¹ per 180°). */
export const semicircles = (deg: number) => Math.round(deg * (2 ** 31 / 180));

const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const max = (v: number[]) => (v.length ? Math.max(...v) : null);
const values = (s: readonly FitSample[], k: keyof FitSample) =>
  s.map((x) => x[k]).filter((v): v is number => typeof v === 'number');

/**
 * A FIT activity file with the same data as the TCX: one record per second,
 * one lap and one session with the totals, start and stop events. The power is
 * whatever was recorded (estimated on a dumb trainer: the app says so, but FIT
 * has no notes field to carry it). FIT activities carry no title: the file
 * name has it.
 */
export function buildActivityFit(input: FitActivityInput): Uint8Array {
  const { samples, startMs } = input;
  const withPos = input.includePosition ?? true;
  const start = fitTime(startMs);
  const elapsedSec = samples.length;
  const end = start + elapsedSec;
  const distance = [...values(samples, 'distanceM')].pop() ?? null;
  const hr = values(samples, 'hr');
  const power = values(samples, 'powerW');
  const cadence = values(samples, 'cadenceRpm');
  const speed = values(samples, 'speedKmh').map((v) => v / 3.6);

  const w = new FitWriter();
  w.define(0, MSG.fileId, [
    { num: 0, type: 'enum' },
    { num: 1, type: 'uint16' },
    { num: 2, type: 'uint16' },
    { num: 3, type: 'uint32z' },
    { num: 4, type: 'uint32' },
    { num: 8, type: 'string', size: 16 },
  ]);
  w.write(0, [
    FILE_ACTIVITY,
    MANUFACTURER_DEVELOPMENT,
    1,
    (start % 0xfffffffe) + 1,
    start,
    'Rodillo Virtual',
  ]);

  w.define(1, MSG.event, [
    { num: 253, type: 'uint32' },
    { num: 0, type: 'enum' },
    { num: 1, type: 'enum' },
  ]);
  w.write(1, [start, EVENT_TIMER, EVENT_TYPE_START]);

  w.define(2, MSG.record, [
    { num: 253, type: 'uint32' },
    { num: 0, type: 'sint32' },
    { num: 1, type: 'sint32' },
    { num: 2, type: 'uint16' },
    { num: 3, type: 'uint8' },
    { num: 4, type: 'uint8' },
    { num: 5, type: 'uint32' },
    { num: 6, type: 'uint16' },
    { num: 7, type: 'uint16' },
  ]);
  for (const s of samples) {
    const pos = withPos && s.lat !== null && s.lon !== null;
    w.write(2, [
      start + s.t,
      pos ? semicircles(s.lat!) : null,
      pos ? semicircles(s.lon!) : null,
      s.altitudeM === null ? null : (s.altitudeM + 500) * 5,
      s.hr,
      s.cadenceRpm === null ? null : Math.min(254, s.cadenceRpm),
      s.distanceM === null ? null : s.distanceM * 100,
      s.speedKmh === null ? null : (s.speedKmh / 3.6) * 1000,
      s.powerW,
    ]);
  }

  w.write(1, [end, EVENT_TIMER, EVENT_TYPE_STOP_ALL]);

  // Lap and session share the totals; their field numbers differ.
  const totals = {
    elapsed: elapsedSec * 1000,
    distance: distance === null ? null : distance * 100,
    kcal: input.kcal,
    avgSpeed: avg(speed) === null ? null : avg(speed)! * 1000,
    maxSpeed: max(speed) === null ? null : max(speed)! * 1000,
    avgHr: avg(hr),
    maxHr: max(hr),
    avgCad: avg(cadence),
    maxCad: max(cadence),
    avgPow: avg(power),
    maxPow: max(power),
  };
  w.define(3, MSG.lap, [
    { num: 254, type: 'uint16' },
    { num: 253, type: 'uint32' },
    { num: 0, type: 'enum' },
    { num: 1, type: 'enum' },
    { num: 2, type: 'uint32' },
    { num: 7, type: 'uint32' },
    { num: 8, type: 'uint32' },
    { num: 9, type: 'uint32' },
    { num: 11, type: 'uint16' },
    { num: 13, type: 'uint16' },
    { num: 14, type: 'uint16' },
    { num: 15, type: 'uint8' },
    { num: 16, type: 'uint8' },
    { num: 17, type: 'uint8' },
    { num: 18, type: 'uint8' },
    { num: 19, type: 'uint16' },
    { num: 20, type: 'uint16' },
    { num: 25, type: 'enum' },
    { num: 39, type: 'enum' },
  ]);
  w.write(3, [
    0,
    end,
    EVENT_LAP,
    EVENT_TYPE_STOP,
    start,
    totals.elapsed,
    totals.elapsed,
    totals.distance,
    totals.kcal,
    totals.avgSpeed,
    totals.maxSpeed,
    totals.avgHr,
    totals.maxHr,
    totals.avgCad,
    totals.maxCad,
    totals.avgPow,
    totals.maxPow,
    SPORT_CYCLING,
    SUB_SPORT_INDOOR_CYCLING,
  ]);

  w.define(4, MSG.session, [
    { num: 254, type: 'uint16' },
    { num: 253, type: 'uint32' },
    { num: 0, type: 'enum' },
    { num: 1, type: 'enum' },
    { num: 2, type: 'uint32' },
    { num: 5, type: 'enum' },
    { num: 6, type: 'enum' },
    { num: 7, type: 'uint32' },
    { num: 8, type: 'uint32' },
    { num: 9, type: 'uint32' },
    { num: 11, type: 'uint16' },
    { num: 14, type: 'uint16' },
    { num: 15, type: 'uint16' },
    { num: 16, type: 'uint8' },
    { num: 17, type: 'uint8' },
    { num: 18, type: 'uint8' },
    { num: 19, type: 'uint8' },
    { num: 20, type: 'uint16' },
    { num: 21, type: 'uint16' },
    { num: 25, type: 'uint16' },
    { num: 26, type: 'uint16' },
  ]);
  w.write(4, [
    0,
    end,
    EVENT_SESSION,
    EVENT_TYPE_STOP,
    start,
    SPORT_CYCLING,
    SUB_SPORT_INDOOR_CYCLING,
    totals.elapsed,
    totals.elapsed,
    totals.distance,
    totals.kcal,
    totals.avgSpeed,
    totals.maxSpeed,
    totals.avgHr,
    totals.maxHr,
    totals.avgCad,
    totals.maxCad,
    totals.avgPow,
    totals.maxPow,
    0,
    1,
  ]);

  w.define(5, MSG.activity, [
    { num: 253, type: 'uint32' },
    { num: 0, type: 'uint32' },
    { num: 1, type: 'uint16' },
    { num: 2, type: 'enum' },
    { num: 3, type: 'enum' },
    { num: 4, type: 'enum' },
  ]);
  w.write(5, [end, totals.elapsed, 1, ACTIVITY_MANUAL, EVENT_ACTIVITY, EVENT_TYPE_STOP]);
  return w.bytes();
}
