/**
 * animations.js - all GSAP animation helpers in one place.
 *
 * GSAP and ScrollTrigger are loaded from a CDN in each HTML page, so they
 * exist as globals: window.gsap and window.ScrollTrigger.
 *
 * If the visitor prefers reduced motion (or GSAP failed to load), every
 * helper skips the motion and just shows the final state.
 */
export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canAnimate = Boolean(window.gsap) && !reduced;

if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

const exists = (selector) => document.querySelector(selector);

/** Page-load timeline: top bar, then title, then subtitle, then content. */
export function pageLoad() {
  if (!canAnimate) return null;
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.from('.topbar', { y: -60, opacity: 0, duration: 0.6 });
  if (exists('.page-title')) tl.from('.page-title', { y: 28, opacity: 0, duration: 0.6 }, '-=0.3');
  if (exists('.page-sub')) tl.from('.page-sub', { y: 20, opacity: 0, duration: 0.5 }, '-=0.35');
  return tl;
}

/** Fade and slide elements in when they scroll into view (ScrollTrigger). */
export function reveal(selector) {
  if (!canAnimate || !window.ScrollTrigger) return;
  gsap.utils.toArray(selector).forEach((el) => {
    gsap.from(el, {
      y: 40, opacity: 0, duration: 0.8, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true }
    });
  });
}

/**
 * Staggered entrance: items appear one after another.
 * options.trigger: a selector; if given, wait until it scrolls into view.
 */
export function stagger(targets, { trigger, delay = 0 } = {}) {
  if (!canAnimate) return;
  const items = gsap.utils.toArray(targets);
  if (!items.length) return;
  const config = { y: 32, opacity: 0, duration: 0.6, stagger: 0.12, ease: 'power3.out', delay, clearProps: 'transform,opacity' };
  if (trigger && window.ScrollTrigger) config.scrollTrigger = { trigger, start: 'top 85%', once: true };
  gsap.from(items, config);
}

/** A single new element "pops" in (used after adding a product). */
export function popIn(el) {
  if (!canAnimate) return;
  gsap.from(el, { scale: 0.92, y: 20, opacity: 0, duration: 0.5, ease: 'back.out(1.6)', clearProps: 'all' });
}

/**
 * Animated number counter.
 * countUp(el, 48600, { prefix: '₹', suffix: '%', decimals: 2, scroll: true })
 */
export function countUp(el, end, { prefix = '', suffix = '', decimals = 0, duration = 1.6, scroll = false } = {}) {
  const format = (v) => prefix + Number(v).toLocaleString('en-IN', {
    minimumFractionDigits: decimals, maximumFractionDigits: decimals
  }) + suffix;
  if (!canAnimate) { el.textContent = format(end); return; }
  const counter = { value: 0 };
  el.textContent = format(0);
  const config = { value: end, duration, ease: 'power2.out', onUpdate: () => { el.textContent = format(counter.value); } };
  if (scroll && window.ScrollTrigger) config.scrollTrigger = { trigger: el, start: 'top 92%', once: true };
  gsap.to(counter, config);
}

/**
 * Planner step transition: the old panel slides out, the new one slides in.
 * direction: 1 = forward (moves left), -1 = back (moves right).
 * Returns a Promise that resolves when the new panel is visible.
 */
export function swapStep(outEl, inEl, direction = 1) {
  return new Promise((resolve) => {
    if (!canAnimate) { outEl.hidden = true; inEl.hidden = false; return resolve(); }
    gsap.to(outEl, {
      x: -40 * direction, opacity: 0, duration: 0.3, ease: 'power2.in',
      onComplete() {
        outEl.hidden = true;
        gsap.set(outEl, { clearProps: 'all' });
        inEl.hidden = false;
        gsap.fromTo(inEl, { x: 40 * direction, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.45, ease: 'power3.out', clearProps: 'all', onComplete: resolve });
        // cards inside the new panel enter one by one
        const items = inEl.querySelectorAll('.stagger-item');
        if (items.length) gsap.from(items, { y: 28, opacity: 0, duration: 0.5, stagger: 0.12, delay: 0.15, clearProps: 'all' });
      }
    });
  });
}

/** Gentle floating motion for decorative shapes. */
export function float(targets) {
  if (!canAnimate) return;
  gsap.to(targets, { y: 'random(-24, 24)', x: 'random(-18, 18)', duration: 'random(4, 6)', ease: 'sine.inOut', repeat: -1, yoyo: true, stagger: 0.8 });
}
