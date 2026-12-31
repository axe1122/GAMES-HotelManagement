import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/gestao/',
  plugins: [react()],
  build: { outDir: '../dist/app2', emptyOutDir: true, chunkSizeWarningLimit: 2500 },
  server: { port: 5172, proxy: { '/api': 'http://127.0.0.1:3300' } },
});
