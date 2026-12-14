import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite config: the React plugin gives us JSX + fast refresh in dev.
// The `test` block configures Vitest (it reuses this same config).
export default defineConfig({
  plugins: [react()],
  build: {
    // three.js is big; it lives in its own lazily-loaded chunk, so this
    // warning threshold is raised to stop noise about that one chunk.
    chunkSizeWarningLimit: 2500,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    css: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/main.jsx', 'src/test/**', 'src/**/*.test.{js,jsx}'],
    },
  },
});
