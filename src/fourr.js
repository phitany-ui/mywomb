// 4R page: the journey section pins for one screen per R while the glass logo
// turns to each stage's angle (as in the Figma frames) and zooms past a detail
// of the mark between stages.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initHeader, calm } from './common.js';

gsap.registerPlugin(ScrollTrigger);
initHeader();

const journey = document.querySelector('.journey');
const panels = gsap.utils.toArray('.r-panel');
const tabs = gsap.utils.toArray('.r-tab');
const canvas = journey.querySelector('.journey-canvas');
const slot = journey.querySelector('.r-slot-shared');
const last = panels.length - 1;

// Logo angles. turn/tilt in degrees; zoom 1 fills the slot;
// fx/fy = point of the mark (model units, from its centre) brought to the middle.
const STAGES = [
  { turn: -30, tilt: 8, zoom: 0.98, fx: 0, fy: 0, glow: 0 }, // Recover: turned left
  { turn: 14, tilt: 6, zoom: 0.98, fx: 0, fy: 0, glow: 0.4 }, // Rejuvenate: almost front
  { turn: 24, tilt: 20, zoom: 0.98, fx: 0, fy: 0, glow: 0.8 }, // Regain: tilted back
  { turn: -78, tilt: 3, zoom: 0.98, fx: 0, fy: 0, glow: 1.2 }, // Recoup: side view
];
// Close-ups the camera passes through between stages
const BETWEEN = [
  { turn: -4, tilt: 16, zoom: 1.55, fx: -0.3, fy: -0.1, glow: 0.6 }, // the baby
  { turn: 32, tilt: -10, zoom: 1.45, fx: 0, fy: 0.7, glow: 0.6 }, // the mother
  { turn: -46, tilt: 18, zoom: 1.4, fx: -0.2, fy: -0.3, glow: 1 }, // the cradling arm
];
const ENTER = { turn: -150, tilt: 30, zoom: 0.55, fx: 0, fy: 0, glow: 0 };
const EXIT = { turn: 60, tilt: -10, zoom: 2.4, fx: 0, fy: 0.2, glow: 1.6 };

const mix = (a, b, t) => {
  const o = {};
  for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t;
  return o;
};
const smooth = (t) => t * t * (3 - 2 * t);

// s runs 0 → 3 across the pinned scroll; halves pass through a close-up
function viewAt(s) {
  const i = Math.min(Math.floor(s), last - 1);
  const f = s - i;
  if (f <= 0.5) return mix(STAGES[i], BETWEEN[i], smooth(f * 2));
  return mix(BETWEEN[i], STAGES[i + 1], smooth((f - 0.5) * 2));
}

// ---------- Panels ----------
let active = -1;
function show(index, instant = false) {
  if (index === active) return;
  const prev = panels[active];
  const next = panels[index];
  const dir = index > active ? 1 : -1;
  active = index;
  panels.forEach((p, i) => {
    p.classList.toggle('is-active', i === index);
    p.inert = i !== index;
  });
  tabs.forEach((t, i) => (i === index ? t.setAttribute('aria-current', 'step') : t.removeAttribute('aria-current')));
  if (instant || calm) return;
  if (prev) {
    gsap.killTweensOf(prev.querySelectorAll('*'));
    prev.classList.add('is-leaving');
    gsap.to(prev.querySelector('.r-title-inner'), { yPercent: -100 * dir, duration: 0.6, ease: 'power3.in' });
    gsap.to(prev.querySelectorAll('.r-desc, .r-cta, .r-services li'), {
      opacity: 0, y: -20 * dir, duration: 0.4, stagger: 0.03, ease: 'power2.in',
      onComplete: () => prev.classList.remove('is-leaving'),
    });
  }
  gsap.fromTo(next.querySelector('.r-title-inner'), { yPercent: 105 * dir }, { yPercent: 0, duration: 1.1, ease: 'expo.out', delay: 0.15 });
  gsap.fromTo(next.querySelectorAll('.r-desc, .r-cta'), { opacity: 0, y: 24 * dir }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.08, ease: 'expo.out', delay: 0.3 });
  gsap.fromTo(next.querySelectorAll('.r-services li'), { opacity: 0, y: 24 * dir }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.07, ease: 'expo.out', delay: 0.35 });
}

// ---------- Setup ----------
const canPin = () => !calm && innerHeight >= 560;

async function start3D() {
  try {
    // v2 (default): physical glass built from the SVG. ?glass=v1 shows the first, ray-traced version
    const v1 = new URLSearchParams(location.search).get('glass') === 'v1';
    const { GlassLogo } = v1 ? await import('./glass/glass-logo.js') : await import('./glass/glass-physical.js');
    const logo = new GlassLogo(canvas, slot, new URL('./glass/distance.bin', document.baseURI).href);
    await logo.init();
    journey.classList.add('has-3d');
    return logo;
  } catch (err) {
    console.warn('3D logo unavailable, showing still images.', err);
    canvas.remove();
    return null;
  }
}

if (!canPin()) {
  // Reduced motion or a very short screen: four plain sections with the still renders
  show(0, true);
  panels.forEach((p) => (p.inert = false));
  // keep the tab bar in step with the section in view
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) show(Number(e.target.dataset.index), true);
    panels.forEach((p) => (p.inert = false));
  }, { rootMargin: '-45% 0px -50% 0px' });
  panels.forEach((p) => io.observe(p));
} else {
  journey.classList.add('is-pinned');
  show(0, true);

  // state.s: 0 → 3 inside the pin; enter/exit fade the logo in and out around it
  const state = { s: 0, target: 0, enter: 0, exit: 0 };
  let logo = null;

  const pin = ScrollTrigger.create({
    trigger: journey,
    start: 'top top',
    end: () => `+=${innerHeight * last * 1.1}`,
    pin: true,
    anticipatePin: 1,
    snap: { snapTo: 1 / last, duration: { min: 0.35, max: 0.9 }, delay: 0.08, ease: 'power2.inOut' },
    onUpdate: (self) => (state.target = self.progress * last),
  });
  ScrollTrigger.create({
    trigger: journey, start: 'top bottom', end: 'top top',
    onUpdate: (self) => (state.enter = self.progress),
  });
  ScrollTrigger.create({
    trigger: journey, start: () => pin.end, end: () => pin.end + innerHeight,
    onUpdate: (self) => (state.exit = self.progress),
  });

  // Tabs jump to their stage inside the pin
  tabs.forEach((t, i) =>
    t.addEventListener('click', (e) => {
      e.preventDefault();
      scrollTo({ top: pin.start + ((pin.end - pin.start) * i) / last, behavior: 'smooth' });
    }),
  );

  // Intro copy slides in as the section arrives
  gsap.from(['.r-hero-title .block', '.r-hero-text', '.r-hero-rule'], {
    y: 30, opacity: 0, duration: 1.3, stagger: 0.12, ease: 'expo.out', delay: 0.2,
  });

  start3D().then((l) => {
    logo = l;
    if (!logo) return;
    // render only while the journey is near the screen
    new IntersectionObserver(([e]) => (e.isIntersecting ? logo.start() : logo.stop()), { rootMargin: '25% 0px' }).observe(journey);
    gsap.ticker.add(() => {
      // frame-rate independent easing toward the scroll position
      state.s += (state.target - state.s) * (1 - Math.pow(0.88, gsap.ticker.deltaRatio(60)));
      if (Math.abs(state.target - state.s) < 1e-4) state.s = state.target;
      let v = viewAt(state.s);
      if (state.enter < 1) v = mix(ENTER, v, smooth(state.enter));
      if (state.exit > 0) v = mix(v, EXIT, smooth(state.exit));
      logo.set({ ...v, x: 0, y: 0 });
      logo.focus = { x: v.fx, y: v.fy };
      canvas.style.setProperty('--fade', String(Math.min(state.enter * 1.4, 1) * (1 - state.exit)));
    });
    ScrollTrigger.addEventListener('refresh', () => logo.measure());
  });

  gsap.ticker.add(() => {
    const i = Math.round(state.target);
    if (i !== active) show(i);
  });

  // keep sizes right when fonts arrive or the window changes
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

// CTA and footer reveal (both modes)
if (!calm) {
  gsap.from('.r-cta-copy > *', {
    y: 40, opacity: 0, duration: 1.2, stagger: 0.12, ease: 'expo.out',
    scrollTrigger: { trigger: '.r-cta-section', start: 'top 70%' },
  });
}
