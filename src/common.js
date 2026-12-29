// Shared behaviour: packages dropdown, full-screen menu
import { gsap } from 'gsap';

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initHeader() {
  // Packages dropdown: native popover, placed under its button
  const pop = document.getElementById('packages-menu');
  const trigger = document.querySelector('[popovertarget="packages-menu"]');
  if (pop && trigger) {
    pop.addEventListener('beforetoggle', (e) => {
      const open = e.newState === 'open';
      trigger.setAttribute('aria-expanded', String(open));
      if (!open) return;
      const r = trigger.getBoundingClientRect();
      pop.style.position = 'fixed';
      pop.style.top = `${Math.round(r.bottom + 10)}px`;
      pop.style.left = `${Math.round(Math.min(r.left - 16, innerWidth - 300))}px`;
    });
    trigger.setAttribute('aria-expanded', 'false');
  }

  // Full-screen menu: native <dialog> (focus trap, Esc to close)
  const dialog = document.querySelector('.menu-dialog');
  if (!dialog) return;
  const links = dialog.querySelectorAll('.menu-links a, .menu-foot a');
  document.querySelectorAll('[data-menu-open]').forEach((b) =>
    b.addEventListener('click', () => {
      dialog.showModal();
      document.documentElement.style.overflow = 'hidden';
      if (!calm) gsap.fromTo(links, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.9, stagger: 0.05, ease: 'expo.out', delay: 0.1 });
    }),
  );
  dialog.querySelector('[data-menu-close]')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => (document.documentElement.style.overflow = ''));
  links.forEach((a) => a.addEventListener('click', () => dialog.close()));
}
