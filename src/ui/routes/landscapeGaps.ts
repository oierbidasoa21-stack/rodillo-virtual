import type { RouteLandscape } from '../../storage/db';

/** What a downloaded landscape is missing, that «Completar» would fetch again (T25). */
export interface LandscapeGaps {
  /** Photo and relief tiles that could not be downloaded. */
  tiles: number;
  /** No OpenStreetMap objects yet. */
  osm: boolean;
  /** Official buildings that apply to the route, not fetched or partly failed. */
  buildings: boolean;
}

export function landscapeGaps(landscape: RouteLandscape, needsBuildings: boolean): LandscapeGaps {
  return {
    tiles: landscape.failed,
    osm: !landscape.osm,
    buildings: needsBuildings && (!landscape.buildings || landscape.buildings.failed > 0),
  };
}

export const hasGaps = (g: LandscapeGaps) => g.tiles > 0 || g.osm || g.buildings;

/** «Faltan los edificios oficiales y los datos de OpenStreetMap», or null if nothing is missing. */
export function gapsText(g: LandscapeGaps): string | null {
  const parts: string[] = [];
  if (g.buildings) parts.push('edificios oficiales en parte de la ruta');
  if (g.osm) parts.push('los datos de OpenStreetMap (bosques, agua y caminos)');
  if (g.tiles > 0) parts.push(`${g.tiles} teselas de relieve o foto`);
  if (!parts.length) return null;
  const last = parts.pop();
  return `Faltan ${parts.length ? `${parts.join(', ')} y ${last}` : last}.`;
}
