// FANG site: smooth scroll (Lenis) on the GSAP ticker, one render loop for everything that moves.
import './style.css';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initSky } from './sky.js';
import { Kilo } from './kilo.js';
import { initPcb } from './pcb.js';
import { Cockpit, TOUCHDOWN, track } from './cockpit.js';
import { Displays } from './displays.js';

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
// a closed menu's links are out of the tab order; an open one closes when the keyboard leaves it
$$('.dd').forEach(d => d.addEventListener('focusout', e => { if (d.classList.contains('open') && !d.contains(e.relatedTarget)) closeMenus(); }));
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
// the cup scene is four screens down: build it when it is near, and warm the 3D code once the page is idle
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { startStory(); o.disconnect(); } }, { rootMargin: '1400px' }).observe($('#story'));
const idle = window.requestIdleCallback || (f => setTimeout(f, 1));
if (!(navigator.connection && navigator.connection.saveData)) addEventListener('load', () => setTimeout(() => idle(() => import('./story.js'), { timeout: 4000 }), 4000));
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { startExplorer(); o.disconnect(); } }, { rootMargin: '600px' }).observe($('#explorer'));
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { initPcb($('#pcb')); o.disconnect(); } }, { rootMargin: '400px' }).observe($('#pcb'));
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { import('./sim.js').then(({ SimLab }) => new SimLab($('#simLab'), { reduced })); o.disconnect(); } }, { rootMargin: '600px' }).observe($('#simLab'));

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
setTimeout(() => kilo.speak("Hi, I'm Kilo! I'll fly along.", 3000), 1800);   // Kilo is with you from the first screen
sayAt('#summary', 'Phew! Here is FANG.');
sayAt('[data-step="3"]', 'Ooh, UV! Microbes glow.', false);
sayAt('[data-step="4"]', 'Green means go!', false);
sayAt('#explore', 'Tap the numbers!');
sayAt('#roadmap', 'Next stop: the bench tests.');
sayAt('.ground', 'Touchdown!', false);

// ------------------------------------------------------------ opening: the Gatwick incident from the cockpit, driven by scroll
// You sit in the A321's cockpit: take off from 26L, trouble at 500 ft, MAYDAY, a left circuit, land.
const gSec = $('#top'), gStage = $('#gStage'), gBeats = $$('.g-beats li'), gTicks = $$('.g-ticks li');
const gClock = $('#gClock'), fpShake = $('#fpShake'), gScroll = $('.g-scroll'), fpDus = $('#fpDus');
const displays = new Displays(fpDus, track());
const skyEl = $('#sky'), night = $('#night');
// the outside: a still of the first frame paints at once, then the baked footage (film-quality frames,
// scrubbed by scroll) takes over when it has loaded. The live WebGL view (bloom, haze, lit runway) is only
// fetched if the footage can't be used: data saver, a video error, or scrolling before it arrives.
let flight = null, flightWanted = false, cockpit = new Cockpit(null), cockpit2d = false;
const film = $('#fpFilm'), poster = $('#fpPoster'), fpView = $('#fpView');
let filmOn = false, filmT = -1, filmBad = false, seekAt = 0;
const saveData = navigator.connection && navigator.connection.saveData;
function wantFlight() {
  if (flightWanted || filmOn) return;
  flightWanted = true;
  import('./flight3d.js').then(({ FlightView }) => {
    if (filmOn) return;
    try { flight = new FlightView(fpView); } catch (e) { flight = null; cockpit = new Cockpit(fpView); cockpit2d = true; }
    fpView.hidden = false; if (poster) poster.hidden = true;
    gStage.classList.add('is-live');                          // the drawn cockpit goes with the live view only
    buildHero();
  }).catch(() => {});
}
if (film && !saveData) {
  const portrait = matchMedia('(orientation: portrait)');
  const ext = film.canPlayType('video/webm; codecs="vp9"') ? 'webm' : 'mp4';
  const pick = () => `./media/flight${portrait.matches ? '-p' : ''}.${ext}`;   // phones get their own upright cut
  const tryFilm = () => {
    if (filmOn || filmBad || !isFinite(film.duration) || film.duration <= 0) return;
    filmOn = true; film.hidden = false; fpView.hidden = true; if (poster) poster.hidden = false;
    gStage.classList.remove('is-live');
    film.currentTime = film.duration - 0.05;                  // warm the tail of the file for seeks
    filmT = -1; lastP = -1;                                   // then the scroll sets the real frame
  };
  film.addEventListener('canplaythrough', tryFilm);
  film.addEventListener('error', wantFlight);
  film.src = pick(); film.load();
  portrait.addEventListener('change', () => { filmOn = false; film.hidden = true; film.src = pick(); film.load(); });
} else wantFlight();
const BEAT_AT = [0, .23, .4, .55, .8], ANSWER_AT = .94;   // takeoff, surge, MAYDAY, the cause, landing
const hudTxt = ['', '', ''];
let idleTick = 0, gBeat = 0, nightOp = -1, gWasLive = true, gAns = false, gFly = false, gWarn = false, lastP = -1, lastT = 0, lastBank = 0;
function buildHero() {
  const sw = gStage.clientWidth || innerWidth, sh = gStage.clientHeight || innerHeight;
  if (flight) flight.resize(sw, sh); else if (cockpit2d) cockpit.resize(sw, sh);
  const w = fpDus.clientWidth, h = fpDus.clientHeight, n = w < 560 ? 2 : w < 900 ? 3 : 5;
  displays.resize(w, h, n); lastP = -1;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function gatwick(r, time) {
  // night sky over the incident, dawn as you scroll out of it
  const n = Math.min(1, Math.max(0, (r.bottom - innerHeight * 0.5) / (innerHeight * 0.5)));
  if (Math.abs(n - nightOp) > 0.004) { nightOp = n; night.style.opacity = n.toFixed(3); skyEl.style.visibility = n > 0.995 ? 'hidden' : ''; }   // the day sky isn't drawn under a full night
  const live = r.bottom > 0;
  if (!live && !gWasLive) return;
  gWasLive = live;
  const dt = Math.min(0.05, Math.max(0, time - lastT)); lastT = time;
  const sp = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  const p = reduced ? .27 : sp;
  const trouble = p > .25 && p < .5;
  const shake = reduced ? 0 : trouble ? 1 - smooth(.42, .5, p) * .8 : p < .1 ? smooth(.01, .08, p) * .25 : p > TOUCHDOWN && p < .93 ? .5 : 0;
  // the shake is a CSS transform; the canvas only redraws when the view moves (or the approach strobes run)
  if (shake) fpShake.style.transform = `translate3d(${(Math.sin(time * 53) * 3 * shake).toFixed(1)}px, ${(Math.cos(time * 41) * 2.5 * shake).toFixed(1)}px, 0)`;
  else if (fpShake.style.transform) fpShake.style.transform = '';
  const strobes = p > .7 && p < .9, banking = Math.abs(cockpit.bankDelta || 0) > .0003;
  const busy = p !== lastP || strobes || banking || (p > .25 && p < .6);
  if (!busy && !(flight && !filmOn && (idleTick = (idleTick + 1) % 3) === 0)) return;   // idle: the 3D view still runs its traffic at 20 fps
  lastP = p;
  const s = cockpit.state(p, dt);
  if (filmOn) {
    const want = p * (film.duration - 1 / 24);
    if (Math.abs(want - filmT) > 1 / 48) { filmT = want; film.currentTime = want; seekAt = time; }
    // a host that can't seek leaves the footage stuck on its first frame: hand over to the live view
    else if (filmT > .5 && time - seekAt > 1.5 && !film.seeking && film.currentTime < .05) { filmBad = true; filmOn = false; film.hidden = true; wantFlight(); }
  } else if (flight) flight.render(s, p, time);
  else if (cockpit2d) cockpit.render(p, time, s);
  else if (sp > .02) wantFlight();                            // scrolling, and the footage isn't here yet
  // instruments: the clock on the glareshield; PFD, ND and engine display on the panel
  displays.render(p, time, s);
  const clk = '00:' + String(Math.round(9 + 11 * Math.min(1, p / TOUCHDOWN))).padStart(2, '0');
  if (clk !== hudTxt[1]) { hudTxt[1] = clk; gClock.textContent = clk; }
  const warn = !reduced && p > .25 && p < .6;
  if (warn !== gWarn) { gWarn = warn; gStage.classList.toggle('warn', warn); }
  // words: the title, five beats, then the answer
  if (!reduced) {
    const fly = sp > .025;
    if (fly !== gFly) { gFly = fly; gStage.classList.toggle('flying', fly); }
    let b = 0; for (let i = 0; i < BEAT_AT.length; i++) if (sp >= BEAT_AT[i]) b = i;
    if (b !== gBeat) {
      gBeats[gBeat].classList.remove('is-on'); gBeats[b].classList.add('is-on'); gBeat = b;
      gBeats.forEach((el, i) => el.classList.toggle('was', i < b));   // the transcript keeps what was already said
    }
    const ans = sp >= ANSWER_AT;
    if (ans !== gAns) { gAns = ans; gStage.classList.toggle('is-answer', ans); }
    const tick = ans ? 5 : b;
    gTicks.forEach((t, i) => { const on = i <= tick; if (t.classList.contains('on') !== on) t.classList.toggle('on', on); });
    const so = sp > .02 ? '0' : '1'; if (gScroll.style.opacity !== so) gScroll.style.opacity = so;
  }
}
const D2R = Math.PI / 180;

// skip the flight: fast-forward to the FANG reveal at the end of the opening
$('#gSkip').addEventListener('click', () => {
  const top = gSec.getBoundingClientRect().top + window.scrollY;
  lenis.scrollTo(top + (gSec.offsetHeight - innerHeight) * 0.965, { duration: 1.6 });
});
if (!reduced) gsap.from(['.g-place', '.g-title span', '.g-ticks', '.g-beats'], { y: 22, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', delay: 0.1 });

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

// ---------- What microbes cost an airline today: kit tests on every tank, once a year vs every day
(() => {
  const n = $('#costN');
  if (!n) return;
  const KIT = 136.54, TANKS = 3;
  const usd = v => v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v).toLocaleString('en-US');
  const update = () => {
    const N = Math.max(1, Math.min(3000, Math.round(+n.value) || 1));
    $('#costTest').textContent = usd(N * TANKS * KIT);
    $('#costDaily').textContent = usd(N * TANKS * 365 * KIT);
  };
  n.addEventListener('input', update); update();
})();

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
