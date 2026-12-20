import { useEffect, useRef, useState } from 'react';
import { unlockAudio } from '../../audio/beeper';
import { playCues } from '../../audio/cues';
import type { SessionSummary } from '../../domain/metrics/summary';
import { type RideMode, type RideState, advanceRide, startRide } from '../../domain/route/ride';
import type { Route } from '../../domain/route/route';
import { curveFor, speedForPowerKmh } from '../../domain/trainer/curves';
import { expandWorkout } from '../../domain/workout/expand';
import { bigCountdownDigit } from '../../domain/workout/countdown';
import { type RampResult, ftpFromRamp, rampStepsCompleted } from '../../domain/workout/ramp';
import { positionAt } from '../../domain/route/position';
import { targetWatts } from '../../domain/workout/targets';
import {
  type PlayerState,
  type Transition,
  addCount,
  createPlayer,
  currentStep,
  extendCurrent,
  finish,
  nextStep,
  progress,
  skip,
  tick,
  togglePlay,
} from '../../domain/workout/player';
import { BLOCK_KIND_LABELS, type Workout, capOfStep, hrZoneOf } from '../../domain/workout/types';
import { capLabel } from '../../domain/zones/hrCap';
import { type HrZone, ZONE_META, findZone } from '../../domain/zones/zones';
import { routeInputOf } from '../../recording/recorder';
import { type SessionSnapshot, summaryFromSnapshot } from '../../recording/session';
import {
  SIM_REFERENCE_FTP_W,
  simulatedBpmForEffort,
  zoneMidBpm,
} from '../../sensors/simulated/follow';
import { useSimulationStore } from '../../store/simulationStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useUiStore } from '../../store/uiStore';
import ConfirmButton from '../ConfirmButton';
import { formatClock, zoneBpmText, zoneRangeText } from '../format';
import { useInProgressSaver } from '../hooks/useInProgressSaver';
import { useVoiceCoach } from '../hooks/useVoiceCoach';
import { useFullscreen } from '../hooks/useFullscreen';
import { usePlayerKeys } from '../hooks/usePlayerKeys';
import KeysHelp from './KeysHelp';
import FullscreenButton from '../FullscreenButton';
import { usePlayerClock } from '../hooks/usePlayerClock';
import { useTrainerControl } from '../hooks/useTrainerControl';
import GearControl from '../ride/GearControl';
import { useSessionRecorder } from '../hooks/useSessionRecorder';
import { useWakeLock } from '../hooks/useWakeLock';
import { targetColor, targetShortLabel } from '../targetStyle';
import WorkoutProfile from '../WorkoutProfile';
import { needsDarkText } from '../zoneStyle';
import RampResultCard from '../ramp/RampResultCard';
import ModeBadge from '../ride/ModeBadge';
import { currentRideInput } from '../ride/rideInput';
import RouteStrip from '../ride/RouteStrip';
import { downloadOnSave, saveFinishedSession } from '../session/saveSession';
import StravaCard from '../session/StravaCard';
import { isSimulatedSession, sessionFile } from '../../recording/sessionFile';
import { downloadText } from '../download';
import HrCounter from './HrCounter';
import PowerTargetDetail from './PowerTargetDetail';
import LiveMetrics from './LiveMetrics';
import SensorAlerts from './SensorAlerts';
import Summary from './Summary';

type WorkoutSnapshot = Extract<SessionSnapshot, { kind: 'workout' }>;

/** A resumed session waits for the rider to press Reanudar. */
function pausedOf(state: PlayerState): PlayerState {
  return state.status === 'running' ? { ...state, status: 'paused' } : state;
}

/** Full-screen workout player, readable from a metre away. Ends in the summary. */
export default function Player({
  workout,
  mode = 'normal',
  route = null,
  resume = null,
}: {
  workout: Workout;
  /** 'ramp': one-press stop and an FTP estimate at the end. */
  mode?: 'normal' | 'ramp';
  /** Ride the workout on this route; it loops until the workout ends. */
  route?: { route: Route; mode: RideMode } | null;
  /** Session saved in progress to continue. */
  resume?: WorkoutSnapshot | null;
}) {
  const zones = useSettingsStore((s) => s.settings.athlete.hrZonesPer10s);
  const stopPlayer = useUiStore((s) => s.stopPlayer);
  const setTab = useUiStore((s) => s.setTab);
  const showToast = useUiStore((s) => s.showToast);

  const [player, setPlayer] = useState(() =>
    resume ? pausedOf(resume.player) : createPlayer(expandWorkout(workout.blocks)),
  );
  const playerRef = useRef(player);
  // Heart rate, power and the 1 Hz samples recorded while the clock runs.
  const recorder = useSessionRecorder(resume?.recorder ?? null);
  // Position on the route, if the workout is ridden on one.
  const [ride, setRide] = useState<RideState>(() => resume?.ride ?? startRide());
  const rideRef = useRef(ride);
  // Target zone when the count was opened; the step may change while counting.
  const [countTarget, setCountTarget] = useState<HrZone | null>(null);
  const [overCap, setOverCap] = useState(false);
  // The simulator as it was before this session, restored when it ends or the player closes.
  const [simBefore] = useState(() => {
    const { targetBpm, speedKmh, cadenceRpm } = useSimulationStore.getState();
    return { targetBpm, speedKmh, cadenceRpm };
  });
  useEffect(() => () => useSimulationStore.getState().set(simBefore), [simBefore]);
  const [result, setResult] = useState<{
    summary: SessionSummary;
    saved: boolean;
    ramp: RampResult | null;
    powerSimulated: boolean;
    downloaded: string | null;
  } | null>(null);

  const voice = useVoiceCoach(route?.route ?? null);
  const {
    ref: fullscreenRef,
    active: fullscreenOn,
    toggle: toggleFullscreen,
    supported: fullscreenSupported,
  } = useFullscreen<HTMLDivElement>();

  const snapshot = (state: PlayerState): WorkoutSnapshot => ({
    kind: 'workout',
    savedAtMs: Date.now(),
    workout,
    playMode: mode,
    player: state,
    route,
    ride: rideRef.current,
    recorder: recorder.ref.current,
  });

  const apply = (t: Transition) => {
    playerRef.current = t.state;
    setPlayer(t.state);
    const { settings } = useSettingsStore.getState();
    playCues(t.events, { ...settings, ftpW: settings.athlete.ftp?.watts ?? null });
    if (t.events.some((e) => e.type === 'finished')) {
      useSimulationStore.getState().set(simBefore);
      const rec = recorder.ref.current;
      const summary = summaryFromSnapshot(snapshot(t.state), {
        id: crypto.randomUUID(),
        dateMs: Date.now(),
        weightKg: settings.athlete.weightKg,
        ftpW: settings.athlete.ftp?.watts ?? null,
      });
      const saved = saveFinishedSession(summary, rec);
      const ramp =
        mode === 'ramp' ? ftpFromRamp(rec.power.samples, rampStepsCompleted(t.state.index)) : null;
      setCountTarget(null);
      setResult({
        summary,
        saved,
        ramp,
        powerSimulated: rec.powerSimulated,
        downloaded: downloadOnSave(summary, rec, saved),
      });
      voice.finished(summary);
    }
  };

  const running = player.status === 'running';
  usePlayerClock(running, (dt) => {
    if (route) {
      const { input } = currentRideInput(route.mode, Date.now());
      rideRef.current = advanceRide(rideRef.current, route.route, dt, input, true);
      setRide(rideRef.current);
    }
    const cap = capOfStep(currentStep(playerRef.current), workout);
    recorder.tick(dt, route ? routeInputOf(route.route, rideRef.current, true) : null, cap);
    apply(tick(playerRef.current, dt));
    if (playerRef.current.status === 'running') {
      setOverCap(voice.workoutTick(dt, playerRef.current, cap));
      if (route) voice.routeTick(rideRef.current.distanceM);
    }
  });
  useWakeLock(running);
  // Saved every 10 s, on pause and when the tab hides, until the summary.
  useInProgressSaver(player.status !== 'ready' && !result, running, () =>
    snapshot(playerRef.current),
  );

  // With simulated sensors and follow-zone on, the simulator rides the current block.
  const simulate = useSettingsStore((s) => s.settings.simulateSensors);
  const followZone = useSimulationStore((s) => s.followZone);
  // In power blocks, the simulated wheel spins at the speed that gives the target
  // watts on the chosen trainer, and heart rate drifts towards a matching zone.
  const trainer = useSettingsStore((s) => s.settings.trainer);
  const ftpW = useSettingsStore((s) => s.settings.athlete.ftp?.watts ?? null);
  const stepTarget = currentStep(player).target;
  // A smart trainer holds a power block's watts (ERG), else follows the route or the
  // virtual gears (phase 8).
  useTrainerControl({
    active: running,
    gradePct: route ? positionAt(route.route, ride.distanceM, true).grade * 100 : null,
    ergTargetW: targetWatts(stepTarget, ftpW),
  });
  useEffect(() => {
    if (!simulate || !followZone) return;
    const watts = targetWatts(stepTarget, ftpW);
    const curve = curveFor(trainer);
    if (watts === null || !curve) return;
    const speed = speedForPowerKmh(curve, watts);
    const effort = watts / (ftpW ?? SIM_REFERENCE_FTP_W);
    useSimulationStore.getState().set({
      ...(speed === null ? {} : { speedKmh: Math.round(speed * 10) / 10 }),
      targetBpm: simulatedBpmForEffort(effort, zones),
    });
  }, [simulate, followZone, stepTarget, ftpW, trainer, zones]);

  // In heart rate blocks, simulated heart rate aims at the middle of the block's zone.
  const stepHrZoneId = hrZoneOf(currentStep(player));
  const stepZone = stepHrZoneId ? findZone(zones, stepHrZoneId) : null;
  useEffect(() => {
    if (!simulate || !followZone || !stepZone) return;
    useSimulationStore.getState().set({ targetBpm: zoneMidBpm(stepZone) });
  }, [simulate, followZone, stepZone]);

  // Keyboard shortcuts (T25): «?» lists them.
  const [keysHelp, setKeysHelp] = useState(false);
  usePlayerKeys({
    play: () => {
      if (result) return;
      unlockAudio();
      apply(togglePlay(playerRef.current));
    },
    count: () => {
      if (result || !zone) return;
      unlockAudio();
      setCountTarget(zone);
    },
    help: () => setKeysHelp((v) => !v),
    close: () => {
      setKeysHelp(false);
      setCountTarget(null);
    },
  });

  const close = () => {
    stopPlayer();
    setTab('library');
  };

  if (result) {
    return (
      <div className="overlay">
        <Summary summary={result.summary} saved={result.saved} onClose={close}>
          {mode === 'ramp' && (
            <RampResultCard result={result.ramp} simulated={result.powerSimulated} />
          )}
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

  const step = currentStep(player);
  const stepCap = capOfStep(step, workout);
  const next = nextStep(player);
  const hrZoneId = hrZoneOf(step);
  // Heart rate zone of the block; null for power blocks.
  const zone = hrZoneId ? findZone(zones, hrZoneId) : null;
  const p = progress(player);
  const countdown = bigCountdownDigit(p.remainingInStepSec, running);
  const share = (p.doneSec / p.totalSec) * 100;
  const playLabel = running ? 'Pausa' : player.status === 'ready' ? 'Empezar' : 'Reanudar';

  return (
    <div className="overlay" ref={fullscreenRef}>
      <div className={route ? 'sheet pl with-route' : 'sheet pl'}>
        <div className="sheet-top">
          <h2>{workout.name}</h2>
          {route && <ModeBadge mode={route.mode} simulated={simulate} />}
          <span className="pl-total num">
            Bloque {player.index + 1}/{player.steps.length} · Quedan{' '}
            <b>{formatClock(p.remainingTotalSec)}</b>
          </span>
          <span className="ride-badges">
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
          </span>
        </div>

        <SensorAlerts />

        <WorkoutProfile steps={player.steps} ftpW={ftpW} big>
          <div className="shade" style={{ width: `${share}%` }} />
          <div className="cursor" style={{ left: `${share}%` }} />
        </WorkoutProfile>

        <div
          // A new block mounts a new card, which plays its entrance animation.
          key={player.index}
          className={zone && needsDarkText(zone.id) ? 'zonecard zt-dark' : 'zonecard'}
          style={{ background: targetColor(step.target, ftpW) }}
        >
          <span className="k">
            {mode === 'ramp' && player.index > 0
              ? `Escalón ${player.index}`
              : BLOCK_KIND_LABELS[step.kind]}
            {step.repeat && ` · ${step.repeat.index}/${step.repeat.times}`}
          </span>
          <span className="zn">{zone ? zone.id : targetShortLabel(step.target)}</span>
          {zone && (
            <>
              <span className="rng num">
                {zoneRangeText(zone)} · {zoneBpmText(zone)}
              </span>
              <span className="rpe">{ZONE_META[zone.id].feel}</span>
            </>
          )}
          {!zone && <PowerTargetDetail target={step.target} ftpW={ftpW} />}
          {step.note && <span className="bnote">{step.note}</span>}
          {stepCap && (
            <span className={overCap && running ? 'capchip over' : 'capchip'} role="status">
              {overCap && running ? '¡Por encima del máximo! ' : ''}
              {capLabel(stepCap, zones)}
            </span>
          )}
        </div>

        {countdown !== null ? (
          // Last 5 s: one big digit, and a new digit restarts its pulse.
          <div key={countdown} className="clock num warn bigdigit" role="timer">
            {countdown}
          </div>
        ) : (
          <div
            className={running && p.remainingInStepSec <= 10 ? 'clock num warn' : 'clock num'}
            role="timer"
          >
            {formatClock(Math.ceil(p.remainingInStepSec))}
          </div>
        )}

        <LiveMetrics zone={zone} targetW={targetWatts(step.target, ftpW)} />
        <GearControl hidden={targetWatts(step.target, ftpW) !== null} />

        {route && <RouteStrip route={route.route} mode={route.mode} ride={ride} />}

        <div className="next">
          {next ? (
            <>
              <span className="t">
                <span className="sw" style={{ background: targetColor(next.target) }} />
                <span>
                  <span className="tag">Siguiente</span>
                  <br />
                  <b>{targetShortLabel(next.target)}</b> · {BLOCK_KIND_LABELS[next.kind]}
                </span>
              </span>
              <span className="dur num">{formatClock(next.durationSec)}</span>
            </>
          ) : (
            <span className="t">
              <span>
                <span className="tag">Siguiente</span>
                <br />
                <b>Fin de la sesión</b>
              </span>
            </span>
          )}
        </div>

        <div className="controls">
          <button
            type="button"
            className="btn primary wide"
            onClick={() => {
              unlockAudio();
              apply(togglePlay(playerRef.current));
            }}
          >
            {playLabel}
          </button>
          <button
            type="button"
            className="btn wide"
            disabled={!zone}
            title={zone ? undefined : 'Solo en bloques por pulso'}
            onClick={() => {
              unlockAudio();
              setCountTarget(zone);
            }}
          >
            Contar pulso
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              apply(extendCurrent(playerRef.current));
              showToast('Bloque alargado 1 minuto');
            }}
          >
            +1′
          </button>
          <button type="button" className="btn" onClick={() => apply(skip(playerRef.current))}>
            Saltar
          </button>
          {mode === 'ramp' ? (
            // At exhaustion a second press is too much to ask: one press ends the test.
            <button
              type="button"
              className="btn danger wide"
              onClick={() => apply(finish(playerRef.current))}
            >
              No puedo más
            </button>
          ) : (
            <ConfirmButton
              label="Terminar"
              armedLabel="¿Terminar? Pulsa otra vez"
              className="btn danger wide"
              onConfirm={() => apply(finish(playerRef.current))}
            />
          )}
        </div>
      </div>

      {countTarget && (
        <HrCounter
          target={countTarget}
          zones={zones}
          onCount={(v) => apply({ state: addCount(playerRef.current, v, countTarget), events: [] })}
          onClose={() => setCountTarget(null)}
        />
      )}
      {keysHelp && <KeysHelp where="player" onClose={() => setKeysHelp(false)} />}
    </div>
  );
}
