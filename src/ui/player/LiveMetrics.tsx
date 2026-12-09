import { powerStatus } from '../../domain/workout/targets';
import { type HrZone, zoneStatus } from '../../domain/zones/zones';
import { isFresh } from '../../sensors/freshness';
import { useSensorsStore } from '../../store/sensorsStore';
import { useLiveRide } from '../hooks/useLiveRide';
import { useNow } from '../hooks/useNow';
import { formatPer10s, formatSpeed } from '../sensors/sensorText';
import { POWER_STATUS_TEXT, STATUS_CLASS, STATUS_TEXT } from './zoneStatusText';

/**
 * Live heart rate against the block's zone, plus speed and cadence. Only fresh
 * readings are shown; nothing appears for a sensor that isn't sending.
 */
/** `zone` is the block's heart rate zone; null for power blocks (no in/out status). */
export default function LiveMetrics({
  zone,
  targetW = null,
}: {
  zone: HrZone | null;
  /** Power target of the block in watts, if any. */
  targetW?: number | null;
}) {
  const hr = useSensorsStore((s) => s.hr);
  const now = useNow(500);
  const power = useLiveRide();

  const hrLast = isFresh(hr.last, now) ? hr.last : null;
  if (!hrLast && power.speedKmh === null && power.cadenceRpm === null && power.watts === null) {
    return null;
  }

  // Rounded like a hand count, so e.g. 135 ppm (22.5) reads as 23.
  const status = hrLast && zone ? zoneStatus(Math.round(hrLast.bpm / 6), zone) : null;
  const powerState =
    power.watts !== null && targetW !== null ? powerStatus(power.watts, targetW) : null;
  const simulated = (!!hrLast && hr.source === 'simulated') || power.simulated;

  return (
    <div className="live" aria-live="polite">
      {hrLast && (
        <div className="live-hr">
          <span className={`bpm num ${status ? STATUS_CLASS[status] : ''}`}>{hrLast.bpm}</span>
          <span className="num">ppm · {formatPer10s(hrLast.bpm)} /10″</span>
          {status && (
            <span className={`live-status ${STATUS_CLASS[status]}`}>{STATUS_TEXT[status]}</span>
          )}
        </div>
      )}
      {power.watts !== null && (
        <div className="live-power num">
          <b className={powerState ? STATUS_CLASS[powerState] : undefined}>
            {Math.round(power.watts)}
          </b>{' '}
          W {!power.wattsMeasured && <span className="est">est.</span>}
          {powerState && (
            <span className={`live-status ${STATUS_CLASS[powerState]}`}>
              {' '}
              {POWER_STATUS_TEXT[powerState]}
            </span>
          )}
        </div>
      )}
      {(power.speedKmh !== null || power.cadenceRpm !== null) && (
        <div className="live-csc num">
          {power.speedKmh !== null && <span>{formatSpeed(power.speedKmh)}</span>}
          {power.cadenceRpm !== null && <span>{Math.round(power.cadenceRpm)} rpm</span>}
        </div>
      )}
      {simulated && <span className="sim-tag">SIMULADO</span>}
    </div>
  );
}
