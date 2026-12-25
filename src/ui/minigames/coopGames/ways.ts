/**
 * The ways held in a co-op game on a grid, from the keys or a phone's stick, the newest
 * first: a hiker takes the first that's open.
 *
 * - A way pressed and let go in the middle of a step still counts as the next
 *   tile's reached, so a quick turn is never lost.
 * - On a phone the stick holds one way at a time, so the way just left stays
 *   behind the new one for [0.2] s: a turn pushed a moment early doesn't stop
 *   them (63-phone-patch.md, section 9.4).
 */
import { BALANCE } from '../../../config/balance';
import type { Mover, Way } from '../../../minigames/coopGames/walk';

export interface HeldWay {
  way: Way;
  /** When it was let go (game seconds), or null while it's held. */
  up: number | null;
  /** The tile they were on their way to as it was pressed. */
  tile: { x: number; y: number } | null;
}
type At = Pick<Mover, 'x' | 'y' | 't'>;

export const press = (held: readonly HeldWay[], way: Way, w: At): HeldWay[] => [
  { way, up: null, tile: w.t < 1 ? { x: w.x, y: w.y } : null },
  ...held.filter((h) => h.way !== way),
];

export const release = (held: readonly HeldWay[], way: Way, now: number): HeldWay[] =>
  held.map((h) => (h.way === way && h.up === null ? { ...h, up: now } : h));

/** Let go mid-step: it counts till that tile's reached. */
const tapped = (h: HeldWay, w: At): boolean =>
  !!h.tile && w.t < 1 && h.tile.x === w.x && h.tile.y === w.y;

/** Forgets the ways that are over, so a tap on the way to a tile isn't there again on the next visit. */
export const forget = (held: readonly HeldWay[], w: At, now: number): HeldWay[] =>
  held.filter((h) => h.up === null || tapped(h, w) || now - h.up <= BALANCE.phone.stick.earlySec);

export function waysNow(held: readonly HeldWay[], w: At, now: number, stick: boolean): Way[] {
  const some = held.some((h) => h.up === null);
  return held
    .filter(
      (h) =>
        h.up === null ||
        tapped(h, w) ||
        (stick && some && now - h.up <= BALANCE.phone.stick.earlySec),
    )
    .map((h) => h.way);
}
