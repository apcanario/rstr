import { defineConfig } from 'vite';

// Relative base: Pages serves the app at /rstr/, the APK from a file root.
export default defineConfig({
  base: './',
  // the bundle runs as a worker too (src/ahead.ts), where the polyfill's `document` is not there; it has no chunk to preload
  build: { modulePreload: { polyfill: false } },
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 240000 },
} as any);
