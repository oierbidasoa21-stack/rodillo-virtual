import { useEffect, useRef } from 'react';
import { curveFor } from '../../domain/trainer/curves';
import { type TrainerOrderPlan, planTrainerOrder, samePlan } from '../../domain/gears/trainerOrder';
import { liveRide } from '../../sensors/liveRide';
import { sensorManager } from '../../sensors/manager';
import { ROAD_SIMULATION } from '../../sensors/trainer/control';
import { useGearsStore } from '../../store/gearsStore';
import { useSensorsStore } from '../../store/sensorsStore';
import { useSettingsStore } from '../../store/settingsStore';

/** How often the app re-decides what to ask the trainer. */
export const TRAINER_ORDER_MS = 1000;

export interface TrainerControlInput {
  /** Running (not paused, not finished, not the demo). */
  active: boolean;
  /** The road's grade on a route, else null. */
  gradePct: number | null;
  /** The block's power target (sessions by power with an FTP), else null. */
  ergTargetW: number | null;
}

/**
 * Drives a connected smart trainer (phase 8) once a second while `active`: ERG in power
 * blocks, the virtual gear's power or the route's grade otherwise (`planTrainerOrder`).
 * Only what changed is sent. On pause, at the end and when the screen closes, the trainer
 * is let go. Without a trainer it does nothing.
 */
export function useTrainerControl(input: TrainerControlInput): void {
  const latest = useRef(input);
  // Every session starts in the middle gear.
  useEffect(() => useGearsStore.getState().reset(), []);
  useEffect(() => {
    latest.current = input;
  });

  useEffect(() => {
    if (!input.active) return;
    let sent: TrainerOrderPlan | null = null;
    let prevGearW: number | null = null;
    let lastMs = Date.now();
    const step = () => {
      const trainer = sensorManager.trainer();
      if (!trainer) {
        sent = null;
        prevGearW = null;
        return;
      }
      const now = Date.now();
      const dtSec = (now - lastMs) / 1000;
      lastMs = now;
      const { settings } = useSettingsStore.getState();
      const { gears, index } = useGearsStore.getState();
      const live = liveRide(useSensorsStore.getState(), curveFor(settings.trainer), now);
      const { gradePct, ergTargetW } = latest.current;
      const plan = planTrainerOrder({
        ergTargetW,
        gradePct,
        virtualGears: settings.virtualGears,
        gearRatio: gears[index]?.ratio ?? 50 / 17,
        cadenceRpm: live.cadenceRpm,
        massKg: settings.athlete.weightKg + settings.athlete.bikeWeightKg,
        wheelCircumferenceMm: settings.athlete.wheelCircumferenceMm,
        range: trainer.range,
        prevGearW,
        dtSec,
      });
      // Only gear targets ramp; an ERG block or the grade starts the ramp afresh.
      prevGearW = plan.kind === 'erg' && ergTargetW === null ? plan.powerW : null;
      if (samePlan(sent, plan)) return;
      sent = plan;
      if (plan.kind === 'erg') void trainer.setTargetPower(plan.powerW);
      else if (plan.kind === 'simulation')
        void trainer.setSimulation({ ...ROAD_SIMULATION, gradePct: plan.gradePct });
      else void trainer.release();
    };
    step();
    const timer = setInterval(step, TRAINER_ORDER_MS);
    return () => {
      clearInterval(timer);
      void sensorManager.trainer()?.release();
    };
  }, [input.active]);
}
