/**
 * Floor Is Lava's new look (50-gallery-mode-fixes-and-new-looks.md, section
 * 10; mock-up `docs/mockups/dec6/floor-is-lava/climbing.png`): the layers
 * `tools/art/dec6/layers_games2.py` draws, and the pieces that move as pixels.
 * The lava itself is Wyatt's magma (section 9, `MagmaPattern`).
 */
import { asset } from '../../../config/assets';
import { BALANCE } from '../../../config/balance';
import { g } from '../../../minigames/greens';
import { MAGMA } from '../../../minigames/palette';
import type { PixelColors } from '../shell/pixelSprites';
import type { Px } from '../shell/pixelPlacement';

export const LAVA_ART = {
  /** The rock shaft: the back wall and the side walls, repeating going up. */
  shaft: asset('minigames/floor-is-lava/shaft.png'),
  /** The sky over the rim, its grass and the flag. */
  rim: asset('minigames/floor-is-lava/rim.png'),
  /** The heat glowing on the wall over the lava. */
  heat: asset('minigames/floor-is-lava/heat.png'),
} as const;

/**
 * The layers' sizes. They fit balance.ts's shaft (`left` 10, `width` 300):
 * the shaft tile is the whole screen across and repeats every `SHAFT.h`; the
 * rim's row `line` is the rim; the heat's row `up` is the lava's top.
 */
export const SHAFT = { w: 320, h: 180 } as const;
export const RIM = { x: 10, w: 300, h: 64, line: 62 } as const;
export const HEAT = { x: 10, w: 300, h: 40, up: 38 } as const;

/** Where the world's view starts on screen (under the HUD), and how tall it is. */
export const TOP = 22;
const VIEW = 172;

/** The camera (world y at the view's top), a whole unit at a time so the pixel art stays crisp. */
export const camOf = (s: { height: number; y: number }): number =>
  Math.round(Math.max(-30, Math.min(s.height + 40 - VIEW, s.y - 110)));

/** The climber at half the mock-ups' size: as tall as before, on the logic's 8 × 12. */
export const CLIMBER_SCALE = 0.5;

/**
 * The mock-ups' rock ledge (`rock_ledge` in games.py) at whole units: a lit
 * top, a light row, the rock, a dark underside with cracks, and jagged teeth
 * hanging below. Paths by color, back to front.
 */
export function rockLedge(x: number, y: number, w: number, h: number): Px[][] {
  const dark: Px[] = [{ x: x + 2, y: y + h - 1, w: w - 4 }];
  for (let k = x + 4; k < x + w - 3; k += 9) dark.push({ x: k, y: y + 3 }, { x: k + 1, y: y + 4 });
  for (let k = x + 2; k < x + w - 2; k += 4)
    dark.push({ x: k, y: y + h, w: 2, h: 1 + ((k - x) % 3) });
  return [[{ x: x + 1, y, w: w - 2 }], [{ x, y: y + 1, w, h: h - 2 }], [{ x, y: y + 1, w }], dark];
}

/** The rock ledge's colors, in `rockLedge`'s order. */
export const LEDGE_COLORS: readonly string[] = [g(6), g(3), g(5), g(2)];

/** A crumbling ledge's mark: two dark cracks through it. */
export function crackMarks(x: number, y: number, w: number): Px[] {
  return [0.3, 0.65].flatMap((f) => {
    const c = x + Math.round(w * f);
    return [
      { x: c, y, h: 2 },
      { x: c + 1, y: y + 2, h: 2 },
      { x: c, y: y + 4 },
    ];
  });
}

/** A sliding ledge's mark: an arrow at each end, pointing out. */
export function slideMarks(x: number, y: number, w: number): Px[] {
  return [
    { x: x + 3, y: y + 3 },
    { x: x + 4, y: y + 2, h: 3 },
    { x: x + 5, y: y + 1, h: 5 },
    { x: x + w - 4, y: y + 3 },
    { x: x + w - 5, y: y + 2, h: 3 },
    { x: x + w - 6, y: y + 1, h: 5 },
  ];
}

/**
 * A spiked ledge's spikes, `up` (0 to 1) of the way out of `most` units:
 * pixel teeth along the top, or, all the way in, the holes they come from.
 */
export function spikeTeeth(
  x: number,
  y: number,
  w: number,
  up: number,
  most: number,
): { teeth: Px[]; holes: Px[] } {
  const n = Math.max(3, Math.floor((w - 4) / 6));
  const step = (w - 4) / n;
  const h = Math.round(most * up);
  const teeth: Px[] = [];
  const holes: Px[] = [];
  for (let i = 0; i < n; i++) {
    const cx = Math.round(x + 2 + step * (i + 0.5));
    if (h < 1) {
      holes.push({ x: cx - 1, y, w: 2 });
      continue;
    }
    for (let r = 0; r < h; r++) {
      const half = Math.min(2, Math.floor(r / 2));
      teeth.push({ x: cx - half, y: y - h + r, w: half * 2 + 1 });
    }
  }
  return { teeth, holes };
}

/** An erupting rock (Tier IV and up): dark rock, hot cracks, in the lava's own colors. */
export const LAVA_ROCK: readonly string[] = [
  '..aaaaa..',
  '.abbbbba.',
  'abbcbbbba',
  'abcbbbcba',
  'abbbdbbba',
  'abbbbbcba',
  'abcbbbbba',
  '.abbcbba.',
  '..aaaaa..',
];
export const LAVA_ROCK_COLORS: PixelColors = {
  a: g(1),
  b: MAGMA.rock,
  c: MAGMA.orange,
  d: MAGMA.yellow,
};

/**
 * Sparks rising off the lava (decorative: none with Reduced Motion). Each is
 * a hot yellow pixel over an orange one, as in the mock-up, climbing and
 * burning out on its own beat. `t` is the time in seconds; `lavaY` the
 * lava's top on screen.
 */
export function sparks(
  t: number,
  lavaY: number,
  left: number,
  width: number,
): { orange: Px[]; yellow: Px[] } {
  const yellow: Px[] = [];
  const orange: Px[] = [];
  for (let i = 0; i < 9; i++) {
    const beat = 1.1 + (i % 4) * 0.3;
    const age = (t / beat + i * 0.37) % 1;
    if (age > 0.85) continue;
    const x = left + 6 + ((i * 89 + 23) % (width - 12));
    const y = Math.round(lavaY - 4 - age * 24);
    yellow.push({ x, y });
    orange.push({ x, y: y + 1 });
  }
  return { orange, yellow };
}

/** The jump's trail: four light dots behind a hiker in the air, away from where they're going. */
export function jumpTrail(x: number, y: number, vx: number, vy: number): Px[] {
  const speed = Math.hypot(vx, vy);
  if (speed < 30) return [];
  const ux = -vx / speed;
  const uy = -vy / speed;
  return [0, 1, 2, 3].map((k) => ({
    x: Math.round(x + ux * (8 + k * 5)),
    y: Math.round(y + uy * (8 + k * 5)),
  }));
}

/**
 * The things to throw rocks at (52, section 6; mock-up
 * `docs/mockups/dec6-evening/floor-is-lava.png`), at the climber's half
 * size: a bat flapping (wings up, wings down), an ember, a diving crow.
 */
export const BAT_UP: readonly string[] = [
  'a.........a',
  'aa..a.a..aa',
  'aaa.aaa.aaa',
  '.aaababaaa.',
  '...aaaaa...',
  '....a.a....',
];
export const BAT_DOWN: readonly string[] = [
  '....a.a....',
  '...aaaaa...',
  '.aaababaaa.',
  'aaaaaaaaaaa',
  'aa..aaa..aa',
  'a.........a',
];
export const BAT_COLORS: PixelColors = { a: g(1), b: g(9) };

export const EMBER: readonly string[] = [
  '..aaa..',
  '.abbba.',
  'abbcbba',
  'abcccba',
  'abbcbba',
  '.abbba.',
  '..aaa..',
];
export const EMBER_COLORS: PixelColors = { a: g(1), b: MAGMA.orange, c: MAGMA.yellow };

export const CROW: readonly string[] = [
  'aa.......aa',
  '.aaa...aaa.',
  '..aaaaaaa..',
  '...aaaaa...',
  '....aba....',
  '....aaa....',
  '.....c.....',
];
export const CROW_COLORS: PixelColors = { a: g(0), b: g(9), c: g(6) };

/** A thrown rock. */
export const THROWN_ROCK: readonly string[] = ['.aa.', 'abba', 'abba', '.aa.'];
export const THROWN_ROCK_COLORS: PixelColors = { a: g(1), b: g(3) };

/**
 * A foe's health pips over its head (52, section 6): `most` 2 × 2 squares,
 * centered on `x` with their bottom at `y`; the first `health` full, the
 * rest empty.
 */
export function healthPips(
  x: number,
  y: number,
  health: number,
  most: number,
): { full: Px[]; empty: Px[] } {
  const w = most * 3 - 1;
  const left = Math.round(x - w / 2);
  const full: Px[] = [];
  const empty: Px[] = [];
  for (let k = 0; k < most; k++)
    (k < health ? full : empty).push({ x: left + k * 3, y: Math.round(y) - 2, w: 2, h: 2 });
  return { full, empty };
}

/** A poof where a foe was: six light pixels spreading out over `share` (0 to 1) of its time. */
export function poofPixels(x: number, y: number, share: number): Px[] {
  const r = 2 + share * 6;
  return Array.from({ length: 6 }, (_, k) => ({
    x: Math.round(x + Math.cos((k * Math.PI) / 3) * r),
    y: Math.round(y + Math.sin((k * Math.PI) / 3) * r),
  }));
}

/**
 * A thrown rock's trail: three light dots where it was a moment ago
 * (decorative: none with Reduced Motion). `sy` puts a world y on screen.
 */
export function thrownTrail(
  r: { x: number; y: number; vx: number; vy: number },
  sy: (y: number) => number,
): Px[] {
  const gravity = BALANCE.minigames.floorIsLava.throwing.gravity;
  return [1, 2, 3].map((k) => {
    const t = k * 0.04;
    return {
      x: Math.round(r.x - r.vx * t),
      y: Math.round(sy(r.y - r.vy * t + (gravity * t * t) / 2)),
    };
  });
}
