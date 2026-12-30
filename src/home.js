// Home: one screen. Photos rise in one by one, then the headline, then the rest.
import { gsap } from 'gsap';
import { initHeader, calm } from './common.js';

initHeader();

const photos = gsap.utils.toArray('.home-photo');
const front = photos.at(-1);
const back = photos.slice(0, -1);
const titleLines = document.querySelectorAll('.home-title-line');

if (!calm) {
  // Sad to smiling: the small woman at the back appears first, the main photo last
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from('.site-header > *', { y: -16, opacity: 0, duration: 1, stagger: 0.08 }, 0)
    .from(back, { x: 40, yPercent: 4, opacity: 0, duration: 1.4, stagger: 0.32 }, 0.15)
    .from(front, { yPercent: 6, opacity: 0, duration: 1.7 }, 1.0)
    .from('.home-glow', { scale: 0.4, opacity: 0, duration: 2 }, 1.1)
    .from('.home-band', { opacity: 0, duration: 1.2 }, 0.1)
    .from(titleLines, { yPercent: 70, opacity: 0, filter: 'blur(12px)', duration: 1.4, stagger: 0.12 }, 1.5)
    .from('.home-rule', { scaleX: 0, transformOrigin: 'left center', duration: 1.6 }, 1.8)
    .from('.home-services li', { y: 12, opacity: 0, duration: 0.9, stagger: 0.07 }, 2.0)
    .from('.home-intro > *', { y: 16, opacity: 0, duration: 1, stagger: 0.12 }, 1.9);

  // Gentle depth: the photo stack follows the pointer on devices that have one
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const movers = photos.map((p) => ({
      depth: Number(p.dataset.depth),
      x: gsap.quickTo(p, 'x', { duration: 1.4, ease: 'power3.out' }),
      y: gsap.quickTo(p, 'y', { duration: 1.4, ease: 'power3.out' }),
    }));
    addEventListener('pointermove', (e) => {
      const nx = e.clientX / innerWidth - 0.5;
      const ny = e.clientY / innerHeight - 0.5;
      for (const m of movers) {
        const k = (5 - m.depth) * 4; // front photo moves most
        m.x(nx * k);
        m.y(ny * k * 0.5);
      }
    });
  }
}
