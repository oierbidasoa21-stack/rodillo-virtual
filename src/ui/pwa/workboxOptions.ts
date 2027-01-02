/**
 * What the service worker precaches (vite-plugin-pwa's workbox options), kept here so a
 * test can check it. Only the app's own files: nothing fetched from elsewhere is ever
 * stored by it. That matters for the Google landscape (T27), whose terms forbid caching
 * or storing the tiles: the browser's own HTTP cache still applies, as the terms allow.
 */
export function workboxOptions(withCloud: boolean) {
  return {
    // glb: the rider's 3D model (T28, 1.8 MB for the three levels), so it is there offline too.
    globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2,glb}'],
    // Only latin and latin-ext glyphs are needed for Spanish.
    // Without a Supabase project, its library is never used: not precached either.
    globIgnores: [
      '**/*-cyrillic-*',
      '**/*-greek-*',
      '**/*-vietnamese-*',
      // The Draco decoder (700 KB) is only for the Google landscape, which needs a connection.
      '**/draco/**',
      ...(withCloud ? [] : ['**/supabase-*.js']),
    ],
    navigateFallback: 'index.html',
    cleanupOutdatedCaches: true,
    // No runtimeCaching: requests to other sites go to the network, never to a cache of ours.
  };
}
