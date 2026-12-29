// Side-by-side check of the two glass renderers at the four stage angles
import { GlassLogo as V1 } from './glass/glass-logo.js';
import { GlassLogo as V2 } from './glass/glass-physical.js';

const STAGES = [
  { turn: -30, tilt: 8 }, { turn: 14, tilt: 6 }, { turn: 24, tilt: 20 }, { turn: -78, tilt: 3 },
];
const cells = [...document.querySelectorAll('.compare-cell')];
const logos = [];
for (const cell of cells) {
  const canvas = cell.querySelector('canvas');
  const slot = cell.querySelector('.compare-slot');
  const logo = canvas.dataset.v === '1'
    ? new V1(canvas, slot, new URL('./glass/distance.bin', document.baseURI).href)
    : new V2(canvas, slot);
  logo.init().then(() => { logo.set({ ...STAGES[0], zoom: 0.98 }); logo.start(); logos.push(logo); })
    .catch((e) => { cell.querySelector('.compare-label').textContent += ' — could not start: ' + e.message; });
}
document.querySelectorAll('.stage-btn').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.stage-btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  for (const l of logos) l.set(STAGES[Number(b.dataset.stage)]);
}));
