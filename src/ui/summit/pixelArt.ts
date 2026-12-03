/**
 * The pixel-art helpers Summit Reached and Hike Abandoned draw with
 * (43-phase-12f.md, section 12): kept from the retired pixel-art title
 * (39-phase-12c.md, section 24; retired by 46-menu-and-trail-passes.md).
 * Everything is drawn at 320 × 200 art pixels and shown at 5×.
 *
 * UI code (not the engine), so its own small seeded generator is fine here.
 */

export const ART_W = 320;
export const ART_H = 200;
/** Stage pixels per art pixel. */
export const SCALE = 5;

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

export const smooth = (u: number) => u * u * (3 - 2 * u);

/** A periodic line: a sum of sines that repeats every `wrap` pixels. */
export function wave(r: Rand, wrap: number, terms: readonly [number, number][]) {
  const ph = terms.map(() => r() * Math.PI * 2);
  return (x: number) =>
    terms.reduce(
      (s, [cycles, amp], k) => s + amp * Math.sin((x / wrap) * cycles * Math.PI * 2 + ph[k]!),
      0,
    );
}

/** Hikers and dogs (generic ones, not the game's hikers; Summit Reached draws the party with them). */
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
