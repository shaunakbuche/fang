// FANG "Run a test yourself".
// The answer comes from the firmware: firmware/core + firmware/sim/fang_virtual.c compiled to WebAssembly
// (public/fang_virtual.wasm). The sensor signals it works on come from the physics model
// (simulation/fang_sim.py -> public/data/results.json: optics.web_model and impedance).
// Everything shown is simulated. Nothing here was measured on hardware.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// medians from simulation/results.json, used only if the file can't be fetched
const MODEL = {
  trp350: 0.0060295209406533426, trp380: 0.0005476140341592488, fuel350: 2829076.701417309, fuel380: 66874.8887254215,
  ratioSigma: 0.03, noise: 12.873228033403276e-15, rf: 1e8, tau: 9.5e-5, chop: 500,
  zWater: 27234.94, zFuel: 2.2304e9, zThin: 294117.65, wetML: 0.12,
};
// assumptions that only the bench tests can replace (listed on the page under "how this simulation works")
const RED_CELLS = 2e7;      // calibration: 1.0 unit of microbe glow = this many E. coli-like cells per mL
const DRY_FUEL_A = 3e-9;    // glow of neat fuel over the window, 350 nm channel
const REF_V = 0.85, LED_MA = 100, TEMP_C = 21, TEMPCO = -0.015;
// sump geometry in mm (mechanical/fang_cup.py, simulation/fang_sim.py)
const RW = 10.6, RS = 17, DS = 5, WELL = 48, WET_DEPTH = 0.3;

const BF = { vbat: 0, z: 1, temp: 2, led: 3, ref: 4, i350: 5, i380: 6, dc350: 7, dc380: 8, noise: 9, rf: 10, tau: 11, still: 12, seed: 16 };
const OUT = ['result', 'water', 'uvProbe', 'uvRead', 'probeV', 'probePeakV', 'refV', 'ledMa', 'gain350', 'gain380', 's350', 'se350', 's380', 'se380',
  'clipped', 'noLiquid', 'trp', 'fuel', 'trpNoise', 'kBefore', 'kAfter', 'learned', 'uvSeconds', 'n350', 'n380'];
const TRACE = 96;

const ANSWER = ['Green', 'Yellow', 'Red', 'Purple: test again'];
const PHASES = [   // [name, sim seconds at the start, real seconds it plays for, label]
  ['settle', 0, 4.2, 'Water settles'], ['water', 30, 1.0, 'Water check'], ['ref', 30.65, 0.7, 'UV on: reference'],
  ['c350', 31.65, 2.3, 'Reading 350 nm'], ['c380', 40.2, 2.3, 'Reading 380 nm'], ['end', 48.7, 0, 'Answer'],
];

const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gaussOf = r => () => { let s = 0; for (let i = 0; i < 12; i++) s += r(); return s - 6; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const volAt = h => Math.PI * h / 3 * (RW * RW + RW * (RW + (RS - RW) * h / DS) + (RW + (RS - RW) * h / DS) ** 2) / 1000 + WELL * h / 1000;   // mL
const heightFor = v => { let a = 0, b = DS; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (volAt(m) < v) a = m; else b = m; } return (a + b) / 2; };
const floorZ = x => { const a = Math.abs(x); return a >= RS ? DS + (a - RS) * (5 / 26) : a > RW ? (a - RW) / (RS - RW) * DS : 0; };

const sig = (v, d = 3) => Number(v.toPrecision(d)).toString();
const fmtOhm = z => z >= 1e11 ? 'over 100 GΩ' : z >= 1e9 ? sig(z / 1e9, 2) + ' GΩ' : z >= 1e6 ? sig(z / 1e6, 2) + ' MΩ' : sig(z / 1e3, 2) + ' kΩ';
const fmtAmp = a => { const x = Math.abs(a); return x >= 1e-9 ? sig(a * 1e9) + ' nA' : x >= 1e-12 ? sig(a * 1e12) + ' pA' : sig(a * 1e15, 2) + ' fA'; };
const fmtCells = c => c <= 0 ? 'none' : c >= 1e9 ? '1 billion per mL' : c >= 1e6 ? sig(c / 1e6, 2) + ' million per mL' : sig(c / 1e3, 2) + ' thousand per mL';
const cellsOf = i => i <= 0 ? 0 : 10 ** (3 + 6 * (i - 1) / 99);
const clock = s => 'T+0:' + String(Math.floor(s + 0.31)).padStart(2, '0');
// Size a canvas's pixels to its box and return a context that draws in a fixed logical space (lw x lh).
// fs is how much to enlarge type so it stays readable when the canvas is shown small (phones).
function fit(cv, lw, lh) {
  const cssW = cv.clientWidth || lw, dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(cssW * dpr), h = Math.round(cssW * lh / lw * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const c = cv.getContext('2d');
  c.setTransform(w / lw, 0, 0, w / lw, 0, 0);
  return { c, fs: clamp(lw / cssW, 1, 1.55) };
}

const PRESETS = {
  dry: { water: 0, cells: 0, fault: 'none' }, water: { water: 0.5, cells: 0, fault: 'none' }, growth: { water: 0.8, cells: 84, fault: 'none' },
  film: { water: 0.06, cells: 92, fault: 'none' }, bump: { water: 0.5, cells: 0, fault: 'bump' }, empty: { water: 0, cells: 0, fault: 'empty' },
};

export class SimLab {
  constructor(root, { reduced = false } = {}) {
    this.root = root; this.reduced = reduced; this.m = { ...MODEL }; this.runs = 0; this.playing = false;
    this.view = $('#simView', root); this.scope = $('#simScope', root);
    this.el = {};
    for (const id of ['simT', 'simPhase', 'simTrack', 'simForm', 'simWater', 'simWaterOut', 'simCells', 'simCellsOut', 'simFuel', 'simFault', 'simRun', 'simSkip',
      'simLight', 'simAnswer', 'simWhy', 'simZ', 'simZBar', 'simZSay', 'simTrp', 'simTrpBar', 'simTrpSay', 'simScopeSay', 'simLog', 'simJson']) this.el[id] = $('#' + id, root);
    this.font = getComputedStyle(document.body).fontFamily;
    this.scene = this.sceneFor(this.inputs(), 1);
    this.bind();
    this.drawView(); this.drawScope(null, 0);
    addEventListener('resize', () => { if (!this.playing) { this.drawView(); this.drawScope(this.out || null, this.out ? this.stopAt : 0); } });
    this.ready = this.load().catch(() => { this.el.simWhy.textContent = 'The test code could not be loaded. Reload the page to try again.'; this.el.simRun.disabled = true; });
  }

  async load() {
    const [wasm, model] = await Promise.all([
      fetch('./fang_virtual.wasm').then(r => r.arrayBuffer()),
      fetch('./data/results.json').then(r => r.json()).catch(() => null),
    ]);
    if (model && model.optics && model.optics.web_model) {
      const w = model.optics.web_model, z = model.impedance;
      Object.assign(this.m, { trp350: w.trp_350_fA_per_cell_mL, trp380: w.trp_380_fA_per_cell_mL, fuel350: w.fuel_350_fA_per_mgL, fuel380: w.fuel_380_fA_per_mgL,
        ratioSigma: w.fuel_ratio_sigma, noise: w.tia_johnson_fA_per_rtHz * 1e-15, rf: w.Rf_ohm, tau: w.tau_s, chop: w.chop_hz,
        zWater: z.z_1kHz_fresh_water_ohm, zFuel: z.z_1kHz_jetA_ohm, zThin: z.z_1kHz_fresh_water_thin_layer_ohm, wetML: z.electrodes_wet_at_mL });
    }
    const stub = new Proxy({}, { get: () => () => 52 });     // the build asks the system for nothing; this is a safety net
    const { instance } = await WebAssembly.instantiate(wasm, { wasi_snapshot_preview1: stub });
    this.x = instance.exports;
    if (this.x._initialize) this.x._initialize();
    const th = 1 / (2 * this.m.chop);
    this.lockFrac = 1 - (2 * this.m.tau / th) * Math.tanh(th / (2 * this.m.tau));
    this.x.fv_reset(REF_V / (RED_CELLS * this.m.trp350 * 1e-15 * this.m.rf * this.lockFrac));
  }

  bind() {
    const e = this.el;
    const sync = () => {
      e.simWaterOut.textContent = (+e.simWater.value).toFixed(2) + ' mL';
      e.simCellsOut.textContent = fmtCells(cellsOf(+e.simCells.value));
      if (!this.playing) { this.scene = this.sceneFor(this.inputs(), 1); this.drawView(); }
    };
    const unpreset = () => $$('[data-preset]', this.root).forEach(b => b.setAttribute('aria-pressed', 'false'));
    for (const c of [e.simWater, e.simCells, e.simFuel, e.simFault]) c.addEventListener('input', () => { unpreset(); sync(); });
    $$('[data-preset]', this.root).forEach(b => b.addEventListener('click', () => {
      const p = PRESETS[b.dataset.preset];
      e.simWater.value = p.water; e.simCells.value = p.cells; e.simFault.value = p.fault;
      unpreset(); b.setAttribute('aria-pressed', 'true'); sync();
      this.run();
    }));
    e.simForm.addEventListener('submit', ev => { ev.preventDefault(); this.run(); });
    e.simSkip.addEventListener('click', () => { if (this.playing) this.finish(); });
    sync();
  }

  inputs() {
    const e = this.el;
    return { water: +e.simWater.value, cells: cellsOf(+e.simCells.value), naph: +e.simFuel.value, fault: e.simFault.value };
  }

  // ---------------------------------------------------------------- physics: sample -> what the board would see
  bench(inp, rand) {
    const m = this.m, g = gaussOf(rand);
    const empty = inp.fault === 'empty';
    const wet = !empty && inp.water >= m.wetML;
    const cover = empty ? 0 : clamp(inp.water / m.wetML, 0, 1);          // share of the window under water
    const h = wet ? heightFor(inp.water) : 0;
    const hFull = WET_DEPTH * m.zThin / m.zWater;                        // layer depth at which the feet are fully immersed
    const z = (empty ? 1e12 : wet ? m.zWater * Math.max(1, hFull / h) : m.zFuel) * (1 + 0.03 * g());
    const warm = 1 + TEMPCO * (TEMP_C - 25);                             // tryptophan glows a little more when cold
    const ratio = 1 + m.ratioSigma * g();                                // the fuel's colour ratio moves from drain to drain
    const dry = DRY_FUEL_A * (inp.naph <= 0.1 ? 0.7 : inp.naph >= 2 ? 1.4 : 1) * 1e15;   // fA
    const w350 = inp.cells * m.trp350 * warm + inp.naph * m.fuel350, w380 = inp.cells * m.trp380 * warm + inp.naph * m.fuel380 * ratio;
    const d350 = dry, d380 = dry * m.fuel380 / m.fuel350 * ratio;
    const i350 = empty ? 0 : (cover * w350 + (1 - cover) * d350) * 1e-15, i380 = empty ? 0 : (cover * w380 + (1 - cover) * d380) * 1e-15;
    const sun = inp.fault === 'sun' ? 40e-9 : 0;
    return { vbat: inp.fault === 'battery' ? 3.2 : 3.9, z, temp: TEMP_C, led: LED_MA * (1 + 0.01 * g()), ref: REF_V * (1 + 0.005 * g()),
      i350, i380, dc350: sun, dc380: sun, still: [1, 1, inp.fault === 'bump' ? 0 : 1, 1], wet, cover, h, empty };
  }

  compute(inp) {
    const x = this.x, m = this.m, seed = 1000 + this.runs;
    const b = this.bench(inp, mulberry(seed));
    const f = new Float64Array(x.memory.buffer, x.fv_bench(), 17);
    f.fill(0);
    f[BF.vbat] = b.vbat; f[BF.z] = b.z; f[BF.temp] = b.temp; f[BF.led] = b.led; f[BF.ref] = b.ref; f[BF.i350] = b.i350; f[BF.i380] = b.i380;
    f[BF.dc350] = b.dc350; f[BF.dc380] = b.dc380; f[BF.noise] = m.noise; f[BF.rf] = m.rf; f[BF.tau] = m.tau; f[BF.seed] = seed;
    b.still.forEach((s, i) => { f[BF.still + i] = s; });
    const p = x.fv_run(), n = OUT.length;
    const d = new Float64Array(x.memory.buffer, p, n + 2 * TRACE), o = {};
    OUT.forEach((k, i) => { o[k] = d[i]; });
    o.t350 = Array.from(d.subarray(n, n + o.n350)); o.t380 = Array.from(d.subarray(n + TRACE, n + TRACE + o.n380));
    const text = (off, len) => { const u = new Uint8Array(x.memory.buffer, p + off, len); const e = u.indexOf(0); return new TextDecoder().decode(u.subarray(0, e < 0 ? len : e)); };
    o.why = text((n + 2 * TRACE) * 8, 96); o.json = text((n + 2 * TRACE) * 8 + 96, 256);
    o.bench = b; o.inp = inp;
    return o;
  }

  // ---------------------------------------------------------------- one run: compute at once, then play it back
  async run() {
    await this.ready;
    if (!this.x) return;
    if (this.playing) this.finish();
    const inp = this.inputs();
    this.runs++;
    const o = this.out = this.compute(inp), e = this.el;
    // where this test stops: a flat battery never starts, an empty cup stops after the 0.05 s look
    this.stopAt = o.bench.vbat < 3.3 ? 0.4 : !o.uvRead ? 30.95 : 48.7;
    this.scene = this.sceneFor(inp, 0);
    this.simT = 0; this.shown = {};
    e.simLog.replaceChildren(); e.simJson.textContent = 'Running...';
    e.simLight.dataset.r = 'run'; e.simAnswer.textContent = 'Testing'; e.simWhy.textContent = 'Hold the cup still.';
    e.simZ.textContent = '–'; e.simTrp.textContent = '–'; e.simZBar.style.setProperty('--on', 0); e.simTrpBar.style.setProperty('--on', 0);
    e.simRun.disabled = true; e.simSkip.hidden = false;
    this.playing = true; this.real = 0; this.last = performance.now();
    if (this.reduced) { this.finish(); return; }
    const tick = now => {
      if (!this.playing) return;
      const dt = Math.min(0.25, (now - this.last) / 1000); this.last = now;
      this.real += dt;
      const before = this.simT;
      this.simT = Math.min(this.stopAt, this.simAt(this.real));
      this.step(this.simT - before);
      this.show();
      if (this.simT >= this.stopAt) this.finish(); else this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  simAt(real) {      // piecewise: each phase plays for its own real time
    let t = real;
    for (let i = 0; i < PHASES.length - 1; i++) {
      const [, s0, dur] = PHASES[i], s1 = PHASES[i + 1][1];
      if (t <= dur) return s0 + (s1 - s0) * t / dur;
      t -= dur;
    }
    return 48.7;
  }
  phaseAt(s) { let p = PHASES[0]; for (const q of PHASES) if (s >= q[1]) p = q; return p; }

  finish() {
    cancelAnimationFrame(this.raf);
    this.playing = false;
    this.step(Math.max(0, 30 - this.simT));   // let the rest of the water arrive
    this.simT = this.stopAt;
    this.show(true);
    const o = this.out, e = this.el, r = o.result;
    e.simLight.dataset.r = String(r); e.simAnswer.textContent = ANSWER[r];
    e.simWhy.textContent = o.why.charAt(0).toUpperCase() + o.why.slice(1) + '.';
    e.simJson.textContent = o.json;
    e.simRun.disabled = false; e.simRun.textContent = 'Run it again'; e.simSkip.hidden = true;
    e.simPhase.textContent = 'Answer';
  }

  // readouts that appear as the test reaches them
  show(all = false) {
    const o = this.out, e = this.el, t = this.simT, b = o.bench, ph = this.phaseAt(t);
    e.simT.textContent = clock(t); e.simPhase.textContent = t >= this.stopAt ? 'Answer' : ph[3];
    $$('li', e.simTrack).forEach(li => {
      const i = PHASES.findIndex(p => p[0] === li.dataset.p), s0 = PHASES[i][1], s1 = PHASES[i + 1][1];
      li.style.setProperty('--f', clamp((Math.min(t, this.stopAt) - s0) / (s1 - s0), 0, 1).toFixed(3));
    });
    const once = (key, at, fn) => { if ((all || t >= at) && !this.shown[key] && at <= this.stopAt + 1e-6) { this.shown[key] = true; fn(); } };
    const log = (at, text) => { const li = document.createElement('li'); li.innerHTML = `<b>${clock(at)}</b><span></span>`; li.lastChild.textContent = text; e.simLog.append(li); };
    once('bat', 0.3, () => { if (b.vbat < 3.3) log(0, `Battery at ${b.vbat.toFixed(1)} V. Too low to run the UV light, so the test never starts.`); });
    once('settle', 29.9, () => log(0, b.empty ? 'Nothing in the cup to settle.' : b.wet ? `${o.inp.water.toFixed(2)} mL of water sinks through the fuel and covers the window and the pins.`
      : o.inp.water > 0 ? `${o.inp.water.toFixed(2)} mL of water sinks to the window. It is too little to reach the pins.` : 'No water in this sample. Only fuel sits on the window.'));
    once('z', 30.5, () => {
      const wet = o.water === 1;
      e.simZ.innerHTML = `${fmtOhm(b.z)}<small>${wet ? 'water found' : 'no water'}</small>`;
      e.simZBar.style.setProperty('--x', clamp((Math.log10(b.z) - 3) / 7 * 100, 0, 100) + '%'); e.simZBar.style.setProperty('--on', 1);
      e.simZSay.textContent = wet ? 'Under the 3 MΩ line, so current is crossing between the pins: there is free water.' : 'Far over the 3 MΩ line. Nothing between the pins carries current, so they read dry.';
      log(30, `Water check: ${fmtOhm(b.z)} between the pins. ${wet ? 'Water found.' : 'No water.'}`);
    });
    once('probe', 30.9, () => log(30.6, !o.uvProbe ? 'The cup was not still, so the UV light stayed off.' : o.noLiquid ? 'A 0.05 s flash of UV finds no glow over the window. The cup is empty, so the UV stays off.'
      : `A 0.05 s flash of UV finds glow over the window. Sensor gain set to ×${o.gain350 || 1}.`));
    once('c350', 40.15, () => log(31.65, `350 nm read for 8.5 s: ${fmtAmp(o.s350 / this.m.rf / this.lockFrac)}${o.clipped ? ' (sensor overloaded)' : ''}.`));
    once('c380', 48.65, () => log(40.2, `380 nm read for 8.5 s: ${fmtAmp(o.s380 / this.m.rf / this.lockFrac)} in the same units.`));
    once('end', this.stopAt, () => {
      if (o.uvRead && !o.clipped && Number.isFinite(o.trp)) {
        const u = clamp(o.trp, 0, 2);
        e.simTrp.innerHTML = `${o.trp.toFixed(o.trp >= 10 ? 1 : 2)}<small>± ${sig(o.trpNoise, 1)}</small>`;
        e.simTrpBar.style.setProperty('--x', (u / 2 * 100) + '%'); e.simTrpBar.style.setProperty('--on', 1);
        e.simTrpSay.textContent = `The fuel's own glow came to ${sig(o.fuel, 3)} on the same scale. ` + (o.trp >= 1 ? 'What is left is over the red line.' : o.trp >= 0.35 ? 'What is left is over the watch line.' : 'What is left after subtracting it is under the watch line.')
          + (o.water === 0 ? ' The pins read dry, so this only counts if it passes the red line.' : '');
      } else { e.simTrp.textContent = '–'; e.simTrpSay.textContent = o.clipped ? 'No reading the cup will trust: the sensors were overloaded.' : 'No reading: the UV read did not run.'; }
      log(this.stopAt, `${ANSWER[o.result]}. UV was on for ${o.uvSeconds.toFixed(2)} s in all.` + (o.learned ? ` The cup updated what it knows about this fuel's glow (ratio ${o.kAfter.toFixed(3)}).` : ''));
    });
    this.drawView();
    this.drawScope(o, t);
  }

  // ---------------------------------------------------------------- the cutaway: droplets, layer, light
  sceneFor(inp, settled) {
    const rand = mulberry(77 + this.runs * 13), g = gaussOf(rand);
    const empty = inp.fault === 'empty', v = empty ? 0 : inp.water;
    const s = { empty, v, wet: v >= this.m.wetML, arrived: settled ? v : 0, drops: [], bugs: [], cells: inp.cells, naph: inp.naph, shake: 0 };
    if (v > 0 && !settled) {
      const n = clamp(Math.round(30 + 70 * v), 14, 220);
      let sum = 0;
      for (let i = 0; i < n; i++) {
        const r = clamp(0.3 * Math.exp(0.45 * g()), 0.1, 0.9);
        const vt = clamp(290 * r * r, 4, 60);                       // Stokes fall speed in mm/s for a water drop in jet fuel
        const x = (rand() * 2 - 1) * 38, z = floorZ(x) + 2 + rand() * Math.min(120, vt * 24);
        s.drops.push({ x, z, r, vt, vol: r * r * r, on: false, done: false }); sum += r * r * r;
      }
      s.drops.forEach(d => { d.vol *= v / sum; });
    }
    const nb = inp.cells > 0 ? Math.round(10 + 20 * (Math.log10(inp.cells) - 3)) : 0;
    for (let i = 0; i < nb; i++) s.bugs.push({ u: rand() * 2 - 1, w: rand(), p: rand() * 6.28 });
    return s;
  }

  step(dt) {
    const s = this.scene; if (!s || dt <= 0) return;
    const h = s.wet ? heightFor(Math.max(s.arrived, 1e-4)) : 0;
    for (const d of s.drops) {
      if (d.done) continue;
      const f = floorZ(d.x) + d.r;
      if (!d.on) { d.z -= d.vt * dt; if (d.z <= f) { d.z = f; d.on = true; } }
      if (d.on) {
        const steep = Math.abs(d.x) < RS;
        d.x -= Math.sign(d.x) * (steep ? Math.max(6, d.vt * 0.8) : Math.max(2.5, d.vt * 0.3)) * dt;
        d.z = floorZ(d.x) + d.r;
      }
      if (d.z <= Math.max(h, 0.2) + d.r * 0.6 && Math.abs(d.x) < RS || (d.on && Math.abs(d.x) < 1)) { d.done = true; s.arrived = Math.min(s.v, s.arrived + d.vol); }
    }
    if (this.simT + dt >= 29.9) { s.drops.forEach(d => { d.done = true; }); s.arrived = s.v; }
  }

  drawView() {
    const W = 560, H = 430, { c, fs } = fit(this.view, W, H), s = this.scene, o = this.playing || this.out ? this.out : null;
    const t = this.playing ? this.simT : (o ? this.stopAt : -1);
    const S = 10.4, cx = W / 2, by = 262;                         // px per mm; z = 0 is the top of the window
    const X = x => cx + x * S, Z = z => by - z * S;
    const ink = '#0E1A40', F = px => `700 ${Math.round(px * fs)}px ${this.font}`;
    const uvOn = this.playing && o && o.uvProbe && t >= 30.6 && t < this.stopAt && !(o.noLiquid && t > 30.9) ? 1 : 0;
    const reading = !uvOn ? '' : t < 31.65 ? 'ref' : t < 40.2 ? '350' : '380';
    const zPulse = this.playing && t >= 30 && t < 30.6 ? (t - 30) / 0.6 : 0;
    const bump = this.playing && o && o.inp.fault === 'bump' && t > 39.6 && t < 40.6 ? Math.sin((t - 39.6) * 40) * 4 * (1 - Math.abs(t - 40.1) * 2) : 0;
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#EAF6FF'; c.fillRect(0, 0, W, H);
    c.save(); c.translate(bump, 0);
    c.lineJoin = 'round'; c.lineCap = 'round';
    const path = pts => { c.beginPath(); pts.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.closePath(); };

    // sensor bay under the floor: circuit board, UV LED, three photodiodes
    c.fillStyle = '#FFF9E3'; c.fillRect(0, Z(-1.5), W, H);
    c.fillStyle = '#1F9D6B'; c.strokeStyle = ink; c.lineWidth = 2.5;
    c.beginPath(); c.rect(X(-24), Z(-10.4), 48 * S, 1.6 * S); c.fill(); c.stroke();
    const can = (x, z, w, h, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(X(x - w / 2), Z(z + h), w * S, h * S, 4); c.fill(); c.stroke(); };
    c.lineWidth = 2;
    can(-6.3, -8.8, 4.4, 3.6, '#C9CFDA'); can(-6.3, -5.2, 5, 1, '#7FD3FF');               // 350 nm photodiode and its filter
    can(6.3, -8.8, 3.2, 3.6, '#C9CFDA'); can(6.3, -5.2, 4, 1, '#B79CFF');                 // 380 nm
    can(0, -8.8, 2.6, 2.2, '#7B5CFF'); can(2.7, -8.8, 1.5, 1.4, '#C9CFDA');               // UV LED, reference photodiode
    if (reading) {   // ring around whichever sensor is being read
      const px = reading === '350' ? -6.3 : reading === '380' ? 6.3 : 2.7;
      c.strokeStyle = '#FFD23F'; c.lineWidth = 5; c.beginPath(); c.arc(X(px), Z(reading === 'ref' ? -8.1 : -6.5), reading === 'ref' ? 14 : 34, 0, 7); c.stroke(); c.strokeStyle = ink;
    }

    // the cup's floor in section (polycarbonate), with the opening under the window
    c.fillStyle = '#CFE2F3'; c.strokeStyle = ink; c.lineWidth = 2.5;
    path([[-28, 7.3], [-RS, DS], [-RW, 0], [-10.1, 0], [-10.1, -1.5], [-8.8, -1.5], [-8.8, -4], [-28, -4]]); c.fill(); c.stroke();
    path([[28, 7.3], [RS, DS], [15.2, 3.6], [15.2, 0], [10.1, 0], [10.1, -1.5], [8.8, -1.5], [8.8, -4], [28, -4]]); c.fill(); c.stroke();

    // liquid: everything above the floor
    const cavity = () => path([[-28, 40], [-28, 7.3], [-RS, DS], [-RW, 0], [15.2, 0], [15.2, 3.6], [RS, DS], [28, 7.3], [28, 40]]);
    c.save(); cavity(); c.clip();
    if (!s.empty) { c.fillStyle = 'rgba(246, 208, 110, .5)'; c.fillRect(0, 0, W, H); }
    const h = s.wet && s.arrived > 0 ? heightFor(s.arrived) : 0;
    const bead = !s.wet && s.arrived > 0 ? Math.sqrt(s.arrived / this.m.wetML) : 0;        // a lens of water on the glass
    if (uvOn) {      // UV through the window, and the glow it raises in the liquid
      const gl = c.createRadialGradient(X(0), Z(1.2), 3, X(0), Z(1.2), 13 * S);
      const a = s.empty ? 0.05 : 0.2 + 0.2 * clamp(s.naph / 2, 0, 1) + (s.bugs.length ? 0.15 : 0);
      gl.addColorStop(0, `rgba(123, 92, 255, ${a + 0.25})`); gl.addColorStop(0.5, `rgba(127, 150, 255, ${a})`); gl.addColorStop(1, 'rgba(127, 211, 255, 0)');
      c.fillStyle = gl; c.fillRect(0, 0, W, H);
    }
    if (h > 0) {
      c.fillStyle = uvOn ? 'rgba(150, 190, 255, .9)' : 'rgba(127, 211, 255, .92)';
      c.fillRect(0, Z(h), W, h * S + 2);
      c.strokeStyle = 'rgba(255, 255, 255, .9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(-RS - 1), Z(h)); c.lineTo(X(RS + 1), Z(h)); c.stroke();
    } else if (bead > 0) {
      c.fillStyle = 'rgba(127, 211, 255, .92)'; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(X(0), Z(0), 9.4 * bead * S, (0.5 + 0.7 * bead) * S, 0, Math.PI, 0); c.fill(); c.stroke();
    }
    for (const d of s.drops) {
      if (d.done || d.z > 26) continue;
      const r = Math.max(1.6, d.r * S);
      c.fillStyle = 'rgba(127, 211, 255, .92)'; c.strokeStyle = 'rgba(14, 26, 64, .6)'; c.lineWidth = 1;
      c.beginPath(); c.arc(X(d.x), Z(d.z), r, 0, 7); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(X(d.x) - r * 0.3, Z(d.z) - r * 0.3, Math.max(0.6, r * 0.25), 0, 7); c.fill();
    }
    const top = h > 0 ? h : bead > 0 ? 0.45 + 0.6 * bead : 0;
    if (top > 0) for (const b of s.bugs) {    // microbes drift in the water and glow under UV
      const z = 0.14 + b.w * (top - 0.24), half = h > 0 ? RW + (RS - RW) * z / DS - 0.4 : 9 * bead * Math.sqrt(Math.max(0, 1 - (z / top) ** 2));
      const x = b.u * half + Math.sin(performance.now() / 700 + b.p) * 0.12;
      if (uvOn) { c.fillStyle = 'rgba(190, 160, 255, .55)'; c.beginPath(); c.arc(X(x), Z(z), 5.5, 0, 7); c.fill(); }
      c.fillStyle = uvOn ? '#FFFFFF' : '#1E8E5A'; c.beginPath(); c.arc(X(x), Z(z), 1.9, 0, 7); c.fill();
    }
    c.restore();

    // quartz window, UV beam below it, steel pins
    if (uvOn) { c.fillStyle = 'rgba(123, 92, 255, .38)'; path([[-1, -6.6], [1, -6.6], [7.6, 0], [-7.6, 0]]); c.fill(); }
    c.fillStyle = '#F4FCFF'; c.strokeStyle = ink; c.lineWidth = 2.5; c.beginPath(); c.rect(X(-10), Z(0), 20 * S, 1.5 * S); c.fill(); c.stroke();
    c.strokeStyle = ink; c.lineWidth = 1.5 * S; c.beginPath(); c.moveTo(X(13.6), Z(-8.8)); c.lineTo(X(13.6), Z(0.8)); c.lineTo(X(8.9), Z(0.8)); c.stroke();
    c.strokeStyle = '#DCE2EC'; c.lineWidth = 1.5 * S - 4.5; c.stroke();
    if (zPulse > 0) { c.strokeStyle = `rgba(14, 26, 64, ${1 - zPulse})`; c.lineWidth = 3; c.beginPath(); c.arc(X(10.6), Z(0.8), 9 + 34 * zPulse, 0, 7); c.stroke(); }
    c.restore();

    // labels
    c.fillStyle = ink; c.font = F(13); c.textAlign = 'center';
    const yl = Z(-10.4) + 1.6 * S + 16 * fs;
    const sh = fs > 1.15;   // phones: shorter names so they don't run into each other
    c.fillText(sh ? '350 nm' : '350 nm sensor', X(sh ? -7.5 : -10), yl); c.fillText(sh ? 'UV' : 'UV light', X(0.6), yl); c.fillText(sh ? '380 nm' : '380 nm sensor', X(sh ? 8 : 10.4), yl);
    const tag = (text, x, z, tx, ty, align) => { c.textAlign = align; c.strokeStyle = ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(x), Z(z)); c.lineTo(tx + (align === 'left' ? 4 : -4), ty + 4); c.stroke();
      const w = c.measureText(text).width; c.fillStyle = 'rgba(255, 252, 242, .92)'; c.fillRect(align === 'left' ? tx - 3 : tx - w - 3, ty - 13 * fs, w + 6, 17 * fs); c.fillStyle = ink; c.fillText(text, tx, ty); };
    c.font = F(13);
    c.textAlign = 'center'; c.fillText(s.empty ? 'Empty cup' : 'Jet fuel', X(0), Z(12.5));
    if (h > 0 || bead > 0) tag('Water', h > 0 ? -9.5 : -2, Math.max(0.35, top * 0.5), 10, Z(4.2), 'left');
    tag('Quartz window', -6, -0.75, 10, Z(-3.2), 'left'); tag('Steel pins', 13.6, -4.6, W - 10, Z(-6.6), 'right');
    if (s.bugs.length && top > 0) { c.textAlign = 'right'; c.font = F(12); c.fillStyle = ink; c.fillText('Green dots: microbes, drawn far too big', W - 10, 20 * fs); }
  }

  // ---------------------------------------------------------------- the colour readings settling
  drawScope(o, t) {
    const W = 520, H = 200, { c, fs } = fit(this.scope, W, H), ink = '#0E1A40';
    c.clearRect(0, 0, W, H);
    const rows = [['350 nm', 31.65, '#1E78C8'], ['380 nm', 40.2, '#7B5CFF']], x0 = 118 * fs, x1 = W - 8;
    rows.forEach(([name, t0, col], k) => {
      const y0 = 4 + k * (H / 2 - 6), hh = H / 2 - 20;
      c.strokeStyle = 'rgba(14, 26, 64, .3)'; c.lineWidth = 1; c.strokeRect(x0, y0, x1 - x0, hh);
      c.fillStyle = ink; c.textAlign = 'left'; c.font = `700 ${Math.round(15 * fs)}px ${this.font}`; c.fillText(name, 2, y0 + 16 * fs);
      c.font = `500 ${Math.round(13 * fs)}px ${this.font}`;
      if (!o || !o.uvRead) { c.fillText(o ? 'not read' : 'waiting', 2, y0 + 34 * fs); return; }
      const tr = k ? o.t380 : o.t350, fin = k ? o.s380 : o.s350, se = Math.max(k ? o.se380 : o.se350, Math.abs(fin) * 1e-6, 1e-12);
      const frac = clamp((t - t0) / 8.5, 0, 1), n = Math.floor(tr.length * frac);
      const toA = v => v / this.m.rf / this.lockFrac;
      c.fillText(frac >= 1 ? fmtAmp(toA(fin)) : frac > 0 ? 'reading...' : 'waiting', 2, y0 + 34 * fs);
      if (frac >= 1) c.fillText('± ' + fmtAmp(toA(se)), 2, y0 + 51 * fs);
      const span = 9 * se, Y = v => y0 + hh / 2 - clamp((v - fin) / span, -1, 1) * (hh / 2 - 3);
      c.strokeStyle = 'rgba(14, 26, 64, .4)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(x0, Y(fin)); c.lineTo(x1, Y(fin)); c.stroke(); c.setLineDash([]);
      c.strokeStyle = col; c.lineWidth = 2.5; c.lineJoin = 'round'; c.beginPath();
      for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 1) / tr.length; if (i) c.lineTo(x, Y(tr[i])); else c.moveTo(x, Y(tr[i])); }
      c.stroke();
    });
    c.fillStyle = ink; c.font = `500 ${Math.round(12 * fs)}px ${this.font}`; c.textAlign = 'left'; c.fillText('0 s', x0, H - 3); c.textAlign = 'right'; c.fillText('8.5 s', x1, H - 3);
    if (o && this.el.simScopeSay) this.el.simScopeSay.textContent = !o.uvRead ? 'The UV read did not run, so there is nothing to chart.'
      : o.clipped ? 'The sensors hit the top of their range. The cup refuses to trust a reading like that.'
        : 'Each line is the running average of one read. It starts noisy and settles as more flashes are counted. The box is nine times the final noise, up and down.';
  }
}
