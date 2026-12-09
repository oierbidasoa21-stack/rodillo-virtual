import { gearTargetPowerW, rampTargetW } from './gears';

/**
 * What the app asks the smart trainer every second (phase 8), from what is going on:
 * - an ERG block (a power target from the workout) → that target;
 * - otherwise, with virtual gears → the gear's power on the current grade, ramped;
 * - otherwise, on a route → the grade, for the trainer's own simulation;
 * - otherwise (a heart rate session without gears) → free, a flat road.
 */
export type TrainerOrderPlan =
  { kind: 'erg'; powerW: number } | { kind: 'simulation'; gradePct: number } | { kind: 'free' };

export interface TrainerOrderInput {
  /** The block's power target in watts (sessions by power with an FTP), else null. */
  ergTargetW: number | null;
  /** The road's grade on a route, else null. */
  gradePct: number | null;
  virtualGears: boolean;
  gearRatio: number;
  cadenceRpm: number | null;
  massKg: number;
  wheelCircumferenceMm: number;
  range: { minW: number; maxW: number } | null;
  /** The gear target sent last time, for the ramp. */
  prevGearW: number | null;
  dtSec: number;
}

/** Grades are sent rounded to 0.1 %: finer changes are noise from the profile. */
const roundGrade = (g: number) => Math.round(g * 10) / 10;

export function planTrainerOrder(i: TrainerOrderInput): TrainerOrderPlan {
  if (i.ergTargetW !== null) {
    const lo = i.range?.minW ?? 0;
    const hi = i.range?.maxW ?? Infinity;
    return { kind: 'erg', powerW: Math.round(Math.min(hi, Math.max(lo, i.ergTargetW))) };
  }
  if (i.virtualGears) {
    const next = gearTargetPowerW({
      cadenceRpm: i.cadenceRpm,
      ratio: i.gearRatio,
      wheelCircumferenceMm: i.wheelCircumferenceMm,
      gradePct: i.gradePct ?? 0,
      massKg: i.massKg,
      range: i.range,
    });
    // Not pedalling: let it go, so starting again begins at the minimum, not at a wall.
    if (next === null) return { kind: 'free' };
    return { kind: 'erg', powerW: rampTargetW(i.prevGearW, next, i.dtSec) };
  }
  if (i.gradePct !== null) return { kind: 'simulation', gradePct: roundGrade(i.gradePct) };
  return { kind: 'free' };
}

/** Whether a new plan is worth sending: something changed (grades by 0.1 %, watts by 1 W). */
export function samePlan(a: TrainerOrderPlan | null, b: TrainerOrderPlan): boolean {
  if (!a || a.kind !== b.kind) return false;
  if (a.kind === 'erg' && b.kind === 'erg') return a.powerW === b.powerW;
  if (a.kind === 'simulation' && b.kind === 'simulation') return a.gradePct === b.gradePct;
  return true;
}
