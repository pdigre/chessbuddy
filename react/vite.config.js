import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  publicDir: '../public',
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      filename: 'service-worker.js',
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: false,
      workbox: {
        inlineWorkboxRuntime: true,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        globPatterns: [
          'index.html',
          'manifest.json',
          'openings.js',
          'assets/*.{js,css}',
          'png/*.png',
          'mp3/*.mp3',
          'bots/**/*.{js,wasm}',
        ],
        globIgnores: ['**/stockfish.asm.js', 'service-worker.js'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [
          /^\/srv\//,
          /^\/ssr\//,
          /^\/wc\.html$/,
          /^\/angular\.html$/,
          /^\/health$/,
        ],
        runtimeCaching: [
          {
            urlPattern: ({ sameOrigin, url }) =>
              sameOrigin &&
              (url.pathname.startsWith('/srv/') ||
                url.pathname.startsWith('/ssr/') ||
                url.pathname === '/health'),
            handler: 'NetworkOnly',
          },
          {
            urlPattern: ({ sameOrigin, url }) =>
              sameOrigin && url.pathname.startsWith('/mp4/') && url.pathname.endsWith('.mp4'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'chessbuddy-mp4',
              rangeRequests: true,
              cacheableResponse: {
                statuses: [200],
              },
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 30 * 24 * 60 * 60,
              },
            },
          },
          {
            urlPattern: ({ sameOrigin, url }) =>
              sameOrigin && url.pathname.startsWith('/bots/') && url.pathname.endsWith('.asm.js'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'chessbuddy-bots-fallback',
              cacheableResponse: {
                statuses: [200],
              },
            },
          },
        ],
      },
    }),
  ],
  build: {
    watch: false,
    rollupOptions: {
      watch: false,
      treeshake: false,
      preserveEntrySignatures: 'exports-only',
      output: {
        dynamicImportInCjs: false,
      },
    },
  },
});
