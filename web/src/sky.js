// Comic sky: three parallax cloud layers and a sun. Each layer moves as one composited transform.
const CLOUD = (w, ink) => `<svg viewBox="0 0 220 100" style="width:${w}px"><path d="M30 86q-26 0-26-22 0-20 24-22 2-26 32-28 18-12 40 2 14-14 38-2 24 0 30 22 30 2 30 26 0 24-28 24z" fill="#fff" ${ink ? 'stroke="#0E1A40" stroke-width="4" stroke-linejoin="round"' : ''}/>${ink ? '<path d="M58 60q10-10 24-4M128 50q12-8 22 0" fill="none" stroke="#CDEFFF" stroke-width="5" stroke-linecap="round"/>' : ''}</svg>`;
const SUN = `<svg viewBox="-60 -60 120 120"><g stroke="#0E1A40" stroke-width="3.5" stroke-linejoin="round">${Array.from({ length: 12 }, (_, i) =>
  `<path d="M0 -56 L7 -38 L-7 -38 Z" fill="#FFB000" transform="rotate(${i * 30})"/>`).join('')}<circle r="32" fill="#FFD23F"/></g><path d="M-12 4q12 12 24 0" stroke="#0E1A40" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="-11" cy="-8" r="3.5" fill="#0E1A40"/><circle cx="11" cy="-8" r="3.5" fill="#0E1A40"/></svg>`;

export function initSky(el, { count = 12 } = {}) {
  const layers = [
    // far and middle clouds are soft (no ink) so text in front stays easy to read;
    // the big inked comic clouds only live at the screen edges, outside the text columns
    { speed: 0.08, scale: 0.6, opacity: 0.45, n: Math.ceil(count * 0.4), ink: false, edge: false },
    { speed: 0.22, scale: 0.9, opacity: 0.6, n: Math.ceil(count * 0.35), ink: false, edge: false },
    { speed: 0.45, scale: 1.3, opacity: 1, n: Math.ceil(count * 0.3), ink: true, edge: true },
  ].map((L, li) => {
    const div = document.createElement('div'); div.className = 'layer'; div.style.opacity = L.opacity;
    let seed = 7 + li * 31; const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    // pattern repeats every 100vh so the layer can wrap seamlessly
    for (let k = 0; k < L.n; k++) {
      const e = r();
      const x = L.edge ? (k % 2 ? -3 + e * 9 : 94 + e * 9) : e * 100, y = r() * 100, w = (110 + r() * 150) * L.scale, d = 40 + r() * 50;
      for (const off of [0, 100]) {
        const c = document.createElement('span'); c.className = 'cloud';
        c.style.left = `calc(${x}vw - ${w / 2}px)`; c.style.top = `${y + off}vh`;
        c.innerHTML = `<span class="drift" style="--d:${d}s;display:block">${CLOUD(w, L.ink)}</span>`;
        div.appendChild(c);
      }
    }
    el.appendChild(div);
    return { div, speed: L.speed };
  });
  const sun = document.createElement('div'); sun.className = 'sun'; sun.innerHTML = SUN; el.appendChild(sun);
  let last = -1;
  return function update(scroll) {
    if (Math.abs(scroll - last) < 0.5) return;
    last = scroll;
    const vh = innerHeight;
    for (const L of layers) {
      const y = -((scroll * L.speed) % vh);
      L.div.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    }
    sun.style.transform = `translate3d(0, ${(-scroll * 0.05).toFixed(1)}px, 0)`;
  };
}
