// FANG site: smooth scroll (Lenis) on the GSAP ticker, one render loop for everything that moves.
import './style.css';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initSky } from './sky.js';
import { Kilo } from './kilo.js';
import { initPcb } from './pcb.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = () => innerWidth < 900;

// ------------------------------------------------------------ smooth scroll
const lenis = new Lenis({ lerp: reduced ? 1 : 0.11, wheelMultiplier: 1, smoothWheel: !reduced });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.lagSmoothing(0);
const navOffset = () => -($('#nav').offsetHeight + 34);
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const id = a.getAttribute('href'); if (id.length < 2) return;
  const t = document.querySelector(id); if (!t) return;
  e.preventDefault(); closeMenus();
  lenis.scrollTo(id === '#top' ? 0 : t, { offset: navOffset(), duration: 1.4 });
}));

// ------------------------------------------------------------ menus
function closeMenus() { $$('.dd').forEach(d => { d.classList.remove('open'); d.firstElementChild.setAttribute('aria-expanded', 'false'); }); $('#sheet').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); }
$$('.dd > button').forEach(b => b.addEventListener('click', e => {
  e.stopPropagation(); const d = b.parentElement, open = !d.classList.contains('open'); closeMenus();
  d.classList.toggle('open', open); b.setAttribute('aria-expanded', String(open));
}));
document.addEventListener('click', e => { if (!e.target.closest('.dd, #sheet, #menuBtn')) closeMenus(); });
$('#menuBtn').addEventListener('click', () => { const s = $('#sheet'); s.hidden = !s.hidden; $('#menuBtn').setAttribute('aria-expanded', String(!s.hidden)); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(); });

// ------------------------------------------------------------ sky + progress
const sky = initSky($('#sky'), { count: narrow() ? 8 : 13 });
const bar = $('.progress i');

// ------------------------------------------------------------ story time T from scroll (anchors recomputed on resize)
const steps = $$('.step');
let anchors = [];
function computeAnchors() {
  const read = narrow() ? 0.72 : 0.5;
  const center = el => el.getBoundingClientRect().top + window.scrollY + el.offsetHeight / 2 - innerHeight * read;
  anchors = [[0, 0], [center($('#kilo')), 0.7], ...steps.map((s, i) => [center(s), 1.45 + i])];
  const last = anchors[anchors.length - 1];
  anchors.push([last[0] + innerHeight * 0.45, last[1] + 0.5]);
  // on phones the pinned cup slides away while the problem and fix are read, so the text gets the whole screen
  const top = el => el.getBoundingClientRect().top + window.scrollY;
  away = narrow() ? [top($('#problem')) - innerHeight * 0.5, top($('#kilo')) - innerHeight * 0.85] : null;
}
let away = null, isAway = false;
const storyStage = $('.story-stage');
function storyT(y) {
  if (y <= anchors[0][0]) return 0;
  for (let i = 1; i < anchors.length; i++) {
    const [y1, t1] = anchors[i], [y0, t0] = anchors[i - 1];
    if (y <= y1) return t0 + (t1 - t0) * (y - y0) / Math.max(1, y1 - y0);
  }
  return anchors[anchors.length - 1][1];
}
ScrollTrigger.addEventListener('refresh', computeAnchors);
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), 150); });

// ------------------------------------------------------------ 3D: load lazily, after first paint
let story = null, explorer = null;
const stageFrame = $('#stageFrame');
const startStory = () => import('./story.js').then(({ Story }) => {
  story = new Story({ canvas: $('#stage'), frame: stageFrame, sfx: $('#sfx'), onReady: () => { $('#stageLoading')?.remove(); gsap.from('#stage', { opacity: 0, scale: 0.9, duration: 0.8, ease: 'back.out(1.6)' }); } });
});
const startExplorer = () => import('./explorer.js').then(({ Explorer }) => { explorer = new Explorer($('#explorer')); explorer.onScrollTo = el => lenis.scrollTo(el, { offset: -(innerHeight - el.offsetHeight) / 2, duration: 1 }); });
requestAnimationFrame(() => setTimeout(startStory, 0));
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { startExplorer(); o.disconnect(); } }, { rootMargin: '600px' }).observe($('#explorer'));
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { initPcb($('#pcb')); o.disconnect(); } }, { rootMargin: '400px' }).observe($('#pcb'));

// ------------------------------------------------------------ Kilo
const kilo = new Kilo({ el: $('#kiloPlane'), shadow: $('#kiloShadow'), bubble: $('#bubble'), hangar: $('#hangar'), landing: $('#landing'),
  stageFrame, getCup: fr => story?.cupScreen(fr), reduced });
const hangarEl = $('#hangar'), landingEl = $('#landing');
const readLane = () => { kilo.lane = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lane')) || 0; };
readLane(); ScrollTrigger.addEventListener('refresh', readLane);
setTimeout(() => kilo.speak("Hi, I'm Kilo! Scroll and I'll show you."), 1400);
const said = new Set();
const sayAt = (sel, text, loop = true) => new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting && !said.has(sel)) { said.add(sel); kilo.speak(text); if (loop) kilo.doLoop(); }
}), { threshold: 0.4 }).observe($(sel));
sayAt('[data-step="3"]', 'Ooh, UV! Microbes glow.', false);
sayAt('[data-step="4"]', 'Green means go!', false);
sayAt('#explore', 'Tap the numbers!');
sayAt('#summary', 'Boarding now!');
sayAt('#numbers', '400× cheaper. Wow.');
sayAt('#business', 'Show me the money!');
sayAt('#ramp', 'Built tough!');
sayAt('#questions', 'Ask me anything!');
sayAt('#proof', 'Science time.');
sayAt('#roadmap', 'Cleared for takeoff!');
sayAt('#team', 'My crew!');
sayAt('.ground', 'Touchdown!', false);

// ------------------------------------------------------------ hero intro (the one orchestrated moment)
if (!reduced) {
  gsap.from('.hero h1 .line', { y: 70, rotate: -6, opacity: 0, duration: 0.9, stagger: 0.12, ease: 'back.out(2.2)', delay: 0.1 });
  gsap.from('.hero .lede, .hero .cta, .hero .stickers', { y: 20, opacity: 0, duration: 0.6, stagger: 0.08, delay: 0.45, ease: 'power2.out' });
  gsap.from('.stickers li', { scale: 0, rotate: -20, duration: 0.5, stagger: 0.08, delay: 0.75, ease: 'back.out(3)' });
}

// ------------------------------------------------------------ one loop for everything
let activeStep = -1;
const lights = $$('.lights button');
const SAY = ['Green: no water, so nothing can grow. Good to fly.', 'Yellow: water found, but no growth yet. Drain again until it turns green.', 'Red: something is growing. Don\'t fly yet. Send a sample to a lab.'];
let picked = -1, pickTimer;
lights.forEach((b, i) => b.addEventListener('click', () => {
  picked = i; $('#lightSay').textContent = SAY[i];
  if (story) story.pick = i;
  clearTimeout(pickTimer);
  pickTimer = setTimeout(() => { picked = -1; if (story) story.pick = -1; }, 8000);
}));
gsap.ticker.add((time, deltaMs) => {
  lenis.raf(time * 1000);
  const dt = Math.min(deltaMs / 1000, 0.05);
  const y = lenis.animatedScroll;
  // read all layout first, then write (no forced reflows inside the frame)
  const R = { nav: hangarEl.getBoundingClientRect(), fr: stageFrame.getBoundingClientRect(), land: landingEl.getBoundingClientRect() };
  sky(y);
  bar.style.transform = `scaleX(${lenis.limit > 0 ? (y / lenis.limit).toFixed(4) : 0})`;
  const T = anchors.length ? storyT(y) : 0;
  const nowAway = !!away && y > away[0] && y < away[1];
  if (nowAway !== isAway) { isAway = nowAway; storyStage.classList.toggle('stage-away', nowAway); }
  if (story) { story.setT(T); story.update(dt); }
  if (explorer) explorer.update(dt);
  kilo.update(dt, y, story ? story.Ts : T, R);
  // highlight the step being shown, light up the answer
  const s = T < 1 ? -1 : Math.min(3, Math.floor(T - 0.95));
  if (s !== activeStep) { activeStep = s; steps.forEach((el, i) => el.classList.toggle('is-active', i === s)); }
  const a = story ? story.answer : -1;
  const lit = picked >= 0 ? picked : a;
  lights.forEach((el, i) => { const on = i === lit; if (el.classList.contains('on') !== on) { el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on && picked >= 0)); } });
});
computeAnchors();
addEventListener('load', () => ScrollTrigger.refresh());

// ---------- ROI calculator: same formulas as simulation/fang_sim.py section 6
(() => {
  const n = $('#roiN'), d = $('#roiD');
  if (!n || !d) return;
  const KIT = 136.54, CUP = 499, SUB = 15 * 12, PER_CUP = 20, DRAINS = 3;
  const usd = v => v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : v >= 1e5 ? '$' + Math.round(v / 1e3) + 'k' : '$' + Math.round(v).toLocaleString('en-US');
  const update = () => {
    const N = +n.value, D = +d.value, cups = Math.ceil(N / PER_CUP);
    const fang = CUP * cups + N * SUB;
    $('#roiNOut').textContent = N; $('#roiDOut').textContent = D;
    $('#roiF').textContent = usd(fang);
    $('#roiFs').textContent = `${cups} cup${cups > 1 ? 's' : ''} + $15 per plane a month: $${(fang / (N * DRAINS * D)).toFixed(2)} a test`;
    $('#roiM').textContent = usd(N * 12 * KIT);
    $('#roiK').textContent = usd(N * DRAINS * D * KIT);
    const yrs = 100000 / fang;
    $('#roiY').textContent = yrs >= 10 ? `${Math.round(yrs)} years` : `${yrs.toFixed(1)} years`;
  };
  n.addEventListener('input', update); d.addEventListener('input', update); update();
})();
