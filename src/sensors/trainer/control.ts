import type { PowerRange, SimulationParams, TrainerFeatures } from '../../domain/ftms/ftms';

/**
 * What the app can ask a smart trainer (phase 8), real or simulated: ERG (a target
 * power) or simulation (the road's grade, wind and resistances), and to let go.
 * Orders made while the trainer is not connected are kept and sent once it is.
 */
export interface TrainerControl {
  readonly features: TrainerFeatures | null;
  readonly range: PowerRange | null;
  setTargetPower(powerW: number): Promise<void>;
  setSimulation(params: SimulationParams): Promise<void>;
  /** Lets the trainer go free (lowest resistance): on pause and at the end. */
  release(): Promise<void>;
}

/** Road defaults from CLAUDE.md: Crr 0.005, ½ · 1.225 · CdA 0.32 ≈ 0.20 kg/m, no wind. */
export const ROAD_SIMULATION: Omit<SimulationParams, 'gradePct'> = {
  windMs: 0,
  crr: 0.005,
  cwa: 0.2,
};

/** The last order, replayed after a reconnection. */
export type TrainerOrder =
  | { kind: 'erg'; powerW: number }
  | { kind: 'simulation'; params: SimulationParams }
  | { kind: 'free' };
