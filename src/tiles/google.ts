/**
 * Where the Google landscape (T27) comes from: Cesium ion hands out, for the user's
 * token, a session to Google's Photorealistic 3D Tiles. The CSP opens only these two.
 */
export const ION_API_ORIGIN = 'https://api.cesium.com';
export const GOOGLE_TILES_ORIGIN = 'https://tile.googleapis.com';
export const GOOGLE_ORIGINS = [ION_API_ORIGIN, GOOGLE_TILES_ORIGIN] as const;
/** Cesium ion's asset for Google Photorealistic 3D Tiles. */
export const GOOGLE_ION_ASSET_ID = 2275207;
