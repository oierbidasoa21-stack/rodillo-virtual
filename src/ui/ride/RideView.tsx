import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { beep, unlockAudio } from '../../audio/beeper';
import type { SessionSummary } from '../../domain/metrics/summary';
import { positionAt } from '../../domain/route/position';
import { type RideMode, type RideState, advanceRide, startRide } from '../../domain/route/ride';
import type { Route } from '../../domain/route/route';
import { routeInputOf } from '../../recording/recorder';
import { type SessionSnapshot, summaryFromSnapshot } from '../../recording/session';
import { useSensorsStore } from '../../store/sensorsStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useUiStore } from '../../store/uiStore';
import ConfirmButton from '../ConfirmButton';
import { useInProgressSaver } from '../hooks/useInProgressSaver';
import { usePlayerClock } from '../hooks/usePlayerClock';
import { useVoiceCoach } from '../hooks/useVoiceCoach';
import { useSessionRecorder } from '../hooks/useSessionRecorder';
import { useWakeLock } from '../hooks/useWakeLock';
import SensorAlerts from '../player/SensorAlerts';
import Summary from '../player/Summary';
import ElevationProfile from './ElevationProfile';
import MiniMap from './MiniMap';
import ModeBadge from './ModeBadge';
import FullscreenButton from '../FullscreenButton';
import { useFullscreen } from '../hooks/useFullscreen';
import { usePlayerKeys } from '../hooks/usePlayerKeys';
import KeysHelp from '../player/KeysHelp';
import GhostChip from './GhostChip';
import RideHud from './RideHud';
import { storage } from '../../storage/repositories';
import { useHistoryStore } from '../../store/historyStore';
import {
  type Ghost,
  bestRideOn,
  gapToGhostSec,
  ghostDistanceAt,
  ghostFrom,
  ghostSpeedAt,
} from '../../recording/ghost';
import { currentRideInput } from './rideInput';
import GearControl from './GearControl';
import { useTrainerControl } from '../hooks/useTrainerControl';
import { RIDE_MODE_HINT } from './rideMode';
import { downloadOnSave, saveFinishedSession } from '../session/saveSession';
import StravaCard from '../session/StravaCard';
import { isSimulatedSession, sessionFile } from '../../recording/sessionFile';
import { downloadText } from '../download';
import { hasWebGL } from '../world/webgl';
import ErrorBoundary from '../ErrorBoundary';
import type { PerfProbeHandle } from '../world/PerfProbe';
import PerfReport from './PerfReport';
import { useBenchmark } from './useBenchmark';
import { useGoogleLandscape } from './useGoogleLandscape';
import { GRAPHICS_QUALITY_LABEL } from '../../domain/world/quality';
import ErrorPanel from '../ErrorPanel';
import { TIME_OF_DAY_LABEL, type TimeOfDay } from '../world/timeOfDay';
import { buildingsPlan } from '../../domain/buildings/official';
import { useRoutesStore } from '../../store/routesStore';
import { gapsText, landscapeGaps } from '../routes/landscapeGaps';

// Three.js is big: the 3D view loads only when it is first shown.
const World3D = lazy(() => import('../world/World3D'));

const HOURS: TimeOfDay[] = ['morning', 'noon', 'evening'];
const GHOST_DAY = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

/** Constant power the demo rides at, with the usual physics. */
const DEMO_WATTS = 200;

type Status = 'ready' | 'running' | 'paused';
type RideSnapshot = Extract<SessionSnapshot, { kind: 'ride' }>;

/**
 * Free ride on a route: 3D world (or the 2D race view) with the HUD, elevation
 * profile and minimap. In demo mode it rides by itself at a simulated power and
 * saves nothing.
 */
export default function RideView({
  route,
  mode,
  resume = null,
  demo = false,
  benchmark = false,
}: {
  route: Route;
  mode: RideMode;
  /** Session saved in progress to continue; it opens paused. */
  resume?: RideSnapshot | null;
  /** Rides at DEMO_WATTS simulated, without sensors; nothing is recorded or saved. */
  demo?: boolean;
  /** «Medir rendimiento» (T26): a demo that measures the 3D and ends in a report. */
  benchmark?: boolean;
}) {
  const stopRide = useUiStore((s) => s.stopRide);
  const setTab = useUiStore((s) => s.setTab);
  const simulated = useSensorsStore((s) => s.csc.source === 'simulated');
  const cscLast = useSensorsStore((s) => s.csc.last);
  const [webgl] = useState(hasWebGL);
  const [view, setView] = useState<'3d' | '2d'>(webgl ? '3d' : '2d');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('morning');
  const graphicsQuality = useSettingsStore((s) => s.settings.graphicsQuality);
  const autoQuality = useSettingsStore((s) => s.settings.autoQuality);
  // Real landscape or the invented world (T25), and what the landscape is missing.
  const landscape = useRoutesStore((s) =>
    route.source === 'gpx' ? s.landscapes[route.id] : undefined,
  );
  const askToCompleteLandscape = useUiStore((s) => s.askToCompleteLandscape);
  const needsBuildings = useMemo(
    () => route.source === 'gpx' && buildingsPlan(route.points).length > 0,
    [route],
  );
  const missing = landscape ? gapsText(landscapeGaps(landscape, needsBuildings)) : null;
  const showFps = useSettingsStore((s) => s.settings.showFps);
  const cameraDistance = useSettingsStore((s) => s.settings.cameraDistance);
  const fpsLimit = useSettingsStore((s) => s.settings.fpsLimit);
  // The Google landscape (T27): only in 3D, with a token, a connection and quota left.
  const googleTiles = useSettingsStore((s) => s.settings.googleTiles);
  const google = useGoogleLandscape({
    enabled: googleTiles,
    in3d: view === '3d',
    benchmark,
    routeId: route.id,
  });
  // «Medir rendimiento» (T26): the chosen level, fixed, so the figures are comparable.
  const probeRef = useRef<PerfProbeHandle | null>(null);
  const bench = useBenchmark(probeRef, {
    active: benchmark,
    // A route of the user's is personal: the report, which is pasted elsewhere, does not name it.
    routeLabel:
      route.source !== 'gpx'
        ? `${route.name} (inventada)`
        : landscape
          ? 'ruta propia con paisaje real'
          : 'ruta propia',
    realLandscape: !!landscape,
    qualityLabel: GRAPHICS_QUALITY_LABEL[graphicsQuality],
  });

  const [status, setStatus] = useState<Status>(demo ? 'running' : resume ? 'paused' : 'ready');
  const [ride, setRide] = useState<RideState>(() => resume?.ride ?? startRide());
  const rideRef = useRef(ride);
  const recorder = useSessionRecorder(resume?.recorder ?? null);
  const [result, setResult] = useState<{
    summary: SessionSummary;
    saved: boolean;
    downloaded: string | null;
  } | null>(null);

  const snapshot = (): RideSnapshot => ({
    kind: 'ride',
    savedAtMs: Date.now(),
    route,
    mode,
    ride: rideRef.current,
    recorder: recorder.ref.current,
  });

  const voice = useVoiceCoach(route);
  const {
    ref: fullscreenRef,
    active: fullscreenOn,
    toggle: toggleFullscreen,
    supported: fullscreenSupported,
  } = useFullscreen<HTMLDivElement>();

  // Your fastest earlier ride on this route, replayed from its recording.
  const sessions = useHistoryStore((s) => s.sessions);
  const best = useMemo(() => bestRideOn(sessions, route.id), [sessions, route.id]);
  const [ghost, setGhost] = useState<Ghost | null>(null);
  useEffect(() => {
    if (!best) return;
    let alive = true;
    void storage.getRecording(best.id).then((rec) => {
      if (alive && rec) setGhost(ghostFrom(best.id, best.dateMs, rec.samples));
    });
    return () => {
      alive = false;
    };
  }, [best]);
  const ghostNow = ghost
    ? {
        distanceM: ghostDistanceAt(ghost, ride.elapsedSec),
        speedMs: ghostSpeedAt(ghost, ride.elapsedSec),
        gapSec: gapToGhostSec(ghost, ride.distanceM, ride.elapsedSec),
        label: `Tú · ${GHOST_DAY.format(ghost.dateMs)}`,
      }
    : null;

  const finish = () => {
    if (demo) return; // the demo stops where it is and saves nothing
    const { settings } = useSettingsStore.getState();
    const summary = summaryFromSnapshot(snapshot(), {
      id: crypto.randomUUID(),
      dateMs: Date.now(),
      weightKg: settings.athlete.weightKg,
      ftpW: settings.athlete.ftp?.watts ?? null,
    });
    const saved = saveFinishedSession(summary, recorder.ref.current);
    if (settings.beeps) {
      beep(880, 150);
      beep(1175, 150, 0.18);
      beep(1568, 300, 0.36);
    }
    voice.finished(summary);
    setResult({ summary, saved, downloaded: downloadOnSave(summary, recorder.ref.current, saved) });
  };

  const running = status === 'running';
  usePlayerClock(running, (dt) => {
    const { settings } = useSettingsStore.getState();
    const input = demo
      ? {
          mode: 'power' as const,
          powerW: DEMO_WATTS,
          massKg: settings.athlete.weightKg + settings.athlete.bikeWeightKg,
        }
      : currentRideInput(mode, Date.now()).input;
    const next = advanceRide(rideRef.current, route, dt, input);
    rideRef.current = next;
    if (!demo) recorder.tick(dt, routeInputOf(route, next, false));
    setRide(next);
    voice.routeTick(next.distanceM);
    if (next.finished) {
      setStatus('paused');
      finish();
    }
  });
  useWakeLock(running);
  // Saved every 10 s, on pause and when the tab hides, until the summary.
  useInProgressSaver(!demo && status !== 'ready' && !result, running, snapshot);
  // A smart trainer follows the road (or the virtual gears) while riding (phase 8).
  useTrainerControl({
    active: running && !demo,
    gradePct: positionAt(route, ride.distanceM).grade * 100,
    ergTargetW: null,
  });

  // Keyboard shortcuts (T25): «?» lists them.
  const [keysHelp, setKeysHelp] = useState(false);
  usePlayerKeys({
    play: () => {
      if (result) return;
      unlockAudio();
      setStatus((s) => (s === 'running' ? 'paused' : 'running'));
    },
    view: () => {
      if (!result && webgl && !benchmark) setView((v) => (v === '3d' ? '2d' : '3d'));
    },
    help: () => setKeysHelp((v) => !v),
    close: () => setKeysHelp(false),
  });

  const close = () => {
    stopRide();
    setTab('routes');
  };

  if (result) {
    return (
      <div className="overlay">
        <Summary summary={result.summary} saved={result.saved} onClose={close}>
          {result.saved && (
            <StravaCard
              simulated={isSimulatedSession(result.summary)}
              downloaded={result.downloaded}
              onDownload={() => {
                const f = sessionFile(result.summary, recorder.ref.current.recording);
                downloadText(f.fileName, f.content, f.type);
              }}
            />
          )}
        </Summary>
      </div>
    );
  }

  const here = positionAt(route, ride.distanceM);
  const label = running ? 'Pausa' : status === 'ready' ? 'Empezar' : 'Reanudar';
  const in3d = view === '3d';
  // Only for the pedalling animation; null pedals at a natural cadence.
  const cadence = !demo && cscLast?.cadenceRpm != null ? cscLast.cadenceRpm : null;
  const hud = (
    <RideHud
      mode={demo ? 'power' : mode}
      grade={here.grade}
      speedKmh={ride.speedMs * 3.6}
      distanceM={ride.distanceM}
      totalM={route.distanceM}
      ascentM={ride.ascentM}
      elapsedSec={ride.elapsedSec}
      {...(demo ? { demoWatts: DEMO_WATTS } : {})}
    />
  );

  return (
    <div className="overlay" ref={fullscreenRef}>
      <div className={in3d ? 'sheet ride ride-3d' : 'sheet ride'}>
        <div className="sheet-top">
          <h2>
            {route.name}
            {in3d && (
              <span className={`pill world-kind${landscape || google.mode ? ' world-real' : ''}`}>
                {google.mode ? 'Paisaje de Google' : landscape ? 'Paisaje real' : 'Mundo inventado'}
              </span>
            )}
          </h2>
          <span className="ride-badges">
            {demo ? (
              <span className="mode-badge mode-demo" role="status">
                {benchmark ? 'MEDICIÓN' : 'DEMO'} · {DEMO_WATTS} W simulados · no se guarda
              </span>
            ) : (
              <ModeBadge mode={mode} simulated={simulated} />
            )}
            {in3d && (
              <select
                className="time-of-day"
                aria-label="Hora del día"
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value as TimeOfDay)}
              >
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {TIME_OF_DAY_LABEL[h]}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              className="btn"
              aria-label="Atajos de teclado"
              title="Atajos de teclado (?)"
              onClick={() => setKeysHelp(true)}
            >
              ?
            </button>
            <FullscreenButton
              active={fullscreenOn}
              supported={fullscreenSupported}
              onToggle={toggleFullscreen}
            />
            <button
              type="button"
              className="btn"
              disabled={!webgl || benchmark}
              title={webgl ? undefined : 'Este navegador no puede mostrar 3D (sin WebGL)'}
              onClick={() => setView(in3d ? '2d' : '3d')}
            >
              {in3d ? 'Vista 2D' : 'Vista 3D'}
            </button>
          </span>
        </div>
        {!demo && status === 'ready' && <p className="note">{RIDE_MODE_HINT[mode]}</p>}
        {!webgl && <p className="note">Este navegador no puede mostrar la vista 3D (sin WebGL).</p>}
        {demo && ride.finished && <p className="note">Demo terminada: has llegado al final.</p>}
        {google.notice && (
          <p className="note google-notice" role="status">
            {google.notice}
          </p>
        )}
        {google.mode && (
          <div
            className="google-height"
            aria-label="Altura de la carretera sobre el paisaje de Google"
          >
            <span className="note">
              Carretera: {google.heightOffsetM > 0 ? '+' : ''}
              {google.heightOffsetM.toLocaleString('es-ES', { minimumFractionDigits: 1 })} m
            </span>
            <button
              type="button"
              className="btn"
              onClick={() => google.setHeightOffsetM(google.heightOffsetM - 0.5)}
            >
              Bajar
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => google.setHeightOffsetM(google.heightOffsetM + 0.5)}
            >
              Subir
            </button>
          </div>
        )}
        {benchmark && bench.kind !== 'done' && (
          <p className="note bench-status" role="status">
            {bench.kind === 'failed'
              ? 'No se ha podido medir: el 3D no ha dibujado ningún fotograma.'
              : bench.kind === 'measuring'
                ? `Midiendo el rendimiento: quedan ${bench.secondsLeft} s. Deja la ventana así, sin cambiar de pestaña.`
                : 'Preparando la medición del 3D…'}
          </p>
        )}

        {in3d && missing && (
          <p className="note world-missing">
            {missing}{' '}
            {demo ? (
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  stopRide();
                  askToCompleteLandscape(route.id);
                }}
              >
                Completar en Rutas
              </button>
            ) : (
              'Puedes completarlo en Rutas, al terminar.'
            )}
          </p>
        )}

        {!demo && <SensorAlerts />}

        {in3d ? (
          <div className="world-stage">
            {/* A failed 3D (WebGL lost, its code not downloaded) never stops the ride (T25). */}
            <ErrorBoundary
              fallback={(error, reset) => (
                <ErrorPanel
                  error={error}
                  onRetry={reset}
                  note="La sesión sigue: puedes seguir rodando en la vista 2D."
                  actions={
                    <button type="button" className="btn primary" onClick={() => setView('2d')}>
                      Seguir en 2D
                    </button>
                  }
                />
              )}
            >
              <Suspense fallback={<p className="world-loading">Cargando el mundo 3D…</p>}>
                <World3D
                  route={route}
                  distanceM={ride.distanceM}
                  speedMs={ride.speedMs}
                  cadenceRpm={cadence}
                  running={running}
                  timeOfDay={timeOfDay}
                  quality={graphicsQuality}
                  autoQuality={autoQuality && !benchmark}
                  showFps={showFps && !benchmark}
                  cameraDistance={cameraDistance}
                  fpsLimit={benchmark ? 'auto' : fpsLimit}
                  {...(benchmark ? { probeRef } : {})}
                  ghost={ghostNow}
                  google={google.mode}
                />
              </Suspense>
            </ErrorBoundary>
            <div className="world-hud">
              {hud}
              {ghost && ghostNow && <GhostChip gapSec={ghostNow.gapSec} dateMs={ghost.dateMs} />}
            </div>
          </div>
        ) : (
          <>
            {hud}
            {ghost && ghostNow && <GhostChip gapSec={ghostNow.gapSec} dateMs={ghost.dateMs} />}
          </>
        )}

        {!demo && <GearControl />}

        <div className="ride-graphs">
          <div className="card ride-profile">
            <span className="tag">Perfil · próximos 500 m resaltados</span>
            <ElevationProfile
              route={route}
              positionM={ride.distanceM}
              ghostM={ghostNow ? ghostNow.distanceM % route.distanceM : null}
              ghostGapSec={ghostNow?.gapSec ?? null}
              height={in3d ? 80 : 150}
            />
          </div>
          {/* Hidden with Google's landscape: it looks close enough to a map (T27). */}
          {!google.mode && (
            <div className="card ride-map">
              <span className="tag">Recorrido</span>
              <MiniMap route={route} at={here} height={in3d ? 90 : 170} />
            </div>
          )}
        </div>

        <div className="controls">
          <button
            type="button"
            className="btn primary wide"
            onClick={() => {
              unlockAudio();
              setStatus(running ? 'paused' : 'running');
            }}
          >
            {label}
          </button>
          {demo ? (
            <button type="button" className="btn danger wide" onClick={close}>
              Salir de la demo
            </button>
          ) : (
            <ConfirmButton
              label="Terminar"
              armedLabel="¿Terminar? Pulsa otra vez"
              className="btn danger wide"
              onConfirm={() => {
                setStatus('paused');
                finish();
              }}
            />
          )}
        </div>
      </div>
      {keysHelp && <KeysHelp where="ride" onClose={() => setKeysHelp(false)} />}
      {bench.kind === 'done' && (
        <PerfReport text={bench.text} software={bench.software} onClose={stopRide} />
      )}
    </div>
  );
}
