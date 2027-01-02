/** How much the 3D view draws: lower levels for slower laptops. */
export type GraphicsQuality = 'verylow' | 'low' | 'medium' | 'high';

/** From the lightest to the heaviest. «Muy baja» (T26, 3) is for the weakest laptops. */
export const GRAPHICS_QUALITIES: readonly GraphicsQuality[] = ['verylow', 'low', 'medium', 'high'];

export const GRAPHICS_QUALITY_LABEL: Record<GraphicsQuality, string> = {
  verylow: 'Muy baja',
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
};

export interface QualityPreset {
  /** Sun shadows on or off. */
  shadows: boolean;
  /** Side of the shadow map, in pixels. */
  shadowMapPx: number;
  /** Highest device pixel ratio the canvas renders at. */
  maxDpr: number;
  antialias: boolean;
  /** Share (0–1) of the trees, bushes and rocks that are drawn. */
  propDensity: number;
  /** Share (0–1) of the spectators that are drawn. */
  crowdDensity: number;
  /**
   * Bushes, rocks and roadside posts further than this from the camera are not drawn
   * (T26), in metres: a 1 m bush at 1.5 km is under a pixel.
   */
  propFarM: number;
  /** Spectators are drawn this far ahead along the road (T26), in metres; 60 m behind. */
  crowdAheadM: number;
  /** Far plane of the camera, in metres: nothing further is drawn. */
  farM: number;
  /** Where the haze becomes solid, in metres (just inside `farM`). */
  fogEndM: number;
  /** With real landscape (phase 10): vertices of the near real terrain. */
  realTerrainVertices: number;
  /** With real landscape: far plane, to see the real horizon (up to 25 km away). */
  realFarM: number;
  /** With real landscape: where the haze becomes solid. */
  realFogEndM: number;
  /** Largest side, in pixels, of the satellite photo texture (near terrain). */
  imageryMaxPx: number;
  /** With OpenStreetMap data (phase 11): most buildings drawn, nearest to the road first. */
  maxBuildings: number;
  /** With OpenStreetMap data: most trees drawn inside mapped woods, nearest to the road first. */
  maxTrees: number;
  /** Sides of each round tube of the rider's bike (T13): fewer on slower laptops. */
  riderSegments: number;
  /** Detail of the rider's 3D model (T28): its triangles and the size of its textures. */
  riderModel: 'low' | 'medium' | 'high';
  /** Level 3 orthophoto (phase 12): how far from the rider the zoom 18 blocks are drawn. */
  orthoNearM: number;
  /** …and the zoom 16 blocks. Each block is a 1024 px texture (4 MB on the graphics card). */
  orthoMidM: number;
  /**
   * Side, in pixels, of each orthophoto block's texture (T26, 4): 1024 is the photo's own;
   * 512 takes a quarter of the memory (about 1,4 MB a block with its mipmaps, not 5,6).
   */
  orthoBlockPx: number;
  /** Fine ground (phase 12, 3c): how far from the rider its blocks are drawn… */
  fineGroundM: number;
  /** …and cells per side of each block of about 450 m (64: about 7 m). */
  fineGroundCells: number;
  /** Façade textures of the buildings (phase 12), pixels a side; 0 draws plain colours. */
  facadeTexturePx: number;
}

/** "Alta" is what the 3D view drew before there was a choice. */
export const QUALITY_PRESETS: Record<GraphicsQuality, QualityPreset> = {
  // T26, 3: for a laptop that cannot keep up even on «Baja». Fewer pixels than the screen
  // (the HUD stays sharp, it is not drawn by the 3D), no shadows, a nearer horizon, a
  // third of «Baja»'s props and crowd, smaller photos and fewer buildings.
  verylow: {
    shadows: false,
    shadowMapPx: 256,
    maxDpr: 0.75,
    antialias: false,
    propDensity: 0.15,
    crowdDensity: 0.1,
    propFarM: 350,
    crowdAheadM: 150,
    farM: 1600,
    fogEndM: 1400,
    realTerrainVertices: 20_000,
    realFarM: 6_000,
    realFogEndM: 5_300,
    imageryMaxPx: 1024,
    maxBuildings: 600,
    maxTrees: 2_000,
    riderSegments: 5,
    riderModel: 'low',
    orthoNearM: 300,
    orthoMidM: 1_200,
    orthoBlockPx: 256,
    fineGroundM: 250,
    fineGroundCells: 24,
    facadeTexturePx: 0,
  },
  low: {
    shadows: false,
    shadowMapPx: 512,
    maxDpr: 1,
    antialias: false,
    propDensity: 0.35,
    crowdDensity: 0.3,
    propFarM: 600,
    crowdAheadM: 300,
    farM: 2500,
    fogEndM: 2200,
    realTerrainVertices: 40_000,
    realFarM: 9_000,
    realFogEndM: 8_000,
    imageryMaxPx: 2048,
    maxBuildings: 1_500,
    maxTrees: 6_000,
    riderSegments: 6,
    riderModel: 'low',
    orthoNearM: 500,
    orthoMidM: 2_000,
    orthoBlockPx: 512,
    fineGroundM: 400,
    fineGroundCells: 32,
    facadeTexturePx: 0,
  },
  medium: {
    shadows: true,
    shadowMapPx: 1024,
    maxDpr: 1.25,
    antialias: true,
    propDensity: 0.65,
    crowdDensity: 0.6,
    propFarM: 1000,
    crowdAheadM: 500,
    farM: 5000,
    fogEndM: 4200,
    realTerrainVertices: 90_000,
    realFarM: 16_000,
    realFogEndM: 14_000,
    imageryMaxPx: 4096,
    maxBuildings: 4_000,
    maxTrees: 15_000,
    riderSegments: 10,
    riderModel: 'medium',
    orthoNearM: 800,
    orthoMidM: 3_000,
    orthoBlockPx: 1024,
    fineGroundM: 600,
    fineGroundCells: 48,
    facadeTexturePx: 128,
  },
  high: {
    shadows: true,
    shadowMapPx: 2048,
    maxDpr: 1.5,
    antialias: true,
    propDensity: 1,
    crowdDensity: 1,
    propFarM: 1500,
    crowdAheadM: 800,
    farM: 8000,
    fogEndM: 6000,
    realTerrainVertices: 160_000,
    realFarM: 27_000,
    realFogEndM: 25_000,
    imageryMaxPx: 8192,
    maxBuildings: 10_000,
    maxTrees: 30_000,
    riderSegments: 16,
    riderModel: 'high',
    orthoNearM: 1200,
    orthoMidM: 4_000,
    orthoBlockPx: 1024,
    fineGroundM: 900,
    fineGroundCells: 64,
    facadeTexturePx: 256,
  },
};

/**
 * The preset drawn when the automatic quality runs `level` under the `chosen` one.
 *
 * What a level changes while the view runs (T24): these only change what is drawn, or
 * what is added and dropped as the rider moves, so the automatic quality can move them
 * without rebuilding anything. The rest (terrain vertices, photo size, fine ground cells,
 * how many buildings and trees are made, façades, the rider's detail, the canvas's shadow
 * map and antialiasing) stay as the level chosen in Ajustes: changing them rebuilds the
 * landscape and, meanwhile, holes and black ground showed.
 */
export function livePreset(chosen: GraphicsQuality, level: GraphicsQuality): QualityPreset {
  const built = QUALITY_PRESETS[chosen];
  const live = QUALITY_PRESETS[level];
  return {
    ...built,
    // Never more shadows than the canvas was created with.
    shadows: live.shadows && built.shadows,
    propDensity: live.propDensity,
    crowdDensity: live.crowdDensity,
    propFarM: live.propFarM,
    crowdAheadM: live.crowdAheadM,
    farM: live.farM,
    fogEndM: live.fogEndM,
    realFarM: live.realFarM,
    realFogEndM: live.realFogEndM,
    orthoNearM: live.orthoNearM,
    orthoMidM: live.orthoMidM,
    fineGroundM: live.fineGroundM,
  };
}

export function isGraphicsQuality(v: unknown): v is GraphicsQuality {
  return v === 'verylow' || v === 'low' || v === 'medium' || v === 'high';
}

/**
 * Keeps about `density` (0–1) of the items, always the same ones for the same
 * list, spread evenly along it (items are scattered along the road, so taking
 * the first ones would leave the end of the route bare).
 */
export function thin<T>(items: readonly T[], density: number): T[] {
  if (density >= 1) return items.slice();
  if (density <= 0) return [];
  // Golden-ratio sequence: low discrepancy, so the kept items are evenly spaced.
  return items.filter((_, i) => (i * 0.6180339887498949) % 1 < density);
}
