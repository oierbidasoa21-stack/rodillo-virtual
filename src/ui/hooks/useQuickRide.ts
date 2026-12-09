import { builtinRoutes } from '../../domain/route/examples';
import { curveFor } from '../../domain/trainer/curves';
import { useSensorsStore } from '../../store/sensorsStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useUiStore } from '../../store/uiStore';
import { rideReadiness } from '../ride/rideMode';

/**
 * «Sesión libre» (T23): ride the first example route with no workout, if the sensors
 * allow it; otherwise go to Sensores and say what is missing.
 */
export function useQuickRide(): () => void {
  const trainerCurve = useSettingsStore((s) => s.settings.trainer);
  const csc = useSensorsStore((s) => s.csc.status);
  const trainer = useSensorsStore((s) => s.trainer.status);
  const startRide = useUiStore((s) => s.startRide);
  const setTab = useUiStore((s) => s.setTab);
  const showToast = useUiStore((s) => s.showToast);
  return () => {
    const ready = rideReadiness(curveFor(trainerCurve) !== null, csc, trainer);
    const route = builtinRoutes()[0];
    if (ready.ok && route) return startRide(route, ready.mode);
    setTab('sensors');
    showToast(ready.ok ? 'No hay rutas de ejemplo.' : (ready.missing[0] ?? 'Conecta un sensor.'));
  };
}
