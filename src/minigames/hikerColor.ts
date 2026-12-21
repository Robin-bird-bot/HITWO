/**
 * A hiker's color in a minigame, step by step (58-hikers-unlocks-and-crafters.md,
 * section 19; calmer in 76-daily-paths-geocache-and-gallery.md, section 4):
 * every game draws a hiker in `MinigameHiker.color`, their spot's still
 * shade; with `colorId`, an animated player color moves, slowly.
 *
 * - **Solids:** the shade.
 * - **Animated colors:** one slow cycle through their keys (`PlayerColor.keys`)
 *   every [8] s, in [24] steps. Each key is pulled toward the still shade
 *   ([40]% for the weather colors, [15]% for the rest), and the steps blend
 *   neighboring keys by smoothstep.
 * - **Shine colors** (the gems, Gold, Holographic, Prismatic): a soft [0.6] s
 *   fade to [50]% of their light facet every [5] s.
 * - **Lighter:** only the keys, pulled, each held for the cycle ÷ keys.
 * - **Reduced motion:** the shade.
 *
 * Pure: `frame` counts steps (one every cycle ÷ steps); `useMinigameColor`
 * ticks it. Every color `hikerColorAt` can return is in `hikerColorFrames`.
 */
import { BALANCE } from '../config/balance';
import { PLAYER_COLOR_BY_ID, type PlayerColor } from '../content/playerColors';
import type { MinigameHiker } from './types';

const C = BALANCE.minigames.hikerColors;

type Colored = Pick<MinigameHiker, 'color' | 'colorId'>;

/** Seconds per step of the clock. */
export const STEP_SEC = C.cycleSec / C.steps;

const colorOf = (h: Colored): PlayerColor | undefined =>
  h.colorId ? PLAYER_COLOR_BY_ID[h.colorId] : undefined;

/** A shine color's light facet: its own, or a gem's first. */
const flashOf = (c: PlayerColor): string | undefined =>
  c.shine ? (c.flash ?? c.facets?.[0]) : undefined;

/** Does this hiker's color move in a minigame (an animated or shine color)? */
export const colorMoves = (h: Colored): boolean => {
  const c = colorOf(h);
  return !!c && (!!c.keys?.length || !!flashOf(c));
};

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** `a` toward `b` by `t` (0–1), as `#rrggbb`: the one rounding every step shares. */
export function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  const ch = (x: number, y: number) =>
    Math.round(x + (y - x) * t)
      .toString(16)
      .padStart(2, '0');
  return `#${ch(ar, br)}${ch(ag, bg)}${ch(ab, bb)}`;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** A key pulled toward the color's still shade. */
const pulled = (c: PlayerColor, key: string): string =>
  mixHex(key, c.shade, c.weather ? C.pull.weather : C.pull.other);

const stepOf = (frame: number) => ((frame % C.steps) + C.steps) % C.steps;

/** Is step `frame` in a shine color's fade (the first [0.6] s of every [5] s)? */
export function inFlash(frame: number): boolean {
  const t = frame * STEP_SEC;
  const into = t - Math.floor(t / C.shine.everySec + 1e-9) * C.shine.everySec;
  return into < C.shine.fadeSec - 1e-9;
}

/** A shine color's fade: its shade [50]% of the way to its light facet. */
const flashColor = (c: PlayerColor, flash: string): string => mixHex(c.shade, flash, C.shine.depth);

/** An animated color at step `frame`: blended keys, or under Lighter the key held. */
function keyAt(c: PlayerColor, keys: readonly string[], frame: number, light: boolean): string {
  const at = (stepOf(frame) / C.steps) * keys.length;
  const i = Math.floor(at + 1e-9) % keys.length;
  if (light) return pulled(c, keys[i]!);
  const f = at - Math.floor(at + 1e-9);
  return mixHex(pulled(c, keys[i]!), pulled(c, keys[(i + 1) % keys.length]!), smooth(f));
}

/**
 * The color to draw a hiker in at step `frame`. Reduced motion: their still
 * shade; Lighter: the keys only.
 */
export function hikerColorAt(h: Colored, frame: number, reduced = false, light = false): string {
  const c = colorOf(h);
  if (!c || reduced) return h.color;
  const flash = flashOf(c);
  if (flash && inFlash(frame)) return flashColor(c, flash);
  const keys = c.keys;
  if (keys?.length) return keyAt(c, keys, frame, light);
  return h.color;
}

/**
 * Every color a hiker can be drawn in (their shade, each step and the fade):
 * a game's tinted sprites are made once per color and kept. Lighter: the
 * keys only, so fewer tints.
 */
export function hikerColorFrames(h: Colored, reduced = false, light = false): string[] {
  const c = colorOf(h);
  if (!c || reduced) return [h.color];
  const flash = flashOf(c);
  const keys = c.keys ?? [];
  const steps = keys.length
    ? light
      ? keys.map((k) => pulled(c, k))
      : Array.from({ length: C.steps }, (_, s) => keyAt(c, keys, s, false))
    : [];
  return [...new Set([h.color, ...steps, ...(flash ? [flashColor(c, flash)] : [])])];
}
