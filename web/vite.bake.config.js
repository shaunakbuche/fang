import { defineConfig } from 'vite';
import { resolve } from 'path';
export default defineConfig({
  base: './',
  build: { outDir: '/home/claude/bakeout', emptyOutDir: true, target: 'es2020',
    rollupOptions: { input: { bake: resolve(__dirname, 'bake.html') } } },
});
