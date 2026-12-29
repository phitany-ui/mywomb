import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

// Relative base so the build works at the site root and in any sub-folder (GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [tailwindcss()],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, 'index.html'),
        fourR: resolve(import.meta.dirname, '4r-approach.html'),
        compare: resolve(import.meta.dirname, 'compare.html'),
      },
    },
  },
});
