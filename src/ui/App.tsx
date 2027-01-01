import { Suspense, useEffect, useState } from 'react';
import { requestPersistentStorage } from '../storage/persist';
import { sensorManager, watchSimulationSetting } from '../sensors/manager';
import { useCloudStore } from '../store/cloudStore';
import { loadAll } from '../store/loadAll';
import { useUiStore } from '../store/uiStore';
import HomeView from './home/HomeView';
import { useTheme } from './hooks/useTheme';
import ResumeBanner from './session/ResumeBanner';
import UpdatePrompt from './pwa/UpdatePrompt';
import TopBar from './TopBar';
import Toast from './Toast';
import ErrorBoundary from './ErrorBoundary';
import ErrorPanel from './ErrorPanel';
import Loading from './Loading';
import {
  EditorSheet,
  HistoryView,
  LibraryView,
  Player,
  RideHubView,
  RideView,
  RoutesView,
  SensorsView,
  SettingsView,
  preloadRide,
  preloadSectionsWhenIdle,
} from './sections';

export default function App() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const tab = useUiStore((s) => s.tab);
  const editing = useUiStore((s) => s.editing);
  const playing = useUiStore((s) => s.playing);
  const playingMode = useUiStore((s) => s.playingMode);
  const playingRoute = useUiStore((s) => s.playingRoute);
  const riding = useUiStore((s) => s.riding);
  const resume = useUiStore((s) => s.resume);
  const demo = useUiStore((s) => s.demo);
  const benchmark = useUiStore((s) => s.benchmark);
  useTheme();
  // After a crash in the editor, player or ride view: back to the sections.
  const closeOverlays = () => {
    const ui = useUiStore.getState();
    ui.closeEditor();
    ui.stopPlayer();
    ui.stopRide();
  };
  // A new section starts at the top of the page.
  useEffect(() => {
    window.scrollTo(0, 0);
    // «Rodar» leads to a ride: start fetching the ride view and the 3D world now.
    if (tab === 'ride') preloadRide();
  }, [tab]);

  useEffect(() => {
    loadAll()
      .then(() => {
        setStatus('ready');
        watchSimulationSetting();
        void sensorManager.reconnectRemembered();
        void requestPersistentStorage().then(useUiStore.getState().setStoragePersistence);
        // Only with a Supabase project in this build; loads its library on demand.
        void useCloudStore.getState().init();
        preloadSectionsWhenIdle();
      })
      .catch((error: unknown) => {
        console.error(error);
        setStatus('error');
      });
  }, []);

  return (
    <>
      <TopBar ready={status === 'ready'} />
      <div className="wrap">
        {status === 'loading' && <Loading label="Abriendo tus datos…" />}
        {status === 'error' && (
          <div className="msg error" role="alert">
            <p>
              No se pueden leer los datos guardados. Puede pasar en una ventana privada o si el
              navegador bloquea el almacenamiento de este sitio: ábrela en una ventana normal y
              revisa en Chrome que este sitio puede guardar datos (candado de la barra de
              direcciones → Configuración del sitio).
            </p>
            <button type="button" className="btn" onClick={() => window.location.reload()}>
              Reintentar
            </button>
          </div>
        )}
        {status === 'ready' && (
          <>
            {!playing && !riding && <ResumeBanner />}
            {/* Keyed by section, so each one fades in when it opens. */}
            <main key={tab} className="section-in">
              <ErrorBoundary
                fallback={(error, reset) => <ErrorPanel error={error} onRetry={reset} />}
              >
                <Suspense fallback={<Loading />}>
                  {tab === 'home' && <HomeView />}
                  {tab === 'ride' && <RideHubView />}
                  {tab === 'library' && <LibraryView />}
                  {tab === 'routes' && <RoutesView />}
                  {tab === 'history' && <HistoryView />}
                  {tab === 'sensors' && <SensorsView />}
                  {tab === 'settings' && <SettingsView />}
                </Suspense>
              </ErrorBoundary>
            </main>
          </>
        )}
      </div>
      <ErrorBoundary
        fallback={(error, reset) => (
          <ErrorPanel
            overlay
            error={error}
            onRetry={reset}
            note={
              playing || (riding && !demo)
                ? 'Lo grabado hasta hace unos segundos está guardado: al recargar la app, te ofrece seguir la sesión.'
                : null
            }
            actions={
              <button
                type="button"
                className="btn"
                onClick={() => {
                  closeOverlays();
                  reset();
                }}
              >
                Cerrar
              </button>
            }
          />
        )}
      >
        <Suspense fallback={<Loading overlay label="Preparando…" />}>
          {editing && <EditorSheet key={editing.id ?? 'new'} initial={editing} />}
          {playing && (
            <Player
              key={playing.id}
              workout={playing}
              mode={playingMode}
              route={playingRoute}
              resume={resume?.kind === 'workout' ? resume : null}
            />
          )}
          {riding && (
            <RideView
              key={riding.route.id + (benchmark ? '-bench' : demo ? '-demo' : '')}
              route={riding.route}
              mode={riding.mode}
              resume={resume?.kind === 'ride' ? resume : null}
              demo={demo}
              benchmark={benchmark}
            />
          )}
        </Suspense>
      </ErrorBoundary>
      <UpdatePrompt />
      <Toast />
    </>
  );
}
