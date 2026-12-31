import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/',
  plugins: [react()],
  build: { outDir: '../dist/app1', emptyOutDir: true, chunkSizeWarningLimit: 2500 },
  server: { port: 5171, proxy: { '/api': 'http://127.0.0.1:3300' } },
});
