/* Shared bits for the 12h menu concepts: caps, the profile chip, ridges, the menu list. */
const Q = new URLSearchParams(location.search);
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
/** A ridge line across `w`: base height `y`, bumps of `amp`, `n` points; closed down to `bottom`. */
function ridge(w, y, amp, n, bottom, sharp = 0.5) {
  const pts = [];
  let a = rnd() * 6, b = rnd() * 6;
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * w;
    const v = Math.sin(i * 0.55 + a) * 0.5 + Math.sin(i * 0.23 + b) * 0.8 + (rnd() - 0.5) * sharp;
    pts.push([x, y - Math.max(0, v + 0.6) * amp]);
  }
  return `M0 ${bottom} ` + pts.map(([x, yy]) => `L${x.toFixed(1)} ${yy.toFixed(1)}`).join(' ') + ` L${w} ${bottom} Z`;
}
/** A row of pine silhouettes along y with heights around h. */
function pines(w, y, h, n, jitter = 0.4) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = (i + rnd() * 0.8) * (w / n), hh = h * (1 - jitter / 2 + rnd() * jitter), ww = hh * 0.34;
    const tiers = 4;
    for (let t = 0; t < tiers; t++) {
      const top = y - hh + (t * hh) / (tiers + 0.4), bot = top + hh / 2.1, half = ww * (0.45 + t * 0.2);
      d += `M${(x).toFixed(1)} ${top.toFixed(1)} L${(x + half).toFixed(1)} ${bot.toFixed(1)} L${(x - half).toFixed(1)} ${bot.toFixed(1)} Z `;
    }
    d += `M${(x - ww * 0.07).toFixed(1)} ${(y - hh * 0.2).toFixed(1)} h${(ww * 0.14).toFixed(1)} V${y} h${(-ww * 0.14).toFixed(1)} Z `;
  }
  return d;
}
/** A bottle cap: kind 'gold' or 'prism'. */
function cap(kind, size = 34) {
  const id = kind + Math.floor(rnd() * 1e6);
  let teeth = '';
  for (let i = 0; i < 42; i++) {
    const r = i % 2 ? 16.6 : 19, a = (i / 42) * Math.PI * 2;
    teeth += `${(20 + r * Math.cos(a)).toFixed(2)},${(20 + r * Math.sin(a)).toFixed(2)} `;
  }
  const fill = kind === 'gold'
    ? `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1A8"/><stop offset=".45" stop-color="#E7B53A"/><stop offset="1" stop-color="#8E5E12"/></linearGradient>`
    : `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9BD2"/><stop offset=".2" stop-color="#FFE38A"/><stop offset=".4" stop-color="#9BF2C0"/><stop offset=".6" stop-color="#8FD3FF"/><stop offset=".8" stop-color="#C6A2FF"/><stop offset="1" stop-color="#FF9BD2"/></linearGradient>`;
  const face = kind === 'gold' ? '#D9A62C' : '#EEE6FF';
  return `<svg class="cap" width="${size}" height="${size}" viewBox="0 0 40 40"><defs>${fill}</defs>
    <polygon points="${teeth}" fill="url(#${id})" stroke="rgba(60,35,5,.45)" stroke-width=".6"/>
    <circle cx="20" cy="20" r="13.2" fill="url(#${id})" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/>
    <circle cx="20" cy="20" r="10.5" fill="none" stroke="rgba(80,50,10,.28)" stroke-width=".8"/>
    <path d="M20 12.5l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z" fill="${kind === 'gold' ? '#FFF4C2' : '#FFFFFF'}" opacity=".85"/>
    <ellipse cx="14" cy="12" rx="6" ry="2.6" fill="#fff" opacity=".45" transform="rotate(-35 14 12)"/></svg>`;
}
const MENU = [
  ['continue', 'Continue', 'Hike 2 · Boreal Forest · Day 4'],
  ['new', 'New Hike', 'Standard · Endless · Tutorial · Custom · Challenges'],
  ['multi', 'Multiplayer', 'Co-op and Versus, same screen · coming later'],
  ['shop', 'Shop', 'Packs, hikers and cosmetics'],
  ['gallery', 'Gallery', 'Cards, challenges and rangers you’ve met'],
  ['settings', 'Settings', ''],
];
function profile(name = 'Wyatt', img = 'finn') {
  return `<div class="profile"><span class="pav"><img src="img/${img}.webp" alt=""></span><span><b>${name}</b><small>Switch hiker ▾</small></span></div>`;
}
function caps(g = '1,240', p = '12') {
  return `<div class="caps"><span>${cap('gold')}<b>${g}</b></span><span>${cap('prism')}<b>${p}</b></span></div>`;
}
