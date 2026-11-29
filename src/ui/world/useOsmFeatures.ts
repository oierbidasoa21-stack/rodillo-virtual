import { useEffect, useState } from 'react';
import type { OsmFeature } from '../../domain/osm/types';
import type { Route } from '../../domain/route/route';
import { storage } from '../../storage/repositories';

/**
 * The OpenStreetMap objects saved with a route's landscape (phase 11); null
 * meanwhile and when there are none (landscapes from before phase 11, or a
 * failed query). Read only when `enabled` (the real landscape is shown).
 */
export function useOsmFeatures(route: Route, enabled: boolean): OsmFeature[] | null {
  const [state, setState] = useState<{ id: string; features: OsmFeature[] | null } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void storage
      .getOsm(route.id)
      .catch(() => undefined)
      .then((row) => {
        if (alive) setState({ id: route.id, features: row?.features ?? null });
      });
    return () => {
      alive = false;
    };
  }, [route, enabled]);
  return enabled && state?.id === route.id ? state.features : null;
}
