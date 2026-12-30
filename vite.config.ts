import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves a project site from /<repo name>/. The deploy workflow
// passes the real path in BASE_PATH; the fallback is used for local builds.
const base = process.env.BASE_PATH ?? '/gym-log/'

const png = (name: string, size: number) => ({
  src: `icons/${name}-${size}.png`,
  sizes: `${size}x${size}`,
  type: 'image/png',
})

export default defineConfig({
  base,
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // done in src/pwa.ts
      includeManifestIcons: false, // the pattern below already covers them
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        globIgnores: ['sw-routes.js'], // part of the service worker, not the app
        importScripts: ['sw-routes.js'],
        // Without these a new version would wait until every window is closed.
        // The plugin only sets them itself when it also does the registering.
        skipWaiting: true,
        clientsClaim: true,
      },
      manifest: {
        id: base,
        start_url: base,
        scope: base,
        name: 'Gym Log',
        short_name: 'Gym Log',
        description: 'Sets, reps, weights and timed holds.',
        lang: 'en',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#000000',
        background_color: '#000000',
        icons: [
          { ...png('icon', 192), purpose: 'any' },
          { ...png('icon', 512), purpose: 'any' },
          { ...png('maskable', 192), purpose: 'maskable' },
          { ...png('maskable', 512), purpose: 'maskable' },
          { ...png('monochrome', 512), purpose: 'monochrome' },
        ],
        shortcuts: [
          {
            name: 'Start next workout',
            short_name: 'Start next',
            url: `${base}?start=next`,
            icons: [png('shortcut', 96)],
          },
        ],
        launch_handler: { client_mode: 'navigate-existing' },
      },
    }),
  ],
})
