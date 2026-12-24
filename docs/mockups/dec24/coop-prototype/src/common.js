// Shared bits for the co-op prototypes.
// The game's default player colors, in order (content/playerColors.ts).
const PLAYERS = [
  { name: 'Wyatt', color: '#E2683C' },
  { name: 'Mom', color: '#4A8FD4' },
  { name: 'Player 3', color: '#EBC04A' },
  { name: 'Player 4', color: '#A06CC9' },
];
// The GPS screen's ten LCD greens, G0 (darkest) to G9 (minigames/palette.ts).
// Every minigame is drawn in them; only hikers keep their colors, and red is for mistakes.
const G = ['#111A10', '#1D2918', '#2B3A23', '#3C4E2F', '#52653F', '#6A7E51', '#859A66', '#A0B37D', '#BAC995', '#D3DFAF'];
const RED = '#C8423A';
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
function shuffle(r, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function mix(hex, other, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = p(hex), b = p(other);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
};

// A pixel map (rows of letters) drawn as an SVG, one rect per pixel.
function pixelSvg(rows, pal, size) {
  const h = rows.length, w = rows[0].length;
  let s = `<svg viewBox="0 0 ${w} ${h}" width="${size}" height="${size * h / w}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">`;
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch !== '.' && pal[ch]) s += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[ch]}"/>`;
    });
  });
  return s + '</svg>';
}
// The same pixel map onto a canvas.
function pixelCanvas(ctx, rows, pal, x, y, px) {
  rows.forEach((row, j) => {
    [...row].forEach((ch, i) => {
      if (ch !== '.' && pal[ch]) {
        ctx.fillStyle = pal[ch];
        ctx.fillRect(Math.round(x + i * px), Math.round(y + j * px), Math.ceil(px), Math.ceil(px));
      }
    });
  });
}

// Draw a scene at low resolution (1 px per unit, like the game's 320 x 240
// scenes), then scale it up with crisp pixels.
function lowRes(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  return { cv, c };
}
// Tiny pixel font, 3 x 5, for in-scene numbers and labels.
const PIXFONT = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
  ':': '000010000010000', '+': '000010111010000', '-': '000000111000000', S: '111100111001111', M: '101111111101101',
};
function pixText(c, str, x, y, col, k) {
  k = k || 1;
  c.fillStyle = col;
  [...String(str)].forEach((ch, i) => {
    const g = PIXFONT[ch];
    if (!g) return;
    for (let j = 0; j < 15; j++) if (g[j] === '1') c.fillRect(x + (i * 4 + (j % 3)) * k, y + Math.floor(j / 3) * k, k, k);
  });
}
