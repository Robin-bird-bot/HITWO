/**
 * After the pick (42-phase-12e.md, section 4): the cards the player didn't
 * flip turn over one by one, greyed, and only the taken card stays lit.
 */
import type { PendingCraft } from '../../engine/types';
import { flipsOf } from '../../engine/actions/craft';

/** The cards still face down, in grid order: they turn over one by one after the pick. */
export function revealOrder(open: PendingCraft): number[] {
  const { flipped } = flipsOf(open);
  return open.options.flatMap((_, i) => (flipped.includes(i) ? [] : [i]));
}

/** The deal once `shown` of those cards have turned over: which are up, and which can be taken. */
export function revealedDeal(
  open: PendingCraft,
  taken: number,
  shown: number = Infinity,
): { index: number; up: boolean; takeable: boolean }[] {
  const { flipped } = flipsOf(open);
  const turned = new Set(revealOrder(open).slice(0, shown));
  return open.options.map((_, i) => ({
    index: i,
    up: flipped.includes(i) || turned.has(i),
    takeable: i === taken,
  }));
}
