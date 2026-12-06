/**
 * Incoming Bike!'s pixel art (50-gallery-mode-fixes-and-new-looks.md,
 * section 10; mock-up `docs/mockups/dec6/incoming-bike/dodging.png`, drawn by
 * `tools/art/dec6/cliffbike.py`'s `incoming_bike`): the trail toward a far
 * point as a PNG layer, and what moves on it as rows, in scene units.
 *
 * - **The pines** come nearer as the hiker walks the trail, growing as they
 *   near: the mock-up's four rows (`pine()`, ported pixel for pixel) at any
 *   depth in between. Still (Reduced Motion), they're the mock-up's rows.
 * - **The bikers** ride from the far point at the hiker, bigger as they come
 *   (whole and half pixel steps). Only the drawing follows the far point: the
 *   logic's lanes and timing are as they were.
 * - **The key bubble** sits above its biker with a fixed ring round it and
 *   the closing ring, in the hiker's color, outside it.
 * - **The hiker** is the mock-ups' chunky hiker seen from behind.
 */
import { asset } from '../../../config/assets';
import { LCD_GREENS, MISTAKE_RED, MISTAKE_RED_DARK } from '../../../minigames/palette';
import { hikerColors, SKIN, type PixelArt, type PixelColors } from '../shell/pixelSprites';

const G = LCD_GREENS;

/** The trail, the woods' ground and the far hills (`layers_games3.py`'s `bike_trail`), 320 × 240. */
export const TRAIL_LAYER = asset('minigames/incoming-bike/trail.png');

/** The far point the trail runs to and the bikes ride from. */
export const VANISH = { x: 160, y: 62 } as const;

/** The trail's half width at a height, as the layer draws it (4 at the far point, 66 at y 200). */
export const trailHalf = (y: number): number => 4 + ((y - VANISH.y) * 62) / 138;

// ── The pines ────────────────────────────────────────────────────────────────

/**
 * The mock-up's rows of pines, far to near: base, height, gap between pines,
 * and the first's distance from the middle. The last row is past them, off
 * both sides of the screen, so the nearest row slides out as it passes and a
 * still shows only the mock-up's four.
 */
const PINE_ROWS = [
  { base: 72, h: 12, gap: 9, off: 26 },
  { base: 92, h: 18, gap: 13, off: 54 },
  { base: 124, h: 28, gap: 19, off: 82 },
  { base: 170, h: 44, gap: 29, off: 110 },
  { base: 216, h: 60, gap: 40, off: 184 },
] as const;
const PER_SIDE = 6;

/** How fast the rows come nearer (rows a second). */
export const PINE_ROWS_PER_SEC = 0.35;

type Row = { base: number; h: number; gap: number; off: number };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** A row at depth `r` (0 to 3 are the mock-up's; from −0.5 a new row grows out of the far point; past 3 it slides out to the sides). */
function rowAt(r: number): Row {
  const first = PINE_ROWS[0];
  if (r < 0) {
    const k = Math.max(0, 1 + 2 * r);
    return {
      base: first.base + 20 * r,
      h: first.h * k,
      gap: first.gap + 4 * r,
      off: first.off + 28 * r,
    };
  }
  const i = Math.min(Math.floor(r), PINE_ROWS.length - 2);
  const a = PINE_ROWS[i]!;
  const b = PINE_ROWS[i + 1]!;
  const k = r - i;
  return {
    base: lerp(a.base, b.base, k),
    h: lerp(a.h, b.h, k),
    gap: lerp(a.gap, b.gap, k),
    off: lerp(a.off, b.off, k),
  };
}

export interface Pine {
  x: number;
  base: number;
  h: number;
  color: string;
}

/**
 * The pines when the rows have come `shift` rows nearer (0: the mock-up's
 * rows), far to near, in the mock-up's order. Rows alternate G3 and G4.
 */
export function pinesAt(shift: number): Pine[] {
  const n0 = Math.floor(shift);
  const f = shift - n0;
  const out: Pine[] = [];
  for (let n = -1; n <= 6; n++) {
    const r = n + f;
    if (r < -0.5) continue;
    const row = rowAt(r);
    const h = Math.round(row.h);
    const base = Math.round(row.base);
    if (h < 1 || base - h >= 200) continue;
    const color = (((n - n0) % 2) + 2) % 2 ? G[4]! : G[3]!;
    for (const side of [-1, 1]) {
      for (let k = 0; k < PER_SIDE; k++) {
        const x = Math.round(160 + side * (row.off + k * row.gap));
        // Kept while any of it shows (a pine is at most 11 wide), so none pops at the sides.
        if (x >= -5 && x <= 325) out.push({ x, base, h, color });
      }
    }
  }
  return out;
}

const pineCache = new Map<number, string>();

/**
 * A pine `h` tall as a path from its base's middle (`games.py`'s `pine()`):
 * rows widening down in steps, at most 11 wide. Its trunk is `pineTrunk`.
 */
export function pinePath(h: number): string {
  let d = pineCache.get(h);
  if (d === undefined) {
    d = '';
    let j = 0;
    while (j < h) {
      const half = Math.max(1, Math.floor((j * 5) / h) + (j % 5 > 2 ? 1 : 0));
      let end = j + 1;
      while (end < h && Math.max(1, Math.floor((end * 5) / h) + (end % 5 > 2 ? 1 : 0)) === half)
        end++;
      d += `M${-half} ${j - h}h${2 * half + 1}v${end - j}h${-(2 * half + 1)}z`;
      j = end;
    }
    pineCache.set(h, d);
  }
  return d;
}

/** The trunk under a pine: 3 pixels, fewer on a pine just growing in. */
export const pineTrunk = (h: number): number => Math.min(3, Math.max(1, Math.round(h / 4)));

export const PINE_TRUNK_COLOR = G[2]!;

// ── The bikers ──────────────────────────────────────────────────────────────

/** `cliffbike.py`'s biker, 12 × 17, from the front: helmet, face, handlebars, jersey, the wheel. */
export const BIKER: readonly string[] = [
  '....aaaa....',
  '...abbbba...',
  '...acccca...',
  '....acca....',
  'aaaaaaaaaaaa',
  '.a.addda.a..',
  '...addda....',
  '...addda....',
  '...aeeea....',
  '....aea.....',
  '....aea.....',
  '....afa.....',
  '...affffa...',
  '...affffa...',
  '...affffa...',
  '....afa.....',
  '....aaa.....',
];
export const BIKER_W = 12;
export const BIKER_H = 17;
export const BIKER_COLORS: PixelColors = {
  a: G[1],
  b: G[4],
  c: SKIN,
  d: G[5],
  e: G[3],
  f: G[2],
};

export interface BikePlace {
  /** The middle of the wheel, and the bottom of the sprite. */
  cx: number;
  bottom: number;
  /** 1 far off, up to 2 near (half steps). */
  scale: number;
}

/**
 * Where a bike is drawn, `p` of the way down the trail (`bikeAt`: 0 at the
 * far point, 1 at the hiker, more as it rides past), on its lane's side.
 * Through the mock-up's two bikers: 1× with its wheel at y 93, 2× at y 138.
 */
export function bikePlace(p: number, lane: -1 | 0 | 1): BikePlace {
  const bottom = VANISH.y + 2 + 124 * Math.max(0, p) ** 1.25;
  const scale = Math.min(2, Math.max(1, Math.floor((1 + (bottom - 93) / 45) * 2) / 2));
  const cx = 160 + lane * trailHalf(bottom) * 0.5;
  return { cx: Math.round(cx), bottom: Math.round(bottom), scale };
}

/** The sprite's top-left at a place. */
export const bikerAt = (b: BikePlace): { x: number; y: number } => ({
  x: Math.round(b.cx - (BIKER_W / 2) * b.scale),
  y: Math.round(b.bottom - BIKER_H * b.scale),
});

/** The mock-up's dust off the near biker's wheel (2×), scaled to the biker: [dx, dy] from the sprite's top-left. */
const DUST_2X: readonly (readonly [number, number])[] = [
  [-6, 32],
  [26, 32],
  [-10, 28],
  [30, 28],
  [-3, 35],
  [24, 35],
];

/** The dust puffs behind a biker (G9); `frame` makes some flicker out (0 shows them all). */
export function dustAt(b: BikePlace, frame = 0): { x: number; y: number; w: number; h: number }[] {
  const { x, y } = bikerAt(b);
  const k = b.scale / 2;
  return DUST_2X.filter((_, i) => frame === 0 || (i + frame) % 3 !== 0).map(([dx, dy]) => ({
    x: x + Math.round(dx * k),
    y: y + Math.round(dy * k),
    w: Math.max(1, Math.round(3 * k)),
    h: Math.max(1, Math.round(2 * k)),
  }));
}

// ── The key bubble and its rings ────────────────────────────────────────────

/** A bubble 16 wide for one key, 12 more for each other key; 16 tall. */
export const bubbleWidth = (keys: number): number => 16 + 12 * (Math.max(1, keys) - 1);
export const BUBBLE_H = 16;
/** The fixed ring round a bubble, and how much wider the closing ring starts. */
export const innerRing = (keys: number): number => 10 + 6 * (Math.max(1, keys) - 1);
export const RING_TRAVEL = 14;

/**
 * The bubble's middle: 18 above its biker's head (the mock-up's), off to its
 * lane's side when two come at once, and kept clear of the top bar.
 */
export function bubbleAt(b: BikePlace, lane: -1 | 0 | 1): { cx: number; cy: number } {
  const top = b.bottom - BIKER_H * b.scale;
  return {
    cx: Math.max(30, Math.min(290, Math.round(b.cx + lane * 18))),
    cy: Math.max(46, Math.round(top - 18)),
  };
}

// ── The hiker, from behind ──────────────────────────────────────────────────

/**
 * The chunky hiker (`CHUNKY_HIKER`) seen from behind, in the same style: hat
 * in their color, hair, ears, both arms, and the pack on their back. 18 × 34;
 * its (x, y) is the mock-ups' (the middle is x + 6.5, the feet at y + 30).
 */
export const HIKER_BACK: PixelArt = {
  ox: 2,
  oy: 3,
  rows: [
    '......cccccc......',
    '......cccccc......',
    '......cccccc......',
    '.....oooooooo.....',
    '.....oooooooo.....',
    '......oooooo......',
    '.....ohhhhhho.....',
    '.....ohhhhhho.....',
    '....sohhhhhhos....',
    '.....ohhhhhho.....',
    '.....ohhhhhho.....',
    '.....osssssso.....',
    '......oooooo......',
    '....oooooooooo....',
    '...occoooooocco...',
    'cccoccoppppoccoccc',
    'cccoccoppppoccoccc',
    'cccoccooooooccoccc',
    'cccoccoppppoccoccc',
    'cccoccoppppoccoccc',
    'cccoccoppppoccoccc',
    'cccoccoppppoccoccc',
    'cccoccooooooccoccc',
    '...occcccccccco...',
    '....oooooooooo....',
    '.....lll..lll.....',
    '.....lll..lll.....',
    '.....lll..lll.....',
    '.....lll..lll.....',
    '.....lll..lll.....',
    '.....lll..lll.....',
    '.....lll..lll.....',
    '....oooo..oooo....',
    '....oooo..oooo....',
  ],
};

/** The back view's palette in a hiker's color: the chunky hiker's, and their hair. */
export const backColors = (color: string): PixelColors => ({ ...hikerColors(color), h: G[2] });

/** Where the hiker stands (the mock-up's), and their shadow under them. */
export const HIKER_SPOT = { x: 154, y: 158 } as const;

// ── Hearts ──────────────────────────────────────────────────────────────────

/** `cliffbike.py`'s pixel heart, 7 × 6. */
export const HEART: readonly string[] = [
  '.aa.aa.',
  'abbabba',
  'abbbbba',
  '.abbba.',
  '..aba..',
  '...a...',
];
/** A heart left (red: a heart is a hit taken or to take) and one lost. */
export const HEART_ON: PixelColors = { a: MISTAKE_RED_DARK, b: MISTAKE_RED };
export const HEART_OFF: PixelColors = { a: G[4], b: G[7] };

/** The hearts' x, right-aligned as in the mock-up (3 hearts: 282, 292, 302), at y 24. */
export const heartXs = (n: number): number[] =>
  Array.from({ length: n }, (_, k) => 312 - 10 * (n - k));
export const HEART_Y = 24;
