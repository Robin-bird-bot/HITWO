/**
 * Summit Reached's pixel scene (43-phase-12f.md, section 12; ported from
 * docs/mockups/phase-12f/prototype/summit/index.html), drawn like the title
 * screen with its tools: 320 × 200 art pixels shown at 5×, nearest-neighbour.
 *
 * Back to front: a sunrise sky in 8 dithered bands with a rising sun, two far
 * ranges, a drifting sea of clouds, the peak (a lit and a shaded face, nine
 * creases, a snow cap, a dotted switchback trail), and pines along the
 * bottom. The party climbs the last switchbacks, the leader plants a flag in
 * their color, and fireworks burst for a great grade.
 *
 * Hike Abandoned (section 13) is the same mountain in one dark-red palette,
 * held halfway up, with red rain and a dim lightning flicker.
 *
 * UI code, not the engine: its own seeded generator is fine here.
 */
import { BALANCE } from '../../config/balance';
import { DEFAULT_FLAG, FLAG_H, FLAG_W } from '../../content/flags';
import { clothOf, drawCloth, type Cloth } from '../cosmetics/flagLook';
import {
  ART_H,
  ART_W,
  bayer,
  css,
  DOG,
  HUMAN,
  hex,
  mix,
  rng,
  smooth,
  wave,
  type Rgb,
} from './pixelArt';

const W = ART_W;
const H = ART_H;
const WORLD_H = 330;
const T = BALANCE.ui.summit;

export type SummitLook = 'alpine' | 'lava' | 'glacier' | 'abandoned';

interface PaletteSrc {
  sky: string[];
  sun: string;
  glow: string;
  far: string;
  farTip: string;
  far2: string;
  cloud: string;
  cloudShade: string;
  shade: string;
  lit: string;
  gully: string;
  snow: string;
  snowShade: string;
  speck: string;
  trail: string;
  pine: string;
  pine2: string;
  lava?: string;
  lava2?: string;
}

/** Each summit's colours (the prototype's PAL). Abandoned is one red palette over the same mountain. */
export const SUMMIT_PALETTES: Record<SummitLook, PaletteSrc> = {
  alpine: {
    sky: ['#3a4a96', '#555aa8', '#7c66b0', '#ad74ab', '#dc8a9a', '#f3a688', '#fcc48a', '#ffe2a6'],
    sun: '#fff4cf',
    glow: '#ffd88a',
    far: '#6f78b0',
    farTip: '#c9cfee',
    far2: '#8b8fc4',
    cloud: '#ffe8de',
    cloudShade: '#e6b4b8',
    shade: '#4a5a86',
    lit: '#7d90bd',
    gully: '#3a476c',
    snow: '#fbfcff',
    snowShade: '#c3cde8',
    speck: '#2f3a5a',
    trail: '#fff0c8',
    pine: '#24304e',
    pine2: '#33425f',
  },
  lava: {
    sky: ['#1a1030', '#2e1640', '#4e1d44', '#7a273e', '#a83a34', '#d4582e', '#ee843c', '#ffb65e'],
    sun: '#ffe0a0',
    glow: '#ff9a4a',
    far: '#4a2a3e',
    farTip: '#7a4a5a',
    far2: '#5e3448',
    cloud: '#c8a0a0',
    cloudShade: '#8a5a6a',
    shade: '#2a2226',
    lit: '#4a3c3e',
    gully: '#18120f',
    snow: '#9a8f94',
    snowShade: '#6e6468',
    speck: '#120c0c',
    trail: '#e8b070',
    pine: '#1a1214',
    pine2: '#2a1c1e',
    lava: '#ff6a2a',
    lava2: '#ffc24a',
  },
  glacier: {
    sky: ['#1f4fa8', '#2e60b8', '#4074c4', '#568cd0', '#70a6dc', '#90bce6', '#b4d4f0', '#dcecfa'],
    sun: '#ffffff',
    glow: '#e8f4ff',
    far: '#5c7cb8',
    farTip: '#e6f0ff',
    far2: '#7c9ac8',
    cloud: '#ffffff',
    cloudShade: '#c8daf0',
    shade: '#9fb8d8',
    lit: '#e6f0fb',
    gully: '#5f86c0',
    snow: '#ffffff',
    snowShade: '#cfdff2',
    speck: '#3a5c94',
    trail: '#2a4a80',
    pine: '#1e3550',
    pine2: '#2c4866',
  },
  abandoned: {
    sky: ['#0a0204', '#16040a', '#22060e', '#300a12', '#420c16', '#56101a', '#6c141e', '#821a22'],
    sun: '#ff5a4a',
    glow: '#8a1a1a',
    far: '#2a060c',
    farTip: '#4a0e14',
    far2: '#36080e',
    cloud: '#5a1218',
    cloudShade: '#3a0a10',
    shade: '#1c0408',
    lit: '#34080e',
    gully: '#12020a',
    snow: '#6a1a20',
    snowShade: '#4a1016',
    speck: '#0a0004',
    trail: '#8a2a2a',
    pine: '#0e0204',
    pine2: '#18040a',
  },
};

type Pal = { [K in keyof PaletteSrc]: K extends 'sky' ? Rgb[] : Rgb };

const palette = (src: PaletteSrc): Pal =>
  Object.fromEntries(
    Object.entries(src).map(([k, v]) => [k, Array.isArray(v) ? v.map(hex) : hex(v as string)]),
  ) as Pal;

/** One of the party, drawn with the title's sprites. */
export interface PartySprite {
  kind: 'human' | 'dog';
  /** The sprite's colour slots (jacket, coat, …). */
  colors: Record<string, string>;
  /** Their party colour (the flag is the leader's). */
  color: string;
}

/** When things happen (seconds), for the scene and the words over it. */
export interface Timeline {
  pan: number;
  top: number;
  title: number;
  letterGap: number;
  sub: number;
  board: number;
  rows: number;
  rowGap: number;
  overall: number;
  party: number;
  end: number;
}

export function timelineFor(abandoned: boolean, rowCount: number): Timeline {
  const at = abandoned ? T.abandoned : T.summit;
  const rowsEnd = at.rows + rowCount * at.rowGap;
  const overall = rowsEnd + T.overallAfter;
  return {
    pan: abandoned ? 0 : T.climb.pan,
    top: abandoned ? Infinity : T.climb.top,
    title: at.title,
    letterGap: at.letterGap,
    sub: at.sub,
    board: at.board,
    rows: at.rows,
    rowGap: at.rowGap,
    overall,
    party: overall + T.partyAfter,
    end: overall + T.buttonsAfter,
  };
}

interface Layer {
  c: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  img: ImageData;
}

function layer(w: number, h: number): Layer {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  return { c, g, img: g.createImageData(w, h) };
}

function put(L: Layer, x0: number, y0: number, col: Rgb): void {
  const x = Math.round(x0);
  const y = Math.round(y0);
  if (x < 0 || y < 0 || x >= L.c.width || y >= L.c.height) return;
  const i = (y * L.c.width + x) * 4;
  L.img.data[i] = col[0];
  L.img.data[i + 1] = col[1];
  L.img.data[i + 2] = col[2];
  L.img.data[i + 3] = 255;
}

const done = (L: Layer) => L.g.putImageData(L.img, 0, 0);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** A remainder that's never negative, so a moment before 0 still picks a real frame (51, section 1.4). */
const mod = (a: number, n: number) => ((a % n) + n) % n;
const APEX = { x: 160, y: 54 };
/** The summit flag's pole (art pixels): today's 16, 4 taller for the 12 × 8 cloth (55, section 18.2). */
const FLAG_POLE = 20;

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  c: Rgb;
  born: number | null;
  life: number;
  world: boolean;
  size: number;
}

export interface SummitScene {
  /** Draws the moment `t` seconds in. */
  draw(t: number): void;
  /** True once a firework or the flag's burst has fired (for their sounds). */
  fired(key: string): boolean;
}

/** Builds the still layers once, then draws any moment of the timeline. */
export function createSummitScene(
  canvas: HTMLCanvasElement,
  opts: {
    look: SummitLook;
    party: PartySprite[];
    timeline: Timeline;
    /** Fireworks for A and better (none under reduced motion). */
    fireworks: 'holo' | 'gold' | null;
    /**
     * The flag the leader plants (55-medium-fixes-caps-and-the-shop.md,
     * section 18.2): the pass's equipped design, 12 × 8. Party Color (the
     * leader's color with a light spot) when none is given.
     */
    flag?: Cloth;
    /**
     * A moving flag (56-custom-black-diamond-and-shop.md, sections 19.5 and
     * 20): its cloth at `t` seconds. Left out under reduced motion: `flag` holds.
     */
    flagAt?: (t: number) => Cloth;
  },
): SummitScene {
  const { look, timeline: TL } = opts;
  const abandoned = look === 'abandoned';
  const pal = palette(SUMMIT_PALETTES[look]);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const r = rng(7);

  // The far ranges and the sea of clouds below the summit.
  const far = layer(640, WORLD_H);
  {
    const a = wave(r, 640, [
      [2, 14],
      [5, 7],
      [9, 3],
    ]);
    const b = wave(r, 640, [
      [3, 10],
      [7, 4],
    ]);
    for (let x = 0; x < 640; x++) {
      const t1 = Math.round(172 + a(x) - Math.abs(Math.sin(x * 0.05)) * 10);
      for (let y = t1; y < WORLD_H; y++) put(far, x, y, y < t1 + 3 ? pal.farTip : pal.far2);
      const t2 = Math.round(196 + b(x) - Math.abs(Math.sin(x * 0.083 + 1)) * 8);
      for (let y = t2; y < WORLD_H; y++) put(far, x, y, y === t2 ? pal.farTip : pal.far);
    }
    done(far);
  }
  const clouds = layer(640, WORLD_H);
  {
    for (let k = 0; k < 22; k++) {
      const cx = k * 30 + r() * 20;
      const cy = 214 + r() * 26;
      const cw = 24 + r() * 34;
      const ch = 6 + r() * 7;
      for (let p = 0; p < 4; p++) {
        const px = cx + (p / 3 - 0.5) * cw;
        const pr = ch * (0.6 + r() * 0.5);
        const py = cy - pr * 0.3;
        for (let y = Math.floor(py - pr); y <= cy + 3; y++) {
          for (let x = Math.floor(px - pr * 1.6); x <= px + pr * 1.6; x++) {
            const dx = (x - px) / (pr * 1.6);
            const dy = (y - py) / pr;
            if (dx * dx + dy * dy > 1) continue;
            const shaded = y > cy - 2 && bayer(x, y) < 0.6;
            put(clouds, ((x % 640) + 640) % 640, y, shaded ? pal.cloudShade : pal.cloud);
          }
        }
      }
    }
    for (let x = 0; x < 640; x++) {
      for (let y = 232; y < 262; y++) {
        if (y > 238 || bayer(x, y) < (y - 232) / 6) {
          put(clouds, x, y, y > 246 ? pal.cloudShade : pal.cloud);
        }
      }
    }
    done(clouds);
  }

  // The peak: a lit face and a shaded face, creases, a snow cap (ash or ice), and the trail.
  const peak = layer(W, WORLD_H);
  const TRAIL: [number, number][] = [];
  {
    const jag = wave(r, 320, [
      [5, 3.5],
      [11, 1.8],
      [23, 0.8],
    ]);
    const ridge = (y: number) => APEX.x + 6 * Math.sin(y / 21) + 4 * Math.sin(y / 9 + 1);
    const snowLine = (x: number) => 116 + 9 * Math.sin(x / 17) + 5 * Math.sin(x / 7 + 2);
    const topAt = (x: number) =>
      Math.round(APEX.y + Math.abs(x - APEX.x) * 1.32 + (Math.abs(x - APEX.x) > 3 ? jag(x) : 0));
    const inside = (x: number, y: number) => y >= topAt(x);
    // Creases: random walks down from near the top, outward, a dark line with a lit edge.
    const crease = new Uint8Array(W * WORLD_H);
    for (let k = 0; k < 9; k++) {
      const side = k % 2 ? 1 : -1;
      let x = APEX.x + side * (4 + r() * 22);
      let y = topAt(Math.round(x)) + 2 + r() * 10;
      const len = 60 + r() * 150;
      const drift = side * (0.35 + r() * 0.45);
      for (let i = 0; i < len && y < WORLD_H - 2; i++) {
        y += 1;
        x += drift + (r() - 0.5) * 0.9;
        const xi = Math.round(x);
        const yi = Math.round(y);
        if (xi > 0 && xi < W - 1 && inside(xi, yi)) {
          crease[yi * W + xi] = 1;
          crease[yi * W + xi + side] = crease[yi * W + xi + side] || 2;
        }
      }
    }
    const white: Rgb = [255, 255, 255];
    for (let x = 0; x < W; x++) {
      const top = topAt(x);
      for (let y = Math.max(APEX.y, top); y < WORLD_H; y++) {
        const lit = x > ridge(y);
        // A little darker toward the foot, dithered.
        const low = clamp((y - 170) / 140, 0, 1);
        let col = lit ? pal.lit : pal.shade;
        if (bayer(x, y) < low * 0.55) col = mix(col, pal.gully, 0.45);
        const cr = crease[y * W + x];
        if (cr === 1) col = pal.gully;
        else if (cr === 2) col = mix(col, white, lit ? 0.22 : 0.1);
        const sl = snowLine(x) + (cr ? 14 : 0);
        if (y < sl - 2 || (y < sl + 2 && bayer(x, y) < (sl + 2 - y) / 4)) {
          col = cr === 1 ? pal.snowShade : lit ? pal.snow : pal.snowShade;
        }
        if (r() < 0.008) col = pal.speck;
        if (y === top && lit) col = mix(col, white, 0.35);
        put(peak, x, y, col);
      }
    }
    if (look === 'glacier') {
      // Crevasses: short dark-blue cracks across the ice.
      for (let k = 0; k < 30; k++) {
        let x = 90 + r() * 140;
        let y = 92 + r() * 170;
        const len = 5 + r() * 10;
        const dir = r() < 0.5 ? -1 : 1;
        for (let i = 0; i < len; i++) {
          x += dir;
          y += r() < 0.35 ? 1 : 0;
          if (inside(Math.round(x), Math.round(y))) put(peak, x, y, pal.gully);
        }
      }
    }
    if (look === 'lava' && pal.lava && pal.lava2) {
      // The crater's glow, and two lava streaks down the creases.
      for (let x = APEX.x - 7; x <= APEX.x + 7; x++) {
        for (let y = APEX.y; y < APEX.y + 4; y++) {
          if (inside(x, y)) put(peak, x, y, y === APEX.y + 1 ? pal.lava2 : pal.lava);
        }
      }
      for (const sx of [-1, 1]) {
        let x = APEX.x + sx * 4;
        let y = APEX.y + 4;
        for (let i = 0; i < 80; i++) {
          put(peak, x, y, i % 9 < 7 ? pal.lava : pal.lava2);
          y += 1;
          x += sx * (0.55 + 0.4 * Math.sin(i / 5));
        }
      }
    }
    // The switchback trail, narrowing toward the top.
    const pts: [number, number][] = [[160, WORLD_H]];
    let y = WORLD_H - 4;
    let side = -1;
    while (y > APEX.y + 10) {
      const half = Math.max(4, (y - APEX.y) * 0.62);
      pts.push([APEX.x + side * half * 0.62, y]);
      side *= -1;
      y -= Math.max(11, (y - APEX.y) * 0.26);
    }
    pts.push([APEX.x, APEX.y + 1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i]!;
      const [x1, y1] = pts[i + 1]!;
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
      for (let k = 0; k <= n; k++) {
        const px = x0 + ((x1 - x0) * k) / n;
        const py = y0 + ((y1 - y0) * k) / n;
        TRAIL.push([px, py]);
        if (k % 3 !== 2) put(peak, px, py, pal.trail);
      }
    }
    done(peak);
  }

  // Pines along the bottom, seen as the view starts low.
  const pines = layer(640, 70);
  {
    const pine = (x: number, base: number, h: number, col: Rgb) => {
      const w = Math.max(3, h >> 1);
      const tiers = Math.max(2, Math.floor(h / 6));
      const step = Math.max(1, Math.floor(h / tiers));
      for (let i = 0; i < h; i++) {
        const yy = base - h + i;
        const tp = (i % step) / step;
        const half = Math.floor((((i / h) * w) / 2) * (0.65 + 0.35 * tp)) + (i > 1 ? 1 : 0);
        for (let d = -half; d <= half; d++) put(pines, x + d, yy, col);
      }
    };
    for (let x = 0; x < 640; x += 5)
      pine(x, 60 + Math.round(r() * 4), 22 + Math.round(r() * 22), pal.pine2);
    for (let x = 2; x < 640; x += 7) pine(x, 70, 28 + Math.round(r() * 26), pal.pine);
    done(pines);
  }

  // The party: the title's sprites in their colours, both ways.
  const sprite = (rows: string[], colors: Record<string, string>, flip: boolean) => {
    const c = document.createElement('canvas');
    c.width = rows[0]!.length;
    c.height = rows.length;
    const g = c.getContext('2d')!;
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x]!;
        if (ch === '.' || !colors[ch]) continue;
        g.fillStyle = colors[ch]!;
        g.fillRect(flip ? row.length - 1 - x : x, y, 1, 1);
      }
    });
    return c;
  };
  const party = opts.party.map((m) => {
    const frames = m.kind === 'dog' ? DOG : HUMAN;
    return {
      ...m,
      frames: [false, true].map((flip) => frames.map((f) => sprite(f, m.colors, flip))),
    };
  });
  const leader = opts.party[0]?.color ?? '#E9B44C';
  const cloth = opts.flag ?? clothOf(DEFAULT_FLAG, { party: leader, pass: leader });

  // Sparks: the flag's burst and the grade's fireworks.
  const sparks: Spark[] = [];
  const bursts = new Set<string>();
  const burst = (
    key: string,
    x: number,
    y: number,
    n: number,
    cols: string[],
    power: number,
    world: boolean,
    size: number,
  ) => {
    if (bursts.has(key)) return;
    bursts.add(key);
    const rr = rng(key.length * 97 + n);
    for (let i = 0; i < n; i++) {
      const a = rr() * Math.PI * 2;
      const sp = power * (0.4 + rr() * 0.8);
      sparks.push({
        x,
        y,
        world,
        size,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - power * 0.3,
        c: hex(cols[i % cols.length]!),
        born: null,
        life: 1 + rr() * 0.8,
      });
    }
  };

  const camY = (t: number) => {
    if (abandoned) return 64;
    const u = smooth(clamp(t / TL.pan, 0, 1));
    return 128 * (1 - u) - 14 * u;
  };
  /** After the flag, the view slides right so the summit sits left of the board. */
  const camX = (t: number) => (abandoned ? 76 : 76 * smooth(clamp((t - TL.top - 0.9) / 1.2, 0, 1)));

  const sky = ctx.createImageData(W, H);
  function draw(t: number): void {
    const cy = camY(t);
    const cx = camX(t);
    // The sky: 8 dithered bands, fixed to the view.
    const d = sky.data;
    for (let y = 0; y < H; y++) {
      const f = Math.min(7.999, (y / 175) * 8);
      const band = Math.floor(f);
      const frac = f - band;
      for (let x = 0; x < W; x++) {
        let b = band;
        if (band < 7 && frac > 0.55 && (frac - 0.55) / 0.45 > bayer(x, y)) b++;
        const c = pal.sky[Math.min(7, b)]!;
        const i = (y * W + x) * 4;
        d[i] = c[0];
        d[i + 1] = c[1];
        d[i + 2] = c[2];
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(sky, 0, 0);
    // The sun rising behind the far shoulder, with a dithered glow.
    const sunY = abandoned ? 150 : 96 - 30 * smooth(clamp(t / 4, 0, 1));
    const sx = 244 - cx * 0.2;
    for (let y = Math.floor(sunY - 30); y < sunY + 30; y++) {
      for (let x = Math.floor(sx - 30); x < sx + 30; x++) {
        const dd = Math.hypot(x - sx, y - sunY);
        if (dd < 11) {
          ctx.fillStyle = css(pal.sun);
          ctx.fillRect(x, y, 1, 1);
        } else if (dd < 26 && bayer(x, y) < (1 - (dd - 11) / 15) * 0.55) {
          ctx.fillStyle = css(pal.glow);
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // The layers, nearer ones moving more as the view rises.
    const drift = mod(t * 3, 640);
    const fx = -mod(drift * 0.3 + cx * 0.45, 640);
    const cx2 = -mod(drift * 0.8 + cx * 0.7, 640);
    ctx.drawImage(far.c, fx, -cy * 0.45 - 20);
    ctx.drawImage(far.c, fx + 640, -cy * 0.45 - 20);
    ctx.drawImage(clouds.c, cx2, -cy * 0.7 - 14);
    ctx.drawImage(clouds.c, cx2 + 640, -cy * 0.7 - 14);
    ctx.save();
    ctx.translate(-Math.round(cx), 0);
    ctx.drawImage(peak.c, 0, -cy);
    if (!abandoned) {
      // Snow glints.
      const gr = rng(Math.floor(t * 6));
      for (let k = 0; k < 6; k++) {
        const x = 110 + gr() * 100;
        const y = 70 + gr() * 50;
        if (Math.abs(x - APEX.x) * 1.32 + APEX.y < y - 2) {
          ctx.fillStyle = '#fff';
          ctx.fillRect(x, y - cy, 1, 1);
        }
      }
      // The party climbing the switchbacks, then at the top.
      const prog = 0.5 + 0.5 * smooth(clamp(t / TL.top, 0, 1));
      party.forEach((m, i) => {
        const s = clamp(prog - i * T.climb.behind, 0, 1);
        const at = Math.min(TRAIL.length - 1, Math.floor(s * (TRAIL.length - 1)));
        let [px, py] = TRAIL[at]!;
        if (s >= 1 - i * T.climb.behind - 0.001 && t > TL.top) {
          px = APEX.x + ([-3, 6, -10, 12][i] ?? i * 4);
          py = APEX.y + 1 + Math.abs(px - APEX.x) * 1.32;
        }
        const nx = TRAIL[Math.min(TRAIL.length - 1, at + 3)]![0];
        const flip = nx < px;
        const frames = m.frames[flip ? 1 : 0]!;
        const f = frames[t < TL.top ? mod(Math.floor(t * 6 + i), 2) : 1]!;
        const hop =
          t > TL.top + 0.2 && t < TL.top + 2.5
            ? Math.round(Math.abs(Math.sin((t - TL.top) * 9 + i * 1.3)) * 3)
            : 0;
        ctx.drawImage(f, Math.round(px - f.width / 2), Math.round(py - f.height - cy - hop));
      });
      // The flag the leader plants: the pass's design (55, section 18.2), its pole 4 art pixels taller.
      if (t > TL.top) {
        const up = clamp((t - TL.top) / T.climb.pole, 0, 1);
        const poleH = Math.round(FLAG_POLE * up);
        ctx.fillStyle = '#3a2a1a';
        ctx.fillRect(APEX.x, APEX.y - poleH - cy, 1, poleH);
        if (up >= 1)
          drawCloth(
            ctx,
            opts.flagAt?.(t) ?? cloth,
            APEX.x + 1,
            APEX.y - FLAG_POLE - cy,
            mod(Math.floor(t * 7), 3),
          );
        burst(
          'flag',
          APEX.x + 1 + FLAG_W / 2,
          APEX.y - FLAG_POLE + FLAG_H / 2,
          36,
          ['#fff6e4', '#ffd35a', leader, '#7ac8ff'],
          1.4,
          true,
          1,
        );
      }
      ctx.restore();
    } else {
      ctx.restore();
      // Red rain across the dark mountain, and a lightning flicker now and then.
      const rr = rng(Math.floor(t * 20));
      ctx.fillStyle = 'rgba(255,90,74,.45)';
      for (let k = 0; k < 120; k++) {
        const x = rr() * W;
        const y = mod(rr() * H + t * 160, H);
        // A drop slanted past the left edge is off the canvas, as before.
        ctx.fillRect(Math.round(x - y * 0.25) % W, Math.round(y), 1, 3);
      }
      if (mod(t, T.lightningSec) > T.lightningSec - 0.15) {
        ctx.fillStyle = 'rgba(255,120,100,.18)';
        ctx.fillRect(0, 0, W, H);
      }
    }
    const px2 = -mod(drift * 0.2 + cx * 1.25, 640);
    ctx.drawImage(pines.c, px2, WORLD_H - 70 - cy * 1.25 + 6);
    ctx.drawImage(pines.c, px2 + 640, WORLD_H - 70 - cy * 1.25 + 6);
    // Fireworks for a great grade.
    if (opts.fireworks && t > TL.overall + 0.1) {
      const cols =
        opts.fireworks === 'holo'
          ? ['#ff8ac6', '#ffe27a', '#8af5c8', '#7ac8ff', '#c3a0ff']
          : ['#ffd35a', '#fff6e4', '#ff8a5a'];
      const at: [number, number, number][] = [
        [40, 40, 0],
        [120, 30, 0.35],
        [70, 22, 0.7],
        [140, 60, 1.05],
        [24, 76, 1.4],
        [100, 84, 1.75],
      ];
      at.forEach(([x, y, dl], k) => {
        if (t > TL.overall + 0.1 + dl) burst(`fw${k}`, x, y, 64, cols, 2.6, false, 2);
      });
    }
    // The sparks.
    for (const sp of sparks) {
      if (sp.born === null) sp.born = t;
      const age = t - sp.born;
      if (age > sp.life || age < 0) continue;
      const x = sp.x + sp.vx * age * 30 - (sp.world ? cx : 0);
      const y = sp.y + sp.vy * age * 30 + 18 * age * age - (sp.world ? cy : 0);
      ctx.fillStyle = css(sp.c, 1 - age / sp.life);
      ctx.fillRect(Math.round(x), Math.round(y), sp.size, sp.size);
      if (sp.size > 1 && age < 0.25) {
        ctx.fillStyle = css([255, 255, 255], 0.8);
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }
  }

  return { draw, fired: (key) => bursts.has(key) };
}
