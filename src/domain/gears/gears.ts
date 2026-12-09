import { PHYSICS, resistivePowerW } from '../physics/virtualSpeed';

/**
 * Virtual gears (phase 8) for a smart trainer with a single cog, like the Van Rysel D500
 * with its one sprocket: the trainer cannot know which gear the rider would be in, so the
 * app keeps one. The virtual speed is cadence × gear ratio × wheel circumference, and the
 * power it would take to ride at that speed on the current grade (the same physics as
 * the virtual speed) is sent to the trainer as its ERG target. With the same pedalling, a
 * harder gear asks for more watts and an easier one for fewer, as on a real bike.
 */

/** Default drivetrain: a compact 50/34 with an 11–34 cassette (12 speeds). */
export const DEFAULT_DRIVETRAIN = {
  chainrings: [34, 50],
  cogs: [11, 12, 13, 14, 15, 17, 19, 21, 24, 27, 30, 34],
} as const;

/** Two gears closer than this (relative) are the same gear for the rider: one is kept. */
const MIN_STEP = 0.03;

export interface Gear {
  chainring: number;
  cog: number;
  /** Chainring teeth / cog teeth. */
  ratio: number;
}

/**
 * The gears from easiest to hardest: every chainring × cog, sorted by ratio, without the
 * ones less than 3 % harder than the gear before (on a real bike they overlap between
 * the rings, and shifting through them would feel like nothing happens).
 */
export function buildGears(
  chainrings: readonly number[] = DEFAULT_DRIVETRAIN.chainrings,
  cogs: readonly number[] = DEFAULT_DRIVETRAIN.cogs,
): Gear[] {
  const all = chainrings
    .flatMap((chainring) => cogs.map((cog) => ({ chainring, cog, ratio: chainring / cog })))
    .filter((g) => g.chainring > 0 && g.cog > 0)
    .sort((a, b) => a.ratio - b.ratio);
  const out: Gear[] = [];
  for (const g of all) {
    const last = out.at(-1);
    if (!last || g.ratio >= last.ratio * (1 + MIN_STEP)) out.push(g);
  }
  return out;
}

/** The gear to start in: the one closest to 50×19 (about 2.6), a middle gear on the flat. */
export function startGear(gears: readonly Gear[], ratio = 50 / 19): number {
  let best = 0;
  gears.forEach((g, i) => {
    if (Math.abs(g.ratio - ratio) < Math.abs((gears[best]?.ratio ?? 0) - ratio)) best = i;
  });
  return best;
}

/** One gear up (+1, harder) or down (−1, easier), never past the ends. */
export function shiftGear(index: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(index + delta)));
}

/** Speed the bike would have with this cadence and gear, in m/s. */
export function gearSpeedMs(
  cadenceRpm: number,
  ratio: number,
  wheelCircumferenceMm: number,
): number {
  if (!(cadenceRpm > 0) || !(ratio > 0) || !(wheelCircumferenceMm > 0)) return 0;
  return (cadenceRpm / 60) * ratio * (wheelCircumferenceMm / 1000);
}

export interface GearTargetInput {
  cadenceRpm: number | null;
  ratio: number;
  wheelCircumferenceMm: number;
  /** Road grade in percent. */
  gradePct: number;
  /** Rider + bike, in kg. */
  massKg: number;
  /** The trainer's supported range, if it says. */
  range?: { minW: number; maxW: number } | null;
}

/** Below this the trainer still offers a little resistance (downhill, or very easy gears). */
export const GEAR_MIN_W = 25;

/**
 * Below this cadence (starting off, or a cadence reading that is still settling) the
 * target stays at the minimum: the gear's speed is meaningless there, and a high target
 * at low cadence is a wall to push against.
 */
export const GEAR_MIN_CADENCE_RPM = 30;

/** How fast the target may change: a shift is felt within a second or two, never as a jump. */
export const GEAR_MAX_STEP_W_PER_S = 60;

/**
 * Moves the target from `prevW` towards `nextW` by at most GEAR_MAX_STEP_W_PER_S per
 * second (`dtSec` since the last one). Starts at `nextW` when there was none.
 */
export function rampTargetW(prevW: number | null, nextW: number, dtSec: number): number {
  if (prevW === null) return nextW;
  const max = GEAR_MAX_STEP_W_PER_S * Math.max(0, dtSec);
  return Math.round(prevW + Math.min(max, Math.max(-max, nextW - prevW)));
}

/**
 * The ERG target for the current gear: the power to ride at the gear's speed on this
 * grade, through the drivetrain's losses, between GEAR_MIN_W (or the trainer's minimum)
 * and the trainer's maximum; the minimum below GEAR_MIN_CADENCE_RPM. Null when the rider
 * is not pedalling: nothing is asked. Send it through `rampTargetW`.
 */
export function gearTargetPowerW(i: GearTargetInput): number | null {
  if (i.cadenceRpm === null || !(i.cadenceRpm > 0)) return null;
  const lo = Math.max(GEAR_MIN_W, i.range?.minW ?? 0);
  if (i.cadenceRpm < GEAR_MIN_CADENCE_RPM) return lo;
  const v = gearSpeedMs(i.cadenceRpm, i.ratio, i.wheelCircumferenceMm);
  const raw = resistivePowerW(v, i.massKg, i.gradePct / 100) / PHYSICS.drivetrainEfficiency;
  const hi = i.range?.maxW ?? Infinity;
  return Math.round(Math.min(hi, Math.max(lo, raw)));
}
