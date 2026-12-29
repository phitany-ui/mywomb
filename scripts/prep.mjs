// One-off asset prep: WebP images and the glass logo distance map
import sharp from 'sharp';
import fs from 'node:fs';
import * as THREE from 'three';
import { OUTLINES } from '../src/glass/outlines.js';
const R = '../raw/';
const jobs = [
  ['home-woman-1.png', 'home-woman-1', 1000], ['home-woman-2.png', 'home-woman-2', 760],
  ['home-woman-3.png', 'home-woman-3', 680], ['home-woman-4.png', 'home-woman-4', 620],
  ['r4-hero.png', 'r4-hero', 2000], ['cta-bg.png', 'cta-bg', 2000],
  ['glass-recover.png', 'glass-recover', 820], ['glass-rejuvenate.png', 'glass-rejuvenate', 820],
  ['glass-regain.png', 'glass-regain', 820], ['glass-recoup.png', 'glass-recoup', 820],
];
for (const [src, out, w] of jobs) {
  const img = sharp(R + src).resize({ width: w, withoutEnlargement: true });
  await img.clone().webp({ quality: 80, alphaQuality: 90 }).toFile(`public/img/${out}.webp`);
  await img.clone().webp({ quality: 50 }).resize({ width: Math.round(w / 2) }).toFile(`public/img/${out}-sm.webp`);
}
await sharp(R + 'logo.png').resize({ width: 400 }).png({ compressionLevel: 9 }).toFile('public/img/logo.png');
await sharp(R + 'logo.png').resize({ width: 512, height: 512, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile('public/img/icon-512.png');
// Signed distance to the logo outline (negative inside), as half floats
const TW = 256, TH = 348, BX = 1, BY = 1.36, out = new Uint16Array(TW * TH), seg = [];
for (const o of OUTLINES) for (let i = 0, n = o.length; i < n; i += 2) seg.push(o[i], o[i + 1], o[(i + 2) % n], o[(i + 3) % n]);
const S = new Float64Array(seg);
for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
  const x = ((i + .5) / TW * 2 - 1) * BX, y = ((j + .5) / TH * 2 - 1) * BY; let m = 9, ins = false;
  for (let k = 0; k < S.length; k += 4) {
    const ax = S[k], ay = S[k + 1], ex = S[k + 2] - ax, ey = S[k + 3] - ay, px = x - ax, py = y - ay;
    let t = (px * ex + py * ey) / (ex * ex + ey * ey); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = px - ex * t, dy = py - ey * t, d = dx * dx + dy * dy; if (d < m) m = d;
    if ((ay > y) !== (S[k + 3] > y) && x < ex * (y - ay) / ey + ax) ins = !ins;
  }
  out[j * TW + i] = THREE.DataUtils.toHalfFloat(ins ? -Math.sqrt(m) : Math.sqrt(m));
}
fs.writeFileSync('public/glass/distance.bin', Buffer.from(out.buffer));
console.log('done');
