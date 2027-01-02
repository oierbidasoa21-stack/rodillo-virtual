import { useEffect, useState } from 'react';
import { type GeoidGrid, parseGeoidGrid } from '../../domain/world/geoid';

let loading: Promise<GeoidGrid> | null = null;

/** The EGM96 grid (public/egm96-1deg.bin), fetched once, only for the Google landscape. */
function loadGeoid(): Promise<GeoidGrid> {
  loading ??= fetch(`${import.meta.env.BASE_URL}egm96-1deg.bin`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.arrayBuffer();
    })
    .then(parseGeoidGrid)
    .catch((e: unknown) => {
      loading = null;
      throw e;
    });
  return loading;
}

/** The geoid grid once loaded; `failed` if it could not be. Nothing is fetched while off. */
export function useGeoid(active: boolean): { grid: GeoidGrid | null; failed: boolean } {
  const [state, setState] = useState<{ grid: GeoidGrid | null; failed: boolean }>({
    grid: null,
    failed: false,
  });
  useEffect(() => {
    if (!active) return;
    let live = true;
    loadGeoid().then(
      (grid) => live && setState({ grid, failed: false }),
      () => live && setState({ grid: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [active]);
  return state;
}
