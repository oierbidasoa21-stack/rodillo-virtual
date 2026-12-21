import { lazy } from 'react';

/**
 * Code split per section (T25). Each section and each full-screen view is its own
 * chunk, so the first screen only downloads and parses Home. The loaders are kept
 * here, apart from the lazy components, so they can also be called to preload.
 */
export const loadRideHub = () => import('./ride/RideHubView');
export const loadLibrary = () => import('./library/LibraryView');
export const loadRoutes = () => import('./routes/RoutesView');
export const loadHistory = () => import('./history/HistoryView');
export const loadSensors = () => import('./sensors/SensorsView');
export const loadSettings = () => import('./settings/SettingsView');
export const loadEditor = () => import('./editor/EditorSheet');
export const loadPlayer = () => import('./player/Player');
export const loadRideView = () => import('./ride/RideView');
/** The 3D world (Three.js, about 1 MB): only on demand, see preloadRide. */
export const loadWorld3D = () => import('./world/World3D');

export const RideHubView = lazy(loadRideHub);
export const LibraryView = lazy(loadLibrary);
export const RoutesView = lazy(loadRoutes);
export const HistoryView = lazy(loadHistory);
export const SensorsView = lazy(loadSensors);
export const SettingsView = lazy(loadSettings);
export const EditorSheet = lazy(loadEditor);
export const Player = lazy(loadPlayer);
export const RideView = lazy(loadRideView);

/** Swallows a failed preload: the real load shows its own error later. */
function quietly(load: () => Promise<unknown>): void {
  load().catch(() => undefined);
}

/**
 * Entering «Rodar» means a ride is likely next: fetch the ride view and the 3D world
 * now, so the world is ready (or nearly) when the ride starts.
 */
export function preloadRide(): void {
  quietly(loadRideView);
  quietly(loadWorld3D);
}

/**
 * Once the first screen is up, fetch the other sections (small chunks, not the 3D)
 * while the browser is idle, so moving between sections never waits.
 */
export function preloadSectionsWhenIdle(): void {
  const run = () =>
    [
      loadRideHub,
      loadLibrary,
      loadRoutes,
      loadHistory,
      loadSensors,
      loadSettings,
      loadEditor,
      loadPlayer,
    ].forEach(quietly);
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 1500);
}
