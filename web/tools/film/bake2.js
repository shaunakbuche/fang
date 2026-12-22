// node bake2.js <tag> <w> <h> <fov> <px> <py> [frames]  -> /home/claude/bakeframes/<tag>/f0000.jpg (outside), d0000.jpg (displays), states.json
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs');
(async () => {
  const [tag, w, h, fov, px, py, n = '240'] = process.argv.slice(2), N = +n, OUT = `/home/claude/bakeframes/${tag}`;
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.goto(`http://127.0.0.1:8766/bakeout/bake.html?w=${w}&h=${h}&fov=${fov}&px=${px}&py=${py}`);
  await p.waitForFunction('window.bakeReady === true', null, { timeout: 180000 });
  const states = [], t0 = Date.now();
  await p.evaluate(() => { for (let k = 0; k < 20; k++) window.renderFrame(0, 0.5 + k / 24); });      // let the bank filter settle at the start
  for (let i = 0; i < N; i++) {
    const r = await p.evaluate(([pr, t]) => { const st = window.renderFrame(pr, t);
      return { st, c: document.getElementById('c').toDataURL('image/jpeg', 0.94), d: document.getElementById('d').toDataURL('image/jpeg', 0.92) }; }, [i / (N - 1), i / 24 + 1.5]);
    const id = String(i).padStart(4, '0');
    fs.writeFileSync(`${OUT}/f${id}.jpg`, Buffer.from(r.c.split(',')[1], 'base64'));
    fs.writeFileSync(`${OUT}/d${id}.jpg`, Buffer.from(r.d.split(',')[1], 'base64'));
    states.push(r.st);
    if (i % 40 === 0) console.log(tag, 'frame', i, ((Date.now() - t0) / (i + 1) / 1000).toFixed(1), 's/frame');
  }
  fs.writeFileSync(`${OUT}/states.json`, JSON.stringify(states));
  console.log(tag, 'done', N, ((Date.now() - t0) / 60000).toFixed(1), 'min');
  await b.close();
})();
