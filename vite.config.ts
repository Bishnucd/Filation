import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.vitest': 'undefined',
  },
  css: {
    postcss: './postcss.config.js',
  },
  server: {
    host: 'localhost',
    port: 5173,
    open: true,
  },
  test: {
    includeSource: ['src/**/*.{js,ts}'],
  },
});
