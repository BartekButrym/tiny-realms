import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Backend address used by the dev-server proxy, so the browser only ever talks to `/api`.
const apiTarget = process.env.TINY_REALMS_API_URL ?? 'http://127.0.0.1:3001';

export default defineConfig(({ mode }) => ({
  // The public version on GitHub Pages is served from a folder with the name of the repository.
  base: mode === 'pages' ? '/tiny-realms/' : '/',
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': apiTarget,
    },
  },
  test: {
    name: 'web',
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
  },
}));
