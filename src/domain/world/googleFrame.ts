import { frameOf } from '../geo/localFrame';
import type { Route } from '../route/route';
import { curvatureDropM } from './geoid';
import type { WorldPath } from './path';

/**
 * Where Google's tiles are laid so they meet our route (T27), without reading anything
 * from the tiles: everything comes from the user's GPX and the geoid.
 *
 * Our world is a flat map around the route's centre (x east, z south, y the height over
 * the route's lowest point). Google's tiles are the round Earth with heights over the
 * WGS84 ellipsoid. So the tiles are placed with the centre of the route at the origin,
 * at the ellipsoid height of the route's lowest point (GPX height + geoid), and our road
 * is lowered by the curvature away from the centre.
 */
export interface GoogleAnchor {
  /** The route's centre, in radians, as 3d-tiles-renderer wants it. */
  latRad: number;
  lonRad: number;
  /** Ellipsoid height that y = 0 stands for, in metres. */
  heightM: number;
}

export function googleAnchor(route: Route, geoidM: number): GoogleAnchor {
  const frame = frameOf(route.points);
  const minEle = Math.min(...route.points.map((p) => p.ele));
  return {
    latRad: (frame.lat0 * Math.PI) / 180,
    lonRad: (frame.lon0 * Math.PI) / 180,
    heightM: minEle + geoidM,
  };
}

/** The route's centre in degrees, to look up the geoid there. */
export function routeCentre(route: Route): { lat: number; lon: number } {
  const f = frameOf(route.points);
  return { lat: f.lat0, lon: f.lon0 };
}

/**
 * Our road on Google's tiles: the path lowered by the Earth's curvature away from the
 * centre, and moved up or down by the height the user set by hand on this route.
 */
export function googlePath(path: WorldPath, offsetM: number): WorldPath {
  return {
    ...path,
    points: path.points.map((p) => ({
      ...p,
      y: p.y + offsetM - curvatureDropM(Math.hypot(p.x, p.z)),
    })),
  };
}
