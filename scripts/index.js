// index.js - home page: hero timeline + staggered feature cards
import { showStatus } from './api.js';
import { pageLoad, stagger, float, reduced } from './animations.js';

showStatus();

// 1) Page-load timeline (top bar), then the hero pieces one after another.
const tl = pageLoad();
if (tl && window.gsap) {
  tl.from('.hero-title', { y: 40, opacity: 0, duration: 0.8 }, '-=0.2')
    .from('.hero-text', { y: 24, opacity: 0, duration: 0.6 }, '-=0.45')
    .from('.hero-visual', { scale: 0.94, opacity: 0, duration: 0.9 }, '-=0.6')
    .from('.insight-card', { y: 18, opacity: 0, duration: 0.5 }, '-=0.35');
}

// 2) Decorative orbs and sparkles drift slowly.
float('.orb, .visual-sparkle');

// 3) Feature cards enter with a stagger when they scroll into view.
stagger('.feature-card', { trigger: '.features' });
