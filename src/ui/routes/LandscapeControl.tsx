import { useMemo, useRef, useState } from 'react';
import { estimateBytes, landscapeTiles } from '../../domain/geo/landscape';
import { type OsmCounts, countOsm } from '../../domain/osm/types';
import type { Route } from '../../domain/route/route';
import { useRoutesStore } from '../../store/routesStore';
import { useUiStore } from '../../store/uiStore';
import type { DownloadProgress } from '../../tiles/download';
import { OSM_ATTRIBUTION, fetchOsm } from '../../osm/overpass';
import { downloadLandscape } from '../../tiles/landscape';
import ConfirmButton from '../ConfirmButton';

const mb = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const toMb = (bytes: number) => `${mb.format(bytes / 1_000_000)} MB`;
const day = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const count = new Intl.NumberFormat('es-ES');

/** «120 edificios, 8 bosques, …», leaving out what there is none of. */
function describeOsm(c: OsmCounts): string {
  const parts: [number, string, string][] = [
    [c.building, 'edificio', 'edificios'],
    [c.wood, 'bosque', 'bosques'],
    [c.tree, 'árbol suelto', 'árboles sueltos'],
    [c.water, 'zona de agua', 'zonas de agua'],
    [c.waterway, 'río o arroyo', 'ríos y arroyos'],
    [c.road, 'carretera o camino', 'carreteras y caminos'],
  ];
  const text = parts
    .filter(([n]) => n > 0)
    .map(([n, one, many]) => `${count.format(n)} ${n === 1 ? one : many}`)
    .join(', ');
  return text || 'nada de lo que dibuja la vista 3D';
}

function OsmCredit() {
  return (
    <a href={OSM_ATTRIBUTION.href} target="_blank" rel="noreferrer">
      {OSM_ATTRIBUTION.text}
    </a>
  );
}

/**
 * Real landscape of a GPX route: download it (after the privacy notice), see
 * how it went, fill gaps or delete it. Nothing is fetched without a click.
 * A download is the tiles (Fase 10) and then one OpenStreetMap query (Fase 11),
 * which is skipped if the landscape already has its objects.
 */
export default function LandscapeControl({ route }: { route: Route }) {
  const landscape = useRoutesStore((s) => s.landscapes[route.id]);
  const saveLandscape = useRoutesStore((s) => s.saveLandscape);
  const saveOsm = useRoutesStore((s) => s.saveOsm);
  const removeLandscape = useRoutesStore((s) => s.removeLandscape);
  const showToast = useUiStore((s) => s.showToast);
  const tiles = useMemo(() => landscapeTiles(route.points), [route]);
  const estimate = useMemo(() => estimateBytes(tiles), [tiles]);
  // Level 3 services this route needs (phase 12), orthophoto and fine relief of each
  // country's IGN: Spain, France, both or none.
  const level3 = useMemo(() => {
    const layers = new Set(tiles.map((t) => t.layer));
    return {
      spain: layers.has('pnoa') || layers.has('ign-es'),
      france: layers.has('geoplateforme') || layers.has('ign-fr'),
    };
  }, [tiles]);
  const services = 3 + (level3.spain ? 1 : 0) + (level3.france ? 1 : 0);
  const [asking, setAsking] = useState(false);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [askingOsm, setAskingOsm] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const start = async () => {
    setAsking(false);
    const ctrl = new AbortController();
    abort.current = ctrl;
    setProgress({ done: 0, total: tiles.length, bytes: 0, failed: 0 });
    try {
      const r = await downloadLandscape(route, { signal: ctrl.signal, onProgress: setProgress });
      if (r.aborted) {
        showToast('Descarga cancelada: no se ha guardado nada nuevo como paisaje');
        return;
      }
      let osm = landscape?.osm;
      let osmError: string | null = null;
      if (!osm) {
        setAskingOsm(true);
        const o = await fetchOsm(route.points, { signal: ctrl.signal });
        if (ctrl.signal.aborted) {
          showToast('Descarga cancelada: no se ha guardado nada nuevo como paisaje');
          return;
        }
        if (o.ok) {
          await saveOsm(route.id, o.features);
          osm = { downloadedAtMs: Date.now(), counts: countOsm(o.features), bytes: o.bytes };
        } else {
          osmError = o.error;
        }
      }
      await saveLandscape({
        routeId: route.id,
        downloadedAtMs: Date.now(),
        tiles: r.total,
        failed: r.failed,
        bytes: r.bytes + (landscape?.bytes ?? 0),
        ...(osm ? { osm } : {}),
      });
      const tilesNote = r.failed ? `; ${r.failed} teselas no se pudieron bajar` : '';
      showToast(
        osmError
          ? `Relieve y foto descargados${tilesNote}. Sin datos de OpenStreetMap: ${osmError}`
          : r.failed
            ? `Paisaje descargado${tilesNote}`
            : 'Paisaje real descargado',
      );
    } catch {
      showToast('No se pudo descargar el paisaje (¿sin conexión?)');
    } finally {
      abort.current = null;
      setProgress(null);
      setAskingOsm(false);
    }
  };

  if (progress) {
    const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
    return (
      <div className="landscape">
        <div className="landscape-row">
          <span>
            {askingOsm
              ? 'Pidiendo los datos de OpenStreetMap de la zona…'
              : `Descargando paisaje real… ${progress.done} de ${progress.total} (${toMb(progress.bytes)})`}
          </span>
          <button type="button" className="btn" onClick={() => abort.current?.abort()}>
            Cancelar
          </button>
        </div>
        <progress max={100} value={pct} aria-label="Progreso de la descarga del paisaje" />
      </div>
    );
  }

  if (asking) {
    return (
      <div className="landscape landscape-ask" role="group" aria-label="Descargar paisaje real">
        <p>
          Se piden a {services === 3 ? 'tres' : services === 4 ? 'cuatro' : 'cinco'} servicios
          externos los datos de esta zona (unos <b>{toMb(estimate)}</b> de imágenes y relieve, más
          los datos de OpenStreetMap):
        </p>
        <ul>
          <li>
            <b>Relieve</b>: AWS Terrain Tiles.
          </li>
          <li>
            <b>Foto de satélite</b>: Sentinel-2 cloudless de EOX, con licencia CC BY-NC-SA 4.0 (solo
            uso no comercial).
          </li>
          {level3.spain && (
            <li>
              <b>Ortofoto y relieve fino de España</b> (junto a la carretera): PNOA y MDT de 5 m del
              Instituto Geográfico Nacional.
            </li>
          )}
          {level3.france && (
            <li>
              <b>Ortofoto y relieve fino de Francia</b> (junto a la carretera): BD ORTHO y RGE ALTI
              del IGN francés (Géoplateforme), Licence Ouverte 2.0.
            </li>
          )}
          <li>
            <b>Edificios, bosques, agua y carreteras</b>: OpenStreetMap, a través de Overpass API (
            <OsmCredit />
            ). Una sola consulta.
          </li>
        </ul>
        <p>
          Los servicios de imágenes y relieve sabrán qué zona pides. A Overpass se le envía el{' '}
          <b>trazado simplificado</b> de la ruta (unos 100 puntos, sin alturas ni horas) para pedir
          solo lo que hay cerca. <b>Tu archivo GPX no sale nunca</b> del navegador. Lo descargado se
          guarda en este navegador y sirve sin conexión.
        </p>
        <div className="actions">
          <button type="button" className="btn primary" onClick={() => void start()}>
            Descargar
          </button>
          <button type="button" className="btn" onClick={() => setAsking(false)}>
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  if (landscape) {
    return (
      <div className="landscape">
        <div className="landscape-row">
          <span>
            <b>Paisaje real</b> descargado el {day.format(landscape.downloadedAtMs)}.
            {landscape.failed > 0 && (
              <>
                {' '}
                Faltan {landscape.failed} de {landscape.tiles} teselas: esos trozos usan el suelo de
                siempre.
              </>
            )}{' '}
            {landscape.osm ? (
              <>
                OpenStreetMap: {describeOsm(landscape.osm.counts)} (<OsmCredit />
                ).
              </>
            ) : (
              <>Sin datos de OpenStreetMap todavía.</>
            )}
          </span>
          <span className="actions">
            {(landscape.failed > 0 || !landscape.osm) && (
              <button type="button" className="btn" onClick={() => setAsking(true)}>
                Completar
              </button>
            )}
            <ConfirmButton
              label="Borrar paisaje"
              onConfirm={() => {
                void removeLandscape(route.id);
                showToast('Paisaje borrado');
              }}
            />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="landscape">
      <div className="landscape-row">
        <span className="note">
          Relieve real, foto de satélite y datos de OpenStreetMap de la zona para la vista 3D (unos{' '}
          {toMb(estimate)}).
        </span>
        <button type="button" className="btn" onClick={() => setAsking(true)}>
          Descargar paisaje real
        </button>
      </div>
    </div>
  );
}
