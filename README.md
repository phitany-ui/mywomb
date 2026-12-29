# My Womb — website design build

Home and 4R pages built from the Figma file, with a real-time glass 3D logo.

- **Stack:** Vite, Tailwind CSS v4, three.js, GSAP (ScrollTrigger). Fonts are self-hosted via Fontsource.
- **Pages:** `index.html` (Home, one screen) and `4r-approach.html` (the 4R journey).
- **3D logo:** `src/glass/glass-physical.js` (physical glass built from `src/glass/my-womb-logo.svg`; look settings at the top). The logo's pose for each R (turn, tilt, zoom, focus) is the `STAGES` list at the top of `src/fourr.js`. The first, ray-traced version is `src/glass/glass-logo.js`, still available with `?glass=v1`; `compare.html` shows both.
- **Fallbacks:** reduced motion or very short screens get four plain sections with the rendered stills; no WebGL keeps the pinned layout with the stills.

```bash
npm install
npm run dev      # local preview
npm run build    # static site in dist/
```

Deployed by `.github/workflows/pages.yml`: the design at the site root, the `wireframe` branch at `/wireframe/`.
`scripts/prep.mjs` regenerated the images and the logo's distance map from the Figma exports (not stored in the repo).
