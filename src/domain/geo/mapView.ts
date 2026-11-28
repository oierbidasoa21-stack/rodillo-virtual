import { type LonLatBox, TILE_SIZE, type TileId, lonLatToTile, tileToLonLat } from './mercator';

/** What a flat map shows: its centre and zoom (whole numbers, as the tiles). */
export interface MapView {
  lon: number;
  lat: number;
  zoom: number;
}

export const MIN_ZOOM = 3;
export const MAX_ZOOM = 17;

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(z)));

/** Global pixel position of a lon/lat at a zoom (256 px per tile). */
function worldPx(lon: number, lat: number, z: number): { x: number; y: number } {
  const t = lonLatToTile(lon, lat, z);
  return { x: t.x * TILE_SIZE, y: t.y * TILE_SIZE };
}

/** Where a lon/lat falls on a `w` × `h` screen showing `view`. */
export function toScreen(
  view: MapView,
  w: number,
  h: number,
  lon: number,
  lat: number,
): { x: number; y: number } {
  const c = worldPx(view.lon, view.lat, view.zoom);
  const p = worldPx(lon, lat, view.zoom);
  return { x: p.x - c.x + w / 2, y: p.y - c.y + h / 2 };
}

/** The lon/lat under a screen point. */
export function fromScreen(
  view: MapView,
  w: number,
  h: number,
  x: number,
  y: number,
): { lon: number; lat: number } {
  const c = worldPx(view.lon, view.lat, view.zoom);
  return tileToLonLat((c.x + x - w / 2) / TILE_SIZE, (c.y + y - h / 2) / TILE_SIZE, view.zoom);
}

/** The map moved by a drag of (dx, dy) pixels: what was under the pointer stays under it. */
export function panBy(view: MapView, dx: number, dy: number): MapView {
  const c = worldPx(view.lon, view.lat, view.zoom);
  const n = TILE_SIZE * 2 ** view.zoom;
  const y = Math.min(n, Math.max(0, c.y - dy));
  const { lon, lat } = tileToLonLat((c.x - dx) / TILE_SIZE, y / TILE_SIZE, view.zoom);
  // Wrap longitude so dragging east forever keeps working.
  return { zoom: view.zoom, lat, lon: ((((lon + 180) % 360) + 360) % 360) - 180 };
}

/** Zoom in or out by `steps`, keeping the point at screen (x, y) where it is. */
export function zoomAt(
  view: MapView,
  w: number,
  h: number,
  x: number,
  y: number,
  steps: number,
): MapView {
  const zoom = clampZoom(view.zoom + steps);
  if (zoom === view.zoom) return view;
  const anchor = fromScreen(view, w, h, x, y);
  // Put the anchor back under (x, y) at the new zoom.
  const moved = toScreen({ ...view, zoom }, w, h, anchor.lon, anchor.lat);
  return panBy({ ...view, zoom }, x - moved.x, y - moved.y);
}

/** A tile to draw and where its top-left corner goes on screen. */
export interface ScreenTile extends TileId {
  sx: number;
  sy: number;
}

/** The tiles that cover the screen (none outside the map's top and bottom). */
export function visibleTiles(view: MapView, w: number, h: number): ScreenTile[] {
  const c = worldPx(view.lon, view.lat, view.zoom);
  const n = 2 ** view.zoom;
  const left = c.x - w / 2;
  const top = c.y - h / 2;
  const out: ScreenTile[] = [];
  for (let ty = Math.floor(top / TILE_SIZE); ty * TILE_SIZE < top + h; ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(left / TILE_SIZE); tx * TILE_SIZE < left + w; tx++) {
      out.push({
        z: view.zoom,
        x: ((tx % n) + n) % n,
        y: ty,
        sx: tx * TILE_SIZE - left,
        sy: ty * TILE_SIZE - top,
      });
    }
  }
  return out;
}

/** The highest zoom at which a box fits on a `w` × `h` screen, centred on it. */
export function fitBox(box: LonLatBox, w: number, h: number): MapView {
  const lon = (box.west + box.east) / 2;
  const centreLat = tileToLonLat(
    0,
    (lonLatToTile(0, box.north, 0).y + lonLatToTile(0, box.south, 0).y) / 2,
    0,
  ).lat;
  for (let z = MAX_ZOOM; z > MIN_ZOOM; z--) {
    const a = worldPx(box.west, box.north, z);
    const b = worldPx(box.east, box.south, z);
    if (b.x - a.x <= w * 0.9 && b.y - a.y <= h * 0.9) return { lon, lat: centreLat, zoom: z };
  }
  return { lon, lat: centreLat, zoom: MIN_ZOOM };
}
