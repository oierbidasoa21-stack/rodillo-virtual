import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { cloudConfig, withConnectOrigin } from './src/cloud/config';

// GitHub Pages serves the site under /<repo>/; the Docker image serves it at the root
// (BASE_PATH=/). Always with a trailing slash.
const BASE = process.env.BASE_PATH ?? '/rodillo-virtual/';
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

/**
 * Content-Security-Policy as a <meta> in the built index.html, for GitHub Pages,
 * which cannot send headers. The policy comes from docker/security-headers.conf,
 * so nginx and the meta never drift apart. frame-ancestors is header-only and
 * is dropped here. Only in builds: the dev server needs inline scripts for HMR.
 *
 * With a Supabase project configured (VITE_SUPABASE_URL), its origin is added
 * to connect-src, here and in the copy of the nginx snippet the Docker image
 * uses (dist-nginx/); without it, neither changes.
 */
function cspMeta(supabaseOrigin: string | null): Plugin {
  const conf = readFileSync(new URL('./docker/security-headers.conf', import.meta.url), 'utf8');
  const match = conf.match(/add_header Content-Security-Policy "([^"]+)"/);
  if (!match) throw new Error('No Content-Security-Policy in docker/security-headers.conf');
  const full = withConnectOrigin(match[1], supabaseOrigin);
  const policy = full
    .split(';')
    .map((d) => d.trim())
    .filter((d) => d && !d.startsWith('frame-ancestors'))
    .join('; ');
  return {
    name: 'csp-meta',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
    closeBundle() {
      const dir = new URL('./dist-nginx/', import.meta.url);
      mkdirSync(dir, { recursive: true });
      writeFileSync(new URL('security-headers.conf', dir), conf.replace(match[1], full));
    },
  };
}

export default defineConfig(({ mode }) => {
  const cloud = cloudConfig(loadEnv(mode, process.cwd(), 'VITE_'));
  return {
    base: BASE,
    // The app's version, for the performance report (T26).
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    build: {
      // The 3D view (Three.js, ~1 MB) is its own lazy chunk, loaded only when opened.
      // Each section is one too (src/ui/sections.ts).
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          // supabase-js in a chunk of its own: loaded only with a project (see globIgnores).
          // React and Dexie in named chunks: they change less often than the app, so a
          // new version re-downloads only what changed (T25).
          manualChunks: (id) => {
            if (id.includes('/node_modules/@supabase/')) return 'supabase';
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
            if (id.includes('/node_modules/dexie/')) return 'dexie';
            return undefined;
          },
        },
      },
    },
    plugins: [
      react(),
      cspMeta(cloud?.origin ?? null),
      VitePWA({
        // Never reload on its own: the app shows a prompt, deferred while a session runs.
        registerType: 'prompt',
        injectRegister: false,
        // Icons are already precached by globPatterns; avoid duplicate entries.
        includeManifestIcons: false,
        manifest: {
          id: BASE,
          start_url: BASE,
          scope: BASE,
          name: 'Rodillo Virtual',
          short_name: 'Rodillo',
          description: 'Entrenamiento en rodillo por zonas de pulso.',
          lang: 'es',
          display: 'standalone',
          background_color: '#f2f4f7',
          theme_color: '#1f5fd1',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            {
              src: 'icons/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2}'],
          // Only latin and latin-ext glyphs are needed for Spanish.
          // Without a Supabase project, its library is never used: not precached either.
          globIgnores: [
            '**/*-cyrillic-*',
            '**/*-greek-*',
            '**/*-vietnamese-*',
            ...(cloud ? [] : ['**/supabase-*.js']),
          ],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
        },
        // A service worker in dev would serve stale code while editing.
        devOptions: { enabled: false },
      }),
    ],
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  };
});
