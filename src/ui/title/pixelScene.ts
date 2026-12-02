/**
 * The title screen's moving scene (39-phase-12c.md, section 24), ported from
 * docs/mockups/phase-12c/title-prototype/scene.js with the same parts and
 * numbers (the numbers are in BALANCE.ui.overhaul.pixelTitle).
 *
 * Everything is drawn at 320 × 200 art pixels and shown at 5× on the
 * 1600 × 1000 stage, nearest-neighbour, so every pixel is a real pixel.
 *
 * - The art is made in code from a fixed seed: the sky, clouds, far
 *   mountains, two rows of pines, the ground with the trail across it, and
 *   bare trees in front. Each layer is a map of palette slots, so the whole
 *   scene can be recoloured as the day goes by.
 * - The day loops: blue day, a golden afternoon, an orange sunset, a purple
 *   dusk, night, a pink dawn, and day again.
 * - Small hikers and dogs walk the trail across the screen and then back.
 *   The view pans with them, and nearer layers move faster (parallax).
 * - Now and then it rains, snows or gets windy.
 *
 * UI code (not the engine), so its own small seeded generator is fine here.
 */
import { BALANCE } from '../../config/balance';

const T = BALANCE.ui.overhaul.pixelTitle;

export const ART_W = 320;
export const ART_H = 200;
/** Stage pixels per art pixel. */
export const SCALE = 5;
const W = ART_W;
const H = ART_H;
const S = SCALE;
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
].map((r) => r.map((v) => v / 16));
export const bayer = (x: number, y: number) => BAYER[y & 3]![x & 3]!;

export type Rand = () => number;
export type Rgb = [number, number, number];

export function rng(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (r: Rand, a: number, b: number) => a + (b - a) * r();
const choose = <X>(r: Rand, list: readonly X[]): X => list[Math.floor(r() * list.length)]!;

// ── Colour ──

export const hex = (h: string): Rgb => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
export const mix = (a: Rgb, b: Rgb, u: number): Rgb => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];
export const css = (c: Rgb, alpha = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
/** A colour as one RGBA pixel. Clamped, so a brightened white (snow) can't wrap round to black. */
const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const u32 = (c: Rgb) => ((255 << 24) | (byte(c[2]) << 16) | (byte(c[1]) << 8) | byte(c[0])) >>> 0;
const lum = (c: Rgb) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
export const smooth = (u: number) => u * u * (3 - 2 * u);

/** Palette slots used by the layers. */
const SLOTS = [
  'none',
  'sky0',
  'sky1',
  'sky2',
  'sky3',
  'sky4',
  'sky5',
  'sky6',
  'sky7',
  'cloud',
  'cloudShade',
  'hill',
  'hillTop',
  'far',
  'farTip',
  'near',
  'ground',
  'groundSpeck',
  'trail',
  'trailLit',
  'trailEdge',
  'stone',
  'tree',
  'frontGrass',
] as const;
type Slot = (typeof SLOTS)[number];
const I = Object.fromEntries(SLOTS.map((n, i) => [n, i])) as Record<Slot, number>;

// ── Times of day ──

const COLOR_KEYS = [
  'cloud',
  'cloudShade',
  'hill',
  'hillTop',
  'far',
  'farTip',
  'near',
  'ground',
  'groundSpeck',
  'trail',
  'trailLit',
  'trailEdge',
  'stone',
  'tree',
  'frontGrass',
  'sun',
  'sunGlow',
  'moon',
  'star',
  'rain',
  'snow',
  'wind',
  'firefly',
] as const;
type ColorKey = (typeof COLOR_KEYS)[number];

interface PaletteSrc extends Record<ColorKey, string> {
  sky: string[];
  leaf: string[];
  amb: Rgb;
  stars: number;
  fireflies: number;
  leaves: number;
}

const P: Record<string, PaletteSrc> = {
  day: {
    sky: ['#3f7fd8', '#4b8be0', '#5998e6', '#69a6ec', '#7ab4f0', '#8dc2f3', '#a3cff5', '#bcdcf6'],
    cloud: '#ffffff',
    cloudShade: '#cfe2f5',
    hill: '#86aed0',
    hillTop: '#a9c9e2',
    far: '#5b8f86',
    farTip: '#7aa894',
    near: '#33664f',
    ground: '#3e7040',
    groundSpeck: '#4f8549',
    trail: '#c8a56c',
    trailLit: '#ddbd86',
    trailEdge: '#8e6d45',
    stone: '#a8937a',
    tree: '#3b2c26',
    frontGrass: '#2f5a33',
    sun: '#fff8d8',
    sunGlow: '#fff0b0',
    moon: '#fff3c8',
    star: '#ffffff',
    leaf: ['#e8792e', '#f2b33d', '#c8502a'],
    rain: '#cfe2f7',
    snow: '#ffffff',
    wind: '#ffffff',
    firefly: '#e9ff9a',
    amb: [1, 1, 1],
    stars: 0,
    fireflies: 0,
    leaves: 1,
  },
  golden: {
    sky: ['#5a7fc4', '#6c8bc4', '#8597be', '#a3a2b4', '#c2ab9f', '#dcb38a', '#efbd7a', '#f8cc84'],
    cloud: '#fff0d0',
    cloudShade: '#e8b89a',
    hill: '#a49aac',
    hillTop: '#c2b0b0',
    far: '#6f7a5a',
    farTip: '#93905e',
    near: '#3f4a36',
    ground: '#4a5a30',
    groundSpeck: '#5a6a38',
    trail: '#d0a060',
    trailLit: '#e8bc78',
    trailEdge: '#8a6038',
    stone: '#a88a68',
    tree: '#3a2420',
    frontGrass: '#334426',
    sun: '#fff2c0',
    sunGlow: '#ffe08a',
    moon: '#fff3c8',
    star: '#ffffff',
    leaf: ['#e8792e', '#f2b33d', '#c8502a'],
    rain: '#e8d8c8',
    snow: '#fff6ea',
    wind: '#fff4dc',
    firefly: '#e9ff9a',
    amb: [1, 0.88, 0.76],
    stars: 0,
    fireflies: 0,
    leaves: 1,
  },
  sunset: {
    sky: ['#4a1830', '#6a1d32', '#8f2a2c', '#b03a22', '#d4511f', '#ef7a2e', '#fbac4e', '#ffd07a'],
    cloud: '#ffb870',
    cloudShade: '#d0604a',
    hill: '#b4503a',
    hillTop: '#d8703f',
    far: '#7a2418',
    farTip: '#a8401f',
    near: '#4a1210',
    ground: '#2e0c0e',
    groundSpeck: '#3c1210',
    trail: '#c0662f',
    trailLit: '#da8a45',
    trailEdge: '#8a3a22',
    stone: '#6a2a1c',
    tree: '#160406',
    frontGrass: '#240808',
    sun: '#fff0b0',
    sunGlow: '#ffc46a',
    moon: '#fff3c8',
    star: '#ffe8c8',
    leaf: ['#ff8a3a', '#ffc24a', '#e0552a'],
    rain: '#f0b890',
    snow: '#ffe8d0',
    wind: '#ffd8b0',
    firefly: '#ffe9a0',
    amb: [1, 0.6, 0.46],
    stars: 0,
    fireflies: 0.2,
    leaves: 1,
  },
  dusk: {
    sky: ['#24164a', '#34195a', '#4f2268', '#6e2c70', '#8e3a70', '#ad4c6c', '#c86568', '#da7f68'],
    cloud: '#b86a8a',
    cloudShade: '#6a3a6a',
    hill: '#6a3a6e',
    hillTop: '#8a4a7a',
    far: '#48245a',
    farTip: '#64306a',
    near: '#2a1640',
    ground: '#1c1028',
    groundSpeck: '#241534',
    trail: '#7a4a62',
    trailLit: '#94607a',
    trailEdge: '#4a2a48',
    stone: '#5a3a5a',
    tree: '#100818',
    frontGrass: '#160c22',
    sun: '#fff0b0',
    sunGlow: '#ffb070',
    moon: '#fff3c8',
    star: '#ffe8f4',
    leaf: ['#c86a6a', '#d89a6a', '#a04a5a'],
    rain: '#b8a0d0',
    snow: '#f0e0f4',
    wind: '#e8d0f0',
    firefly: '#e9ff9a',
    amb: [0.7, 0.52, 0.78],
    stars: 0.45,
    fireflies: 0.6,
    leaves: 0.4,
  },
  night: {
    sky: ['#090c24', '#0f143a', '#161c4c', '#20265e', '#2a2d6c', '#34357a', '#3e3c84', '#48438c'],
    cloud: '#2e3266',
    cloudShade: '#1e2150',
    hill: '#252a62',
    hillTop: '#33397a',
    far: '#3a2a6e',
    farTip: '#4e3a86',
    near: '#24194e',
    ground: '#141236',
    groundSpeck: '#1a1742',
    trail: '#3c3670',
    trailLit: '#4a4482',
    trailEdge: '#262256',
    stone: '#36306a',
    tree: '#0b0920',
    frontGrass: '#100e2a',
    sun: '#fff0b0',
    sunGlow: '#ffb070',
    moon: '#fff3c8',
    star: '#ffffff',
    leaf: ['#6a5a9a', '#8a6aa0', '#5a4a8a'],
    rain: '#8a90d0',
    snow: '#dce0ff',
    wind: '#b8bce8',
    firefly: '#e9ff9a',
    amb: [0.42, 0.42, 0.72],
    stars: 1,
    fireflies: 1,
    leaves: 0,
  },
  dawn: {
    sky: ['#2e3470', '#4a4486', '#72529a', '#9e62a0', '#c8769e', '#e6909c', '#f4ac9e', '#f8c8a8'],
    cloud: '#ffd0d0',
    cloudShade: '#c890a8',
    hill: '#8e6a9a',
    hillTop: '#b08aae',
    far: '#5a4a78',
    farTip: '#7a6290',
    near: '#36294e',
    ground: '#2a2a3e',
    groundSpeck: '#343448',
    trail: '#a8828a',
    trailLit: '#c09a9e',
    trailEdge: '#6a5064',
    stone: '#7a6478',
    tree: '#1a1424',
    frontGrass: '#22223a',
    sun: '#fff0d8',
    sunGlow: '#ffc8a8',
    moon: '#fff3c8',
    star: '#ffffff',
    leaf: ['#e88a6a', '#f2b07a', '#c8607a'],
    rain: '#d8c0d8',
    snow: '#fff0f4',
    wind: '#ffe8f0',
    firefly: '#e9ff9a',
    amb: [0.88, 0.72, 0.82],
    stars: 0.25,
    fireflies: 0,
    leaves: 0.5,
  },
};

/** Where each time of day sits in the loop (0–1). */
const KEYS: readonly [number, string][] = [
  [0, 'day'],
  [0.3, 'day'],
  [0.4, 'golden'],
  [0.48, 'sunset'],
  [0.56, 'dusk'],
  [0.63, 'night'],
  [0.84, 'night'],
  [0.92, 'dawn'],
  [1, 'day'],
];

/** A time of day's colours, parsed. */
interface Palette extends Record<ColorKey, Rgb> {
  sky: Rgb[];
  leaf: Rgb[];
  amb: Rgb;
  stars: number;
  fireflies: number;
  leaves: number;
}

const PP: Record<string, Palette> = Object.fromEntries(
  Object.entries(P).map(([k, p]) => {
    const out = {
      sky: p.sky.map(hex),
      leaf: p.leaf.map(hex),
      amb: p.amb,
      stars: p.stars,
      fireflies: p.fireflies,
      leaves: p.leaves,
    } as Palette;
    for (const key of COLOR_KEYS) out[key] = hex(p[key]);
    return [k, out];
  }),
);

/** The colours at time t (0–1): each slot blends smoothly between the times of day. */
export function paletteAt(t: number): Palette {
  let i = 0;
  while (i < KEYS.length - 2 && t >= KEYS[i + 1]![0]) i++;
  const [t0, a] = KEYS[i]!;
  const [t1, b] = KEYS[i + 1]!;
  const u = t1 > t0 ? smooth(Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))) : 0;
  const A = PP[a]!;
  const B = PP[b]!;
  const out = {
    sky: A.sky.map((c, j) => mix(c, B.sky[j]!, u)),
    leaf: A.leaf.map((c, j) => mix(c, B.leaf[j]!, u)),
    amb: mix(A.amb, B.amb, u),
    stars: A.stars + (B.stars - A.stars) * u,
    fireflies: A.fireflies + (B.fireflies - A.fireflies) * u,
    leaves: A.leaves + (B.leaves - A.leaves) * u,
  } as Palette;
  for (const key of COLOR_KEYS) out[key] = mix(A[key], B[key], u);
  return out;
}

export type TitleWeather = 'clear' | 'rain' | 'snow' | 'wind';

/** Weather tints the scene: rain goes grey and darker, snow goes pale. */
function weatherTint(c: Rgb, kind: TitleWeather, amt: number): Rgb {
  if (!amt || kind === 'wind' || kind === 'clear') return c;
  const l = lum(c);
  if (kind === 'rain') return mix(c, [l * 0.66, l * 0.7, l * 0.8], 0.6 * amt);
  return mix(c, [l * 0.95 + 20, l * 0.97 + 22, l + 30], 0.3 * amt);
}

// ── Layers ──

class Layer {
  readonly map: Uint8Array;
  readonly cv: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly wrap: number;
  readonly y0: number;
  readonly y1: number;
  readonly speed: number;
  constructor(wrap: number, y0: number, y1: number, speed: number) {
    this.wrap = wrap;
    this.y0 = y0;
    this.y1 = y1;
    this.speed = speed;
    this.map = new Uint8Array(wrap * H);
    this.cv = document.createElement('canvas');
    this.cv.width = wrap;
    this.cv.height = H;
    this.ctx = this.cv.getContext('2d')!;
  }
  set(x: number, y: number, slot: number) {
    if (y < 0 || y >= H) return;
    const xx = ((Math.round(x) % this.wrap) + this.wrap) % this.wrap;
    this.map[(y | 0) * this.wrap + xx] = slot;
  }
  recolor(pal: Uint32Array) {
    const h = this.y1 - this.y0;
    const img = this.ctx.createImageData(this.wrap, h);
    const out = new Uint32Array(img.data.buffer);
    const m = this.map;
    const off = this.y0 * this.wrap;
    for (let i = 0; i < out.length; i++) {
      const s = m[off + i]!;
      out[i] = s ? pal[s]! : 0;
    }
    this.ctx.putImageData(img, 0, this.y0);
  }
  /** Drawn at whole stage pixels (a fifth of an art pixel), so the pan is smooth. */
  draw(ctx: CanvasRenderingContext2D, cam: number) {
    const h = this.y1 - this.y0;
    let o = (cam * this.speed) % this.wrap;
    if (o < 0) o += this.wrap;
    const dx = Math.round(-o * S);
    ctx.drawImage(this.cv, 0, this.y0, this.wrap, h, dx, this.y0 * S, this.wrap * S, h * S);
    if (dx + this.wrap * S < W * S) {
      ctx.drawImage(
        this.cv,
        0,
        this.y0,
        this.wrap,
        h,
        dx + this.wrap * S,
        this.y0 * S,
        this.wrap * S,
        h * S,
      );
    }
  }
}

/** A periodic line: a sum of sines that repeats every `wrap` pixels. */
export function wave(r: Rand, wrap: number, terms: readonly [number, number][]) {
  const ph = terms.map(() => r() * Math.PI * 2);
  return (x: number) =>
    terms.reduce(
      (s, [cycles, amp], k) => s + amp * Math.sin((x / wrap) * cycles * Math.PI * 2 + ph[k]!),
      0,
    );
}

/** The same tiered pine as the other title options. */
function pine(L: Layer, x: number, base: number, h: number, slot: number, w0?: number) {
  const w = w0 ?? Math.max(3, h >> 1);
  const tiers = Math.max(2, Math.floor(h / 6));
  const step = Math.max(1, Math.floor(h / tiers));
  for (let i = 0; i < h; i++) {
    const y = base - h + i;
    const tierPos = (i % step) / step;
    const half = Math.floor((((i / h) * w) / 2) * (0.65 + 0.35 * tierPos)) + (i > 1 ? 1 : 0);
    for (let d = -half; d <= half; d++) L.set(x + d, y, slot);
  }
  for (let y = base; y < base + Math.max(1, h >> 3); y++) L.set(x, y, slot);
}

function buildLayers(seed: number): Layer[] {
  const r = rng(seed);
  const sky = new Layer(W, 0, H, 0);
  const clouds = new Layer(640, 8, 90, 0.18);
  const hills = new Layer(640, 80, 150, 0.3);
  const far = new Layer(640, 100, 150, 0.48);
  const near = new Layer(640, 110, 160, 0.7);
  const ground = new Layer(640, 146, H, 1);
  const trees = new Layer(960, 40, H, 1.5);

  // Sky: 8 bands with ordered dithering at each seam, down to the hills.
  const skyEnd = 150;
  for (let y = 0; y < H; y++) {
    const f = Math.min(7.999, (y / skyEnd) * 8);
    const band = Math.floor(f);
    const frac = f - band;
    for (let x = 0; x < W; x++) {
      let b = band;
      if (band < 7 && frac > 0.55 && (frac - 0.55) / 0.45 > bayer(x, y)) b++;
      sky.map[y * W + x] = I.sky0 + Math.min(7, b);
    }
  }

  // Clouds: puffy blobs with a shaded underside.
  for (let k = 0; k < 7; k++) {
    const cx = k * 92 + between(r, 0, 50);
    const cy = Math.round(between(r, 22, 70));
    const cw = between(r, 26, 58);
    const ch = between(r, 7, 13);
    const puffs = 3 + Math.floor(r() * 3);
    for (let p = 0; p < puffs; p++) {
      const px = cx + (p / (puffs - 1) - 0.5) * cw * 0.8;
      const pr = ch * between(r, 0.55, 1);
      const py = cy - pr * 0.4;
      for (let y = Math.floor(py - pr); y <= cy; y++) {
        for (let x = Math.floor(px - pr * 1.4); x <= px + pr * 1.4; x++) {
          const dx = (x - px) / (pr * 1.4);
          const dy = (y - py) / pr;
          if (dx * dx + dy * dy <= 1) {
            const shade = y > cy - 3 && (y > cy - 2 || bayer(((x % 640) + 640) & 3, y) < 0.5);
            clouds.set(x, y, shade ? I.cloudShade : I.cloud);
          }
        }
      }
    }
  }

  // Far mountains, with a lit rim.
  const hillLine = wave(r, 640, [
    [2, 9],
    [3, 6],
    [5, 4],
    [11, 1.5],
  ]);
  for (let x = 0; x < 640; x++) {
    const top = Math.round(116 + hillLine(x) - Math.abs(Math.sin(x * 0.045)) * 4);
    for (let y = top; y < 150; y++) hills.set(x, y, y === top ? I.hillTop : I.hill);
  }

  // Far pines on a low ridge, each tip catching the light.
  const farLine = wave(r, 640, [
    [3, 2],
    [7, 1.5],
  ]);
  for (let x = 0; x < 640; x++) {
    for (let y = Math.round(132 + farLine(x)); y < 150; y++) far.set(x, y, I.far);
  }
  for (let x = 0; x < 640; x += 3) {
    const base = Math.round(134 + farLine(x));
    const h = Math.round(between(r, 9, 21));
    pine(far, x, base, h, I.far);
    far.set(x, base - h, I.farTip);
  }

  // Nearer pines.
  const nearLine = wave(r, 640, [
    [2, 2],
    [5, 1.5],
  ]);
  for (let x = 0; x < 640; x++) {
    for (let y = Math.round(146 + nearLine(x)); y < 160; y++) near.set(x, y, I.near);
  }
  for (let x = 0; x < 640; x += 4) {
    pine(near, x, Math.round(149 + nearLine(x)), Math.round(between(r, 13, 30)), I.near);
  }

  // Ground and the trail across it.
  const midLine = wave(r, 640, [
    [2, 2.2],
    [5, 1.2],
  ]);
  const widthLine = wave(r, 640, [
    [3, 1.2],
    [8, 0.6],
  ]);
  for (let x = 0; x < 640; x++) {
    for (let y = 150; y < H; y++) ground.set(x, y, r() < 0.07 ? I.groundSpeck : I.ground);
    const mid = T.trailY + midLine(x);
    const half = 5.5 + widthLine(x);
    for (let y = Math.floor(mid - half); y <= Math.ceil(mid + half); y++) {
      const e = Math.abs(y - mid) / half;
      if (e > 1) continue;
      let s = e < 0.45 && y < mid + 1 ? I.trailLit : I.trail;
      if (e > 0.78 && bayer(x, y) < (e - 0.78) / 0.22 + 0.1) s = I.trailEdge;
      ground.set(x, y, s);
    }
    // Grass leaning over the trail's edges.
    if (r() < 0.22) {
      for (let d = 0; d < 1 + Math.floor(r() * 2); d++) {
        ground.set(x, Math.floor(mid - half) + d, I.groundSpeck);
      }
    }
    if (r() < 0.22) ground.set(x, Math.ceil(mid + half), I.groundSpeck);
    if (r() < 0.035) {
      const sy = Math.round(mid + between(r, -half * 0.6, half * 0.6));
      ground.set(x, sy, I.stone);
      ground.set(x + 1, sy, I.stone);
    }
  }
  // Tufts in the field below the trail.
  for (let k = 0; k < 90; k++) {
    const x = r() * 640;
    const y = Math.round(between(r, 186, 199));
    ground.set(x, y, I.frontGrass);
    ground.set(x + 1, y - 1, I.frontGrass);
    ground.set(x - 1, y - 1, I.frontGrass);
    ground.set(x, y - 1, I.frontGrass);
    ground.set(x, y - 2, I.frontGrass);
  }
  for (let k = 0; k < 40; k++) {
    const x = r() * 640;
    const y = Math.round(between(r, 153, 163));
    ground.set(x, y, I.groundSpeck);
    ground.set(x, y - 1, I.groundSpeck);
  }

  // Bare trees in front, as in the autumn option: three to a loop.
  const branch = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
    if (depth === 0 || len < 2) return;
    const x2 = x + Math.cos(ang) * len;
    const y2 = y - Math.sin(ang) * len;
    const n = Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y))) + 1;
    for (let i = 0; i <= n; i++) {
      const px = x + ((x2 - x) * i) / n;
      const py = y + ((y2 - y) * i) / n;
      for (let d = -(w >> 1); d <= w >> 1; d++)
        trees.set(Math.round(px + d), Math.round(py), I.tree);
    }
    const kids = depth > 4 ? 2 : r() < 0.7 ? 2 : 1;
    for (let k = 0; k < kids; k++) {
      branch(
        x2,
        y2,
        ang + between(r, -0.75, 0.75),
        len * between(r, 0.6, 0.78),
        Math.max(1, w - 1),
        depth - 1,
      );
    }
  };
  for (const [bx, a, len] of [
    [60, 1.6, 44],
    [400, 1.5, 50],
    [700, 1.68, 40],
    [740, 1.45, 30],
  ] as const) {
    branch(bx, H + 4, a, len, 5, 6);
  }
  return [sky, clouds, hills, far, near, ground, trees];
}

// ── Hikers and dogs (generic ones, not the game's hikers; Summit Reached draws the party with them) ──

export const HUMAN = [
  [
    '...hh..',
    '..hhhh.',
    '...ss..',
    '...ss..',
    '.bbjj..',
    '.bbjjj.',
    '.bbjjs.',
    '.kbjj..',
    '...pp..',
    '..p..p.',
    '..p..p.',
    '.oo..oo',
  ],
  [
    '...hh..',
    '..hhhh.',
    '...ss..',
    '...ss..',
    '.bbjj..',
    '.bbjjj.',
    '.bbjjs.',
    '.kbjj..',
    '...pp..',
    '...pp..',
    '...pp..',
    '...ooo.',
  ],
];
const HUMAN_HAIR = HUMAN.map((f) => ['.......', '..hhh..', ...f.slice(2)]);
export const DOG = [
  [
    '.......e..',
    '......dde.',
    't.....dddn',
    '.tddddddd.',
    '..ddddddd.',
    '..d.d.d.d.',
    '..d.d.d.d.',
  ],
  [
    '.......e..',
    '......dde.',
    '.t....dddn',
    't.ddddddd.',
    '..ddddddd.',
    '..dd...dd.',
    '.d..d.d..d',
  ],
];
const JACKETS = ['#d94a3a', '#3a7bd5', '#f2b632', '#3fa35a', '#e8742a', '#8a4fc8', '#2aa3a0'];
const PACKS = ['#7a4a2a', '#4a6a3a', '#c8603a', '#3a4a6a', '#a8402a'];
const PANTS = ['#3a3a4a', '#4a3a2a', '#2a3a5a', '#5a4a3a'];
const SKINS = ['#f1c7a0', '#e0aa80', '#b8784e', '#7a4a30'];
const HATS = ['#2a6a4a', '#c83a3a', '#e8c04a', '#3a2a1a', '#7a4a2a', '#d8a85a', '#2a3a6a'];
const DOGS: readonly [string, string][] = [
  ['#8a5a2a', '#5a3a1a'],
  ['#2a2a2a', '#111111'],
  ['#d8a85a', '#a87a3a'],
  ['#e8e0d0', '#b8a890'],
  ['#a86a3a', '#6a3a1a'],
];

interface Member {
  kind: 'human' | 'dog';
  frames: string[][];
  w: number;
  h: number;
  colors: Record<string, string>;
  offset: number;
  stepPhase: number;
}

/** A walk's small group: 1–3 people with packs and hats in random colours, and 0–2 dogs. */
function makeGroup(r: Rand): { members: Member[]; length: number } {
  const people = 1 + Math.floor(r() * 3);
  const dogs = Math.floor(r() * 2.4);
  const members: Member[] = [];
  for (let i = 0; i < people; i++) {
    members.push({
      kind: 'human',
      frames: r() < 0.5 ? HUMAN : HUMAN_HAIR,
      w: 7,
      h: 12,
      colors: {
        h: choose(r, HATS),
        s: choose(r, SKINS),
        j: choose(r, JACKETS),
        b: choose(r, PACKS),
        k: '#2a1a12',
        p: choose(r, PANTS),
        o: '#2a1a12',
      },
      offset: 0,
      stepPhase: 0,
    });
  }
  for (let i = 0; i < dogs; i++) {
    const [d, e] = choose(r, DOGS);
    members.push({
      kind: 'dog',
      frames: DOG,
      w: 10,
      h: 7,
      colors: { d, e, t: d, n: '#151010' },
      offset: 0,
      stepPhase: 0,
    });
  }
  // Shuffle, then space them out along the trail.
  for (let i = members.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [members[i], members[j]] = [members[j]!, members[i]!];
  }
  let off = 0;
  for (const m of members) {
    m.offset = off;
    m.stepPhase = r();
    off += m.kind === 'dog' ? between(r, 9, 13) : between(r, 11, 16);
  }
  return { members, length: off };
}

function spriteCanvas(
  rows: string[],
  colors: Record<string, string>,
  amb: Rgb,
  flip: boolean,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = rows[0]!.length;
  c.height = rows.length;
  const g = c.getContext('2d')!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      if (ch === '.') continue;
      const col = hex(colors[ch]!);
      g.fillStyle = css([col[0] * amb[0], col[1] * amb[1], col[2] * amb[2]]);
      g.fillRect(flip ? row.length - 1 - x : x, y, 1, 1);
    }
  });
  return c;
}

// ── The scene ──

export interface TitleSceneOptions {
  seed?: number;
  reducedMotion?: boolean;
  /** A canvas above the logo, for the logo's puff of leaf bits. */
  overCanvas?: HTMLCanvasElement | null;
}

export interface TitleScene {
  /** A puff of leaf bits at (x, y) in art pixels: the logo's entrance. */
  puff(x: number, y: number): void;
  /** 0–1 around the day. */
  setTime(t: number): void;
  getTime(): number;
  /** 1 = normal, 10 = fast (testing). */
  setSpeed(k: number): void;
  /** `now`: at full strength straight away (testing), instead of fading in. */
  setWeather(kind: TitleWeather, now?: boolean): void;
  /** The weather spell coming in or on ('clear' between spells and while one fades out). */
  getWeather(): TitleWeather;
  /** Testing: a group of walkers `u` (0–1) across the screen, walking `dir`. */
  placeHikers(u: number, dir?: 1 | -1): void;
  destroy(): void;
}

interface Drop {
  x: number;
  y: number;
  v: number;
  floor: number;
}
interface Flake {
  x: number;
  y: number;
  v: number;
  ph: number;
  big: boolean;
}
interface Streak {
  x: number;
  y: number;
  v: number;
  len: number;
}
interface Leaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ph: number;
  c: number;
  big: boolean;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  c: Rgb;
  big: boolean;
}

export function createTitleScene(
  canvas: HTMLCanvasElement,
  opts: TitleSceneOptions = {},
): TitleScene {
  const ctx = canvas.getContext('2d')!;
  canvas.width = W * S;
  canvas.height = H * S;
  const over = opts.overCanvas ?? null;
  const fx = over ? over.getContext('2d') : null;
  if (over) {
    over.width = W * S;
    over.height = H * S;
  }
  ctx.imageSmoothingEnabled = false;
  const seed = opts.seed ?? 20261130;
  const r = rng(seed ^ 0x9e37);
  const layers = buildLayers(seed);
  const reduced = !!opts.reducedMotion;

  const st = {
    t: T.startAt as number,
    speed: 1,
    cam: 0,
    camVel: 0,
    last: 0,
    lastRecolor: -1e9,
    group: null as { members: Member[]; length: number } | null,
    dir: 1 as 1 | -1,
    lead: 0,
    phase: 'pause' as 'pause' | 'walk',
    pauseLeft: 1.2,
    sprites: null as HTMLCanvasElement[][] | null,
    spriteAmbKey: '',
    weather: {
      kind: 'clear' as TitleWeather,
      lastKind: 'clear' as TitleWeather,
      amt: 0,
      target: 0,
      left: between(r, T.firstWeather[0], T.firstWeather[1]),
      forced: false,
    },
    rain: [] as Drop[],
    snow: [] as Flake[],
    streaks: [] as Streak[],
    leaves: [] as Leaf[],
    splashes: [] as { x: number; y: number; life: number }[],
    bits: [] as Bit[],
    stars: [] as {
      x: number;
      y: number;
      th: number;
      tw: number;
      sp: number;
      big: boolean;
      tint: number;
    }[],
    fireflies: [] as { x: number; y: number; ph: number; sp: number }[],
    clock: 0,
  };
  for (let i = 0; i < 90; i++) {
    st.stars.push({
      x: Math.floor(r() * W),
      y: Math.floor(between(r, 2, 118)),
      th: r(),
      tw: r() * 6.28,
      sp: between(r, 0.6, 2.2),
      big: r() < 0.12,
      tint: r(),
    });
  }
  for (let i = 0; i < 18; i++) {
    st.fireflies.push({
      x: r() * W,
      y: between(r, 124, 196),
      ph: r() * 6.28,
      sp: between(r, 0.3, 0.9),
    });
  }
  const newLeaf = (anywhere: boolean): Leaf => ({
    x: anywhere ? r() * W : -4 - r() * 20,
    y: anywhere ? r() * 196 : between(r, 0, 150),
    vx: between(r, 4, 10),
    vy: between(r, 6, 12),
    ph: r() * 6.28,
    c: Math.floor(r() * 3),
    big: r() < 0.5,
  });
  for (let i = 0; i < 14; i++) st.leaves.push(newLeaf(true));

  /** The layers' colours for this time and weather. */
  const layerPalette = (p: Palette, wk: TitleWeather, wa: number) => {
    const pal = new Uint32Array(SLOTS.length);
    SLOTS.forEach((n, i) => {
      if (!i) return;
      const c = n.startsWith('sky') ? p.sky[+n.slice(3)]! : p[n as ColorKey];
      pal[i] = u32(weatherTint(c, wk, wa));
    });
    return pal;
  };

  // -- hikers --
  const startGroup = (dir: 1 | -1) => {
    if (dir === 1 || !st.group) st.group = makeGroup(r);
    st.dir = dir;
    st.phase = 'walk';
    // The front of the group starts just off the edge it walks in from.
    st.lead = dir === 1 ? st.cam - 12 : st.cam + W + 12;
    st.sprites = null;
  };
  const memberX = (m: Member) => st.lead - st.dir * m.offset;
  const updateHikers = (dt: number) => {
    if (reduced) return;
    if (st.phase === 'pause') {
      st.pauseLeft -= dt;
      if (st.pauseLeft <= 0) startGroup(st.group && st.dir === 1 ? -1 : 1);
      return;
    }
    st.lead += st.dir * T.walkSpeed * dt;
    const lastScreen = st.lead - st.dir * (st.group?.length ?? 0) - st.cam;
    if ((st.dir === 1 && lastScreen > W + 14) || (st.dir === -1 && lastScreen < -14)) {
      st.phase = 'pause';
      st.pauseLeft = between(r, T.pauseSeconds[0], T.pauseSeconds[1]);
    }
  };
  const hikerSprites = (amb: Rgb) => {
    const key = amb.map((v) => v.toFixed(2)).join() + st.dir;
    if (st.sprites && key === st.spriteAmbKey) return st.sprites;
    st.spriteAmbKey = key;
    st.sprites = (st.group?.members ?? []).map((m) =>
      m.frames.map((f) => spriteCanvas(f, m.colors, amb, st.dir === -1)),
    );
    return st.sprites;
  };

  // -- weather --
  const updateWeather = (dt: number) => {
    const w = st.weather;
    if (!w.forced) {
      w.left -= dt;
      if (w.left <= 0) {
        if (w.kind === 'clear' || w.target === 0) {
          if (w.amt <= 0.01) {
            // Never the same twice in a row.
            const kinds = (['rain', 'snow', 'wind'] as const).filter((k) => k !== w.lastKind);
            w.kind = choose(r, kinds);
            w.lastKind = w.kind;
            w.target = 1;
            w.left = between(r, T.weatherFor[0], T.weatherFor[1]);
          }
        } else {
          w.target = 0;
          w.left = between(r, T.weatherEvery[0], T.weatherEvery[1]);
        }
      }
    }
    const rate = dt / T.weatherFade;
    w.amt = w.target > w.amt ? Math.min(w.target, w.amt + rate) : Math.max(w.target, w.amt - rate);
    if (w.amt === 0 && w.target === 0 && !w.forced) w.kind = 'clear';
  };
  const setWeather = (kind: TitleWeather, now = false) => {
    const w = st.weather;
    if (kind === 'clear') {
      w.target = 0;
      w.forced = false;
      w.left = between(r, T.weatherEvery[0], T.weatherEvery[1]);
      return;
    }
    w.kind = kind;
    w.lastKind = kind;
    w.target = 1;
    w.forced = true;
    if (now) {
      w.amt = 1;
      st.lastRecolor = -1e9;
    }
  };

  // -- particles --
  const updateParticles = (dt: number, p: Palette) => {
    const w = st.weather;
    const rainN = w.kind === 'rain' ? Math.round(260 * w.amt) : 0;
    const snowN = w.kind === 'snow' ? Math.round(160 * w.amt) : 0;
    const windN = w.kind === 'wind' ? Math.round(28 * w.amt) : 0;
    const windy = w.kind === 'wind' ? w.amt : 0;
    while (st.rain.length < rainN) {
      st.rain.push({
        x: r() * (W + 40),
        y: -r() * H,
        v: between(r, 150, 190),
        floor: between(r, 152, 199),
      });
    }
    st.rain.length = Math.min(st.rain.length, rainN);
    for (const d of st.rain) {
      d.y += d.v * dt;
      d.x -= d.v * 0.25 * dt;
      if (d.y > d.floor) {
        if (st.splashes.length < 60) st.splashes.push({ x: d.x, y: d.floor, life: 0.12 });
        d.y = -between(r, 0, 30);
        d.x = r() * (W + 40);
        d.floor = between(r, 152, 199);
      }
    }
    st.splashes = st.splashes.filter((s) => (s.life -= dt) > 0);
    while (st.snow.length < snowN) {
      st.snow.push({
        x: r() * W,
        y: between(r, -20, H),
        v: between(r, 12, 26),
        ph: r() * 6.28,
        big: r() < 0.3,
      });
    }
    st.snow.length = Math.min(st.snow.length, snowN);
    for (const f of st.snow) {
      f.y += f.v * dt;
      f.x += Math.sin(st.clock * 1.3 + f.ph) * 9 * dt - st.camVel * 0.2 * dt;
      if (f.y > 200) {
        f.y = -2;
        f.x = r() * W;
      }
      if (f.x < -2) f.x += W + 4;
      if (f.x > W + 2) f.x -= W + 4;
    }
    while (st.streaks.length < windN) {
      st.streaks.push({
        x: -r() * W,
        y: between(r, 10, 196),
        v: between(r, 150, 220),
        len: Math.round(between(r, 8, 22)),
      });
    }
    st.streaks.length = Math.min(st.streaks.length, windN);
    for (const s of st.streaks) {
      s.x += s.v * dt;
      if (s.x > W + 20) {
        s.x = -between(r, 10, 80);
        s.y = between(r, 10, 196);
      }
    }
    // Leaves: a few drifting by day, a lot blowing in the wind.
    const leafN = Math.round(14 * p.leaves + 54 * windy);
    while (st.leaves.length < leafN) st.leaves.push(newLeaf(false));
    if (st.leaves.length > leafN) st.leaves.length = leafN;
    for (const l of st.leaves) {
      const gust = windy * 90;
      l.x += (l.vx + gust) * dt + Math.sin(st.clock * 2 + l.ph) * 6 * dt - st.camVel * 0.6 * dt;
      l.y += l.vy * (1 - windy * 0.6) * dt;
      if (l.x > W + 4 || l.y > 199) Object.assign(l, newLeaf(false));
      if (l.x < -30) l.x += W + 30;
    }
    st.bits = st.bits.filter((b) => {
      b.vy += 120 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      return (b.life -= dt) > 0;
    });
  };

  const puff = (x: number, y: number) => {
    const cols = ['#6fdc78', '#2f7a46', '#a6e06a', '#f6e6b8'];
    for (let i = 0; i < 44; i++) {
      const sx = x + between(r, -105, 105);
      st.bits.push({
        x: sx,
        y: y + between(r, -6, 2),
        vx: (sx - x) * 0.35 + between(r, -15, 15),
        vy: between(r, -80, -25),
        life: between(r, 0.7, 1.4),
        c: hex(choose(r, cols)),
        big: r() < 0.5,
      });
    }
  };

  // -- drawing --
  const px = (x: number, y: number, c: Rgb, a = 1) => {
    ctx.fillStyle = css(c, a);
    ctx.fillRect(Math.round(x) * S, Math.round(y) * S, S, S);
  };
  const disc = (cx: number, cy: number, rad: number, c: Rgb) => {
    ctx.fillStyle = css(c);
    for (let y = -rad; y <= rad; y++) {
      const half = Math.floor(Math.sqrt(rad * rad - y * y + rad * 0.6));
      ctx.fillRect((cx - half) * S, (cy + y) * S, (half * 2 + 1) * S, S);
    }
  };
  const drawSky = (p: Palette) => {
    // The sun crosses the sky from dawn to sunset (behind the logo), the moon by night.
    const sunU = ((((st.t - 0.88) % 1) + 1) % 1) / 0.65;
    if (sunU <= 1) {
      const x = Math.round(24 + 272 * sunU);
      const y = Math.round(152 - 128 * Math.sin(Math.PI * sunU));
      for (let dy = -17; dy <= 17; dy++) {
        for (let dx = -17; dx <= 17; dx++) {
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d > 9 && d < 17 && bayer(x + dx, y + dy) < ((17 - d) / 8) * 0.7) {
            px(x + dx, y + dy, p.sunGlow, 0.85);
          }
        }
      }
      disc(x, y, 9, p.sun);
    }
    const moonU = (st.t - 0.56) / 0.36;
    if (moonU >= 0 && moonU <= 1) {
      const x = Math.round(24 + 272 * moonU);
      const y = Math.round(150 - 128 * Math.sin(Math.PI * moonU));
      const sky = p.sky[Math.min(7, Math.max(0, Math.floor((y / 150) * 8)))]!;
      disc(x, y, 8, p.moon);
      disc(x + 4, y - 3, 7, sky);
    }
    if (p.stars > 0.02) {
      const cols: Rgb[] = [p.star, [255, 214, 236], [191, 244, 255]];
      for (const s of st.stars) {
        if (s.th > p.stars) continue;
        const tw = 0.5 + 0.5 * Math.sin(st.clock * s.sp + s.tw);
        if (tw < 0.18) continue;
        const c = cols[s.tint < 0.7 ? 0 : s.tint < 0.85 ? 1 : 2]!;
        px(s.x, s.y, c, tw > 0.6 ? 1 : 0.6);
        if (s.big && tw > 0.7) {
          px(s.x - 1, s.y, c, 0.6);
          px(s.x + 1, s.y, c, 0.6);
          px(s.x, s.y - 1, c, 0.6);
          px(s.x, s.y + 1, c, 0.6);
        }
      }
    }
  };
  const drawHikers = (p: Palette, amb: Rgb) => {
    if (!st.group || st.phase !== 'walk') return;
    const sprites = hikerSprites(amb);
    const night = p.stars > 0.5;
    st.group.members.forEach((m, i) => {
      const sx = memberX(m) - st.cam;
      if (sx < -14 || sx > W + 14) return;
      const step = Math.floor(st.clock * (m.kind === 'dog' ? 7 : 5.5) + m.stepPhase * 2) % 2;
      const fr = sprites[i]?.[step];
      if (!fr) return;
      const x = sx - m.w / 2;
      const y = T.feetY - m.h + (m.kind === 'dog' ? 1 : 0);
      ctx.drawImage(fr, Math.round(x * S), Math.round(y * S), m.w * S, m.h * S);
      if (night && m.kind === 'human') {
        // A headlamp and a faint beam on the trail ahead (the Night light setting, in small).
        const hx = st.dir === 1 ? x + 5 : x + 1;
        const hy = y + 1;
        px(hx, hy, [255, 244, 190]);
        for (let k = 1; k <= 7; k++) {
          for (let j = 0; j <= Math.floor(k / 4); j++) {
            const bx = hx + st.dir * (k + 1);
            const by = hy + Math.round(k * 0.4) + j;
            if (bayer(bx, by) < 0.5) px(bx, by, [255, 244, 190], 0.13);
          }
        }
      }
    });
  };
  const drawWeather = (p: Palette) => {
    const w = st.weather;
    if (w.kind === 'rain' && st.rain.length) {
      ctx.fillStyle = css(p.rain, 0.75);
      for (const d of st.rain) {
        const x = Math.round(d.x);
        const y = Math.round(d.y);
        ctx.fillRect(x * S, y * S, S, S * 2);
        ctx.fillRect((x - 1) * S, (y + 2) * S, S, S * 2);
      }
      ctx.fillStyle = css(p.rain, 0.8);
      for (const s of st.splashes) {
        ctx.fillRect(Math.round(s.x - 1) * S, Math.round(s.y - 1) * S, S, S);
        ctx.fillRect(Math.round(s.x + 1) * S, Math.round(s.y - 1) * S, S, S);
      }
    }
    for (const f of st.snow) {
      px(f.x, f.y, p.snow);
      if (f.big) {
        px(f.x + 1, f.y, p.snow, 0.6);
        px(f.x, f.y + 1, p.snow, 0.6);
      }
    }
    if (st.streaks.length) {
      ctx.fillStyle = css(p.wind, 0.45);
      for (const s of st.streaks) {
        ctx.fillRect(Math.round(s.x) * S, Math.round(s.y) * S, s.len * S, S);
      }
    }
    for (const l of st.leaves) {
      const c = p.leaf[l.c]!;
      px(l.x, l.y, c);
      if (l.big) px(l.x + (Math.sin(st.clock * 4 + l.ph) > 0 ? 1 : -1), l.y + 1, c);
    }
    if (p.fireflies > 0.05) {
      st.fireflies.forEach((f, i) => {
        if (i / st.fireflies.length > p.fireflies) return;
        const blink = Math.sin(st.clock * f.sp * 2 + f.ph);
        if (blink < 0.1) return;
        const x = f.x + Math.sin(st.clock * 0.3 + f.ph) * 6;
        const y = f.y + Math.cos(st.clock * 0.25 + f.ph) * 3;
        px(x, y, p.firefly, Math.min(1, blink * 1.6));
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          px(x + dx, y + dy, p.firefly, blink * 0.35);
        }
      });
    }
    // The logo's leaf puff goes on the canvas above the logo, if there is one.
    const g = fx ?? ctx;
    if (fx) fx.clearRect(0, 0, W * S, H * S);
    for (const b of st.bits) {
      g.fillStyle = css(b.c, Math.min(1, b.life * 2));
      const n = b.big ? 2 : 1;
      g.fillRect(Math.round(b.x) * S, Math.round(b.y) * S, n * S, n * S);
    }
  };

  // -- the loop --
  let raf = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, st.last ? (now - st.last) / 1000 : 0) * st.speed;
    st.last = now;
    st.clock += dt;
    if (!reduced) st.t = (st.t + dt / T.daySeconds) % 1;
    // The view pans with the walkers, and eases to a stop between walks.
    const target = !reduced && st.phase === 'walk' ? st.dir * T.camSpeed : 0;
    st.camVel += (target - st.camVel) * Math.min(1, dt * 0.9);
    st.cam += st.camVel * dt;
    updateHikers(dt);
    if (!reduced) updateWeather(dt);
    const p = paletteAt(st.t);
    const w = st.weather;
    if (now - st.lastRecolor > T.recolorMs / Math.max(1, st.speed / 2)) {
      st.lastRecolor = now;
      const pal = layerPalette(p, w.kind, w.amt);
      for (const L of layers) L.recolor(pal);
    }
    if (!reduced) updateParticles(dt, p);
    // Back to front.
    const [sky, clouds, hills, far, near, ground, trees] = layers as [
      Layer,
      Layer,
      Layer,
      Layer,
      Layer,
      Layer,
      Layer,
    ];
    sky.draw(ctx, 0);
    drawSky(p);
    clouds.draw(ctx, st.cam + st.clock * 3);
    hills.draw(ctx, st.cam);
    far.draw(ctx, st.cam);
    near.draw(ctx, st.cam);
    ground.draw(ctx, st.cam);
    // Rain greys the scene, and the hikers dim a little.
    const dim = w.kind === 'rain' ? 1 - 0.3 * w.amt : 1;
    drawHikers(p, p.amb.map((v) => v * dim) as Rgb);
    trees.draw(ctx, st.cam);
    if (!reduced) drawWeather(p);
  };
  raf = requestAnimationFrame(frame);
  if (!reduced) startGroup(1);

  return {
    puff,
    setTime: (t) => {
      st.t = ((t % 1) + 1) % 1;
      st.lastRecolor = -1e9;
    },
    getTime: () => st.t,
    setSpeed: (k) => {
      st.speed = k;
    },
    setWeather,
    getWeather: () => (st.weather.target > 0 ? st.weather.kind : 'clear'),
    placeHikers: (u, dir = 1) => {
      startGroup(dir);
      st.lead = st.cam + u * W;
      st.camVel = dir * T.camSpeed;
    },
    destroy: () => cancelAnimationFrame(raf),
  };
}
