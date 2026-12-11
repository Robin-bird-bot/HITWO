/**
 * Flags that move pixel by pixel (56-custom-black-diamond-and-shop.md,
 * sections 19.5 and 20), from the preview's `FLAG_ANIM` and `partyPixel`
 * (docs/mockups/dec8/tools/player-colors-preview/index.html):
 *
 * - **Fiery, Tie Dye and Icy:** each pixel's color by time.
 * - **Golden, Diamond and Prismatic** (58-hikers-unlocks-and-crafters.md,
 *   section 16; the preview's `goldFlag`, `diamondFlag`, `prismFlag`): a
 *   gleam sweeping across the gold, the gem twinkling with a glint passing,
 *   and the rainbow flowing.
 * - **Nightmare Conqueror** (59-injuries-slots-and-black-diamond.md, section
 *   13; docs/mockups/dec10/tools/player-colors-preview): fire along the
 *   bottom, embers rising through the black, the peak glowing white to red.
 * - **The weather colors** (59, section 14): Rain, Heat Wave, Snow and Wind
 *   on the Party Color flag. Dec 11 (62-posters-covers-and-colors.md,
 *   section 5.5): Rain's streaks of two or three pixels at two speeds over a
 *   darker top; Thunderstorm's darker, slanted rain, every pixel brightening
 *   for `flagBoltFrames` frames at the bolt; Heat Wave's bands wobbling up
 *   and broken into dashes.
 * - **The Party Color flag** in an animated player color: its `r` pixels take
 *   the color's look (flames rising, the rainbow turning, gold's gleam, a
 *   gem's facets by pixel, Opal's hues turning…), and the shine colors (the
 *   gems, Gold, Holographic and Prismatic) add a white glint passing over the
 *   cloth and a pixel twinkling now and then.
 *
 * Each has a still look for reduced motion (and the shop's small cards). Pure:
 * `t` is in seconds; the canvas that draws them is `MovingFlag`.
 */
import { BALANCE } from '../../config/balance';
import { FLAG_PALETTE, type FlagAnim } from '../../content/flags';
import type { PlayerColor } from '../../content/playerColors';

const hsl = (h: number, s: number, l: number) =>
  `hsl(${Math.round(((h % 360) + 360) % 360)},${s}%,${Math.round(l)}%)`;
const rgb = (r: number, g: number, b: number) =>
  `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
const clampInt = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(v)));

const FIRE = ['#7a1a0e', '#c2341a', '#ee6324', '#ffa53a', '#ffd86a', '#fff2b0', '#ffa53a'];
const TIE_DYE = ['#E40303', '#FF8C00', '#FFED00', '#008026', '#004DFF', '#750787'];
const NIGHT = '#1E2A5A';
/** A letter's own color in the still design. */
const own = (ch: string): string => FLAG_PALETTE[ch] ?? '#ffffff';

/** The animated flags: a pixel's color at `t`, from its letter in the still design. */
export const FLAG_ANIM: Readonly<
  Record<FlagAnim, (x: number, y: number, t: number, ch: string) => string>
> = {
  /** Flames rising and flickering against a night sky. */
  fiery(x, y, t) {
    const f = Math.sin(x * 1.7 + t * 9) * 1.2 + Math.sin(x * 0.6 - t * 5.3);
    const h = 7 - y + f;
    return h > 6.2 ? NIGHT : FIRE[clampInt(6.2 - h, 0, 6)]!;
  },
  /** A rainbow spiral round a white heart, turning. */
  tieDye(x, y, t) {
    const dx = x - 5.5;
    const dy = (y - 3.5) * 1.5;
    const d = Math.hypot(dx, dy);
    if (d < 1.2) return '#ffffff';
    const v = ((Math.atan2(dy, dx) / (2 * Math.PI)) * 6 + d * 0.9 - t * 1.5) % 6;
    return TIE_DYE[clampInt((v + 6) % 6, 0, 5)]!;
  },
  /** Pale blue with frost crystals, shimmering. */
  icy(x, y, t, ch) {
    if (ch === 'W') return Math.sin(t * 4 + x + y) > 0.2 ? '#ffffff' : '#d8f3ff';
    const v = Math.sin(t * 2 + x * 0.8 - y * 0.6);
    return v > 0.6 ? '#bfeaff' : ch === 'B' ? '#7ac8ff' : '#8ec9f0';
  },
  /** Golden: a white diagonal gleam at 6 px a second, a lighter edge either side. */
  goldFlag(x, y, t, ch) {
    const band = ((t * 6) % 22) - 5;
    const d = Math.abs(x - y * 0.6 - band);
    if (d < 0.7) return '#ffffff';
    if (d < 1.6) return ch === 'F' ? '#ffffff' : '#ffe89a';
    return own(ch);
  },
  /** Diamond: the gem's white pixels twinkle, and a glint passes at 5 px a second. */
  diamondFlag(x, y, t, ch) {
    if (ch === 'W') return Math.sin(t * 5 + x * 2.1 + y * 3.3) > 0.8 ? '#ffffff' : '#eaf8ff';
    const band = ((t * 5) % 20) - 4;
    return Math.abs(x + y * 0.5 - band) < 0.6 ? '#ffffff' : own(ch);
  },
  /** Prismatic: the rainbow flowing along the diagonal. */
  prismFlag(x, y, t) {
    return hsl(x * 24 + y * 24 - t * 140, 90, 62);
  },
  /**
   * Nightmare Conqueror (59 §13): fiery's flicker held low along the bottom,
   * embers rising through the black, the peak's edge glowing white to red, and
   * its red inside flickering.
   */
  nightmareFlag(x, y, t, ch) {
    const f = Math.sin(x * 1.7 + t * 9) * 0.9 + Math.sin(x * 0.6 - t * 5.3) * 0.6;
    const h = 7 - y + f;
    if (h < 2.4) {
      return ['#fff0a8', '#ffb23a', '#ff6a1f', '#d8283c', '#8e1626'][clampInt(h * 1.7, 0, 4)]!;
    }
    if (ch === 'K' && y < 6 && (((x * 5 + Math.floor(y + t * 4) * 3) % 23) + 23) % 23 === 0) {
      return '#ff6a1f';
    }
    if (ch === 'W') {
      const g = (Math.sin(t * 2.2 + x * 0.6) + 1) / 2;
      return g > 0.6 ? '#ffffff' : g > 0.3 ? '#ffd0c0' : '#ff8a6a';
    }
    if (ch === 'a') return Math.sin(t * 3 + x + y) > 0.5 ? '#ff4a3a' : '#c21f2e';
    return own(ch);
  },
};

const FIERY_ROWS = [
  '#fff0a8',
  '#ffd257',
  '#ff9b2f',
  '#ff9b2f',
  '#f0602a',
  '#f0602a',
  '#d23a1a',
  '#8e1a10',
];

/**
 * A gem's facet at a pixel (58, section 18): its five facets cut across the
 * cloth, from the preview's `partyPixel`.
 */
const facetAt = (c: PlayerColor, x: number, y: number): string =>
  c.facets?.[(x * 3 + y * 5 + (x > 5 ? 2 : 0) + (y > 3 ? 1 : 0)) % 5] ?? c.shade;

/** Opal's milky pastel at a pixel, its hues turned `turn` degrees. */
const opalAt = (x: number, y: number, turn: number): string => hsl(x * 40 + y * 25 + turn, 80, 88);

/** A moving flag's frames a second (`MovingFlag`'s clock; the wave keeps its own 7). */
export const MOVING_FLAG_FPS = 24;

/** A hex color `k` of the way to white: the lightning's flash. */
function toWhite(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => c + (255 - c) * k;
  return rgb(mix((n >> 16) & 255), mix((n >> 8) & 255), mix(n & 255));
}

/** One depth of falling streaks: how fast (px a second), how long, and its color. */
interface RainDepth {
  speed: number;
  /** Pixels between one streak's start and the next's in a column. */
  gap: number;
  long: number;
  color: string;
}

/**
 * The rain at a pixel (62 §5.5), or null between streaks: each column is near
 * (fast, bright, three pixels) or far (slower, dimmer, two or three), started
 * at its own place; `slant` columns to the left for each pixel down.
 */
function streakAt(
  x: number,
  y: number,
  t: number,
  near: RainDepth,
  far: RainDepth,
  slant: number,
): string | null {
  const col = x + Math.floor(y * slant) + 12;
  const isNear = (col * 7 + 3) % 5 < 2;
  const d = isNear ? near : far;
  const long = isNear ? d.long : d.long - ((col * 5) % 3 === 0 ? 0 : 1);
  const head = ((col * 37) % d.gap) + t * d.speed;
  const behind = (((head - y) % d.gap) + d.gap) % d.gap;
  return behind < long ? d.color : null;
}

/** Downpour on the flag (62 §5.1): a darker top under the cloud, then the rain's blues. */
const RAIN_ROWS = [
  '#1d2e42',
  '#24384f',
  '#2f4966',
  '#3c5a7c',
  '#3c5a7c',
  '#4a6b8f',
  '#587da3',
  '#587da3',
];
const RAIN_NEAR: RainDepth = { speed: 16, gap: 11, long: 3, color: '#e4f0ff' };
const RAIN_FAR: RainDepth = { speed: 9, gap: 13, long: 3, color: '#9fbfe0' };
const rainPixel = (x: number, y: number, t: number): string =>
  streakAt(x, y, t, RAIN_NEAR, RAIN_FAR, 0) ?? RAIN_ROWS[clampInt(y, 0, 7)]!;

/** Thunderstorm on the flag (62 §5.2): darker still, the rain heavier and slanted. */
const STORM_ROWS = [
  '#111b28',
  '#16233a',
  '#1b2a3c',
  '#243b54',
  '#31506f',
  '#31506f',
  '#3e5f82',
  '#4c7096',
];
const STORM_NEAR: RainDepth = { speed: 20, gap: 9, long: 3, color: '#e4f0ff' };
const STORM_FAR: RainDepth = { speed: 12, gap: 10, long: 3, color: '#a9c2de' };
function stormPixel(x: number, y: number, t: number, flash: boolean): string {
  const c = streakAt(x, y, t, STORM_NEAR, STORM_FAR, 0.5) ?? STORM_ROWS[clampInt(y, 0, 7)]!;
  return flash ? toWhite(c, 0.55) : c;
}

/**
 * The bolt's moment (62 §5.2): the last `flagBoltFrames` frames of each
 * `thunderBolt` loop.
 */
const boltAt = (t: number): boolean => {
  const C = BALANCE.cosmetics.colors;
  const loop = C.loopSec.thunderBolt;
  return ((t % loop) + loop) % loop >= loop - C.flagBoltFrames / MOVING_FLAG_FPS;
};

/** Heat Wave's two depths of hot air (62 §5.3): rising, sliding sideways, in dashes. */
const HEAT_DEPTHS = [
  { gap: 4, rise: 3, slide: 4, dash: 6, off: 2, color: '#fff3c4' },
  { gap: 5, rise: 2, slide: -3, dash: 5, off: 2, color: '#ffe08a' },
] as const;

/** Heat Wave's bands, gold at the top to red at the bottom (59 §14). */
const HEAT_ROWS = [
  '#ffd27a',
  '#ffb347',
  '#ff8a3a',
  '#f0642a',
  '#d8481f',
  '#b8301a',
  '#b8301a',
  '#b8301a',
];

/** Heat Wave at a pixel: its bands' rows, and over them the hot air's dashes. */
function heatPixel(x: number, y: number, t: number): string {
  for (const [i, d] of HEAT_DEPTHS.entries()) {
    const wobble = Math.sin(x * 0.9 + t * 5 + i * 2) * 0.6;
    const at = (((y + t * d.rise + wobble + i * 2) % d.gap) + d.gap) % d.gap;
    if (at >= 0.75) continue;
    const along = (((Math.floor(x + t * d.slide) + i * 3) % d.dash) + d.dash) % d.dash;
    if (along < d.dash - d.off) return d.color;
  }
  return HEAT_ROWS[clampInt(y, 0, 7)]!;
}

/** A still look per pixel for each animated color (reduced motion). */
function stillPixel(c: PlayerColor, x: number, y: number): string {
  switch (c.look) {
    case 'gem':
      return facetAt(c, x, y);
    case 'opal':
      return opalAt(x, y, 0);
    case 'prism':
      return hsl(x * 30, 85, 70);
    case 'fiery':
      return FIERY_ROWS[clampInt(y, 0, 7)]!;
    case 'gold':
      return (x + y) % 5 === 0 ? '#fff1b0' : y < 3 ? '#e9b84a' : '#c9952a';
    case 'galaxy':
      return (x * 7 + y * 3) % 11 === 0 ? '#ffffff' : y < 4 ? '#3a2a8a' : '#24185a';
    case 'frost':
      return (x + y * 2) % 7 === 0 ? '#e9fbff' : y < 4 ? '#a9e2f5' : '#6cbbe3';
    case 'trippy':
      return hsl(x * 30 + y * 45, 100, 58);
    case 'holo':
      return hsl(x * 22 + y * 14, 70, 86);
    case 'toxic':
      return y < 3 ? '#c6ff3a' : y < 6 ? '#6ee01a' : '#2a7a00';
    case 'lavaLamp':
      return Math.hypot(x - 4, y - 4) < 2.4 ? '#ff4fa3' : (x + y) % 2 ? '#7a1f8a' : '#8f2380';
    case 'electric':
      return (y + x) % 3 ? '#1f4aa8' : '#16388a';
    case 'neon':
      return x < 6 ? '#ff2bd6' : '#00e5ff';
    case 'ocean':
      return y % 4 < 1 ? '#bfe9ff' : y % 4 < 2 ? '#3fa9e0' : y % 4 < 3 ? '#1a6fb8' : '#0b3d78';
    case 'aurora':
      return x < 3 ? '#19c48a' : x < 6 ? '#2be0c8' : x < 9 ? '#6a5cff' : '#d16bff';
    // The weather colors (59 §14).
    case 'rain':
      return rainPixel(x, y, 0);
    case 'thunderstorm':
      return stormPixel(x, y, 0, false);
    case 'heatwave':
      return heatPixel(x, y, 0);
    case 'snow':
      return (x * 7 + y * 5) % 13 === 0 ? '#ffffff' : y < 4 ? '#a9cde9' : '#cfe4f4';
    case 'wind':
      return (y === 2 || y === 5) && (x + y * 3) % 8 < 3 ? '#eefaf6' : '#5fa6a0';
    default:
      return c.shade;
  }
}

/** A player color at one pixel of the Party Color flag at `t` (still: its still look). */
export function partyPixel(
  c: PlayerColor,
  x: number,
  y: number,
  t: number,
  still: boolean,
): string {
  if (!c.look) return c.shade;
  if (still) return stillPixel(c, x, y);
  switch (c.look) {
    // The facets hold; the shine's glint band passes over them (`shinePixel`).
    case 'gem':
      return facetAt(c, x, y);
    case 'opal':
      return opalAt(x, y, (t * 360) / BALANCE.cosmetics.colors.loopSec.opalHues);
    case 'prism':
      return hsl(x * 26 + y * 10 + t * 120, 88, 68);
    case 'trippy': {
      const d = Math.hypot(x - 5.5, (y - 3.5) * 1.4);
      const a = Math.atan2(y - 3.5, x - 5.5);
      return hsl(d * 50 + a * 57 - t * 260, 100, 58);
    }
    case 'toxic': {
      const b = (x * 3 + Math.floor(y + t * 4)) % 9 === 0;
      if (b) return '#f2ffa0';
      return y + Math.sin(x + t * 3) * 0.6 < 3 ? '#c6ff3a' : y < 6 ? '#6ee01a' : '#2a7a00';
    }
    case 'lavaLamp': {
      const b1 =
        Math.hypot(x - (4 + Math.sin(t * 0.7) * 3), y - (4 + Math.cos(t * 0.5) * 2.5)) < 2.4;
      const b2 = Math.hypot(x - (8 + Math.cos(t * 0.6) * 2.5), y - (4 + Math.sin(t * 0.8) * 3)) < 2;
      return b1 ? '#ff4fa3' : b2 ? '#ffb02e' : (x + y) % 2 ? '#7a1f8a' : '#8f2380';
    }
    case 'electric': {
      const bolt = Math.abs(((x * 1.3 + y * 0.9 + Math.floor(t * 8) * 2.7) % 7) - 3.5) < 0.6;
      return bolt ? '#e6f9ff' : (y + x) % 3 ? '#1f4aa8' : '#16388a';
    }
    case 'neon': {
      const k = (Math.sin(t * 6) + 1) / 2;
      return hsl((x * 18 + t * 90) % 360 > 180 ? 300 : 190, 100, 50 + k * 12);
    }
    case 'ocean': {
      const w = (((y + Math.sin(x * 0.8 + t * 3) * 1.2) % 4) + 4) % 4;
      return w < 0.8 ? '#bfe9ff' : w < 2 ? '#3fa9e0' : w < 3 ? '#1a6fb8' : '#0b3d78';
    }
    case 'aurora': {
      const v = Math.sin(x * 0.5 + t * 1.2 + y * 0.3);
      return v > 0.5 ? '#2be0c8' : v > 0 ? '#19c48a' : v > -0.5 ? '#6a5cff' : '#d16bff';
    }
    case 'holo': {
      const v = (((x + y - t * 6) % 10) + 10) % 10;
      return v < 1.2 ? '#ffffff' : hsl(x * 22 + y * 14 + t * 60, 70, 86);
    }
    case 'fiery': {
      const flick = Math.sin(x * 1.7 + t * 9) * 1.2 + Math.sin(x * 0.6 - t * 5.3);
      return FIERY_ROWS[Math.max(0, Math.min(7, Math.round(y + flick)))]!;
    }
    case 'gold': {
      const band = ((t * 7) % 24) - 6;
      const d = Math.abs(x + y * 0.6 - band);
      return d < 0.8
        ? '#fff6cf'
        : d < 1.8
          ? '#f6d77a'
          : y < 3
            ? '#e9b84a'
            : y < 6
              ? '#d4a236'
              : '#b9851f';
    }
    case 'galaxy': {
      const tw = Math.sin(t * 3 + x * 13.1 + y * 7.7);
      if ((x * 7 + y * 3) % 11 === 0 && tw > -0.2) return tw > 0.6 ? '#ffffff' : '#cfc6ff';
      const k = (x + y + Math.sin(t * 0.8) * 3) / 19;
      return rgb(22 + 70 * k, 15 + 30 * k, 56 + 90 * k);
    }
    case 'frost': {
      const s = Math.sin(t * 2 + x * 0.9 - y * 0.7);
      if ((x * 5 + y * 3 + Math.floor(t * 2)) % 17 === 0) return '#ffffff';
      return s > 0.5 ? '#c9f1ff' : s > -0.3 ? '#9edcf2' : '#6cbbe3';
    }
    // The weather colors (59 §14).
    case 'rain':
      return rainPixel(x, y, t);
    case 'thunderstorm':
      return stormPixel(x, y, t, boltAt(t));
    case 'heatwave':
      return heatPixel(x, y, t);
    case 'snow': {
      // Flakes drifting down.
      if ((((x * 7 + Math.floor(y - t * 3) * 5) % 13) + 13) % 13 === 0) return '#ffffff';
      return y < 4 ? '#a9cde9' : '#cfe4f4';
    }
    case 'wind': {
      // Two gusts streaking left to right.
      if ((y === 2 || y === 5) && (((x - Math.floor(t * 14) + y * 3) % 8) + 8) % 8 < 3) {
        return '#eefaf6';
      }
      return y < 4 ? '#4f9690' : '#69b3aa';
    }
  }
}

/**
 * The shine over a shiny color's cloth at `t` (the gems, Gold, Holographic
 * and Prismatic): a white diagonal glint passing, and a pixel twinkling now
 * and then. Null where neither is.
 */
export function shinePixel(x: number, y: number, t: number): string | null {
  const band = ((t * 6) % 20) - 4;
  if (Math.abs(x - y * 0.5 - band) < 0.7) return '#ffffff';
  if ((x * 7 + y * 5 + Math.floor(t * 3)) % 23 === 0) return '#fffbe6';
  return null;
}
