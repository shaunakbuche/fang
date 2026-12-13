// Tap-a-chip hotspots on the board render, positioned from the real KiCad placement.
const loadPlacement = () => fetch(import.meta.env.BASE_URL + 'models/placement.json').then(r => r.json());

const CHIPS = [
  ['D3', 'UV light', 'The 280 nm UV LED. It flashes 1,000 times a second at exactly 100 mA.'],
  ['D4', '350 nm sensor', 'A large UV photodiode behind the 350 nm filter. It reads the glow.'],
  ['D7', '380 nm sensor', 'The second colour. Jet fuel barely glows here; microbes still do.'],
  ['D5', 'LED watcher', 'Looks straight at the UV LED so ageing and heat cancel out of every reading.'],
  ['U10', 'ESP32-S3', 'The brain, with Bluetooth and Wi-Fi. Its antenna hangs over a copper-free edge.'],
  ['U8', '24-bit converter', 'Turns the tiny sensor voltages into numbers.'],
  ['U9', 'Water sensor chip', 'An AD5933 sends a gentle sine wave through the two water pins.'],
  ['U7', 'Amplifiers', '100 MΩ amplifiers make a few femtoamps of light readable.'],
  ['L1', '9 V boost', 'The UV LED needs about 6.5 V, more than the battery gives. Off unless a test runs.'],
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
    b.style.left = `${50 + (p.x / 35) * R}%`; b.style.top = `${50 + (p.y / 35) * R}%`;
    b.addEventListener('click', () => {
      if (active === b) return close();
      active?.classList.remove('is-active'); active = b; b.classList.add('is-active');
      card.querySelector('h3').textContent = `${i + 1}. ${title}`; card.querySelector('p').textContent = text;
      card.hidden = false; card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
    });
    chips.appendChild(b);
  });
}
