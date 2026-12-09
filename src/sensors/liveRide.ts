import { type TrainerCurve } from '../domain/trainer/curves';
import { estimatePowerW } from './estimatedPower';
import { isFresh } from './freshness';
import type { CscReading, SensorSource, TrainerReading } from './types';

interface Slot<R> {
  last: R | null;
  source: SensorSource | null;
}

/** Power, cadence and speed right now, and where they come from. */
export interface LiveRide {
  watts: number | null;
  /** True when the watts come from a smart trainer (measured), false when estimated. */
  wattsMeasured: boolean;
  cadenceRpm: number | null;
  speedKmh: number | null;
  /** Any of these from a simulated sensor. */
  simulated: boolean;
}

/**
 * One place that decides where the live numbers come from (phase 8): a smart trainer's
 * fresh readings first (measured), else the speed sensor and the trainer curve
 * (estimated, as before). A value no sensor sends is null: nothing is made up.
 */
export function liveRide(
  s: { csc: Slot<CscReading>; trainer: Slot<TrainerReading> },
  curve: TrainerCurve | null,
  nowMs: number,
): LiveRide {
  const t = s.trainer.last && isFresh(s.trainer.last, nowMs) ? s.trainer.last : null;
  const c = s.csc.last && isFresh(s.csc.last, nowMs) ? s.csc.last : null;
  if (t && t.powerW !== null) {
    return {
      watts: t.powerW,
      wattsMeasured: true,
      cadenceRpm: t.cadenceRpm ?? c?.cadenceRpm ?? null,
      speedKmh: t.speedKmh ?? c?.speedKmh ?? null,
      simulated: s.trainer.source === 'simulated' || (!!c && s.csc.source === 'simulated'),
    };
  }
  return {
    watts: estimatePowerW(s.csc.last, curve, nowMs),
    wattsMeasured: false,
    cadenceRpm: c?.cadenceRpm ?? t?.cadenceRpm ?? null,
    speedKmh: c?.speedKmh ?? t?.speedKmh ?? null,
    simulated: (!!c && s.csc.source === 'simulated') || (!!t && s.trainer.source === 'simulated'),
  };
}
