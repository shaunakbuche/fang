import { defineConfig } from 'vite';
export default defineConfig({ root: new URL('../..', import.meta.url).pathname, base: './', publicDir: false,
  build: { outDir: '/home/claude/bakeout', emptyOutDir: false, target: 'esnext', rollupOptions: { input: new URL('../../bake.html', import.meta.url).pathname } } });
