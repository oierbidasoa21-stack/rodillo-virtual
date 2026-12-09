import { useSettingsStore } from '../../store/settingsStore';
import SensorCard from './SensorCard';
import SimulationPanel from './SimulationPanel';

const hasBluetooth = typeof navigator !== 'undefined' && 'bluetooth' in navigator;

export default function SensorsView() {
  const simulate = useSettingsStore((s) => s.settings.simulateSensors);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Sensores</h1>
          <p>Banda de pulso, sensor de velocidad y rodillo inteligente, por Bluetooth.</p>
        </div>
      </div>
      {!simulate && !hasBluetooth && (
        <p className="msg error" role="alert">
          Este navegador no permite Bluetooth. Usa Chrome en el ordenador, o activa los sensores
          simulados en Ajustes → Desarrollo.
        </p>
      )}
      <div className="card-grid card-grid-3">
        <SensorCard kind="hr" simulate={simulate} />
        <SensorCard kind="csc" simulate={simulate} />
        <SensorCard kind="trainer" simulate={simulate} />
      </div>

      {simulate ? (
        <>
          <div className="sectionhead">
            <h2>Simulación</h2>
          </div>
          <SimulationPanel />
        </>
      ) : (
        <div className="card note" style={{ marginTop: 14 }}>
          <p>
            Pulsa <b>Conectar</b> y elige el sensor en la lista de Chrome. No hace falta emparejarlo
            antes en la configuración Bluetooth de Windows.
          </p>
          <p>
            Si no aparece: comprueba que está encendido (la banda necesita contacto con la piel) y
            que no está conectado a otro dispositivo, como un reloj u otra app.
          </p>
          <p>
            Chrome te pedirá elegir el sensor una vez cada vez que abras la app. Si se cae durante
            una sesión, la app intenta reconectarlo sola.
          </p>
          <p>
            <b>Para no tener que elegirlo cada vez:</b> en Chrome, abre{' '}
            <code>chrome://flags/#enable-web-bluetooth-new-permissions-backend</code>, ponla en{' '}
            <i>Enabled</i> y reinicia Chrome. Así la app recuerda los sensores y, al abrirla, los
            vuelve a conectar sola si están encendidos y cerca. Es una opción experimental de
            Chrome: puede cambiar con las versiones. Si desconectas un sensor a mano, la app lo
            olvida.
          </p>
        </div>
      )}
    </>
  );
}
