import type { RideMode } from '../../domain/route/ride';
import type { SensorStatus } from '../../sensors/types';

export type RideReadiness = { ok: true; mode: RideMode } | { ok: false; missing: string[] };

/**
 * Routes always need a speed sensor. With a trainer curve the ride uses power and
 * physics; without one it moves by wheel speed and the slope is only shown.
 */
export function rideReadiness(
  hasCurve: boolean,
  speedSensor: SensorStatus,
  smartTrainer: SensorStatus = 'disconnected',
): RideReadiness {
  // A smart trainer measures the power itself (phase 8): no curve or speed sensor needed.
  if (smartTrainer === 'connected' || smartTrainer === 'reconnecting')
    return { ok: true, mode: 'power' };
  if (speedSensor !== 'connected' && speedSensor !== 'reconnecting') {
    return {
      ok: false,
      missing: ['Conecta el sensor de velocidad o el rodillo inteligente en Sensores.'],
    };
  }
  return { ok: true, mode: hasCurve ? 'power' : 'wheel' };
}

export const RIDE_MODE_LABEL: Readonly<Record<RideMode, string>> = {
  power: 'Modo potencia',
  wheel: 'Modo velocidad de rueda · sin potencia',
};

export const RIDE_MODE_HINT: Readonly<Record<RideMode, string>> = {
  power:
    'La velocidad sale de tu potencia (la del rodillo inteligente o la estimada), tu peso y la pendiente.',
  wheel:
    'Sin rodillo elegido no hay potencia: avanzas a la velocidad de tu rueda y la pendiente solo se muestra.',
};
