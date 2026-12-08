// The crafting table skins' surfaces (55-medium-fixes-caps-and-the-shop.md,
// section 19): public/assets/ui/bench-{stump,rangerSteel,futuristic}.svg, each
// 1140 x 200 like ui/workbench.svg. From the mock's drawings
// (docs/mockups/dec7c/tools/zzMock.tsx, `Bench`), laid out for the craft tab's
// bench: slots along the top left, the arrow and the result well in the middle
// right, the buttons on the right. Each skin's one prop (the hatchet, the
// first-aid box, the readout) sits in the free band under the slots. They
// stretch to fill (preserveAspectRatio none): the station's Workbench lays one
// under its recipe row, a longer, thinner strip.
//
//   node tools/art/dec7c/bench_skins.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../../public/assets/ui');
const W = 1140;
const H = 200;
const INK = '#2b2520';

/** A small seeded generator, so the art is the same every run. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => Number(n.toFixed(1));
const svg = (body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">` +
  (defs ? `<defs>${defs}</defs>` : '') +
  body +
  '</svg>\n';

// ── A 5 x 7 pixel font, for Ranger Steel's band ─────────────────────────────

const GLYPHS = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  '·': ['.....', '.....', '.....', '..#..', '.....', '.....', '.....'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};

/** Text as one path of pixel squares, centered on x, its top at y. */
function pixelText(text, cx, y, px, fill) {
  const adv = 6 * px;
  const width = text.length * adv - px;
  const x0 = cx - width / 2;
  let d = '';
  [...text].forEach((ch, i) => {
    const g = GLYPHS[ch];
    if (!g) throw new Error(`No glyph for ${ch}`);
    g.forEach((row, gy) =>
      [...row].forEach((c, gx) => {
        if (c === '#') d += `M${f(x0 + i * adv + gx * px)} ${f(y + gy * px)}h${px}v${px}h${-px}z`;
      }),
    );
  });
  return `<path d="${d}" fill="${fill}"/>`;
}

// ── Campsite Stump: a long sawn log ─────────────────────────────────────────

function stump() {
  const r = rng(19);
  const defs =
    '<linearGradient id="bark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a4f2c"/><stop offset=".5" stop-color="#5a3a20"/><stop offset="1" stop-color="#3d2614"/></linearGradient>' +
    '<radialGradient id="cut" cx="50%" cy="50%" r="62%"><stop offset="0" stop-color="#f0d29e"/><stop offset=".6" stop-color="#e0b67c"/><stop offset="1" stop-color="#c99459"/></radialGradient>' +
    '<radialGradient id="pith" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#7a4f2a"/><stop offset="1" stop-color="#a8743f" stop-opacity="0"/></radialGradient>';
  let b = '';
  // The bark, with its furrows.
  b += `<rect x="2" y="2" width="1136" height="196" rx="46" fill="url(#bark)" stroke="${INK}" stroke-width="4"/>`;
  let furrows = '';
  for (let x = 30; x < W - 30; x += 9 + r() * 10) {
    const top = 5 + r() * 3;
    furrows += `M${f(x)} ${f(top)}l${f(r() * 4 - 2)} ${f(7 + r() * 5)}`;
    const bot = 195 - r() * 3;
    furrows += `M${f(x + 4)} ${f(bot)}l${f(r() * 4 - 2)} ${f(-7 - r() * 5)}`;
  }
  for (let y = 40; y < 160; y += 9 + r() * 8) {
    furrows += `M${f(5 + r() * 3)} ${f(y)}l${f(7 + r() * 4)} ${f(r() * 4 - 2)}`;
    furrows += `M${f(1135 - r() * 3)} ${f(y + 3)}l${f(-7 - r() * 4)} ${f(r() * 4 - 2)}`;
  }
  b += `<path d="${furrows}" stroke="#2a180b" stroke-width="2" stroke-linecap="round" opacity=".55" fill="none"/>`;
  // The sawn face and its growth rings, a little wobbly.
  b += `<rect x="16" y="15" width="1108" height="170" rx="34" fill="url(#cut)" stroke="${INK}" stroke-width="3"/>`;
  // Rings: rounded and a little uneven, closer together toward the bark.
  const rings = [];
  let hw = 70;
  let hh = 9;
  for (let i = 0; i < 11; i++) {
    hw += 40 + i * 2 + r() * 8;
    hh += 6 + r() * 2.2;
    if (hw > 540 || hh > 80) break;
    let d = '';
    const n = 96;
    const wob = [r() * 6, r() * 6, r() * 6];
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      // A stretched ellipse squared off toward a rounded rectangle.
      const ex = Math.sign(c) * Math.abs(c) ** 0.45;
      const ey = Math.sign(sn) * Math.abs(sn) ** 0.7;
      const j = 1 + 0.012 * Math.sin(a * 3 + wob[0]) + 0.008 * Math.sin(a * 7 + wob[1]);
      d += `${k ? 'L' : 'M'}${f(566 + ex * hw * j)} ${f(102 + ey * hh * j + Math.sin(a * 2 + wob[2]) * 1.5)}`;
    }
    rings.push(
      `<path d="${d}Z" fill="none" stroke="#a8743f" stroke-width="${i % 3 === 2 ? 2.6 : 1.5}" opacity="${f(0.32 + (i % 2) * 0.18)}"/>`,
    );
  }
  b += rings.join('');
  b += `<ellipse cx="566" cy="102" rx="26" ry="7" fill="url(#pith)"/>`;
  // Saw marks, faint.
  let saw = '';
  for (let k = 0; k < 26; k++) {
    const x = 40 + r() * 1060;
    const y = 24 + r() * 150;
    saw += `M${f(x)} ${f(y)}q${f(30 + r() * 30)} ${f(-6 + r() * 4)} ${f(70 + r() * 50)} ${f(-2 + r() * 4)}`;
  }
  b += `<path d="${saw}" stroke="#fff3dc" stroke-width="1.2" opacity=".22" fill="none"/>`;
  // The crack, from the top edge, and a small one from the bottom.
  b += `<path d="M512 15l7 22l-6 15l12 24l-4 16" fill="none" stroke="#6b4426" stroke-width="3" stroke-linejoin="round"/>`;
  b += `<path d="M512 15l7 22l-6 15l12 24l-4 16" fill="none" stroke="#2a180b" stroke-width="1.2" stroke-linejoin="round" opacity=".7"/>`;
  b += `<path d="M300 185l-4 -14l6 -10" fill="none" stroke="#6b4426" stroke-width="2.4" stroke-linejoin="round"/>`;
  // The hatchet, seen from above: its blade sunk in the wood, the handle angled down and out.
  b +=
    '<g transform="translate(606 116) rotate(28)">' +
    // The slit the blade bit, and a chip lifted beside it.
    '<path d="M-4 -30v26" stroke="#2a180b" stroke-width="5" stroke-linecap="round" opacity=".7"/>' +
    '<path d="M-12 -24l-8 -4l1 8z" fill="#e8c48a" stroke="#6b4426" stroke-width="1.5"/>' +
    // The head: the blade's cheek on one side, the poll on the other.
    `<path d="M-6 -28h14l4 6v34l-4 4h-14z" fill="#a9b2ba" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
    '<path d="M-2 -24v30" stroke="#e6ecf0" stroke-width="2.4"/>' +
    // The handle.
    `<rect x="10" y="-7" width="86" height="15" rx="6" fill="#9a6a3c" stroke="${INK}" stroke-width="3"/>` +
    '<path d="M16 -2h72" stroke="#c99459" stroke-width="2.4" opacity=".6"/>' +
    `<rect x="84" y="-7" width="12" height="15" rx="5" fill="#5a3a20" stroke="${INK}" stroke-width="2.4"/>` +
    '</g>';
  return svg(b, defs);
}

// ── Ranger Steel: brushed steel, rivets, the park's band and a first-aid box ─

function rangerSteel() {
  const r = rng(7);
  const defs =
    '<linearGradient id="st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d3d9de"/><stop offset=".5" stop-color="#a3acb4"/><stop offset="1" stop-color="#737c84"/></linearGradient>' +
    '<linearGradient id="riv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8edf0"/><stop offset="1" stop-color="#4a5056"/></linearGradient>' +
    '<clipPath id="plate"><rect x="2" y="2" width="1136" height="196" rx="12"/></clipPath>';
  let b = '';
  b += `<rect x="2" y="2" width="1136" height="196" rx="12" fill="url(#st)"/>`;
  // Brushed: long faint streaks.
  let light = '';
  let dark = '';
  for (let k = 0; k < 120; k++) {
    const y = 28 + r() * 168;
    const x = r() * W;
    const len = 80 + r() * 320;
    const streak = `M${f(x)} ${f(y)}h${f(len)}`;
    if (k % 2) light += streak;
    else dark += streak;
  }
  b += `<g clip-path="url(#plate)"><path d="${light}" stroke="#fff" stroke-width="1" opacity=".22"/><path d="${dark}" stroke="#3a4046" stroke-width="1" opacity=".12"/></g>`;
  // A bevel inside the edge.
  b += `<rect x="9" y="31" width="1122" height="160" rx="8" fill="none" stroke="#fff" stroke-width="2" opacity=".35"/>`;
  b += `<rect x="2" y="2" width="1136" height="196" rx="12" fill="none" stroke="${INK}" stroke-width="4"/>`;
  // The park's band along the top.
  b += `<path d="M2 26V14a12 12 0 0 1 12 -12h1112a12 12 0 0 1 12 12v12z" fill="#2E6B45" stroke="${INK}" stroke-width="3"/>`;
  b += pixelText('RANGER STATION · PROPERTY OF THE PARK', 370, 7, 2, '#fff6e4');
  // Rivets: along the bottom, and down each end.
  const rivet = (x, y) =>
    `<circle cx="${f(x)}" cy="${f(y)}" r="4.2" fill="url(#riv)" stroke="#3a4046" stroke-width="1.4"/>`;
  for (let x = 24; x < W - 10; x += 47.5) b += rivet(x, 185);
  for (const y of [52, 100, 148]) b += rivet(16, y) + rivet(W - 16, y);
  // The first-aid box, in the band under the slots.
  b +=
    '<g transform="translate(636 98)">' +
    '<rect x="4" y="50" width="56" height="5" rx="2" fill="#000" opacity=".2"/>' +
    `<path d="M20 6v-5h24v5" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
    `<rect x="0" y="6" width="64" height="46" rx="6" fill="#C1502E" stroke="${INK}" stroke-width="3"/>` +
    '<rect x="3" y="9" width="58" height="8" rx="3" fill="#fff" opacity=".18"/>' +
    '<path d="M32 16v28M18 30h28" stroke="#fff6e4" stroke-width="7"/>' +
    `<rect x="27" y="49" width="10" height="5" rx="1" fill="#e9b44c" stroke="${INK}" stroke-width="1.5"/>` +
    '</g>';
  return svg(b, defs);
}

// ── Futuristic: dark glass, a hex grid, neon edges, magenta trim ────────────

function futuristic() {
  const defs =
    '<linearGradient id="fu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2440"/><stop offset="1" stop-color="#0b1020"/></linearGradient>' +
    '<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity=".07"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
    '<pattern id="hex" width="28" height="48" patternUnits="userSpaceOnUse"><path d="M7 0H21L28 12L21 24H7L0 12Z M21 24L28 36L21 48 M7 24L0 36L7 48" fill="none" stroke="#39f3dc" stroke-opacity=".12" stroke-width="1.2"/></pattern>' +
    '<filter id="glow" x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>' +
    '<clipPath id="glass"><rect x="2" y="2" width="1136" height="196" rx="24"/></clipPath>';
  let b = '';
  b += `<rect x="2" y="2" width="1136" height="196" rx="24" fill="url(#fu)"/>`;
  b += `<g clip-path="url(#glass)"><rect x="0" y="0" width="${W}" height="${H}" fill="url(#hex)"/><rect x="0" y="0" width="${W}" height="${H}" fill="url(#sheen)"/></g>`;
  b += `<rect x="2" y="2" width="1136" height="196" rx="24" fill="none" stroke="#0b0f1c" stroke-width="4"/>`;
  // The neon edge, with its glow.
  b += `<rect x="12" y="12" width="1116" height="176" rx="17" fill="none" stroke="#39f3dc" stroke-width="5" opacity=".55" filter="url(#glow)"/>`;
  b += `<rect x="12" y="12" width="1116" height="176" rx="17" fill="none" stroke="#39f3dc" stroke-width="2.5" opacity=".9"/>`;
  b += `<rect x="18" y="18" width="1104" height="164" rx="13" fill="none" stroke="#c67cff" stroke-width="1.2" opacity=".6" stroke-dasharray="40 14 6 14"/>`;
  // Magenta trim along the bottom.
  b += `<path d="M60 188H300M840 188H1080" stroke="#c67cff" stroke-width="5" stroke-linecap="round" opacity=".5" filter="url(#glow)"/>`;
  b += `<path d="M60 188H300M840 188H1080" stroke="#d9a3ff" stroke-width="3" stroke-linecap="round"/>`;
  // A readout in the band under the slots: a tick line to a ring with a plus.
  let ticks = '';
  for (let x = 452; x <= 640; x += 12) ticks += `M${x} 128v${x % 48 === 20 ? -9 : -5}`;
  b +=
    `<path d="M440 128H648" stroke="#39f3dc" stroke-width="1.6" opacity=".7"/>` +
    `<path d="${ticks}" stroke="#39f3dc" stroke-width="1.4" opacity=".6"/>` +
    '<circle cx="672" cy="128" r="18" fill="none" stroke="#39f3dc" stroke-width="2.5" opacity=".5" filter="url(#glow)"/>' +
    '<circle cx="672" cy="128" r="18" fill="none" stroke="#39f3dc" stroke-width="2.5"/>' +
    '<path d="M672 117v22M661 128h22" stroke="#39f3dc" stroke-width="2.5"/>' +
    '<path d="M452 140h60" stroke="#c67cff" stroke-width="2" opacity=".7"/>' +
    '<path d="M452 146h36" stroke="#c67cff" stroke-width="2" opacity=".45"/>';
  return svg(b, defs);
}

for (const [name, make] of [
  ['stump', stump],
  ['rangerSteel', rangerSteel],
  ['futuristic', futuristic],
]) {
  const out = join(OUT, `bench-${name}.svg`);
  writeFileSync(out, make());
  console.log('wrote', out);
}
