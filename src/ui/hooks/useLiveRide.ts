import { useMemo } from 'react';
import { curveFor } from '../../domain/trainer/curves';
import { type LiveRide, liveRide } from '../../sensors/liveRide';
import { useSensorsStore } from '../../store/sensorsStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useNow } from './useNow';

/**
 * Live power, cadence and speed: a smart trainer's measured readings first, else the
 * speed sensor with the chosen trainer curve (estimated power).
 */
export function useLiveRide(intervalMs = 500): LiveRide {
  const trainerCurve = useSettingsStore((s) => s.settings.trainer);
  const csc = useSensorsStore((s) => s.csc);
  const trainer = useSensorsStore((s) => s.trainer);
  const now = useNow(intervalMs);
  const curve = useMemo(() => curveFor(trainerCurve), [trainerCurve]);
  return liveRide({ csc, trainer }, curve, now);
}
