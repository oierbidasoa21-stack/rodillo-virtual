import { useUiStore } from '../../store/uiStore';
import HomeTile from '../home/HomeTile';
import { useQuickRide } from '../hooks/useQuickRide';

/** «Rodar» (T23): the three ways to start, as big cards. */
export default function RideHubView() {
  const setTab = useUiStore((s) => s.setTab);
  const quickRide = useQuickRide();
  return (
    <div className="ride-hub">
      <h2 className="section-title">¿Cómo quieres rodar?</h2>
      <div className="tiles tiles-3">
        <HomeTile
          kicker="Libre"
          title="Sesión libre"
          detail="Por una ruta de ejemplo, sin bloques ni objetivos."
          action="Empezar"
          onClick={quickRide}
        />
        <HomeTile
          kicker="Estructurada"
          title="Con un workout"
          detail="Bloques por zonas de pulso o por potencia, con avisos."
          action="Elegir sesión"
          onClick={() => setTab('library')}
        />
        <HomeTile
          kicker="Exploración"
          title="En una ruta"
          detail="Las de ejemplo o tus GPX, con su pendiente y en 3D."
          action="Elegir ruta"
          onClick={() => setTab('routes')}
        />
      </div>
    </div>
  );
}
