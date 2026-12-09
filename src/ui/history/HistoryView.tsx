import { useState } from 'react';
import { hasKcal, hasLoad, recentTotals } from '../../domain/metrics/summary';
import { useHistoryStore } from '../../store/historyStore';
import ConfirmButton from '../ConfirmButton';
import { formatMinutes } from '../format';
import { formatKm } from '../ride/rideFormat';
import FitnessPanel from './FitnessPanel';
import SessionDetail from './SessionDetail';

const dateFormat = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short' });

export default function HistoryView() {
  const sessions = useHistoryStore((s) => s.sessions);
  const clear = useHistoryStore((s) => s.clear);
  // Captured once per mount so the 7-day window doesn't shift while rendering.
  const [now] = useState(() => Date.now());
  const [openId, setOpenId] = useState<string | null>(null);
  const open = sessions.find((s) => s.id === openId);

  if (!sessions.length) {
    return (
      <>
        <div className="page-head">
          <div>
            <h1>Historial</h1>
            <p>Tus sesiones, tu forma y tu carga.</p>
          </div>
        </div>
        <p className="note">
          Aquí aparecerá cada sesión que termines, con su duración, carga y kcal estimadas. El
          historial se guarda solo en este navegador.
        </p>
      </>
    );
  }

  const week = recentTotals(sessions, now);
  return (
    <>
      {open && <SessionDetail summary={open} onClose={() => setOpenId(null)} />}
      <div className="page-head">
        <div>
          <h1>Historial</h1>
          <p>Tus sesiones, tu forma y tu carga. Pulsa una sesión para ver su detalle.</p>
        </div>
        <ConfirmButton label="Borrar historial" onConfirm={() => void clear()} />
      </div>
      <div className="stats" style={{ marginBottom: 14 }}>
        <div className="stat">
          <div className="v num">{week.count}</div>
          <div className="l">Sesiones, últimos 7 días</div>
        </div>
        <div className="stat">
          <div className="v num">{formatMinutes(week.durationSec)}</div>
          <div className="l">Tiempo, 7 días</div>
        </div>
        <div className="stat">
          <div className="v num">{Math.round(week.load)}</div>
          <div className="l">Carga, 7 días</div>
        </div>
      </div>
      <FitnessPanel sessions={sessions} now={now} />
      <div className="sectionhead">
        <h2>Sesiones</h2>
      </div>
      <div className="card table-card scroll">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Sesión</th>
              <th>Tiempo</th>
              <th>Distancia</th>
              <th>Carga</th>
              <th>TSS (est.)</th>
              <th>kcal (est.)</th>
            </tr>
          </thead>
          <tbody>
            {[...sessions].reverse().map((s) => (
              <tr key={s.id} className="clickable" onClick={() => setOpenId(s.id)}>
                <td className="num nowrap">{dateFormat.format(s.dateMs)}</td>
                <td>
                  <button type="button" className="linklike" onClick={() => setOpenId(s.id)}>
                    {s.workoutName}
                  </button>
                  {(s.hrMeasured?.simulated || s.power?.simulated) && (
                    <span className="sim-tag" title="Datos de sensores simulados">
                      SIM.
                    </span>
                  )}
                </td>
                <td className="num">{formatMinutes(s.durationSec)}</td>
                <td className="num nowrap">{s.ride ? formatKm(s.ride.distanceM) : '—'}</td>
                <td className="num">{hasLoad(s) ? Math.round(s.load) : '—'}</td>
                <td className="num">{s.power?.tss == null ? '—' : Math.round(s.power.tss)}</td>
                <td className="num">{hasKcal(s) ? Math.round(s.kcalEstimated) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
