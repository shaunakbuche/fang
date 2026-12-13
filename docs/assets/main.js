// FANG site UI: progress bar, menus, typewriter, stat swap, tabs, BOM table, marquee, and Kilo the plane.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// ---------- progress bar
const bar = $('#progress');
const onScrollBar = () => {
  const h = document.documentElement.scrollHeight - innerHeight;
  bar.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + '%';
};
addEventListener('scroll', onScrollBar, { passive: true });

// ---------- menus
$$('.grp > button').forEach(b => b.addEventListener('click', e => {
  const g = b.parentElement; const was = g.classList.contains('open');
  $$('.grp').forEach(x => x.classList.remove('open')); if (!was) g.classList.add('open'); e.stopPropagation();
}));
document.addEventListener('click', () => $$('.grp').forEach(x => x.classList.remove('open')));
const ov = $('#overlay');
$('#menuBtn').addEventListener('click', () => ov.classList.add('show'));
$('#menuClose').addEventListener('click', () => ov.classList.remove('show'));
$$('#overlay a').forEach(a => a.addEventListener('click', () => ov.classList.remove('show')));

// ---------- typewriter
const lines = ['Fuel Analysis of Nascent Growth.', '60-second microbial check at the wing.', 'No kits. No lab. No waiting.', 'Every drain. Every flight day.'];
const typer = $('#typer');
(async function type() {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let k = 0; ; k = (k + 1) % lines.length) {
    const s = lines[k];
    for (let i = 1; i <= s.length; i++) { typer.textContent = s.slice(0, i); await sleep(38); }
    await sleep(1900);
    for (let i = s.length; i >= 0; i--) { typer.textContent = s.slice(0, i); await sleep(16); }
    await sleep(250);
  }
})();

// ---------- stat swap + count-up
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  if (e.target.id === 'swap') setTimeout(() => e.target.classList.add('on'), 600);
  if (e.target.dataset.count) {
    const end = parseFloat(e.target.dataset.count), t0 = performance.now();
    const small = e.target.querySelector('small')?.outerHTML || '';
    const step = t => { const p = Math.min(1, (t - t0) / 1400); const v = end * (1 - Math.pow(1 - p, 3));
      e.target.innerHTML = v.toFixed(1) + small; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  io.unobserve(e.target);
}), { threshold: 0.5 });
io.observe($('#swap')); $$('[data-count]').forEach(el => io.observe(el));

// ---------- tabs
$$('.tabs button').forEach(b => b.addEventListener('click', () => {
  $$('.tabs button').forEach(x => x.classList.toggle('on', x === b));
  $$('.panel').forEach(p => p.classList.toggle('on', p.id === b.dataset.tab));
  window.dispatchEvent(new CustomEvent('fang:tab', { detail: b.dataset.tab }));
}));

// ---------- BOM table from the real BOM CSV
fetch('assets/data/fang-bom.csv').then(r => r.text()).then(t => {
  const rows = parseCSV(t); const head = rows.shift(); const ix = n => head.indexOf(n);
  const tb = $('#bomTable tbody');
  rows.filter(r => r.length > 5).sort((a, b) => parseFloat(b[ix('ext_usd_qty1')]) - parseFloat(a[ix('ext_usd_qty1')])).forEach(r => {
    const tr = document.createElement('tr');
    const name = r[ix('section')] === 'Device' ? r[ix('value')] : `${r[ix('value')]} <span class="mono" style="color:var(--faint);font-size:11px">${r[ix('references')]}</span>`;
    tr.innerHTML = `<td>${name}</td><td class="n">${r[ix('qty')]}</td><td class="mono" style="font-size:12px">${r[ix('mpn')]}</td>
      <td class="n">$${(+r[ix('ext_usd_qty1')]).toFixed(2)}</td><td class="n">$${(+r[ix('ext_usd_qty1k')]).toFixed(2)}</td><td class="why">${r[ix('why')]}</td>`;
    tb.appendChild(tr);
  });
}).catch(() => {});
function parseCSV(t) {
  const out = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); out.push(row); row = []; cur = ''; } else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); out.push(row); }
  return out;
}

// ---------- sources marquee
const mq = $('#marquee');
$('#marqueeBtn').addEventListener('click', e => { mq.classList.toggle('paused'); e.target.textContent = mq.classList.contains('paused') ? 'Resume' : 'Pause'; });

// ---------- Kilo: a little plane that flies a dashed route down the page
const flight = $('#flight'), route = $('#route'), flown = $('#flown'), kilo = $('#kilo'), say = $('#kilo-say');
let pathLen = 0, samples = [];
function buildRoute() {
  const W = document.documentElement.clientWidth, H = document.documentElement.scrollHeight;
  flight.setAttribute('width', W); flight.setAttribute('height', H); flight.style.height = H + 'px';
  flight.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const narrow = W < 980;
  const pts = [[-60, innerHeight * 0.28]];
  $$('[data-way]').forEach((el, i) => {
    const r = el.getBoundingClientRect(); const top = r.top + scrollY;
    const left = el.dataset.way === 'left';
    const x = narrow ? (left ? W * 0.12 : W * 0.88) : (left ? W * 0.06 + (i % 3) * 18 : W * 0.94 - (i % 2) * 24);
    pts.push([x, top + Math.min(r.height * 0.35, innerHeight * 0.6)]);
  });
  pts.push([W * 0.5, H - 60]);
  // Catmull-Rom -> cubic Bezier, with a gentle loop-de-loop after the hero
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  route.setAttribute('d', d); flown.setAttribute('d', d);
  pathLen = route.getTotalLength();
  samples = [];
  for (let l = 0; l <= pathLen; l += 8) { const p = route.getPointAtLength(l); samples.push([l, p.y]); }
  $('#maskpath').setAttribute('d', d);
  placeKilo();
}
function lengthAtY(y) { // path y increases (almost) monotonically: find the first sample past y
  let lo = 0, hi = samples.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (samples[m][1] < y) lo = m + 1; else hi = m; }
  return samples[lo] ? samples[lo][0] : pathLen;
}
let cur = 0;
function placeKilo() {
  if (!pathLen) return;
  const target = lengthAtY(scrollY + innerHeight * 0.42);
  cur += (target - cur) * 0.12;
  const p = route.getPointAtLength(cur), q = route.getPointAtLength(Math.min(pathLen, cur + 4));
  const ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
  kilo.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${ang}deg)`;
  say.style.left = p.x + 'px'; say.style.top = p.y + 'px';
}
// dashed "flown" effect: draw the flown section with a pattern by layering a mask
(function makeMask() {
  const ns = 'http://www.w3.org/2000/svg';
  const defs = document.createElementNS(ns, 'defs');
  defs.innerHTML = '<mask id="dashmask"><path id="maskpath" fill="none" stroke="white" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/></mask>';
  flight.prepend(defs);
})();
flown.setAttribute('mask', 'url(#dashmask)');
function loop() {
  placeKilo();
  flown.setAttribute('stroke-dasharray', `${cur.toFixed(1)} ${pathLen.toFixed(1)}`);
  requestAnimationFrame(loop);
}
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(buildRoute, 200); });
addEventListener('load', () => { buildRoute(); setTimeout(buildRoute, 1500); });
buildRoute(); requestAnimationFrame(loop);

// Kilo talks
const quips = ["Hi, I'm Kilo!", 'No water, no bugs.', "Don't fly blind.", 'Every flight day!', 'Is that my fuel?', '280 nm. Spicy.'];
let sayT;
function speak(text) { say.textContent = text; say.classList.add('show'); clearTimeout(sayT); sayT = setTimeout(() => say.classList.remove('show'), 2400); }
kilo.addEventListener('click', () => speak(quips[Math.floor(Math.random() * quips.length)]));
const sayIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { speak(e.target.dataset.say); sayIO.unobserve(e.target); } }), { threshold: 0.35 });
$$('[data-say]').forEach(el => sayIO.observe(el));
setTimeout(() => speak("Hi, I'm Kilo!"), 1600);
