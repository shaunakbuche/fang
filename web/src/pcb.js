// Tap-a-chip hotspots on the board render, positioned from the real KiCad placement.
const loadPlacement = () => fetch(import.meta.env.BASE_URL + 'models/placement.json').then(r => r.json());

const CHIPS = [
  ['D3', 'UV light', 'The UV light. It flashes 1,000 times a second.'],
  ['D4', '350 nm sensor', 'A light sensor behind the first colour filter. It reads the glow.'],
  ['D7', '380 nm sensor', 'The second colour. Jet fuel barely glows here. Microbes still do.'],
  ['D5', 'LED watcher', 'Watches the UV light, so an old or hot light can’t fool the reading.'],
  ['U10', 'ESP32-S3', 'The brain, with Bluetooth and Wi-Fi.'],
  ['U8', '24-bit converter', 'Turns tiny sensor signals into numbers.'],
  ['U9', 'Water sensor chip', 'Sends a tiny current through the two water pins to find water.'],
  ['U7', 'Amplifiers', 'Make a very faint glow strong enough to measure.'],
  ['L1', '9 V boost', 'Gives the UV light more voltage than the battery has. Off unless a test runs.'],
  ['J1', 'USB-C', 'Charging and firmware updates.'],
];
const R = 49.77; // circle radius as a percentage of the render's width

export async function initPcb(root) {
  const chips = root.querySelector('#chips'), card = root.querySelector('#chipCard');
  const pl = await loadPlacement();
  let active = null;
  const close = () => { card.hidden = true; active?.classList.remove('is-active'); active = null; };
  card.querySelector('.close').addEventListener('click', close);
  CHIPS.forEach(([ref, title, text], i) => {
    const p = pl[ref]; if (!p) return;
    const b = document.createElement('button');
    b.className = 'chip'; b.textContent = i + 1; b.setAttribute('aria-label', `${i + 1}: ${title}`);
    b.dataset.fx = (50 + (p.x / 35) * R) / 100; b.dataset.fy = (50 + (p.y / 35) * R) / 100;
    b.addEventListener('click', () => {
      if (active === b) return close();
      active?.classList.remove('is-active'); active = b; b.classList.add('is-active');
      card.querySelector('h3').textContent = `${i + 1}. ${title}`; card.querySelector('p').textContent = text;
      card.hidden = false; card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
    });
    chips.appendChild(b);
  });
  // place chips from the real layout, then nudge apart any that would overlap on a small screen
  const layout = () => {
    const w = chips.clientWidth || root.clientWidth, hgt = chips.clientHeight || w;
    const bs = [...chips.children], MIN = w < 420 ? 30 : 37;
    const P = bs.map(b => ({ x: +b.dataset.fx * w, y: +b.dataset.fy * hgt }));
    for (let it = 0; it < 30; it++) for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const dx = P[j].x - P[i].x, dy = P[j].y - P[i].y, d = Math.hypot(dx, dy) || 0.01;
      if (d >= MIN) continue;
      const k = (MIN - d) / 2 / d;
      P[i].x -= dx * k; P[i].y -= dy * k; P[j].x += dx * k; P[j].y += dy * k;
    }
    bs.forEach((b, i) => { b.style.left = P[i].x.toFixed(1) + 'px'; b.style.top = P[i].y.toFixed(1) + 'px'; });
  };
  layout();
  new ResizeObserver(layout).observe(root);
}
