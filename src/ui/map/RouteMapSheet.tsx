import { useMemo, useRef, useState } from 'react';
import { boxAround } from '../../domain/geo/mercator';
import { type MapView, fitBox } from '../../domain/geo/mapView';
import type { Route } from '../../domain/route/route';
import { type LonLat, MAX_WAYPOINTS, routeFromLine } from '../../domain/route/routing';
import { fetchRoute } from '../../routing/brouter';
import { useRoutesStore } from '../../store/routesStore';
import { useUiStore } from '../../store/uiStore';
import { lineHeights } from '../../tiles/lineHeights';
import ElevationProfile from '../ride/ElevationProfile';
import { formatKm } from '../ride/rideFormat';
import MapCanvas from './MapCanvas';

/** Where the map opens when there is no route yet: the Iberian peninsula. */
const DEFAULT_VIEW: MapView = { lon: -3.7, lat: 40.2, zoom: 6 };

/**
 * Create a route on a map: pick start, stops and end, calculate the road with
 * BRouter (after a privacy notice), get its heights from the relief tiles and
 * save it like an imported GPX.
 */
export default function RouteMapSheet({ onClose }: { onClose: () => void }) {
  const imported = useRoutesStore((s) => s.imported);
  const save = useRoutesStore((s) => s.save);
  const showToast = useUiStore((s) => s.showToast);
  const initial = useMemo<MapView>(() => {
    const last = imported.at(-1);
    return last ? fitBox(boxAround(last.points, 500), 900, 520) : DEFAULT_VIEW;
  }, [imported]);
  const [points, setPoints] = useState<LonLat[]>([]);
  const [route, setRoute] = useState<Route | null>(null);
  const [line, setLine] = useState<LonLat[] | null>(null);
  const [missing, setMissing] = useState(0);
  const [name, setName] = useState('Ruta del mapa');
  const [agreed, setAgreed] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  // Any change to the points throws the calculated road away.
  const changePoints = (next: LonLat[]) => {
    setPoints(next);
    setLine(null);
    setRoute(null);
    setError(null);
  };

  const calculate = async () => {
    setAsking(false);
    setAgreed(true);
    setBusy(true);
    setError(null);
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      // One request per press: BRouter's public server is for light use.
      const r = await fetchRoute(points, { signal: ctrl.signal });
      if (!r.ok) return setError(r.error);
      const h = await lineHeights(r.line, { signal: ctrl.signal });
      if (ctrl.signal.aborted) return setError('Cálculo cancelado.');
      const built = routeFromLine(r.line, h.heightAt, {
        id: `gpx-${crypto.randomUUID()}`,
        name: name.trim() || 'Ruta del mapa',
      });
      if (!built) {
        return setError('No se ha podido obtener la altitud de la zona (¿sin conexión?).');
      }
      setLine(r.line);
      setRoute(built);
      setMissing(h.missing);
    } catch {
      setError('No se ha podido calcular el recorrido.');
    } finally {
      abort.current = null;
      setBusy(false);
    }
  };

  const onSave = async () => {
    if (!route) return;
    const finalName = name.trim() || 'Ruta del mapa';
    await save({ ...route, name: finalName });
    showToast(`Ruta guardada: ${finalName}`);
    onClose();
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="map-title">
      <div className="sheet sheet-wide">
        <div className="sheet-top">
          <h2 id="map-title">Crear una ruta en el mapa</h2>
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
        </div>
        <p className="note">
          Pulsa en el mapa para marcar la <b>salida</b>, los puntos de paso y la <b>llegada</b> (el
          último). Arrastra un punto para moverlo. Arrastra el mapa para moverte y usa la rueda o
          los botones para acercarte.
        </p>

        <MapCanvas
          initial={initial}
          points={points}
          line={line}
          onAdd={(p) => points.length < MAX_WAYPOINTS && changePoints([...points, p])}
          onMove={(i, p) => changePoints(points.map((q, j) => (j === i ? p : q)))}
        />

        <div className="actions map-actions">
          <span className="note">
            {points.length === 0
              ? 'Sin puntos todavía.'
              : `${points.length} ${points.length === 1 ? 'punto' : 'puntos'}${points.length >= MAX_WAYPOINTS ? ' (máximo)' : ''}.`}
          </span>
          <button
            type="button"
            className="btn"
            disabled={!points.length || busy}
            onClick={() => changePoints(points.slice(0, -1))}
          >
            Quitar el último
          </button>
          <button
            type="button"
            className="btn"
            disabled={!points.length || busy}
            onClick={() => changePoints([])}
          >
            Borrar todos
          </button>
          {busy ? (
            <button type="button" className="btn" onClick={() => abort.current?.abort()}>
              Cancelar cálculo
            </button>
          ) : (
            <button
              type="button"
              className="btn primary"
              disabled={points.length < 2}
              onClick={() => (agreed ? void calculate() : setAsking(true))}
            >
              Calcular recorrido
            </button>
          )}
        </div>

        {asking && (
          <div className="card map-ask" role="group" aria-label="Antes de calcular">
            <p>
              Para calcular el camino por carreteras, los <b>puntos que has marcado</b> se mandan a{' '}
              <b>BRouter</b> (brouter.de), un servicio público y gratuito de rutas en bici. Solo
              esos puntos: nada de tus datos ni de tus entrenamientos.
            </p>
            <p>
              Después se bajan las teselas de relieve de la zona (AWS Terrain Tiles) para la
              altitud, a la misma caché que el paisaje real.
            </p>
            <div className="actions">
              <button type="button" className="btn primary" onClick={() => void calculate()}>
                Calcular
              </button>
              <button type="button" className="btn" onClick={() => setAsking(false)}>
                Cancelar
              </button>
            </div>
          </div>
        )}

        {busy && <p className="note">Calculando el recorrido y su altitud…</p>}
        {error && (
          <p className="msg error" role="alert">
            {error}
          </p>
        )}

        {route && (
          <div className="card map-result">
            <p className="num">
              {formatKm(route.distanceM)} · +{Math.round(route.ascentM)} m · −
              {Math.round(route.descentM)} m
            </p>
            <ElevationProfile route={route} height={80} />
            {missing > 0 && (
              <p className="note">
                Faltan {missing} teselas de relieve: en esos trozos la altitud se ha completado con
                la de los puntos vecinos.
              </p>
            )}
            <div className="field">
              <label htmlFor="map-name">Nombre</label>
              <input
                id="map-name"
                type="text"
                className="grow"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <button type="button" className="btn primary" onClick={() => void onSave()}>
                Guardar ruta
              </button>
            </div>
            <p className="note">
              Recorrido calculado con BRouter (brouter.de); altitud de AWS Terrain Tiles.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
