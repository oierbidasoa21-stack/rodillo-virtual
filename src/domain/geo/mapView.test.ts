import { describe, expect, it } from 'vitest';
import {
  MAX_ZOOM,
  MIN_ZOOM,
  fitBox,
  fromScreen,
  panBy,
  toScreen,
  visibleTiles,
  zoomAt,
} from './mapView';

const view = { lon: 0, lat: 0, zoom: 2 };

describe('map view', () => {
  it('puts the centre in the middle of the screen and back (hand-checked)', () => {
    expect(toScreen(view, 800, 600, 0, 0)).toEqual({ x: 400, y: 300 });
    // Zoom 2: the world is 1024 px wide, so 90° east is a quarter of it, 256 px.
    expect(toScreen(view, 800, 600, 90, 0).x).toBeCloseTo(656, 9);
    const back = fromScreen(view, 800, 600, 656, 300);
    expect(back.lon).toBeCloseTo(90, 9);
    expect(back.lat).toBeCloseTo(0, 9);
  });

  it('pans so what was under the pointer stays under it', () => {
    const v = { lon: 0.05, lat: 42.65, zoom: 13 };
    const grab = fromScreen(v, 800, 600, 500, 200);
    const moved = panBy(v, -120, 80);
    const now = toScreen(moved, 800, 600, grab.lon, grab.lat);
    expect(now.x).toBeCloseTo(380, 6);
    expect(now.y).toBeCloseTo(280, 6);
  });

  it('zooms around the cursor and stays within the zoom range', () => {
    const v = { lon: 0.05, lat: 42.65, zoom: 12 };
    const under = fromScreen(v, 800, 600, 600, 150);
    const z = zoomAt(v, 800, 600, 600, 150, 1);
    expect(z.zoom).toBe(13);
    const after = toScreen(z, 800, 600, under.lon, under.lat);
    expect(after.x).toBeCloseTo(600, 6);
    expect(after.y).toBeCloseTo(150, 6);
    expect(zoomAt({ ...v, zoom: MAX_ZOOM }, 800, 600, 0, 0, 1).zoom).toBe(MAX_ZOOM);
    expect(zoomAt({ ...v, zoom: MIN_ZOOM }, 800, 600, 0, 0, -1).zoom).toBe(MIN_ZOOM);
  });

  it('lists the tiles that cover the screen', () => {
    // Zoom 2, centred: the 1024 px world is 4 × 4 tiles; an 800 × 600 screen
    // shows x from 112 to 912 px (tiles 0…3) and y from 212 to 812 px (tiles 0…3).
    const tiles = visibleTiles(view, 800, 600);
    expect(tiles.length).toBe(16);
    const first = tiles[0]!;
    expect(first).toMatchObject({ z: 2, x: 0, y: 0, sx: -112, sy: -212 });
    // Nothing above the top of the map.
    expect(visibleTiles({ lon: 0, lat: 85, zoom: 3 }, 800, 600).every((t) => t.y >= 0)).toBe(true);
  });

  it('fits a box on the screen at the highest zoom that holds it', () => {
    const box = { west: 0.03, east: 0.07, south: 42.64, north: 42.66 };
    const v = fitBox(box, 800, 600);
    const a = toScreen(v, 800, 600, box.west, box.north);
    const b = toScreen(v, 800, 600, box.east, box.south);
    expect(b.x - a.x).toBeLessThanOrEqual(720);
    // One more zoom level would not fit.
    expect((b.x - a.x) * 2 > 720 || (b.y - a.y) * 2 > 540).toBe(true);
  });
});
