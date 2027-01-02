import type { CameraDistance, FpsLimit } from '../../storage/settings';
import FrameLimiter from './FrameLimiter';
import { Canvas } from '@react-three/fiber';
import { Suspense, lazy } from 'react';
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CONTEXT_RESTORE_WAIT_MS,
  type ContextLosses,
  noteContextLoss,
} from '../../domain/world/contextLoss';
import { WebGLLostError } from '../errorText';
import ContextWatch from './ContextWatch';
import type { Route } from '../../domain/route/route';
import { projectRoute } from '../../domain/world/path';
import { type GraphicsQuality, QUALITY_PRESETS, livePreset } from '../../domain/world/quality';
import {
  type AutoQualityState,
  DEFAULT_FPS_TARGET,
  initialAutoQuality,
  stepAutoQuality,
} from '../../domain/world/autoQuality';
import { fineBlocks, fineGroundSampler } from '../../domain/world/fineGround';
import {
  type RealGrid,
  realGroundHeight,
  routeDistanceField,
} from '../../domain/world/realTerrain';
import { indexRoad } from '../../domain/world/terrain';
import type { Texture } from 'three';
import FpsBadge from './FpsBadge';
import FrameRate from './FrameRate';
import type { GoogleCredit } from './WorldGoogle';
import { useGeoid } from './useGeoid';
import { geoidHeightM } from '../../domain/world/geoid';
import { googleAnchor, googlePath, routeCentre } from '../../domain/world/googleFrame';
import FrameClock from './FrameClock';
import PerfProbe, { type PerfProbeHandle } from './PerfProbe';
import WorldLive from './WorldLive';
import WorldBuildings from './WorldBuildings';
import WorldFineGround from './WorldFineGround';
import WorldHorizon from './WorldHorizon';
import WorldOsmNature from './WorldOsmNature';
import WorldPosts from './WorldPosts';
import WorldRealHorizon from './WorldRealHorizon';
import WorldOrtho from './WorldOrtho';
import WorldRealTerrain from './WorldRealTerrain';
import WorldRider, { type RiderMotion } from './WorldRider';
import WorldRoad from './WorldRoad';
import WorldScenery from './WorldScenery';
import WorldGuardrails from './WorldGuardrails';
import WorldSky from './WorldSky';
import WorldSpectators from './WorldSpectators';
import WorldSun from './WorldSun';
import WorldTerrain from './WorldTerrain';
import WorldTrees from './WorldTrees';
import { createFineMask } from './fineMask';
import { LIGHTING } from './sun';
import type { MosaicTexture } from './useMosaicTexture';
import type { TimeOfDay } from './timeOfDay';
import { useOfficialBuildings } from './useOfficialBuildings';
import { useOsmFeatures } from './useOsmFeatures';
import { useRealHeights } from './useRealHeights';
import { useRoutesStore } from '../../store/routesStore';
import { OSM_ATTRIBUTION } from '../../osm/overpass';
import { BUILDING_ATTRIBUTION } from '../../domain/buildings/official';
import { mergeBuildings } from '../../domain/buildings/merge';
import type { OrthoSource } from '../../domain/geo/regions';
import { ORTHO_ATTRIBUTION, RELIEF_ATTRIBUTION, TILE_ATTRIBUTION_SHORT } from '../../tiles/sources';

interface Props {
  route: Route;
  distanceM: number;
  speedMs: number;
  cadenceRpm: number | null;
  running: boolean;
  timeOfDay?: TimeOfDay;
  /** Ajustes → Calidad del 3D: with `autoQuality`, the highest level it may use. */
  quality?: GraphicsQuality;
  /** Ajustes → Calidad automática (T24): lower resolution and level when it cannot keep up. */
  autoQuality?: boolean;
  /** Ajustes → Mostrar fps (T24): frames per second in a corner of the view. */
  showFps?: boolean;
  /** Chase camera close behind the rider or further back (T28). */
  cameraDistance?: CameraDistance;
  /** Most frames a second (T26, 3); the automatic quality aims at it. */
  fpsLimit?: FpsLimit;
  /** Your best earlier ride on this route, replayed. */
  ghost?: { distanceM: number; speedMs: number; label?: string } | null;
  /** «Medir rendimiento» (T26): measures each frame in the canvas. */
  probeRef?: RefObject<PerfProbeHandle | null>;
  /** The Google landscape (T27) instead of ours, or null. */
  google?: GoogleMode | null;
}

/** What World3D needs to draw the Google landscape (T27). */
export interface GoogleMode {
  token: string;
  /** Metres the user raised or lowered the road on this route. */
  heightOffsetM: number;
  onRootRequest: () => void;
  onFail: (reason: string) => void;
}

/** Google's tiles load only in that mode: 3d-tiles-renderer stays out of the rest. */
const WorldGoogle = lazy(() => import('./WorldGoogle'));

/** Our road a little over the GPX height on Google's landscape, so a small error does not bury it. */
const GOOGLE_ROAD_LIFT_M = 0.4;
/** The chase camera goes this much higher over Google's landscape. */
const GOOGLE_CAMERA_LIFT_M = 4;

/**
 * Where the automatic quality ended on the last ride, so the next one starts there
 * instead of stuttering again at the chosen level. Only while the app is open.
 */
let lastAuto: { ceiling: GraphicsQuality; quality: GraphicsQuality } | null = null;

const deviceDpr = () => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);

function startAuto(ceiling: GraphicsQuality, fpsTarget?: number): AutoQualityState {
  const from = lastAuto?.ceiling === ceiling ? lastAuto.quality : ceiling;
  return initialAutoQuality(ceiling, deviceDpr(), from, fpsTarget);
}

/**
 * The route as a 3D world: road from its altimetry, rolling ground, trees,
 * roadside posts, sky with sun and clouds, shadows, and a cyclist with a chase camera. Loaded on demand (it carries Three.js).
 */
export default function World3D({
  route,
  distanceM,
  speedMs,
  cadenceRpm,
  running,
  timeOfDay = 'morning',
  quality: chosen = 'high',
  autoQuality = false,
  showFps = false,
  cameraDistance = 'near',
  fpsLimit = 'auto',
  ghost = null,
  probeRef,
  google = null,
}: Props) {
  const light = LIGHTING[timeOfDay];
  const riderSky = useMemo(
    () => ({ sky: light.hemi[0], horizon: light.horizon, ground: light.hemi[1] }),
    [light],
  );
  // Automatic quality (T24): the controller runs every second in a ref; the view only
  // re-renders when it changes the level or the resolution.
  const autoRef = useRef<AutoQualityState | null>(null);
  const limitFps = fpsLimit === 'auto' ? null : Number(fpsLimit);
  const fpsTarget = limitFps ?? undefined;
  const fresh = useMemo(() => startAuto(chosen, fpsTarget), [chosen, fpsTarget]);
  const [applied, setApplied] = useState({
    ceiling: chosen,
    quality: fresh.quality,
    dpr: fresh.dpr,
  });
  // A new level in Ajustes starts again from it.
  const current =
    applied.ceiling === chosen
      ? applied
      : { ceiling: chosen, quality: fresh.quality, dpr: fresh.dpr };
  // The fps counter re-renders on its own: World3D only hands it each second's figure.
  const fpsSink = useRef<((fps: number) => void) | null>(null);
  const onSecond = (fps: number) => {
    fpsSink.current?.(fps);
    if (!autoQuality) return;
    const target = fpsTarget ?? DEFAULT_FPS_TARGET;
    const prev =
      autoRef.current?.ceiling === chosen && autoRef.current.fpsTarget === target
        ? autoRef.current
        : startAuto(chosen, fpsTarget);
    const next = stepAutoQuality(prev, fps);
    autoRef.current = next;
    if (next.quality !== prev.quality || next.dpr !== prev.dpr) {
      lastAuto = { ceiling: next.ceiling, quality: next.quality };
      setApplied({ ceiling: next.ceiling, quality: next.quality, dpr: next.dpr });
    }
  };
  const quality = autoQuality ? current.quality : chosen;
  // A level the automatic quality runs changes only what is drawn (see livePreset).
  const preset = livePreset(chosen, quality);
  /** What the canvas is created with: the level chosen in Ajustes. */
  const created = QUALITY_PRESETS[chosen];
  const path = useMemo(() => projectRoute(route), [route]);
  const index = useMemo(() => indexRoad(path), [path]);
  // Google landscape (T27): the tiles at the route's centre, our road on them.
  const geoid = useGeoid(!!google);
  const anchor = useMemo(() => {
    if (!geoid.grid) return null;
    const c = routeCentre(route);
    return googleAnchor(route, geoidHeightM(geoid.grid, c.lat, c.lon));
  }, [geoid.grid, route]);
  const heightOffsetM = google?.heightOffsetM ?? 0;
  const googleOn = !!google;
  const roadPath = useMemo(
    () => (googleOn ? googlePath(path, GOOGLE_ROAD_LIFT_M + heightOffsetM) : path),
    [googleOn, path, heightOffsetM],
  );
  // The credits the tiles in view ask for, only updated when they change.
  const [googleCredits, setGoogleCredits] = useState<GoogleCredit[]>([]);
  const onCredits = useCallback((next: GoogleCredit[]) => {
    setGoogleCredits((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, []);
  const onGoogleFail = google?.onFail;
  useEffect(() => {
    if (geoid.failed) onGoogleFail?.('No se ha podido cargar la rejilla del geoide.');
  }, [geoid.failed, onGoogleFail]);
  // Real relief, when this GPX route's landscape was downloaded (phase 10).
  const real = useRealHeights(route);
  // OpenStreetMap objects saved with that landscape (phase 11), if any.
  const osm = useOsmFeatures(route, !!real);
  // Official buildings saved with it (phase 12): they replace OpenStreetMap's where both
  // have one, so nothing is drawn twice.
  const official = useOfficialBuildings(route, !!real);
  const ground = useMemo(
    () => (official ? mergeBuildings(official, osm ?? []) : osm),
    [official, osm],
  );
  const buildingSources = useRoutesStore((s) => s.landscapes[route.id]?.buildings?.sources);
  // Level 3 orthophoto services drawn so far (phase 12), for their credit.
  const [orthoSources, setOrthoSources] = useState<OrthoSource[]>([]);
  // The Géoplateforme's licence asks for the date of the data: the day it was downloaded.
  const downloadedAtMs = useRoutesStore((s) => s.landscapes[route.id]?.downloadedAtMs);
  const landscapeDate = downloadedAtMs
    ? new Date(downloadedAtMs).toLocaleDateString('es-ES')
    : null;
  const [nearGrid, setNearGrid] = useState<RealGrid | null>(null);
  // Fine ground (phase 12, 3c): where the fine relief was downloaded, finer blocks near
  // the rider. The near terrain and orthophoto are not drawn under them (the mask), and
  // they reuse the satellite photo and the orthophoto textures already loaded.
  const [photo, setPhoto] = useState<MosaicTexture | null>(null);
  const fineMask = useMemo(() => createFineMask(), []);
  const orthoTextures = useMemo(() => new Map<string, Texture>(), []);
  const fine = useMemo(() => {
    if (!real?.fine || !nearGrid) return null;
    const dist = routeDistanceField(path.points, nearGrid.bounds);
    const height = (x: number, z: number) => realGroundHeight(real, index, x, z, dist);
    const blocks = fineBlocks(route.points, real.fine);
    return {
      blocks,
      height,
      at: fineGroundSampler(blocks, real.frame, preset.fineGroundCells, height),
    };
  }, [real, nearGrid, path, index, route, preset.fineGroundCells]);
  const farM = real || google ? preset.realFarM : preset.farM;
  const fogEndM = real || google ? preset.realFogEndM : preset.fogEndM;
  const motion = useRef<RiderMotion>({
    distanceM,
    speedMs,
    cadenceRpm,
    running,
    atMs: 0,
  });
  useEffect(() => {
    motion.current = { distanceM, speedMs, cadenceRpm, running, atMs: performance.now() };
  }, [distanceM, speedMs, cadenceRpm, running]);
  const ghostMotion = useRef<RiderMotion>({
    distanceM: 0,
    speedMs: 0,
    cadenceRpm: null,
    running: false,
    atMs: 0,
  });
  const ghostD = ghost?.distanceM ?? null;
  const ghostV = ghost?.speedMs ?? 0;
  useEffect(() => {
    if (ghostD === null) return;
    ghostMotion.current = {
      distanceM: ghostD,
      speedMs: ghostV,
      cadenceRpm: null,
      running,
      atMs: performance.now(),
    };
  }, [ghostD, ghostV, running]);

  // WebGL context lost (T26, 5): wait for the browser to give it back, or at most a few
  // seconds, and build the canvas again; the ride outside it goes on. After three losses
  // in five minutes it gives up and the error panel offers 2D.
  const [build, setBuild] = useState(0);
  const [contextLost, setContextLost] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const losses = useRef<ContextLosses>({ atMs: [] });
  const restoreTimer = useRef<number | undefined>(undefined);
  const rebuild = useCallback(() => {
    if (restoreTimer.current === undefined) return;
    window.clearTimeout(restoreTimer.current);
    restoreTimer.current = undefined;
    setContextLost(false);
    setBuild((n) => n + 1);
  }, []);
  const onContextLost = useCallback(() => {
    const noted = noteContextLoss(losses.current, performance.now());
    losses.current = noted.losses;
    if (noted.giveUp) {
      setGaveUp(true);
      return;
    }
    setContextLost(true);
    window.clearTimeout(restoreTimer.current);
    restoreTimer.current = window.setTimeout(rebuild, CONTEXT_RESTORE_WAIT_MS);
  }, [rebuild]);
  useEffect(() => () => window.clearTimeout(restoreTimer.current), []);
  if (gaveUp) throw new WebGLLostError();

  return (
    <>
      <Canvas
        // Antialiasing and the shadow map are set when the canvas is created, from the
        // level chosen in Ajustes. The automatic quality (T24) changes level on the same
        // canvas: shadows and the far plane are set live (WorldLive), the rest are props.
        key={`${chosen}-${google ? 'google' : real ? 'real' : 'usual'}-${build}`}
        className="world-canvas"
        data-quality={quality}
        data-dpr={autoQuality ? current.dpr : undefined}
        dpr={autoQuality ? current.dpr : [Math.min(1, preset.maxDpr), preset.maxDpr]}
        // With an fps limit (T26, 3) FrameLimiter drives the frames.
        frameloop={limitFps ? 'never' : 'always'}
        shadows={created.shadows}
        gl={{
          antialias: created.antialias,
          powerPreference: 'high-performance',
          // Tens of km of real horizon and a road a metre away: a linear depth
          // buffer would make far slopes flicker through each other.
          logarithmicDepthBuffer: !!real || !!google,
        }}
        camera={{ fov: 58, near: 0.5, far: farM }}
        aria-label={`Vista 3D de ${route.name}`}
      >
        <FrameClock />
        <ContextWatch onLost={onContextLost} onRestored={rebuild} />
        {limitFps && <FrameLimiter fps={limitFps} />}
        {probeRef && <PerfProbe handleRef={probeRef} />}
        {(autoQuality || showFps) && <FrameRate onSecond={onSecond} />}
        <WorldLive shadows={created.shadows && preset.shadows} farM={farM} />
        <color attach="background" args={[light.horizon]} />
        <fog attach="fog" args={[light.horizon, real || google ? 600 : 250, fogEndM]} />
        <hemisphereLight args={light.hemi} />
        <WorldSun light={light} shadowMapPx={created.shadowMapPx} />
        <WorldSky light={light} />
        {google ? (
          anchor && (
            <Suspense fallback={null}>
              <WorldGoogle
                token={google.token}
                anchor={anchor}
                quality={chosen}
                onRootRequest={google.onRootRequest}
                onFail={google.onFail}
                onCredits={onCredits}
              />
            </Suspense>
          )
        ) : real ? (
          <>
            <WorldRealTerrain
              route={route}
              path={path}
              index={index}
              rh={real}
              maxVertices={preset.realTerrainVertices}
              imageryMaxPx={preset.imageryMaxPx}
              mask={fineMask}
              onGrid={setNearGrid}
              onPhoto={setPhoto}
            />
            {nearGrid && <WorldRealHorizon route={route} path={path} rh={real} near={nearGrid} />}
            {nearGrid && (
              <WorldOrtho
                route={route}
                path={path}
                rh={real}
                grid={nearGrid}
                motion={motion}
                nearM={preset.orthoNearM}
                midM={preset.orthoMidM}
                blockPx={preset.orthoBlockPx}
                mask={fineMask}
                textures={orthoTextures}
                onSources={setOrthoSources}
              />
            )}
            {nearGrid && fine && fine.blocks.length > 0 && (
              <WorldFineGround
                path={path}
                rh={real}
                grid={nearGrid}
                blocks={fine.blocks}
                height={fine.height}
                motion={motion}
                photo={photo}
                textures={orthoTextures}
                mask={fineMask}
                radiusM={preset.fineGroundM}
                cells={preset.fineGroundCells}
              />
            )}
            {ground && nearGrid && (
              <WorldBuildings
                features={ground}
                index={index}
                rh={real}
                grid={nearGrid}
                fineAt={fine?.at}
                maxBuildings={preset.maxBuildings}
                facadeTexturePx={preset.facadeTexturePx}
              />
            )}
            {ground && nearGrid && (
              <WorldOsmNature
                features={ground}
                path={path}
                index={index}
                rh={real}
                grid={nearGrid}
                fineAt={fine?.at}
                maxTrees={preset.maxTrees}
                motion={motion}
              />
            )}
          </>
        ) : (
          <>
            <WorldTerrain path={path} index={index} />
            <WorldHorizon path={path} />
          </>
        )}
        <WorldRoad path={roadPath} />
        {/* With Google's landscape only our road, the rider and the HUD go on it (T27). */}
        {!google && <WorldPosts path={path} farM={preset.propFarM} />}
        {!google && <WorldGuardrails path={path} />}
        {!google && (
          <WorldSpectators
            path={path}
            index={index}
            motion={motion}
            density={preset.crowdDensity}
            aheadM={preset.crowdAheadM}
          />
        )}
        {/* With real landscape nothing is made up: trees only where OpenStreetMap has a wood. */}
        {!real && !google && (
          <WorldTrees path={path} index={index} density={preset.propDensity} motion={motion} />
        )}
        {!real && !google && (
          <WorldScenery
            path={path}
            index={index}
            density={preset.propDensity}
            farM={preset.propFarM}
          />
        )}
        <WorldRider
          path={roadPath}
          motion={motion}
          segments={preset.riderSegments}
          model={preset.riderModel}
          sky={riderSky}
          cameraLiftM={google ? GOOGLE_CAMERA_LIFT_M : 0}
          cameraDistance={cameraDistance}
        />
        {ghost && (
          <WorldRider
            path={roadPath}
            motion={ghostMotion}
            ghost
            label={ghost.label}
            segments={preset.riderSegments}
            model="low"
          />
        )}
      </Canvas>
      {contextLost && (
        <p className="world-loading world-context-lost" role="status">
          La tarjeta gráfica ha reiniciado la vista 3D. Recuperándola…
        </p>
      )}
      {showFps && (
        <FpsBadge
          sinkRef={fpsSink}
          auto={
            autoQuality &&
            (current.quality !== chosen ||
              current.dpr !== initialAutoQuality(chosen, deviceDpr()).dpr)
              ? { quality: current.quality, dpr: current.dpr }
              : null
          }
        />
      )}
      {/* Google's terms: its logo (or the words Google Maps), the tiles' credits in a line,
          the Cesium ion logo, and which part of the view is Google's (T27). */}
      {google && (
        <p className="world-attribution world-attribution-google">
          <span className="google-maps-mark">Google Maps</span>
          {googleCredits.map((c, i) =>
            c.kind === 'image' ? (
              <img key={i} className="credit-logo" src={c.src} alt={c.alt} />
            ) : (
              <span key={i}> · {c.text}</span>
            ),
          )}
          {!googleCredits.some((c) => c.kind === 'image') && <span> · Cesium ion</span>}
          <span className="google-scope">
            {' '}
            · El paisaje es de Google; la carretera, el ciclista y los datos, de la app.
          </span>
        </p>
      )}
      {/* The tile licences require visible credit while their data is on screen. */}
      {real && !google && (
        <p className="world-attribution">
          {TILE_ATTRIBUTION_SHORT}
          {orthoSources.map((s) => (
            <span key={s}>
              {' · '}
              {ORTHO_ATTRIBUTION[s]}
              {s === 'geoplateforme' && landscapeDate ? `, datos de ${landscapeDate}` : ''}
            </span>
          ))}
          {real.fineSources.map((s) => (
            <span key={s}>
              {' · '}
              {RELIEF_ATTRIBUTION[s]}
              {s === 'ign-fr' && landscapeDate ? `, datos de ${landscapeDate}` : ''}
            </span>
          ))}
          {official &&
            buildingSources?.map((s) => (
              <span key={s}>
                {' · '}
                {BUILDING_ATTRIBUTION[s]}
                {s === 'bdtopo' && landscapeDate ? `, datos de ${landscapeDate}` : ''}
              </span>
            ))}
          {osm && (
            <>
              {' · '}
              <a href={OSM_ATTRIBUTION.href} target="_blank" rel="noreferrer">
                {OSM_ATTRIBUTION.text}
              </a>
            </>
          )}
        </p>
      )}
    </>
  );
}
