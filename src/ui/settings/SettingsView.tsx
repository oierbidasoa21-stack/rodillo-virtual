import { useMemo, useState } from 'react';
import ZoneStrip from '../ZoneStrip';
import {
  GRAPHICS_QUALITIES,
  GRAPHICS_QUALITY_LABEL,
  isGraphicsQuality,
} from '../../domain/world/quality';
import { WHEEL_CIRCUMFERENCE_RANGE_MM } from '../../domain/zones/athleteConfig';
import type { ThemePreference } from '../../storage/settings';
import { defaultSettings } from '../../storage/settings';
import { useSettingsStore } from '../../store/settingsStore';
import { useRoutesStore } from '../../store/routesStore';
import { useUiStore } from '../../store/uiStore';
import { builtinRoutes } from '../../domain/route/examples';
import { hasWebGL } from '../world/webgl';
import ConfirmButton from '../ConfirmButton';
import NumberInput from '../NumberInput';
import AthleteFile from './AthleteFile';
import BackupPanel from './BackupPanel';
import GoogleSettings from './GoogleSettings';
import TrainerSettings from './TrainerSettings';
import AccountCard from './AccountCard';
import ZoneSuggestionCard from './ZoneSuggestionCard';
import ZonesTable from './ZonesTable';

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const THEMES: { id: ThemePreference; label: string }[] = [
  { id: 'system', label: 'Como el sistema' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Oscuro' },
];

export default function SettingsView() {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const updateAthlete = useSettingsStore((s) => s.updateAthlete);
  const showToast = useUiStore((s) => s.showToast);
  const startBenchmark = useUiStore((s) => s.startBenchmark);
  // «Medir rendimiento» (T26): always the same invented route, so runs compare.
  const benchmarkRoute = useMemo(() => {
    const routes = builtinRoutes();
    return routes.find((r) => r.id === 'ej-puerto') ?? routes[0]!;
  }, []);
  const [webgl] = useState(hasWebGL);
  // Or one of your routes with real landscape, where the stutter is (T26).
  const imported = useRoutesStore((s) => s.imported);
  const landscapes = useRoutesStore((s) => s.landscapes);
  const withLandscape = useMemo(
    () => imported.filter((r) => landscapes[r.id]),
    [imported, landscapes],
  );
  const [benchmarkId, setBenchmarkId] = useState<string>(benchmarkRoute.id);
  const chosenBenchmark = withLandscape.find((r) => r.id === benchmarkId) ?? benchmarkRoute;
  const persistence = useUiStore((s) => s.storagePersistence);
  const { athlete } = settings;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Ajustes</h1>
          <p>Tus datos y zonas, el rodillo, el aspecto de la app y tus copias.</p>
        </div>
      </div>
      <div className="sectionhead">
        <h2>Tus datos</h2>
      </div>
      <div className="card">
        <div className="field">
          <label htmlFor="weight">Peso</label>
          <NumberInput
            id="weight"
            min={30}
            max={200}
            value={athlete.weightKg}
            onCommit={(v) => void updateAthlete({ weightKg: clamp(v, 30, 200) })}
          />
          kg
        </div>
        <div className="field">
          <label htmlFor="bike">Peso de la bici</label>
          <NumberInput
            id="bike"
            min={0}
            max={40}
            value={athlete.bikeWeightKg}
            onCommit={(v) => void updateAthlete({ bikeWeightKg: clamp(v, 0, 40) })}
          />
          kg
        </div>
        <div className="field">
          <label htmlFor="wheel">Circunferencia de rueda</label>
          <NumberInput
            id="wheel"
            min={WHEEL_CIRCUMFERENCE_RANGE_MM.min}
            max={WHEEL_CIRCUMFERENCE_RANGE_MM.max}
            value={athlete.wheelCircumferenceMm}
            onCommit={(v) =>
              void updateAthlete({
                wheelCircumferenceMm: Math.round(
                  clamp(v, WHEEL_CIRCUMFERENCE_RANGE_MM.min, WHEEL_CIRCUMFERENCE_RANGE_MM.max),
                ),
              })
            }
          />
          mm <span className="note">700×32 ≈ 2155 mm · 700×25 ≈ 2105 mm</span>
        </div>
        <div className="field">
          <label htmlFor="voice">Avisos por voz</label>
          <input
            id="voice"
            type="checkbox"
            checked={settings.voice}
            onChange={(e) => void update({ voice: e.target.checked })}
          />
        </div>
        <div className="field">
          <label htmlFor="beeps">Pitidos</label>
          <input
            id="beeps"
            type="checkbox"
            checked={settings.beeps}
            onChange={(e) => void update({ beeps: e.target.checked })}
          />
        </div>
        <div className="field">
          <label htmlFor="theme">Tema</label>
          <select
            id="theme"
            value={settings.theme}
            onChange={(e) => {
              const theme = THEMES.find((t) => t.id === e.target.value);
              if (theme) void update({ theme: theme.id });
            }}
          >
            {THEMES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="download-on-save">Descargar el archivo al guardar</label>
          <input
            id="download-on-save"
            type="checkbox"
            checked={settings.downloadOnSave}
            onChange={(e) => void update({ downloadOnSave: e.target.checked })}
          />
          <span className="note">Para subir la sesión a Strava (no con sensores simulados).</span>
        </div>
        <div className="field">
          <label htmlFor="graphics">Calidad del 3D</label>
          <select
            id="graphics"
            value={settings.graphicsQuality}
            onChange={(e) => {
              if (isGraphicsQuality(e.target.value))
                void update({ graphicsQuality: e.target.value });
            }}
          >
            {GRAPHICS_QUALITIES.map((q) => (
              <option key={q} value={q}>
                {GRAPHICS_QUALITY_LABEL[q]}
              </option>
            ))}
          </select>
          <span className="note">
            Baja: sin sombras, menos árboles y público, y menos distancia. Muy baja: además, menos
            píxeles y el horizonte más cerca. Con la calidad automática, es la más alta que se usa.
          </span>
        </div>
        <div className="field">
          <label htmlFor="auto-quality">Calidad automática</label>
          <input
            id="auto-quality"
            type="checkbox"
            checked={settings.autoQuality}
            onChange={(e) => void update({ autoQuality: e.target.checked })}
          />
          <span className="note">
            Si el 3D va a tirones, baja la resolución y después la calidad; si va sobrado, las
            vuelve a subir.
          </span>
        </div>
        <div className="field">
          <label htmlFor="show-fps">Mostrar fps</label>
          <input
            id="show-fps"
            type="checkbox"
            checked={settings.showFps}
            onChange={(e) => void update({ showFps: e.target.checked })}
          />
          <span className="note">
            Imágenes por segundo en una esquina de la vista 3D, y lo que haya cambiado la calidad
            automática.
          </span>
        </div>
        <div className="field">
          <label htmlFor="fps-limit">Límite de fps</label>
          <select
            id="fps-limit"
            value={settings.fpsLimit}
            onChange={(e) => {
              const v = e.target.value;
              void update({ fpsLimit: v === '30' || v === '60' ? v : 'auto' });
            }}
          >
            <option value="auto">Automático (el de la pantalla)</option>
            <option value="60">60 imágenes por segundo</option>
            <option value="30">30 imágenes por segundo</option>
          </select>
          <span className="note">
            Con 30, un portátil que no llega a 60 va estable en vez de a saltos, y gasta menos
            batería. La calidad automática mide contra este límite.
          </span>
        </div>
        <div className="field">
          <label htmlFor="camera-distance">Cámara</label>
          <select
            id="camera-distance"
            value={settings.cameraDistance}
            onChange={(e) =>
              void update({ cameraDistance: e.target.value === 'far' ? 'far' : 'near' })
            }
          >
            <option value="near">Cerca del ciclista</option>
            <option value="far">Lejos (se ve más carretera)</option>
          </select>
          <span className="note">Dónde va la cámara de la vista 3D, detrás del ciclista.</span>
        </div>
        <div className="field">
          {/* A span, not a label: a label would become the button's name. */}
          <span className="field-label">Rendimiento del 3D</span>
          <button
            type="button"
            className="btn"
            disabled={!webgl}
            onClick={() => startBenchmark(chosenBenchmark)}
          >
            Medir rendimiento
          </button>
          {withLandscape.length > 0 && (
            <select
              aria-label="Ruta de la medición"
              value={chosenBenchmark.id}
              onChange={(e) => setBenchmarkId(e.target.value)}
            >
              <option value={benchmarkRoute.id}>{benchmarkRoute.name} (inventada)</option>
              <optgroup label="Tus rutas con paisaje real">
                {withLandscape.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </optgroup>
            </select>
          )}
          <span className="note">
            {webgl
              ? `Recorre ${benchmarkRoute.name} (inventada)${withLandscape.length ? ' o una de tus rutas con paisaje real' : ''} durante unos 30 s con la calidad elegida y da un informe para copiar: la gráfica que usa el navegador, los fps y el trabajo de cada fotograma. El informe no lleva el nombre ni el sitio de tus rutas.`
              : 'Este navegador no puede dibujar el 3D (WebGL).'}
          </span>
        </div>
      </div>

      <div className="sectionhead">
        <h2>Paisaje de Google</h2>
      </div>
      <GoogleSettings />

      <div className="sectionhead">
        <h2>Rodillo y potencia</h2>
      </div>
      <TrainerSettings />

      <div className="sectionhead">
        <h2>Zonas de pulso</h2>
        <ConfirmButton
          label="Valores de ejemplo"
          className="btn ghost"
          onConfirm={() => {
            void updateAthlete({ hrZonesPer10s: defaultSettings().athlete.hrZonesPer10s });
            showToast('Zonas de ejemplo restablecidas');
          }}
        />
      </div>
      <ZoneSuggestionCard />
      <div className="card">
        <ZoneStrip />
        <ZonesTable
          key={JSON.stringify(athlete.hrZonesPer10s)}
          zones={athlete.hrZonesPer10s}
          onSave={(zones) => void updateAthlete({ hrZonesPer10s: zones })}
        />
      </div>

      <div className="sectionhead">
        <h2>Archivo del atleta</h2>
      </div>
      <div className="card">
        <AthleteFile
          athlete={athlete}
          onImport={(value) => {
            void updateAthlete(value);
            showToast('Peso y zonas importados');
          }}
        />
      </div>

      <AccountCard />

      <div className="sectionhead">
        <h2>Datos en este dispositivo</h2>
      </div>
      <div className="card">
        <p className="note" style={{ margin: 0 }}>
          Sesiones, historial y ajustes se guardan solo en este navegador.{' '}
          {persistence === 'persisted' &&
            'Guardado de forma persistente: el navegador no los borrará para liberar espacio.'}
          {persistence === 'best-effort' &&
            'El navegador podría borrarlos si le falta espacio. Instalar la app suele evitarlo.'}
          {persistence === 'unsupported' &&
            'Este navegador no permite pedir almacenamiento persistente.'}
        </p>
        <BackupPanel />
      </div>

      <div className="sectionhead">
        <h2>Cómo se calcula</h2>
      </div>
      <div className="card note">
        <p>
          <b>Carga</b>: minutos en cada zona multiplicados por un peso (Z1 1, Z2 2, Z3 3, Z4 4, Z5
          5, Z6 6). Sirve para comparar sesiones entre sí, al estilo del TRIMP.
        </p>
        <p>
          <b>kcal</b>: MET de cada zona × peso × horas. Es una estimación con un margen de ±20 %.
        </p>
        <p>
          Sin pulsómetro, el tiempo en zona sale de los bloques que has hecho, no de tu pulso real.
        </p>
      </div>

      <div className="sectionhead">
        <h2>Desarrollo</h2>
      </div>
      <div className="card">
        <div className="field">
          <label htmlFor="simulate">Sensores simulados</label>
          <input
            id="simulate"
            type="checkbox"
            checked={settings.simulateSensors}
            onChange={(e) => void update({ simulateSensors: e.target.checked })}
          />
        </div>
        <p className="note" style={{ margin: 0 }}>
          Sustituye el Bluetooth por un pulsómetro y un sensor de velocidad y cadencia de mentira,
          para probar la app sin hardware. Todo lo que muestran va marcado como <b>SIMULADO</b>, y
          las sesiones hechas con ellos se marcan en el historial.
        </p>
      </div>
    </>
  );
}
