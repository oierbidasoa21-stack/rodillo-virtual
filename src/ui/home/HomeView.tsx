import { useMemo, useState } from 'react';
import { weeklyTotals } from '../../domain/metrics/fitness';
import { localDate, nextPlanDay } from '../../domain/plan/plan';
import { builtinRoutes } from '../../domain/route/examples';
import { useHistoryStore } from '../../store/historyStore';
import { usePlansStore } from '../../store/plansStore';
import { useRoutesStore } from '../../store/routesStore';
import { useUiStore } from '../../store/uiStore';
import BackupReminder from '../BackupReminder';
import { formatMinutes } from '../format';
import { useQuickRide } from '../hooks/useQuickRide';
import hero from './hero.jpg';
import HomeTile from './HomeTile';
import Onboarding from './Onboarding';

/**
 * The main menu (T23): a large scene from the app's own 3D world with «Empezar a rodar»,
 * and big cards that lead to each part: a free ride, the next workout, a route and your
 * week. No zone colours here: they only appear where they inform.
 */
export default function HomeView() {
  const sessions = useHistoryStore((s) => s.sessions);
  const plan = usePlansStore((s) => s.plans.at(-1));
  const imported = useRoutesStore((s) => s.imported);
  const setTab = useUiStore((s) => s.setTab);
  const startWorkout = useUiStore((s) => s.startWorkout);
  const quickRide = useQuickRide();
  // Fixed while the panel is open: enough for a page that shows days, not seconds.
  const [now] = useState(() => Date.now());

  const day = plan ? nextPlanDay(plan.days, sessions, localDate(now)) : undefined;
  const week = useMemo(() => weeklyTotals(sessions, now, 1)[0], [sessions, now]);
  const route = imported.at(-1) ?? builtinRoutes()[0];

  return (
    <div className="home">
      <Onboarding />
      <BackupReminder where="home" />
      <section className="hero" aria-labelledby="hero-title">
        <img className="hero-img" src={hero} alt="" />
        <div className="hero-in">
          <span className="hero-kicker">Rodillo Virtual</span>
          <h2 id="hero-title">¿Salimos a rodar?</h2>
          <p>Rutas con su pendiente, sesiones por zonas y tu rodillo, en tu ordenador.</p>
          <div className="hero-actions">
            <button type="button" className="btn primary btn-xl" onClick={() => setTab('ride')}>
              Empezar a rodar
            </button>
            <button type="button" className="btn btn-xl btn-glass" onClick={quickRide}>
              Sesión libre
            </button>
          </div>
        </div>
      </section>

      <div className="tiles">
        <HomeTile
          kicker="Sesión libre"
          title="Rueda a tu aire"
          detail="Sin bloques ni objetivos, por una ruta de ejemplo."
          action="Empezar"
          onClick={quickRide}
        />
        <HomeTile
          kicker="Workout"
          title={day?.workout ? day.title : 'Elige una sesión'}
          detail={
            day?.workout
              ? `Próxima del plan «${plan?.name ?? ''}».`
              : plan
                ? 'El plan no tiene más sesiones.'
                : 'Biblioteca de sesiones por zonas o por potencia.'
          }
          action={day?.workout ? 'Empezar' : 'Ver sesiones'}
          onClick={() => (day?.workout ? startWorkout(day.workout) : setTab('library'))}
        />
        <HomeTile
          kicker="Ruta"
          title={route?.name ?? 'Rutas'}
          detail={
            route
              ? `${(route.distanceM / 1000).toFixed(1).replace('.', ',')} km`
              : 'Importa un GPX.'
          }
          action="Ver rutas"
          onClick={() => setTab('routes')}
        />
        <HomeTile
          kicker="Mi semana"
          title={
            week?.sessions
              ? `${week.sessions} ${week.sessions === 1 ? 'sesión' : 'sesiones'}`
              : 'Nada aún'
          }
          detail={
            week?.sessions
              ? `${formatMinutes(week.durationSec)} · carga ${Math.round(week.load)}`
              : 'Tus sesiones de esta semana saldrán aquí.'
          }
          action="Ver historial"
          onClick={() => setTab('history')}
        />
      </div>
    </div>
  );
}
