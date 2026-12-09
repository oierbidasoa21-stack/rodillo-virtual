import { isFresh } from '../../sensors/freshness';
import { useSensorsStore } from '../../store/sensorsStore';
import { useUiStore } from '../../store/uiStore';
import { useLiveRide } from '../hooks/useLiveRide';
import { useNow } from '../hooks/useNow';
import { formatSpeed } from './sensorText';

/** Header indicators: one per sensor, linking to the Sensores tab. */
export default function SensorChips() {
  const hr = useSensorsStore((s) => s.hr);
  const csc = useSensorsStore((s) => s.csc);
  const setTab = useUiStore((s) => s.setTab);
  const now = useNow();
  const power = useLiveRide();
  const trainer = useSensorsStore((s) => s.trainer);

  const hrLast = isFresh(hr.last, now) ? hr.last : null;
  const cscLast = isFresh(csc.last, now) ? csc.last : null;
  const trainerLast = isFresh(trainer.last, now) ? trainer.last : null;
  const sim =
    hr.source === 'simulated' || csc.source === 'simulated' || trainer.source === 'simulated';

  const hrText = hrLast
    ? `♥ ${hrLast.bpm}`
    : hr.status === 'reconnecting'
      ? 'Pulsómetro: reconectando…'
      : 'Sin pulsómetro';
  const cscText =
    cscLast?.speedKmh != null
      ? formatSpeed(cscLast.speedKmh) +
        (power.watts === null || power.wattsMeasured ? '' : ` · ${Math.round(power.watts)} W`)
      : csc.status === 'reconnecting'
        ? 'Velocidad: reconectando…'
        : 'Sin velocidad';

  return (
    <button
      type="button"
      className="chips"
      onClick={() => setTab('sensors')}
      aria-label="Estado de los sensores"
    >
      <span className={hrLast ? 'chip on' : 'chip'}>
        <span className="dot" />
        <span className="num">{hrText}</span>
      </span>
      <span className={cscLast ? 'chip on' : 'chip'}>
        <span className="dot" />
        <span className="num">{cscText}</span>
      </span>
      {(trainerLast || trainer.status !== 'disconnected') && (
        <span className={trainerLast ? 'chip on' : 'chip'}>
          <span className="dot" />
          <span className="num">
            {trainerLast?.powerW != null
              ? `Rodillo · ${Math.round(trainerLast.powerW)} W`
              : trainer.status === 'reconnecting'
                ? 'Rodillo: reconectando…'
                : 'Rodillo'}
          </span>
        </span>
      )}
      {sim && <span className="sim-tag">SIMULADO</span>}
    </button>
  );
}
