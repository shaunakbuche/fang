import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { outDir: '../docs', emptyOutDir: true, assetsDir: 'assets', chunkSizeWarningLimit: 900, target: 'es2020' },
});
