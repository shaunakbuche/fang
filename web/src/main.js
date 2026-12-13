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
  const top = el => el.getBoundingClientRect().top + window.scrollY;
  anchors = [[top($('#story')) - innerHeight * 0.6, 0], [center($('#meet')), 0.7], ...steps.map((s, i) => [center(s), 1.45 + i])];
  const last = anchors[anchors.length - 1];
  anchors.push([last[0] + innerHeight * 0.45, last[1] + 0.5]);
  buildHero();
}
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
  story = new Story({ canvas: $('#stage'), frame: stageFrame, sfx: $('#sfx'), onReady: () => { $('#stageLoading')?.remove(); gsap.from('#stage', { opacity: 0, scale: 0.94, duration: 0.8, ease: 'power2.out' }); } });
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
const said = new Set();
const sayAt = (sel, text, loop = true) => new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting && !said.has(sel)) { said.add(sel); kilo.speak(text); if (loop) kilo.doLoop(); }
}), { threshold: 0.4 }).observe($(sel));
sayAt('#summary', "Hi, I'm Kilo! I'll fly along.");
sayAt('#kilo', "That's me in the comic!");
sayAt('[data-step="3"]', 'Ooh, UV! Microbes glow.', false);
sayAt('[data-step="4"]', 'Green means go!', false);
sayAt('#explore', 'Tap the numbers!');
sayAt('#roadmap', 'Next stop: the bench tests.');
sayAt('.ground', 'Touchdown!', false);

// ------------------------------------------------------------ opening: the Gatwick incident, driven by scroll
// The flight path is one smooth curve. The plane rides it nose-first: it faces the way it travels,
// pitches with the slope of the curve, and yaws round in the turn back. The trace draws behind it.
const gSec = $('#top'), gStage = $('#gStage'), gPlane = $('#gPlane'), gBeats = $$('.g-beats li'), gTicks = $$('.g-ticks li');
const gClock = $('#gClock'), gAlt = $('#gAlt'), gEng = [$('#gEngL'), $('#gEngR')], gScroll = $('.g-scroll'), night = $('#night');
const skyEl = $('#sky'), gTrace = $('#gTrace'), gSegs = $$('#gTrace .seg'), gEvs = $$('.g-ev');
// p (scroll share), x (share of width), y (share of height; 0.95 is the runway)
const KEYS = [[0, .12, .95], [.06, .24, .95], [.14, .36, .9], [.26, .5, .81], [.4, .64, .745], [.5, .73, .72], [.555, .72, .73],
  [.64, .56, .79], [.74, .4, .91], [.8, .3, .95], [1, .16, .95]];
const ALT = [[0, 0], [.06, 0], [.26, 480], [.46, 520], [.56, 500], [.8, 0]];
const BEAT_AT = [0, .22, .44, .64], ANSWER_AT = .84;
const SEG_P = [[0, .26], [.26, .64], [.64, 1]];          // climb, trouble, return
const EV_P = gEvs.map(e => +e.dataset.at);
const N = 320;
const segDash = ['', '', ''], hudTxt = ['', ''];
let lastTop = NaN, p0Surge = false, lastRot = 0;
let H0 = null, planeW = 0, planeH = 0, gBeat = 0, nightOp = -1, gWasLive = true, gAns = false, rotS = 0, lastT = 0;
const lerpK = (keys, p, i) => {           // piecewise-linear on column i
  if (p <= keys[0][0]) return keys[0][i];
  for (let k = 1; k < keys.length; k++) if (p <= keys[k][0]) { const [a, b] = [keys[k - 1], keys[k]]; return a[i] + (b[i] - a[i]) * (p - a[0]) / (b[0] - a[0]); }
  return keys[keys.length - 1][i];
};
function spline(p, i) {                   // cubic Hermite through KEYS (Catmull-Rom slopes), smooth in x and y
  const K = KEYS; let k = 0;
  while (k < K.length - 2 && p > K[k + 1][0]) k++;
  const a = K[k], b = K[k + 1], h = b[0] - a[0], t = Math.min(1, Math.max(0, (p - a[0]) / h));
  const slope = j => { const l = K[Math.max(0, j - 1)], r = K[Math.min(K.length - 1, j + 1)]; return (r[i] - l[i]) / (r[0] - l[0]); };
  const m0 = slope(k), m1 = slope(k + 1), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[i] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b[i] + (t3 - t2) * h * m1;
}
function buildHero() {                    // sample the path in pixels (on load and resize)
  const W = innerWidth, H = gStage.clientHeight || innerHeight;
  planeW = gPlane.offsetWidth; planeH = planeW * 110 / 320;
  const ground = H * 0.955 - planeH * 0.36;    // plane centre with its engine on the runway
  const X = new Float32Array(N), Y = new Float32Array(N), L = new Float32Array(N);
  let d = '';
  for (let n = 0; n < N; n++) {
    const p = n / (N - 1);
    X[n] = Math.min(W - planeW * 0.5 - 6, Math.max(planeW * 0.5 + 6, spline(p, 1) * W)); Y[n] = Math.min(spline(p, 2) * H, ground);
    if (n) L[n] = L[n - 1] + Math.hypot(X[n] - X[n - 1], Y[n] - Y[n - 1]);
    d += (n ? 'L' : 'M') + X[n].toFixed(1) + ' ' + Y[n].toFixed(1);
  }
  gTrace.setAttribute('viewBox', `0 0 ${W} ${H}`);
  gSegs.forEach(sg => sg.setAttribute('d', d));
  H0 = { X, Y, L, W, H, ground, total: L[N - 1] };
  gEvs.forEach((e, k) => {
    const [x, y] = at(EV_P[k]), flip = x > W * 0.58;
    e.classList.toggle('flip', flip);
    e.style.transform = `translate3d(${(x + (flip ? 5.5 : -5.5)).toFixed(1)}px, ${(y - 5.5).toFixed(1)}px, 0)` + (flip ? ' translateX(-100%)' : '');
  });
}
function at(p) {                          // position and direction at p, from the samples
  const f = p * (N - 1), n = Math.min(N - 2, Math.floor(f)), t = f - n, { X, Y } = H0;
  const a = Math.max(0, n - 2), b = Math.min(N - 1, n + 3);
  return [X[n] + (X[n + 1] - X[n]) * t, Y[n] + (Y[n + 1] - Y[n]) * t, X[b] - X[a], Y[b] - Y[a]];
}
const lenAt = p => { const f = p * (N - 1), n = Math.min(N - 2, Math.floor(f)); return H0.L[n] + (H0.L[n + 1] - H0.L[n]) * (f - n); };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function gatwick(r, time) {
  // night sky over the incident, dawn as you scroll out of it
  const n = Math.min(1, Math.max(0, (r.bottom - innerHeight * 0.5) / (innerHeight * 0.5)));
  if (Math.abs(n - nightOp) > 0.004) { nightOp = n; night.style.opacity = n.toFixed(3); skyEl.style.visibility = n > 0.995 ? 'hidden' : ''; }   // the day sky isn't drawn under a full night
  const live = r.bottom > 0;
  if ((!live && !gWasLive) || !H0) return;
  if (r.top === lastTop && !(p0Surge && !reduced) && Math.abs(lastRot - rotS) < 0.05) return;   // nothing moved: skip the frame's writes
  lastTop = r.top;
  gWasLive = live;
  const dt = Math.min(0.05, Math.max(0, time - lastT)); lastT = time;
  const sp = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  const p = reduced ? 1 : sp;
  let [x, y, dx, dy] = at(p);
  // facing: +1 nose right (outbound), -1 nose left (back to the runway); it yaws through 0 in the turn
  const face = 1 - 2 * smooth(.5, .565, p), s = face >= 0 ? 1 : -1;
  const airborne = y < H0.ground - 1;
  let rot = s * Math.atan2(dy, Math.abs(dx) + 1e-3) * 180 / Math.PI;      // nose along the path
  rot = Math.max(-20, Math.min(16, rot)) - (airborne ? s * 3 : 0);          // a little nose-up while flying
  rot -= (1 - Math.abs(face)) * 6 * s;                                      // bank into the turn
  rotS += (rot - rotS) * Math.min(1, dt * 14 || 1);
  lastRot = rot;
  const surge = p > .26 && p < .64; p0Surge = surge;
  let jx = 0, jy = 0, jr = 0;
  if (surge && !reduced) { jx = Math.sin(time * 41) * 2.5; jy = Math.cos(time * 33) * 2; jr = Math.sin(time * 27) * 1.4; }
  const sx = Math.abs(face) < 0.06 ? 0.06 * s : face, sy = 1 - 0.1 * (1 - Math.abs(face));
  gPlane.style.transform = `translate3d(${(x - planeW / 2 + jx).toFixed(1)}px, ${(y - planeH / 2 + jy).toFixed(1)}px, 0) rotate(${(rotS + jr).toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
  gPlane.classList.toggle('surge', surge);
  // the trace: yellow out, red while the engines are in trouble, yellow home
  const total = H0.total + 2, now = lenAt(p);
  SEG_P.forEach(([a, b], k) => {
    const s0 = lenAt(a), len = Math.max(0, Math.min(now, lenAt(b)) - s0);
    const da = `0 ${s0.toFixed(0)} ${len.toFixed(1)} ${total.toFixed(0)}`;
    if (da !== segDash[k]) { segDash[k] = da; gSegs[k].style.strokeDasharray = da; }
  });
  gEvs.forEach((e, k) => { const on = p >= EV_P[k]; if (e.classList.contains('on') !== on) e.classList.toggle('on', on); });
  // instruments
  const alt = Math.round(lerpK(ALT, p, 1) / 10) * 10 + ' ft', clk = '00:' + String(Math.round(9 + 11 * Math.min(1, p / .8))).padStart(2, '0');
  if (alt !== hudTxt[0]) { hudTxt[0] = alt; gAlt.textContent = alt; }
  if (clk !== hudTxt[1]) { hudTxt[1] = clk; gClock.textContent = clk; }
  gEng[0].classList.toggle('bad', p > .27); gEng[1].classList.toggle('bad', p > .34);
  // words: four beats, then the answer
  if (!reduced) {
    let b = 0; for (let i = 0; i < BEAT_AT.length; i++) if (sp >= BEAT_AT[i]) b = i;
    if (b !== gBeat) { gBeats[gBeat].classList.remove('is-on'); gBeats[b].classList.add('is-on'); gBeat = b; }
    const ans = sp >= ANSWER_AT;
    if (ans !== gAns) { gAns = ans; gStage.classList.toggle('is-answer', ans); }
    const tick = ans ? 4 : b;
    gTicks.forEach((t, i) => { const on = i <= tick; if (t.classList.contains('on') !== on) t.classList.toggle('on', on); });
    const so = sp > .03 ? '0' : '1'; if (gScroll.style.opacity !== so) gScroll.style.opacity = so;
  }
  kilo.setHidden(r.bottom > innerHeight * 0.4);
}

if (!reduced) gsap.from(['.g-place', '.g-copy h1 span', '.g-ticks', '.g-beats'], { y: 22, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', delay: 0.1 });

// one test a year vs every flight day: 365 squares each
$$('.days').forEach(d => {
  const lit = +d.dataset.lit, f = document.createDocumentFragment();
  for (let i = 0; i < 365; i++) {
    const on = lit === 1 ? i === 182 : Math.floor((i + 1) * lit / 365) > Math.floor(i * lit / 365);
    const e = document.createElement('i'); if (on) e.className = 'on'; f.appendChild(e);
  }
  d.appendChild(f);
});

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
  const R = { nav: hangarEl.getBoundingClientRect(), fr: stageFrame.getBoundingClientRect(), land: landingEl.getBoundingClientRect(), g: gSec.getBoundingClientRect() };
  gatwick(R.g, time);
  sky(y);
  bar.style.transform = `scaleX(${lenis.limit > 0 ? (y / lenis.limit).toFixed(4) : 0})`;
  const T = anchors.length ? storyT(y) : 0;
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
