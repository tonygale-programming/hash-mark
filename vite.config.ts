/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Node 25+ has its own global localStorage, which hides jsdom's in tests (it is undefined without
// --localstorage-file). Turn it off there; older Node versions don't know the flag.
const nodeMajor = Number(process.versions.node.split('.')[0]);
const testExecArgv = nodeMajor >= 25 ? ['--no-experimental-webstorage'] : [];

export default defineConfig({
  // Relative asset paths: works under GitHub Pages' /hash-mark/ and inside Capacitor later.
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    execArgv: testExecArgv,
  },
});
