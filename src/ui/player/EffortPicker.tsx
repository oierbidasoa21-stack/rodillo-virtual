import { RPE_VALUES, isRpe, rpeLabel } from '../../domain/metrics/rpe';
import { useHistoryStore } from '../../store/historyStore';

/**
 * «¿Cómo de duro ha sido?» 1–10 for a saved session (phase 15b, T20). Optional:
 * the user's own feeling, which zone suggestions use as a hint. Pressing the
 * chosen value again clears it.
 */
export default function EffortPicker({ sessionId }: { sessionId: string }) {
  const rpe = useHistoryStore((s) => s.sessions.find((x) => x.id === sessionId)?.rpe);
  const setRpe = useHistoryStore((s) => s.setRpe);
  const chosen = isRpe(rpe) ? rpe : null;
  return (
    <div className="card effort" role="group" aria-label="Esfuerzo percibido">
      <div className="effort-head">
        <b>¿Cómo de duro ha sido?</b>
        <span className="note">
          {chosen
            ? `${chosen}/10 · ${rpeLabel(chosen)}`
            : 'Opcional: de 1 (muy suave) a 10 (máximo)'}
        </span>
      </div>
      <div className="effort-row">
        {RPE_VALUES.map((v) => (
          <button
            key={v}
            type="button"
            className={v === chosen ? 'btn primary' : 'btn'}
            aria-pressed={v === chosen}
            aria-label={`${v}: ${rpeLabel(v)}`}
            onClick={() => void setRpe(sessionId, v === chosen ? null : v)}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
