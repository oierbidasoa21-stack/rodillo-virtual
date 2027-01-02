import example from '../../config/athlete.example.json';
import {
  DEFAULT_TRAINER_CHOICE,
  TRAINER_CURVES,
  type TrainerChoice,
} from '../domain/trainer/curves';
import { type GraphicsQuality, isGraphicsQuality } from '../domain/world/quality';
import { type AthleteConfig, parseAthleteConfig } from '../domain/zones/athleteConfig';

export type ThemePreference = 'system' | 'light' | 'dark';

/** How far behind the rider the 3D view's camera goes (T28). */
export type CameraDistance = 'near' | 'far';

/** Most frames a second the 3D view draws (T26, 3): as many as the screen, 60 or 30. */
export type FpsLimit = 'auto' | '60' | '30';

export const FPS_LIMITS: readonly FpsLimit[] = ['auto', '60', '30'];

export interface AppSettings {
  athlete: AthleteConfig;
  voice: boolean;
  beeps: boolean;
  theme: ThemePreference;
  /** Use simulated sensors instead of Bluetooth (Ajustes → Desarrollo). Data is always labelled. */
  simulateSensors: boolean;
  /** Trainer whose speed → power curve estimates watts. 'none' by default: no power. */
  trainer: TrainerChoice;
  /** How much the 3D view draws. 'high' by default (what it drew before there was a choice). */
  graphicsQuality: GraphicsQuality;
  /**
   * Automatic quality (T24): the 3D view lowers its resolution and then its level when
   * it cannot keep up, and goes back up to `graphicsQuality` when it can. On by default.
   */
  autoQuality: boolean;
  /** Frames per second in a corner of the 3D view (T24). Off by default. */
  showFps: boolean;
  /**
   * Chase camera of the 3D view (T28): close behind the rider (the default), or further
   * back and higher, as before, to see more of the road.
   */
  cameraDistance: CameraDistance;
  /** Frames a second limit of the 3D view (T26, 3); «auto» = the screen's own. */
  fpsLimit: FpsLimit;
  /**
   * The Google landscape in the 3D view (T27, a trial through Cesium ion). Off by
   * default. The token that it needs is not here: it stays in the browser only
   * (storage/googleLocal.ts), out of the backup and the sync.
   */
  googleTiles: boolean;
  /**
   * The first-time guide in Inicio (T25) was finished or skipped. False only on a new
   * install: settings saved before it existed read as done, so it never shows to someone
   * who already uses the app.
   */
  onboardingDone: boolean;
  /** Download the session's file when it is saved, to upload it to Strava. On by default. */
  downloadOnSave: boolean;
  /**
   * The last zone suggestion the user applied or dismissed (phase 15b), so it is
   * not shown again. Applied ones too: scaling the new zones again would round to
   * a slightly different proposal from the same test.
   */
  handledZoneSuggestion: string | null;
  /** When the last backup was exported (T19), for the reminder; null if never. */
  lastBackupExportMs: number | null;
  /** «Ahora no» on the backup reminder hides it until then (T19). */
  backupReminderSnoozedUntilMs: number | null;
  /**
   * Virtual gears with a smart trainer (phase 8): on for a trainer with a single cog
   * (gears sent as ERG); off sends the route's grade and the real cassette does the rest.
   */
  virtualGears: boolean;
}

function exampleAthlete(): AthleteConfig {
  const parsed = parseAthleteConfig(example);
  if (!parsed.ok) throw new Error(`Invalid athlete.example.json: ${parsed.errors.join(' ')}`);
  return parsed.value;
}

/** Defaults: example athlete (never personal data), voice and beeps on, dark theme (T23). */
export function defaultSettings(): AppSettings {
  return {
    athlete: exampleAthlete(),
    voice: true,
    beeps: true,
    theme: 'dark',
    simulateSensors: false,
    trainer: { ...DEFAULT_TRAINER_CHOICE },
    graphicsQuality: 'high',
    autoQuality: true,
    showFps: false,
    cameraDistance: 'near',
    fpsLimit: 'auto',
    googleTiles: false,
    onboardingDone: false,
    downloadOnSave: true,
    handledZoneSuggestion: null,
    lastBackupExportMs: null,
    backupReminderSnoozedUntilMs: null,
    virtualGears: true,
  };
}

const finiteOrNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

const finite = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

function normalizeTrainer(v: unknown): TrainerChoice {
  if (typeof v !== 'object' || v === null) return { ...DEFAULT_TRAINER_CHOICE };
  const t = v as Partial<TrainerChoice>;
  const known =
    t.modelId === 'none' ||
    t.modelId === 'custom' ||
    TRAINER_CURVES.some((c) => c.id === t.modelId);
  return {
    modelId: known && typeof t.modelId === 'string' ? t.modelId : 'none',
    customA: finite(t.customA, DEFAULT_TRAINER_CHOICE.customA),
    customB: finite(t.customB, DEFAULT_TRAINER_CHOICE.customB),
  };
}

/**
 * Fills in anything missing or invalid in stored settings with defaults,
 * so older records keep working when new settings are added.
 */
export function normalizeSettings(stored: Partial<AppSettings> | undefined): AppSettings {
  const defaults = defaultSettings();
  if (!stored) return defaults;
  const athlete = parseAthleteConfig(stored.athlete);
  return {
    athlete: athlete.ok ? athlete.value : defaults.athlete,
    voice: typeof stored.voice === 'boolean' ? stored.voice : defaults.voice,
    beeps: typeof stored.beeps === 'boolean' ? stored.beeps : defaults.beeps,
    theme:
      stored.theme === 'light' || stored.theme === 'dark' || stored.theme === 'system'
        ? stored.theme
        : defaults.theme,
    simulateSensors:
      typeof stored.simulateSensors === 'boolean'
        ? stored.simulateSensors
        : defaults.simulateSensors,
    trainer: normalizeTrainer(stored.trainer),
    graphicsQuality: isGraphicsQuality(stored.graphicsQuality)
      ? stored.graphicsQuality
      : defaults.graphicsQuality,
    autoQuality:
      typeof stored.autoQuality === 'boolean' ? stored.autoQuality : defaults.autoQuality,
    showFps: typeof stored.showFps === 'boolean' ? stored.showFps : defaults.showFps,
    cameraDistance:
      stored.cameraDistance === 'near' || stored.cameraDistance === 'far'
        ? stored.cameraDistance
        : defaults.cameraDistance,
    fpsLimit: FPS_LIMITS.includes(stored.fpsLimit as FpsLimit)
      ? (stored.fpsLimit as FpsLimit)
      : defaults.fpsLimit,
    googleTiles:
      typeof stored.googleTiles === 'boolean' ? stored.googleTiles : defaults.googleTiles,
    // Stored settings mean the app was used before: no guide unless it said so.
    onboardingDone: typeof stored.onboardingDone === 'boolean' ? stored.onboardingDone : true,
    downloadOnSave:
      typeof stored.downloadOnSave === 'boolean' ? stored.downloadOnSave : defaults.downloadOnSave,
    handledZoneSuggestion:
      typeof stored.handledZoneSuggestion === 'string' ? stored.handledZoneSuggestion : null,
    // Older settings simply do not have these (no Dexie version needed).
    lastBackupExportMs: finiteOrNull(stored.lastBackupExportMs),
    backupReminderSnoozedUntilMs: finiteOrNull(stored.backupReminderSnoozedUntilMs),
    virtualGears:
      typeof stored.virtualGears === 'boolean' ? stored.virtualGears : defaults.virtualGears,
  };
}
