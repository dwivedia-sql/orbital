/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // The live version on GitHub Pages is served from /orbital/; locally it is served from /.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  resolve: {
    // The VR emulator's control panel ships its own older copy of three.js;
    // one shared copy keeps a single renderer and avoids mixing versions.
    dedupe: ['three'],
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
