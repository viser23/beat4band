import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

// Node globals without pulling @types/node into the browser type space.
declare const process: { env: Record<string, string | undefined> };
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative base so the built PWA works from any static host or sub-path.
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
  },
  plugins: [
    preact(),
    VitePWA({
      // Updates are applied on user request, never during listening.
      registerType: 'prompt',
      includeAssets: ['icons/favicon.svg'],
      manifest: {
        name: 'beat4band',
        short_name: 'beat4band',
        description: 'Rilevazione live del BPM per band',
        lang: 'it',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0b0c10',
        theme_color: '#0b0c10',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest,woff2}'],
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
