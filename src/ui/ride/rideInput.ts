import type { RideInput, RideMode } from '../../domain/route/ride';
import { curveFor } from '../../domain/trainer/curves';
import { liveRide } from '../../sensors/liveRide';
import { useSensorsStore } from '../../store/sensorsStore';
import { useSettingsStore } from '../../store/settingsStore';

/**
 * What moves the rider right now: power (a smart trainer's, measured, or estimated from
 * the speed sensor) and mass in power mode, or the wheel speed in wheel mode. Also
 * returns the watts used, for recording.
 */
export function currentRideInput(
  mode: RideMode,
  nowMs: number,
): { input: RideInput; watts: number | null } {
  const { settings } = useSettingsStore.getState();
  const live = liveRide(useSensorsStore.getState(), curveFor(settings.trainer), nowMs);
  if (mode === 'power') {
    const massKg = settings.athlete.weightKg + settings.athlete.bikeWeightKg;
    return { input: { mode, powerW: live.watts, massKg }, watts: live.watts };
  }
  return { input: { mode, wheelSpeedKmh: live.speedKmh }, watts: null };
}
