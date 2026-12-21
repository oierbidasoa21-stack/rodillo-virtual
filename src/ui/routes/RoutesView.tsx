import { checkImportSize } from '../../domain/importLimits';
import { useMemo, useRef, useState } from 'react';
import { builtinRoutes } from '../../domain/route/examples';
import type { GpxPoint } from '../../domain/route/gpx';
import { buildRoute } from '../../domain/route/route';
import { routeFromLine } from '../../domain/route/routing';
import { parseTrackFile } from '../../domain/route/trackFile';
import { lineHeights } from '../../tiles/lineHeights';
import { curveFor } from '../../domain/trainer/curves';
import { BUILTIN_WORKOUTS } from '../../domain/workout/library';
import { useRoutesStore } from '../../store/routesStore';
import { useSensorsStore } from '../../store/sensorsStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useUiStore } from '../../store/uiStore';
import { useWorkoutsStore } from '../../store/workoutsStore';
import { RIDE_MODE_HINT, rideReadiness } from '../ride/rideMode';
import DemoCard from './DemoCard';
import RouteMapSheet from '../map/RouteMapSheet';
import RouteCard from './RouteCard';

export default function RoutesView() {
  const imported = useRoutesStore((s) => s.imported);
  const save = useRoutesStore((s) => s.save);
  const remove = useRoutesStore((s) => s.remove);
  const trainer = useSettingsStore((s) => s.settings.trainer);
  const cscStatus = useSensorsStore((s) => s.csc.status);
  const trainerStatus = useSensorsStore((s) => s.trainer.status);
  const startRide = useUiStore((s) => s.startRide);
  const startWorkout = useUiStore((s) => s.startWorkout);
  const custom = useWorkoutsStore((s) => s.custom);
  const workouts = useMemo(() => [...custom, ...BUILTIN_WORKOUTS], [custom]);
  const showToast = useUiStore((s) => s.showToast);
  const fileInput = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [mapOpen, setMapOpen] = useState(false);
  // A route file without heights (T25): waiting for the user to let the relief be asked.
  const [noHeights, setNoHeights] = useState<{ name: string; points: GpxPoint[] } | null>(null);
  const [askingRelief, setAskingRelief] = useState(false);

  const examples = useMemo(() => builtinRoutes(), []);
  const readiness = rideReadiness(curveFor(trainer) !== null, cscStatus, trainerStatus);

  const importRoute = async (file: File) => {
    const tooBig = checkImportSize('gpx', file.size);
    if (tooBig) return setErrors([tooBig]);
    const parsed = parseTrackFile(await file.text());
    if (!parsed.ok) return setErrors(parsed.errors);
    const name = parsed.value.name ?? file.name.replace(/\.(gpx|kml|tcx)$/i, '');
    setErrors([]);
    if (!parsed.value.hasHeights) {
      setNoHeights({ name, points: parsed.value.points });
      return;
    }
    const route = buildRoute(parsed.value.points, {
      id: `gpx-${crypto.randomUUID()}`,
      name,
      source: 'gpx',
    });
    if (!route) return setErrors(['Todos los puntos de la ruta están en el mismo sitio.']);
    await save(route);
    showToast(`Ruta importada: ${name}`);
  };

  /** Heights from the relief tiles, after the notice: the route is marked as such. */
  const heightsFromRelief = async () => {
    if (!noHeights) return;
    setAskingRelief(true);
    try {
      const h = await lineHeights(noHeights.points);
      const route = routeFromLine(noHeights.points, h.heightAt, {
        id: `gpx-${crypto.randomUUID()}`,
        name: noHeights.name,
        description: 'Altitud del relieve: el archivo no la traía.',
      });
      if (!route) {
        return setErrors(['No se ha podido obtener la altitud de la zona (¿sin conexión?).']);
      }
      setNoHeights(null);
      await save(route);
      showToast(`Ruta importada: ${noHeights.name}`);
    } catch {
      setErrors(['No se ha podido obtener la altitud de la zona (¿sin conexión?).']);
    } finally {
      setAskingRelief(false);
    }
  };

  const ride = (routeId: string) => {
    const route = [...examples, ...imported].find((r) => r.id === routeId);
    if (route && readiness.ok) startRide(route, readiness.mode);
  };

  const rideWorkout = (routeId: string, workoutId: string) => {
    const route = [...examples, ...imported].find((r) => r.id === routeId);
    const workout = workouts.find((w) => w.id === workoutId);
    if (route && workout && readiness.ok) {
      startWorkout(workout, 'normal', { route, mode: readiness.mode });
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Rutas</h1>
          <p>Recorridos con su pendiente, en 2D o en 3D: los de ejemplo o los tuyos.</p>
        </div>
        <span className="head-actions">
          <button type="button" className="btn" onClick={() => setMapOpen(true)}>
            Crear en el mapa
          </button>
          <button type="button" className="btn primary" onClick={() => fileInput.current?.click()}>
            Importar ruta
          </button>
        </span>
        <input
          ref={fileInput}
          type="file"
          accept=".gpx,.kml,.tcx,application/gpx+xml,application/vnd.google-earth.kml+xml"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void importRoute(file);
          }}
        />
      </div>
      <DemoCard routes={[...examples, ...imported]} />
      <div className="sectionhead">
        <h2>Mis rutas</h2>
      </div>
      {noHeights && (
        <div className="msg landscape-ask" role="group" aria-label="Altitud del relieve">
          <p>
            <b>{noHeights.name}</b> no trae altitud y, sin ella, no hay pendiente. Se puede sacar
            del relieve: se piden a AWS Terrain Tiles las teselas de relieve de la zona (solo la
            zona, nada de tus datos), como al descargar el paisaje. La ruta quedará marcada «Altitud
            del relieve».
          </p>
          <div className="actions">
            <button
              type="button"
              className="btn primary"
              disabled={askingRelief}
              onClick={() => void heightsFromRelief()}
            >
              {askingRelief ? 'Pidiendo altitud…' : 'Pedir la altitud'}
            </button>
            <button
              type="button"
              className="btn"
              disabled={askingRelief}
              onClick={() => setNoHeights(null)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      {errors.length > 0 && (
        <div className="msg error" role="alert">
          <p style={{ margin: '0 0 4px' }}>No se ha importado la ruta:</p>
          <ul>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      <div className={imported.length ? 'card-grid' : 'list'}>
        {imported.length ? (
          imported.map((r) => (
            <RouteCard
              key={r.id}
              route={r}
              readiness={readiness}
              workouts={workouts}
              onRide={() => ride(r.id)}
              onRideWorkout={(w) => rideWorkout(r.id, w)}
              onDelete={() => {
                void remove(r.id);
                showToast('Ruta borrada');
              }}
            />
          ))
        ) : (
          <p className="note">
            Importa una ruta (GPX, KML o TCX) de una salida tuya o de una que quieras hacer, o
            dibújala con «Crear en el mapa». Se guarda solo en este navegador.
          </p>
        )}
      </div>

      <div className="sectionhead">
        <h2>Rutas de ejemplo</h2>
      </div>
      {readiness.ok && <p className="note">{RIDE_MODE_HINT[readiness.mode]}</p>}
      <div className="card-grid">
        {examples.map((r) => (
          <RouteCard
            key={r.id}
            route={r}
            readiness={readiness}
            workouts={workouts}
            onRide={() => ride(r.id)}
            onRideWorkout={(w) => rideWorkout(r.id, w)}
          />
        ))}
      </div>
      {mapOpen && <RouteMapSheet onClose={() => setMapOpen(false)} />}
    </>
  );
}
