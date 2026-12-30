// Vite build and Vitest configuration. The Spectrum 2 style-macro plugin must come first (it rewrites `style()`
// calls before React's transform sees them); the locale plugin trims React Aria's strings to the languages we ship.
import macros from 'unplugin-parcel-macros';
import optimizeLocales from '@react-aria/optimize-locales-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/** Locales the UI ships strings for (English only for now; more is a content decision, not a code change). */
const LOCALES = ['en-US'];

/** Public base path: '/' locally and in Docker; '/<repo>/' on GitHub Pages (set by the CI workflow). */
const BASE = process.env['VITE_BASE'] ?? '/';

export default defineConfig({
  base: BASE,
  plugins: [macros.vite(), react(), { ...optimizeLocales.vite({ locales: LOCALES }), enforce: 'pre' }],
  build: {
    target: 'es2023',
    // Keep Spectrum's generated style chunk together so it caches separately (Spectrum's documented setup).
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (/macro-(.*)\.css$/.test(id) || /@react-spectrum\/s2\/.*\.css$/.test(id)) return 's2-styles';
          return undefined;
        },
      },
    },
  },
  server: { host: '0.0.0.0', strictPort: true },
  preview: { host: '0.0.0.0', strictPort: true },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx'],
    environment: 'node',
    // Seeded property tests print their seed on failure; keep runs single-threaded-friendly on the shared Mac.
    pool: 'threads',
    passWithNoTests: false,
  },
});
