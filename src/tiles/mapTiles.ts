import type { TileId } from '../domain/geo/mercator';
import { MAP_TILE_URL } from './sources';

/** Requests at the same time: polite to EOX's free service. */
const MAX_IN_FLIGHT = 6;
/** Decoded tiles kept in memory; the oldest go first. */
const MAX_KEPT = 300;

/**
 * Street map tiles for the map screen, fetched as blobs (img-src stays closed),
 * decoded once and kept in memory while the map is open. The browser's HTTP
 * cache keeps them across visits; nothing is stored by the app.
 */
export function createMapTileLoader(onLoad: () => void) {
  const kept = new Map<string, ImageBitmap | 'loading' | 'failed'>();
  const queue: TileId[] = [];
  let inFlight = 0;
  let closed = false;
  const key = (t: TileId) => `${t.z}/${t.x}/${t.y}`;

  const pump = () => {
    while (!closed && inFlight < MAX_IN_FLIGHT && queue.length) {
      const t = queue.pop()!; // newest first: what the user is looking at now
      inFlight++;
      void fetch(MAP_TILE_URL(t))
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
        .then((b) => createImageBitmap(b))
        .then((bmp) => {
          if (closed) return bmp.close();
          kept.set(key(t), bmp);
          // Forget the oldest when too many are kept.
          while (kept.size > MAX_KEPT) {
            const [k, v] = kept.entries().next().value as [string, ImageBitmap | string];
            if (typeof v !== 'string') v.close();
            kept.delete(k);
          }
          onLoad();
        })
        .catch(() => kept.set(key(t), 'failed'))
        .finally(() => {
          inFlight--;
          pump();
        });
    }
  };

  return {
    /** The tile if it is ready; asks for it otherwise (drawn on the next onLoad). */
    get(t: TileId): ImageBitmap | null {
      const v = kept.get(key(t));
      if (v === undefined) {
        kept.set(key(t), 'loading');
        queue.push(t);
        pump();
        return null;
      }
      return typeof v === 'string' ? null : v;
    },
    /** Drops requests for tiles no longer on screen. */
    keepOnly(visible: readonly TileId[]) {
      const want = new Set(visible.map(key));
      for (let i = queue.length - 1; i >= 0; i--) {
        const t = queue[i]!;
        if (!want.has(key(t))) {
          queue.splice(i, 1);
          kept.delete(key(t));
        }
      }
    },
    dispose() {
      closed = true;
      for (const v of kept.values()) if (typeof v !== 'string') v.close();
      kept.clear();
      queue.length = 0;
    },
  };
}
