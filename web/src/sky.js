// Sky: three parallax layers of soft clouds and a sun glow. Each layer moves as one composited transform.
// Soft cumulus: overlapping puffs with a sunlit top and a cool, shaded base (no ink lines).
let cid = 0;
const CLOUD = (w, near) => {
  const id = 'cg' + (cid++);
  const puffs = [[52, 64, 30], [86, 48, 38], [128, 44, 34], [160, 60, 28], [108, 70, 34], [70, 74, 26], [146, 76, 24], [32, 78, 18], [184, 78, 18]];
  return `<svg viewBox="0 0 220 110" style="width:${w}px;overflow:visible"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#F7FBFF"/><stop offset="1" stop-color="${near ? '#C9DDF2' : '#D9E8F7'}"/></linearGradient></defs>
    <g fill="url(#${id})">${puffs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}<rect x="30" y="70" width="160" height="26" rx="13"/></g>
    <g fill="#FFFFFF" opacity=".75">${puffs.slice(0, 4).map(([x, y, r]) => `<circle cx="${x - r * .22}" cy="${y - r * .3}" r="${r * .55}"/>`).join('')}</g></svg>`;
};
const SUN = `<svg viewBox="-60 -60 120 120"><defs><radialGradient id="sunG"><stop offset="0" stop-color="#FFFDF2"/><stop offset=".22" stop-color="#FFF3C4"/><stop offset=".5" stop-color="#FFE38A" stop-opacity=".45"/><stop offset="1" stop-color="#FFE38A" stop-opacity="0"/></radialGradient></defs><circle r="60" fill="url(#sunG)"/><circle r="17" fill="#FFFBEA"/></svg>`;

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
