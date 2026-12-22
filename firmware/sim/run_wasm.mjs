// Runs the scenarios of test_fang_virtual.c through the WebAssembly build and prints the same lines,
// so the two outputs can be compared:  node run_wasm.mjs > wasm.txt ; ./a.out > pc.txt ; diff pc.txt wasm.txt
import { readFileSync } from 'node:fs';
const wasmPath = process.argv[2] || new URL('../../web/public/fang_virtual.wasm', import.meta.url);
const wasi = new Proxy({}, { get: (_, name) => () => { if (name === 'proc_exit') throw new Error('exit'); return 52; } });   // ENOSYS: no files, no clock
const { instance } = await WebAssembly.instantiate(readFileSync(wasmPath), { wasi_snapshot_preview1: wasi });
const X = instance.exports;
if (X._initialize) X._initialize();
const F = { vbat: 0, z_ohm: 1, temp_c: 2, led_ma: 3, ref_v: 4, i350_a: 5, i380_a: 6, dc350_a: 7, dc380_a: 8, noise_a_rthz: 9, rf_ohm: 10, tau_s: 11, still: 12, seed: 16 };
const OUT = ['result', 'water', 'uv_probe', 'uv_read', 'probe_v', 'probe_peak_v', 'ref_v', 'led_ma', 'gain350', 'gain380', 's350_v', 'se350_v', 's380_v', 'se380_v', 'clipped', 'no_liquid', 'trp', 'fuel', 'trp_noise', 'k_fuel_before', 'k_fuel_after', 'learned', 'uv_seconds', 'n350', 'n380'];
const M = { TRP350: 0.0060295209406533426, TRP380: 0.0005476140341592488, FUEL350: 2829076.701417309, FUEL380: 66874.8887254215, NOISE: 12.873228033403276e-15, RF: 1e8, TAU: 9.5e-5, REF: 0.85, RED: 2e7, DRY: 3e-9 };
const lockFraction = () => { const th = 1 / 1000; return 1 - (2 * M.TAU / th) * Math.tanh(th / (2 * M.TAU)); };
const str = (p, n) => { const u = new Uint8Array(X.memory.buffer, p, n); let e = u.indexOf(0); if (e < 0) e = n; return new TextDecoder().decode(u.subarray(0, e)); };
function bench(z, cells, naph, dry) {
  const b = new Float64Array(X.memory.buffer, X.fv_bench(), 17); b.fill(0);
  b[F.vbat] = 3.9; b[F.z_ohm] = z; b[F.temp_c] = 25; b[F.led_ma] = 100; b[F.ref_v] = M.REF;
  b[F.i350_a] = (cells * M.TRP350 + naph * M.FUEL350) * 1e-15 + dry;
  b[F.i380_a] = (cells * M.TRP380 + naph * M.FUEL380) * 1e-15 + dry * M.FUEL380 / M.FUEL350;
  b[F.noise_a_rthz] = M.NOISE; b[F.rf_ohm] = M.RF; b[F.tau_s] = M.TAU;
  b[F.still] = b[F.still + 1] = b[F.still + 2] = b[F.still + 3] = 1; b[F.seed] = 7;
  return b;
}
const fx = (v, d) => Number.isNaN(v) ? 'nan' : v.toFixed(d);
const ex = v => { const s = v.toExponential(4); return s.replace(/e([+-])(\d)$/, 'e$10$2'); };
function run(name) {
  const p = X.fv_run(); const d = new Float64Array(X.memory.buffer, p, OUT.length + 192); const o = {}; OUT.forEach((k, i) => o[k] = d[i]);
  const why = str(p + (OUT.length + 192) * 8, 96), json = str(p + (OUT.length + 192) * 8 + 96, 256);
  console.log(`${name.padEnd(22)} result=${o.result} water=${o.water} trp=${fx(o.trp, 4)} noise=${fx(o.trp_noise, 4)} s350=${ex(o.s350_v)} s380=${ex(o.s380_v)} g=${o.gain350}/${o.gain380} k=${o.k_fuel_after.toFixed(5)} uv=${o.uv_seconds.toFixed(2)} | ${why}`);
  console.log('  ' + json);
}
X.fv_reset(M.REF / (M.RED * M.TRP350 * 1e-15 * M.RF * lockFraction()));
bench(2.23e9, 0, 0, M.DRY); run('dry clean fuel');
bench(27.2e3, 0, 0.5, 0); run('water, no microbes');
bench(27.2e3, 1e8, 0.5, 0); run('water with growth');
bench(27.2e3, 1e7, 0.5, 0); run('water, rising');
bench(1e12, 0, 0, 0); run('empty cup');
{ const b = bench(27.2e3, 0, 0.5, 0); b[F.still + 2] = 0; run('bumped mid-read'); }
{ const b = bench(27.2e3, 0, 0.5, 0); b[F.dc350_a] = 40e-9; b[F.dc380_a] = 40e-9; run('bright sunlight'); }
{ const b = bench(27.2e3, 0, 0.5, 0); b[F.vbat] = 3.2; run('low battery'); }
bench(2.23e9, 6e7, 0.5, 0); run('film misses the pins');
bench(27.2e3, 0, 0, 0); run('clean water, no fuel');
X.fv_new_fuel(); { const b = bench(2.23e9, 0, 0, M.DRY); b[F.i380_a] *= 1.08; run('new fuel, relearn'); }
