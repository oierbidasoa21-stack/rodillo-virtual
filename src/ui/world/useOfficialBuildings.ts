import { useEffect, useState } from 'react';
import type { OsmAreaFeature } from '../../domain/osm/types';
import type { Route } from '../../domain/route/route';
import { storage } from '../../storage/repositories';

/**
 * The official buildings saved with a route's landscape (phase 12); null meanwhile and
 * when there are none (outside Spain and France, or landscapes from before). Read only
 * when `enabled` (the real landscape is shown).
 */
export function useOfficialBuildings(route: Route, enabled: boolean): OsmAreaFeature[] | null {
  const [state, setState] = useState<{ id: string; features: OsmAreaFeature[] | null } | null>(
    null,
  );
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void storage
      .getBuildings(route.id)
      .catch(() => undefined)
      .then((row) => {
        if (alive) setState({ id: route.id, features: row?.features.length ? row.features : null });
      });
    return () => {
      alive = false;
    };
  }, [route, enabled]);
  return enabled && state?.id === route.id ? state.features : null;
}
