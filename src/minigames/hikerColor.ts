/**
 * A hiker's color in a minigame, frame by frame (58-hikers-unlocks-and-crafters.md,
 * section 19): every game draws a hiker in `MinigameHiker.color`, their spot's
 * still shade; with `colorId`, an animated player color moves.
 *
 * - **Solids:** the shade.
 * - **Animated colors:** their keyframes (`PlayerColor.keys`: Fiery's dark
 *   red, red, orange, gold and back; Prismatic's rainbow…), stepped through
 *   [6] times a second.
 * - **Shine colors** (the gems, Gold, Holographic, Prismatic): the shade (or
 *   their keyframes), with a flash of their light facet every [2.6] s.
 * - **Reduced motion:** the shade.
 *
 * Pure: `frame` counts keyframes ([6] a second); `useMinigameColor` ticks it.
 */
import { BALANCE } from '../config/balance';
import { PLAYER_COLOR_BY_ID, type PlayerColor } from '../content/playerColors';
import type { MinigameHiker } from './types';

const C = BALANCE.minigames.hikerColors;

type Colored = Pick<MinigameHiker, 'color' | 'colorId'>;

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

/** Is keyframe `frame` in a shine color's flash (the first [2] of every [2.6] s)? */
export function inFlash(frame: number): boolean {
  const t = frame / C.keysPerSec;
  const into = t - Math.floor(t / C.flashEverySec) * C.flashEverySec;
  return into < C.flashFrames / C.keysPerSec - 1e-9;
}

/** The color to draw a hiker in at keyframe `frame` (reduced motion: their still shade). */
export function hikerColorAt(h: Colored, frame: number, reduced = false): string {
  const c = colorOf(h);
  if (!c || reduced) return h.color;
  const flash = flashOf(c);
  if (flash && inFlash(frame)) return flash;
  const keys = c.keys;
  if (keys?.length) return keys[((frame % keys.length) + keys.length) % keys.length]!;
  return h.color;
}

/**
 * Every color a hiker can be drawn in (their shade, keyframes and flash):
 * a game's tinted sprites are made once per keyframe and kept.
 */
export function hikerColorFrames(h: Colored, reduced = false): string[] {
  const c = colorOf(h);
  if (!c || reduced) return [h.color];
  const flash = flashOf(c);
  return [...new Set([h.color, ...(c.keys ?? []), ...(flash ? [flash] : [])])];
}
