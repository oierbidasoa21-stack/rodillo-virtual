import { useCallback, useMemo, useState } from 'react';
import { quotaLevel } from '../../domain/world/googleQuota';
import {
  countGoogleLoad,
  getHeightOffset,
  getIonToken,
  googleLoadsThisMonth,
  setHeightOffset,
} from '../../storage/googleLocal';
import type { GoogleMode } from '../world/World3D';

interface Options {
  /** Ajustes → Paisaje de Google. */
  enabled: boolean;
  /** The 3D view is open (the 2D one has no landscape). */
  in3d: boolean;
  /** «Medir rendimiento» measures the app's own landscapes: never Google's. */
  benchmark: boolean;
  routeId: string;
}

export interface GoogleLandscape {
  /** What World3D needs, or null to draw the app's own landscape. */
  mode: GoogleMode | null;
  /** Why the Google landscape is not shown, or a warning about the quota. */
  notice: string | null;
  heightOffsetM: number;
  setHeightOffsetM: (m: number) => void;
}

/**
 * Whether a ride shows Google's landscape (T27), and the notices around it. With the
 * mode off, or without a token, the app is as it always was. It falls back on its own
 * landscape without a connection, at 95 % of the monthly quota or if Google fails, and
 * never retries during the ride.
 */
export function useGoogleLandscape({
  enabled,
  in3d,
  benchmark,
  routeId,
}: Options): GoogleLandscape {
  // Read once when the ride opens: one session per ride.
  const [token] = useState(() => (enabled ? getIonToken() : null));
  const [startLevel] = useState(() => quotaLevel(googleLoadsThisMonth()));
  const [online] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [failed, setFailed] = useState<string | null>(null);
  const [heightOffsetM, setOffset] = useState(() => getHeightOffset(routeId));

  const onRootRequest = useCallback(() => {
    countGoogleLoad();
  }, []);
  const onFail = useCallback((reason: string) => {
    setFailed((prev) => prev ?? reason);
  }, []);
  const setHeightOffsetM = useCallback(
    (m: number) => {
      const v = Math.round(Math.max(-30, Math.min(30, m)) * 10) / 10;
      setOffset(v);
      setHeightOffset(routeId, v);
    },
    [routeId],
  );

  const wanted = enabled && !!token && in3d && !benchmark;
  const blocked = !online || startLevel === 'stop' || failed !== null;
  const mode = useMemo<GoogleMode | null>(
    () => (wanted && !blocked && token ? { token, heightOffsetM, onRootRequest, onFail } : null),
    [wanted, blocked, token, heightOffsetM, onRootRequest, onFail],
  );

  let notice: string | null = null;
  if (enabled && !benchmark && in3d) {
    if (!token)
      notice =
        'Paisaje de Google: falta el token de Cesium ion en Ajustes. Se ve el paisaje de la app.';
    else if (!online)
      notice =
        'Sin conexión: el paisaje de Google no se puede usar sin conexión. Se ve el de la app.';
    else if (startLevel === 'stop')
      notice =
        'Paisaje de Google: este navegador ya ha abierto el 95 % del cupo del mes. Se ve el paisaje de la app hasta el mes que viene.';
    else if (failed)
      notice = `No se ha podido abrir el paisaje de Google (${failed || 'error desconocido'}). Se ve el de la app; no se vuelve a intentar en esta salida.`;
    else if (startLevel === 'warn')
      notice =
        'Paisaje de Google: este navegador lleva más del 80 % del cupo del mes. Mira tu panel de Cesium ion.';
  }
  return { mode, notice, heightOffsetM, setHeightOffsetM };
}
