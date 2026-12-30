import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

// Share tags carry absolute links. Vercel builds use the project's production domain
// (or SITE_URL if set); everything else keeps the GitHub Pages address.
const PAGES_URL = 'https://phitany-ui.github.io/mywomb/';
const vercelHost = process.env.VERCEL_ENV === 'production' && process.env.VERCEL_PROJECT_PRODUCTION_URL;
const SITE_URL = process.env.SITE_URL || (vercelHost ? `https://${vercelHost}/` : PAGES_URL);
const siteUrl = () => ({
  name: 'site-url',
  transformIndexHtml: (html) => html.replaceAll(PAGES_URL, SITE_URL.endsWith('/') ? SITE_URL : SITE_URL + '/'),
});

// Relative base so the build works at the site root and in any sub-folder (GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [tailwindcss(), siteUrl()],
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
