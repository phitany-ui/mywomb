// 4R page: the journey section pins for one screen per R while the glass logo
// moves through a choreography: a gentle turn into Recover, one big spin into
// Rejuvenate, a close-up of the baby for Regain (newborn care), and a calm,
// straight view for Recoup. Then the CTA slides over the last slide.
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
const narrow = matchMedia('(max-width: 767px)');

// Logo poses. turn/tilt in degrees (turn is not wrapped, so -330 means a further
// 300° spin); zoom 1 fills the slot; fx/fy = point of the mark (model units from
// its centre) brought to the middle of the slot; x = sideways shift in slot heights;
// glow = pink behind the glass.
const ARRIVE = { turn: 0, tilt: 4, zoom: 0.9, fx: 0, fy: 0, x: 0, glow: 0 }; // as it rises in from the intro
const STAGES = [
  { turn: -30, tilt: 6, zoom: 1.03, fx: 0, fy: 0, x: 0, glow: 0.2 }, // Recover: 30° to the left, a touch closer
  { turn: -330, tilt: 6, zoom: 0.96, fx: 0, fy: 0, x: 0, glow: 0.5 }, // Rejuvenate: spins a further 300°, ends 30° right, a touch further
  { turn: -342, tilt: 12, zoom: 1.45, fx: -0.26, fy: -0.06, x: -0.3, glow: 0.8 }, // Regain: close on the baby, slid left to keep the services clear
  { turn: -372, tilt: 9, zoom: 1, fx: 0, fy: 0, x: 0, glow: 1 }, // Recoup: straight on, slight perspective
];
// extra tilt during each move (peaks halfway): a wobble on the big spin
const WOBBLE = [0, -9, 0];

const mix = (a, b, t) => {
  const o = {};
  for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t;
  return o;
};
const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10); // smootherstep

// s runs 0 → 3 across the stages
function viewAt(s) {
  const i = Math.min(Math.floor(s), last - 1);
  const f = Math.min(Math.max(s - i, 0), 1);
  const v = mix(STAGES[i], STAGES[i + 1], smooth(f));
  v.tilt += WOBBLE[i] * Math.sin(Math.PI * f);
  return v;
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

  // state.s: 0 → 3 inside the pin; enter = arriving from the intro; exit = the CTA sliding over
  const state = { s: 0, target: 0, enter: 0, exit: 0 };
  let logo = null;
  // Scroll length, in screens: each move gets its own distance (the 300° spin the most),
  // Recoup holds for a moment, then the CTA slides over it
  const MOVE = [2.2, 1.5, 1.5]; // Recover→Rejuvenate (spin), →Regain, →Recoup
  const HOLD = 0.7, OVER = 1.6;
  const at = [0]; MOVE.forEach((m) => at.push(at.at(-1) + m)); // where each stage sits
  const TOTAL = at.at(-1) + HOLD + OVER;
  const stops = at.map((a) => a / TOTAL).concat(1);
  const toStage = (screens) => {
    for (let i = 0; i < MOVE.length; i++) if (screens < at[i + 1]) return i + (screens - at[i]) / MOVE[i];
    return last;
  };

  const pin = ScrollTrigger.create({
    trigger: journey,
    start: 'top top',
    end: () => `+=${innerHeight * TOTAL}`,
    pin: true,
    anticipatePin: 1,
    // settle on the nearest stage; momentum never carries past one
    snap: { snapTo: stops, inertia: false, duration: { min: 0.6, max: 1.4 }, delay: 0.12, ease: 'power3.inOut' },
    onUpdate: (self) => {
      const screens = self.progress * TOTAL;
      state.target = toStage(screens);
      state.exit = Math.min(Math.max((screens - at.at(-1) - HOLD) / OVER, 0), 1);
    },
  });
  journey.classList.add('has-overlay');
  ScrollTrigger.create({
    trigger: journey, start: 'top bottom', end: 'top top',
    onUpdate: (self) => (state.enter = self.progress),
  });

  // the last slide recedes while the CTA slides over it
  const frame = journey.querySelector('.journey-frame');
  gsap.ticker.add(() => {
    const e = smooth(state.exit);
    gsap.set([frame, journey.querySelector('.r-tabs')], { y: -0.12 * innerHeight * e, opacity: 1 - 0.65 * e });
  });

  // Tabs jump to their stage inside the pin
  tabs.forEach((t, i) =>
    t.addEventListener('click', (e) => {
      e.preventDefault();
      scrollTo({ top: pin.start + (pin.end - pin.start) * stops[i], behavior: 'smooth' });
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
      state.s += (state.target - state.s) * (1 - Math.pow(0.94, gsap.ticker.deltaRatio(60))); // ~1 s to catch up
      if (Math.abs(state.target - state.s) < 1e-4) state.s = state.target;
      let v = viewAt(state.s);
      if (state.enter < 1) v = mix(ARRIVE, v, smooth(state.enter));
      if (state.exit > 0) v = { ...v, zoom: v.zoom * (1 - 0.08 * smooth(state.exit)) };
      if (narrow.matches) { v.zoom = 1 + (v.zoom - 1) * 0.6; v.x = 0; v.fx *= 0.5; v.fy *= 0.5; } // gentler close-ups on phones
      logo.set({ ...v, y: 0 });
      logo.focus = { x: v.fx, y: v.fy };
      canvas.style.setProperty('--fade', String(Math.min(state.enter * 1.4, 1) * (1 - 0.6 * state.exit)));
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
