import { useState } from 'react';
import type { Route } from '../../domain/route/route';
import { useRoutesStore } from '../../store/routesStore';
import { useUiStore } from '../../store/uiStore';

/** Shows the 3D world without sensors: the rider goes by itself at a simulated power. */
export default function DemoCard({ routes }: { routes: Route[] }) {
  const startDemo = useUiStore((s) => s.startDemo);
  const landscapes = useRoutesStore((s) => s.landscapes);
  // By default the route with the latest real landscape (T25): it is what the demo is
  // most often opened for. Without one, the climb, which shows the hills best.
  const withLandscape = routes
    .filter((r) => r.source === 'gpx' && landscapes[r.id])
    .sort(
      (a, b) => (landscapes[b.id]?.downloadedAtMs ?? 0) - (landscapes[a.id]?.downloadedAtMs ?? 0),
    );
  const fallback = withLandscape[0] ?? routes.find((r) => r.name.startsWith('Puerto')) ?? routes[0];
  const [picked, setRouteId] = useState<string | null>(null);
  const routeId = picked ?? fallback?.id ?? '';
  const route = routes.find((r) => r.id === routeId);

  return (
    <article className="card demo-card">
      <div className="row1">
        <h3>Demo 3D</h3>
        <span className="pill">Sin sensores</span>
      </div>
      <p>
        Mira cómo se ve el mundo 3D: el ciclista recorre la ruta solo, a 200 W <b>simulados</b> con
        la física de siempre. Va marcada como DEMO y no se graba ni se guarda nada.
      </p>
      <div className="actions">
        <select
          aria-label="Ruta de la demo"
          value={routeId}
          onChange={(e) => setRouteId(e.target.value)}
        >
          {withLandscape.length > 0 ? (
            <>
              <optgroup label="Con paisaje real">
                {withLandscape.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Mundo inventado">
                {routes
                  .filter((r) => !withLandscape.includes(r))
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </optgroup>
            </>
          ) : (
            routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))
          )}
        </select>
        <button
          type="button"
          className="btn primary"
          disabled={!route}
          onClick={() => route && startDemo(route)}
        >
          Ver demo 3D
        </button>
      </div>
    </article>
  );
}
