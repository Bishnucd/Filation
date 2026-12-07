import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  root: rootDir,
  plugins: [react()],
  define: {
    'import.meta.vitest': 'undefined',
  },
  css: {
    postcss: path.resolve(__dirname, 'postcss.config.js'),
  },
  server: {
    host: 'localhost',
    port: 5173,
    open: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
  test: {
    includeSource: ['src/**/*.{js,ts}'],
  },
});
