import { create } from 'zustand';
import type { Route } from '../domain/route/route';
import type { OsmAreaFeature, OsmFeature } from '../domain/osm/types';
import type { RouteLandscape } from '../storage/db';
import { storage } from '../storage/repositories';

interface RoutesStore {
  /** Routes imported from GPX (built-in ones come from domain/route/examples). */
  imported: Route[];
  /** Real landscapes downloaded, by route id (phase 10). */
  landscapes: Record<string, RouteLandscape>;
  loaded: boolean;
  load: () => Promise<void>;
  save: (route: Route) => Promise<void>;
  /** Deletes the route and, if it had one, its landscape. */
  remove: (id: string) => Promise<void>;
  saveLandscape: (row: RouteLandscape) => Promise<void>;
  /** Stores a landscape's OpenStreetMap objects (its summary goes in the landscape row). */
  saveOsm: (routeId: string, features: OsmFeature[]) => Promise<void>;
  /** Stores a landscape's official buildings (phase 12; their summary goes in the landscape row). */
  saveBuildings: (routeId: string, features: OsmAreaFeature[]) => Promise<void>;
  /**
   * Deletes a route's landscape: its row, its OpenStreetMap objects, its official buildings
   * and the tiles no other landscape uses.
   */
  removeLandscape: (routeId: string) => Promise<void>;
}

const byRoute = (rows: RouteLandscape[]) => Object.fromEntries(rows.map((r) => [r.routeId, r]));

export const useRoutesStore = create<RoutesStore>()((set, get) => ({
  imported: [],
  landscapes: {},
  loaded: false,
  load: async () => {
    const [imported, landscapes] = await Promise.all([
      storage.listRoutes(),
      storage.listLandscapes(),
    ]);
    set({ imported, landscapes: byRoute(landscapes), loaded: true });
  },
  save: async (route) => {
    set({ imported: [...get().imported.filter((r) => r.id !== route.id), route] });
    await storage.saveRoute(route);
  },
  remove: async (id) => {
    if (get().landscapes[id]) await get().removeLandscape(id);
    set({ imported: get().imported.filter((r) => r.id !== id) });
    await storage.deleteRoute(id);
  },
  saveLandscape: async (row) => {
    set({ landscapes: { ...get().landscapes, [row.routeId]: row } });
    await storage.saveLandscape(row);
  },
  saveOsm: (routeId, features) => storage.saveOsm({ routeId, features }),
  saveBuildings: (routeId, features) => storage.saveBuildings({ routeId, features }),
  removeLandscape: async (routeId) => {
    const { imported, landscapes } = get();
    const route = imported.find((r) => r.id === routeId);
    const rest = Object.fromEntries(Object.entries(landscapes).filter(([id]) => id !== routeId));
    set({ landscapes: rest });
    await storage.deleteLandscape(routeId);
    if (route) {
      const others = imported.filter((r) => r.id !== routeId && rest[r.id]);
      // On demand: the tile code (and its region tables) stays out of the first load.
      const { deleteLandscapeTiles } = await import('../tiles/landscape');
      await deleteLandscapeTiles(route, others);
    }
  },
}));
