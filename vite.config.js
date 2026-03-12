import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { VitePWA } from 'vite-plugin-pwa'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),

    // ─── PWA Plugin ───────────────────────────────────────────────────────────
    // WHY vite-plugin-pwa:
    //   Generates a service worker + web manifest automatically from this config.
    //   The service worker caches the app shell (HTML/JS/CSS) so the app loads
    //   instantly and shows the last-cached data even offline.
    //
    // Strategy: 'generateSW' — let Workbox create the SW for us.
    //   Alternative is 'injectManifest' (write your own SW) — overkill for MVP.
    //
    // registerType: 'autoUpdate' — when a new build is deployed, the SW updates
    //   silently in the background. Users get the new version on next page load.
    //   (vs 'prompt' which asks the user — more complex, not needed now)
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],

      // Web App Manifest
      // This is what browsers read to make the app "installable"
      manifest: {
        name: 'TripLedger — Group Travel Expenses',
        short_name: 'TripLedger',
        description: 'Track and split travel expenses with friends',
        theme_color: '#0ea5e9',
        background_color: '#f8fafc',
        display: 'standalone',
        // standalone: app opens without browser chrome (address bar etc.)
        // This makes it feel like a native app when installed.
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
            // maskable: icon fills the entire shape on Android adaptive icons
          },
        ],
      },

      // Workbox service worker config
      workbox: {
        // Cache the app shell — HTML, JS, CSS, fonts
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],

        // Runtime caching: API calls & images fetched at runtime
        runtimeCaching: [
          {
            // Supabase REST API — cache with network-first strategy
            // WHY network-first: always try fresh data, fall back to cache if offline
            urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-api-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60, // 1 hour
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // ExchangeRate-API — cache-first (rates don't change every minute)
            urlPattern: /^https:\/\/v6\.exchangerate-api\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'exchange-rate-cache',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60, // 1 hour
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Supabase Storage (avatars, receipts)
            urlPattern: /^https:\/\/.*\.supabase\.co\/storage\/v1\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'supabase-storage-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 7, // 1 week
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],

  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})