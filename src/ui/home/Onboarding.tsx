import { builtinRoutes } from '../../domain/route/examples';
import { useSettingsStore } from '../../store/settingsStore';
import { useUiStore } from '../../store/uiStore';
import NumberInput from '../NumberInput';

const STEPS = ['Tus datos', 'Sensores', 'Primera ruta'] as const;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/**
 * The first-time guide (T25), at the top of Inicio on a new install: your weight and
 * zones, your sensors and a first route, in three short steps. «Saltar» at any point;
 * finished or skipped, it does not come back.
 */
export default function Onboarding() {
  const done = useSettingsStore((s) => s.settings.onboardingDone);
  const loaded = useSettingsStore((s) => s.loaded);
  const athlete = useSettingsStore((s) => s.settings.athlete);
  const simulate = useSettingsStore((s) => s.settings.simulateSensors);
  const update = useSettingsStore((s) => s.update);
  const updateAthlete = useSettingsStore((s) => s.updateAthlete);
  const step = useUiStore((s) => s.onboardingStep);
  const setStep = useUiStore((s) => s.setOnboardingStep);
  const setTab = useUiStore((s) => s.setTab);
  const startDemo = useUiStore((s) => s.startDemo);

  // Until the settings are read, a returning user would see it flash.
  if (!loaded || done) return null;

  const finish = () => {
    void update({ onboardingDone: true });
    setStep(0);
  };

  return (
    <section className="card onboarding" aria-labelledby="onboarding-title">
      <div className="row1">
        <div>
          <span className="tile-kicker">Primera vez · paso {step + 1} de 3</span>
          <h2 id="onboarding-title">{STEPS[step]}</h2>
        </div>
        <button type="button" className="btn ghost" onClick={finish}>
          Saltar
        </button>
      </div>
      <ol className="onboarding-steps" aria-label="Pasos">
        {STEPS.map((name, i) => (
          <li key={name} className={i === step ? 'now' : i < step ? 'past' : undefined}>
            {name}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <>
          <p>
            Tu peso y el de la bici sirven para las kcal y para la velocidad en las rutas. Las zonas
            de pulso empiezan con las de ejemplo: las pones a tu medida en{' '}
            <b>Ajustes → Zonas de pulso</b> cuando quieras.
          </p>
          <div className="field">
            <label htmlFor="onb-weight">Peso</label>
            <NumberInput
              id="onb-weight"
              min={30}
              max={200}
              value={athlete.weightKg}
              onCommit={(v) => void updateAthlete({ weightKg: clamp(v, 30, 200) })}
            />
            kg
          </div>
          <div className="field">
            <label htmlFor="onb-bike">Peso de la bici</label>
            <NumberInput
              id="onb-bike"
              min={0}
              max={40}
              value={athlete.bikeWeightKg}
              onCommit={(v) => void updateAthlete({ bikeWeightKg: clamp(v, 0, 40) })}
            />
            kg
          </div>
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => setStep(1)}>
              Siguiente
            </button>
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <p>
            Banda de pulso, sensor de velocidad o rodillo inteligente, por Bluetooth en Chrome. Si
            aún no los tienes a mano, prueba la app con <b>sensores simulados</b> (van marcados y no
            cuentan para tu forma).
          </p>
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => setTab('sensors')}>
              Conectar mis sensores
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                void update({ simulateSensors: true });
                setStep(2);
              }}
              disabled={simulate}
            >
              {simulate ? 'Simulados activados' : 'Usar sensores simulados'}
            </button>
            <button type="button" className="btn ghost" onClick={() => setStep(2)}>
              Siguiente
            </button>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <p>
            Mira el mundo 3D sin sensores con la demo, o importa una ruta tuya en GPX: con su
            paisaje real (relieve, fotos y edificios) la ves como es.
          </p>
          <div className="actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                const climb = builtinRoutes().find((r) => r.name.startsWith('Puerto'));
                finish();
                if (climb) startDemo(climb);
              }}
            >
              Ver la demo 3D
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                finish();
                setTab('routes');
              }}
            >
              Importar una ruta
            </button>
            <button type="button" className="btn ghost" onClick={finish}>
              Terminar
            </button>
          </div>
        </>
      )}
    </section>
  );
}
