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

/** Is this the last card kept? A Present can have more to keep (85, section 2.2). */
export function lastKeep(open: PendingCraft, index: number): boolean {
  const present = open.present;
  if (!present || present.keeps <= 1) return true;
  const { flipped, flips } = flipsOf(open);
  const more = flipped.some((i) => i !== index && !present.taken.includes(i));
  return !more && flipped.length >= flips;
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
