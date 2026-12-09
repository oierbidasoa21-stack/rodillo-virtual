import {
  type PowerRange,
  type SimulationParams,
  type TrainerFeatures,
  encodeIndoorBikeData,
  encodeSimulation,
  encodeTargetPower,
  parseControlOrder,
  parseIndoorBikeData,
} from '../../domain/ftms/ftms';
import { PHYSICS, resistivePowerW } from '../../domain/physics/virtualSpeed';
import { ROAD_SIMULATION, type TrainerControl, type TrainerOrder } from '../trainer/control';
import { type SimClock, lagFactor, realClock } from './clock';
import { SimulatedSensor } from './simulatedSensor';

export interface SimTrainerControls {
  cadenceRpm: number;
  /** Rider + bike, for the simulation mode's physics. */
  massKg: number;
  wheelCircumferenceMm: number;
}

/** The one real cog the simulated trainer has, with a 50-tooth chainring. */
export const SIM_TRAINER_RATIO = 50 / 17;
const CADENCE_TAU_SEC = 2;
/** How fast the simulated ERG reaches its target: a real one takes a few seconds. */
const ERG_TAU_SEC = 2.5;

/**
 * Smart trainer for developing without hardware (phase 8). The rider holds the cadence of
 * Ajustes → Desarrollo on the trainer's one cog. In simulation mode the power is what that
 * wheel speed costs on the grade it was sent (more uphill, less downhill); in ERG it moves
 * towards the target. Orders and readings go through the real FTMS encoders and decoders.
 */
export class SimulatedTrainer extends SimulatedSensor<'trainer'> implements TrainerControl {
  readonly features: TrainerFeatures = {
    cadence: true,
    powerMeasurement: true,
    powerTarget: true,
    simulation: true,
  };
  readonly range: PowerRange = { minW: 0, maxW: 1500, stepW: 1 };
  private cadenceRpm = 0;
  private powerW = 0;
  private order: TrainerOrder = { kind: 'free' };

  constructor(
    private readonly controls: () => SimTrainerControls,
    clock: SimClock = realClock,
  ) {
    super('trainer', 'Rodillo simulado', clock);
  }

  /** The last order, for tests and the developer panel. */
  get currentOrder(): TrainerOrder {
    return this.order;
  }

  setTargetPower(powerW: number): Promise<void> {
    return this.receive(encodeTargetPower(powerW));
  }

  setSimulation(params: SimulationParams): Promise<void> {
    return this.receive(encodeSimulation(params));
  }

  release(): Promise<void> {
    return this.receive(encodeSimulation({ ...ROAD_SIMULATION, gradePct: 0 }));
  }

  /** Reads an order as the real trainer would, from its bytes. */
  private receive(bytes: DataView): Promise<void> {
    const o = parseControlOrder(bytes);
    if (o.op === 'targetPower') this.order = { kind: 'erg', powerW: o.powerW };
    else if (o.op === 'simulation') this.order = { kind: 'simulation', params: o.params };
    return Promise.resolve();
  }

  protected reset(): void {
    this.cadenceRpm = 0;
    this.powerW = 0;
  }

  protected tick(dtSec: number): void {
    const c = this.controls();
    this.cadenceRpm += (c.cadenceRpm - this.cadenceRpm) * lagFactor(dtSec, CADENCE_TAU_SEC);
    const speedMs = (this.cadenceRpm / 60) * SIM_TRAINER_RATIO * (c.wheelCircumferenceMm / 1000);
    let target: number;
    if (this.order.kind === 'erg') {
      target = this.cadenceRpm > 0 ? this.order.powerW : 0;
    } else {
      const gradePct = this.order.kind === 'simulation' ? this.order.params.gradePct : 0;
      target =
        Math.max(0, resistivePowerW(speedMs, c.massKg, gradePct / 100)) /
        PHYSICS.drivetrainEfficiency;
    }
    target = Math.min(this.range.maxW, Math.max(this.range.minW, target));
    this.powerW += (target - this.powerW) * lagFactor(dtSec, ERG_TAU_SEC);
    const packet = encodeIndoorBikeData({
      speedKmh: speedMs * 3.6,
      cadenceRpm: this.cadenceRpm,
      powerW: this.powerW,
    });
    const d = parseIndoorBikeData(packet);
    this.emit({ atMs: this.clock.now(), ...d });
  }
}
