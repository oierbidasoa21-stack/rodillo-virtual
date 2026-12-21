import { isFresh } from '../sensors/freshness';
import type { SensorKind } from '../sensors/types';
import { useSensorsStore } from '../store/sensorsStore';
import { type Tab, useUiStore } from '../store/uiStore';
import { useNow } from './hooks/useNow';
import { HeartIcon, LogoMark, SensorsIcon, SettingsIcon, SpeedIcon, TrainerIcon } from './icons';

const SECTIONS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'Inicio' },
  { id: 'ride', label: 'Rodar' },
  { id: 'library', label: 'Sesiones' },
  { id: 'routes', label: 'Rutas' },
  { id: 'history', label: 'Historial' },
];

const SENSOR_ICONS: { kind: SensorKind; label: string; Icon: typeof HeartIcon }[] = [
  { kind: 'hr', label: 'Pulsómetro', Icon: HeartIcon },
  { kind: 'csc', label: 'Sensor de velocidad', Icon: SpeedIcon },
  { kind: 'trainer', label: 'Rodillo inteligente', Icon: TrainerIcon },
];

/**
 * The app's top bar (T23), always there: the mark and name, the sections in the middle,
 * and on the right the sensors (small monochrome icons that light up when connected and
 * sending) and the Sensores and Ajustes buttons.
 */
export default function TopBar({ ready }: { ready: boolean }) {
  const tab = useUiStore((s) => s.tab);
  const setTab = useUiStore((s) => s.setTab);
  const sensors = useSensorsStore();
  const now = useNow(1000);

  const sensorState = (kind: SensorKind) => {
    const s = sensors[kind];
    if (isFresh(s.last, now)) return 'on';
    if (s.status === 'connected' || s.status === 'connecting' || s.status === 'reconnecting')
      return 'wait';
    return 'off';
  };
  const simulated = (['hr', 'csc', 'trainer'] as const).some(
    (k) => sensors[k].source === 'simulated' && sensors[k].status !== 'disconnected',
  );

  return (
    <header className="topbar">
      <div className="topbar-in">
        <button type="button" className="brand" onClick={() => setTab('home')}>
          <LogoMark />
          <span>Rodillo Virtual</span>
        </button>
        {ready && (
          <nav className="topnav" role="tablist" aria-label="Secciones">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                role="tab"
                aria-selected={tab === s.id}
                onClick={() => setTab(s.id)}
              >
                {s.label}
              </button>
            ))}
          </nav>
        )}
        {ready && (
          <div className="topbar-right">
            <button
              type="button"
              className="sensor-icons"
              onClick={() => setTab('sensors')}
              aria-label={`Estado de los sensores: ${SENSOR_ICONS.map(({ kind, label }) => {
                const state = sensorState(kind);
                return `${label}, ${state === 'on' ? 'conectado' : state === 'wait' ? 'conectando' : 'sin conectar'}`;
              }).join('; ')}${simulated ? ' (simulados)' : ''}`}
            >
              {SENSOR_ICONS.map(({ kind, label, Icon }) => {
                const state = sensorState(kind);
                return (
                  <span
                    key={kind}
                    className={`sensor-icon si-${state}`}
                    title={`${label}: ${state === 'on' ? 'conectado' : state === 'wait' ? 'conectando…' : 'sin conectar'}`}
                  >
                    <Icon />
                  </span>
                );
              })}
              {simulated && <span className="sim-dot" title="Sensores simulados" />}
            </button>
            {/* A second tab list (T25): role="tab" must sit inside one. */}
            <div className="topbar-tabs" role="tablist" aria-label="Sensores y ajustes">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'sensors'}
                className="icon-btn icon-btn-text"
                onClick={() => setTab('sensors')}
              >
                <SensorsIcon />
                <span>Sensores</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'settings'}
                className="icon-btn icon-btn-text"
                onClick={() => setTab('settings')}
              >
                <SettingsIcon />
                <span>Ajustes</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
