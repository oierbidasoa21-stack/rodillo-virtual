import { useEffect, useMemo, useRef, useState } from 'react';
import { BUILDING_LIMITS, fetchOfficialBuildings } from '../../buildings/download';
import { buildingsPlan } from '../../domain/buildings/official';
import { estimateBytes, landscapeTiles } from '../../domain/geo/landscape';
import type { BuildingSource } from '../../domain/geo/regions';
import { type StretchKind, level3Stretches } from '../../domain/geo/stretches';
import { type OsmCounts, countOsm } from '../../domain/osm/types';
import type { Route } from '../../domain/route/route';
import { useRoutesStore } from '../../store/routesStore';
import { useUiStore } from '../../store/uiStore';
import type { DownloadProgress } from '../../tiles/download';
import { OSM_ATTRIBUTION, fetchOsm } from '../../osm/overpass';
import { downloadLandscape } from '../../tiles/landscape';
import ConfirmButton from '../ConfirmButton';
import { hasGaps, landscapeGaps } from './landscapeGaps';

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

/** The services of each building source, as the notice and the card name them. */
const BUILDING_SERVICE: Record<BuildingSource, string> = {
  catastro: 'Catastro (Dirección General del Catastro)',
  navarra: 'Registro de la Riqueza Territorial de Navarra (SITNA)',
  gipuzkoa: 'Catastro de Gipuzkoa (b5m)',
  bizkaia: 'Catastro de Bizkaia',
  araba: 'Catastro de Álava',
  bdtopo: 'BD TOPO del IGN francés',
};

/** What each kind of stretch gets, as the notice says it (phase 12). */
const STRETCH_TEXT: Record<StretchKind, string> = {
  es: 'España: ortofoto, relieve fino y edificios oficiales',
  fr: 'Francia: ortofoto, relieve fino y edificios oficiales',
  border: 'junto a la frontera: los datos de España y de Francia, unidos',
  none: 'fuera de España y Francia: foto de satélite, relieve de siempre y OpenStreetMap',
};
const km = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const NUMBER_WORD = [
  'cero',
  'uno',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
];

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
  const saveBuildings = useRoutesStore((s) => s.saveBuildings);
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
  // What each stretch of the ride gets (phase 12), for the notice.
  const stretches = useMemo(() => level3Stretches(route.points), [route]);
  const anyLevel3 = stretches.some((s) => s.kind !== 'none');
  // Official buildings along the road (phase 12): one request per tile and service.
  const buildingRequests = useMemo(() => buildingsPlan(route.points), [route]);
  const buildingSources = useMemo(
    () => [...new Set(buildingRequests.map((r) => r.source))],
    [buildingRequests],
  );
  // Each Spanish cadastre is a service of its own; the BD TOPO is the French IGN's.
  const services =
    3 +
    (level3.spain ? 1 : 0) +
    (level3.france ? 1 : 0) +
    buildingSources.filter((s) => s !== 'bdtopo').length;
  const [askingHere, setAsking] = useState(false);
  // «Completar en Rutas» from the 3D view (T25) opens this route's notice.
  const askedFromView = useUiStore((s) => s.completeLandscapeFor === route.id);
  const askToComplete = useUiStore((s) => s.askToCompleteLandscape);
  const asking = askingHere || askedFromView;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (askedFromView) box.current?.scrollIntoView({ block: 'center' });
  }, [askedFromView]);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [askingOsm, setAskingOsm] = useState(false);
  const [buildingsProgress, setBuildingsProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const abort = useRef<AbortController | null>(null);

  const stopAsking = () => {
    setAsking(false);
    if (askedFromView) askToComplete(null);
  };

  const start = async () => {
    stopAsking();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setProgress({ done: 0, total: tiles.length, bytes: 0, failed: 0, noData: 0 });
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
      let buildings = landscape?.buildings;
      if (buildingRequests.length && (!buildings || buildings.failed > 0)) {
        setAskingOsm(false);
        setBuildingsProgress({ done: 0, total: buildingRequests.length });
        const b = await fetchOfficialBuildings(route.points, {
          signal: ctrl.signal,
          onProgress: (p) => setBuildingsProgress({ done: p.done, total: p.total }),
        });
        if (b.aborted) {
          showToast('Descarga cancelada: no se ha guardado nada nuevo como paisaje');
          return;
        }
        await saveBuildings(route.id, b.features);
        buildings = {
          downloadedAtMs: Date.now(),
          count: b.features.length,
          sources: b.sources,
          failed: b.failed,
          tooBig: b.tooBig,
          bytes: b.bytes,
        };
      }
      await saveLandscape({
        routeId: route.id,
        downloadedAtMs: Date.now(),
        tiles: r.total,
        failed: r.failed,
        bytes: r.bytes + (landscape?.bytes ?? 0),
        ...(osm ? { osm } : {}),
        ...(buildings ? { buildings } : {}),
      });
      const tilesNote = r.failed ? `; ${r.failed} teselas no se pudieron bajar` : '';
      const missed = buildings ? buildings.failed + buildings.tooBig : 0;
      const buildingsNote = missed
        ? `; en ${missed} trozos no se pudieron bajar los edificios oficiales (quedan los de OpenStreetMap)`
        : '';
      showToast(
        osmError
          ? `Relieve y foto descargados${tilesNote}${buildingsNote}. Sin datos de OpenStreetMap: ${osmError}`
          : r.failed || missed
            ? `Paisaje descargado${tilesNote}${buildingsNote}`
            : 'Paisaje real descargado',
      );
    } catch {
      showToast('No se pudo descargar el paisaje (¿sin conexión?)');
    } finally {
      abort.current = null;
      setProgress(null);
      setAskingOsm(false);
      setBuildingsProgress(null);
    }
  };

  if (progress) {
    const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
    return (
      <div className="landscape">
        <div className="landscape-row">
          <span>
            {buildingsProgress
              ? `Pidiendo los edificios oficiales… ${buildingsProgress.done} de ${buildingsProgress.total} trozos`
              : askingOsm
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
      <div
        ref={box}
        className="landscape landscape-ask"
        role="group"
        aria-label="Descargar paisaje real"
      >
        <p>
          Se piden a {NUMBER_WORD[services] ?? services} servicios externos los datos de esta zona
          (unos <b>{toMb(estimate)}</b> de imágenes y relieve, más los datos de OpenStreetMap):
        </p>
        {anyLevel3 && (
          <>
            <p>Qué tendrá cada tramo de la ruta, junto a la carretera:</p>
            <ul className="landscape-stretches">
              {stretches.map((t) => (
                <li key={t.fromM}>
                  km {km.format(t.fromM / 1000)}–{km.format(t.toM / 1000)}: {STRETCH_TEXT[t.kind]}.
                </li>
              ))}
            </ul>
            <p>Los servicios:</p>
          </>
        )}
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
          {buildingSources.length > 0 && (
            <li>
              <b>Edificios oficiales</b> (hasta 300 m de la carretera):{' '}
              {buildingSources.map((b) => BUILDING_SERVICE[b]).join(', ')}.
              {buildingSources.includes('catastro') && (
                <>
                  {' '}
                  En el centro de una ciudad grande el Catastro es lento (puede tardar más de un
                  minuto por km²).
                </>
              )}{' '}
              Si un trozo pasa de {toMb(BUILDING_LIMITS.maxBytes)} o tarda más de{' '}
              {BUILDING_LIMITS.timeoutMs / 1000} s, ahí se quedan los de OpenStreetMap.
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
          <button type="button" className="btn" onClick={stopAsking}>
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
            {landscape.buildings && (
              <>
                {' '}
                Edificios oficiales: {count.format(landscape.buildings.count)}
                {landscape.buildings.sources.length > 0 &&
                  ` (${landscape.buildings.sources.map((b) => BUILDING_SERVICE[b]).join(', ')})`}
                .
                {landscape.buildings.failed + landscape.buildings.tooBig > 0 && (
                  <>
                    {' '}
                    En {landscape.buildings.failed + landscape.buildings.tooBig} trozos no se
                    pudieron bajar
                    {landscape.buildings.tooBig > 0 &&
                      ` (${landscape.buildings.tooBig} por demasiado grandes)`}
                    : ahí se quedan los de OpenStreetMap.
                  </>
                )}
              </>
            )}
          </span>
          <span className="actions">
            {hasGaps(landscapeGaps(landscape, buildingRequests.length > 0)) && (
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
          Relieve real, foto de satélite y datos de OpenStreetMap de la zona para la vista 3D
          {anyLevel3 &&
            ', con ortofoto, relieve fino y edificios oficiales junto a la carretera'}{' '}
          (unos {toMb(estimate)}).
        </span>
        <button type="button" className="btn" onClick={() => setAsking(true)}>
          Descargar paisaje real
        </button>
      </div>
    </div>
  );
}
