/**
 * A food card's own Appetite change (59-injuries-slots-and-black-diamond.md,
 * section 16): Meatball Soup's +1, a challenge's −1, Chef's and Talented's
 * +1. `appetiteMod` is the total eating adds to each bite; `appetiteFrom`
 * remembers why, so the card can say it ("+1 from Meatball Soup").
 *
 * No content imports here: the foods and traits that change a card call it.
 */
import type { ItemInstance } from '../types';

/** The words for a challenge's change ("−1 from a challenge"). */
export const FROM_A_CHALLENGE = 'a challenge';

/**
 * What an older card's change (saved before `appetiteFrom`) reads as: a loss
 * was a challenge's or a night event's, a gain most likely Meatball Soup's.
 */
export const FROM_BEFORE = { loss: FROM_A_CHALLENGE, gain: 'Meatball Soup' } as const;

/** Adds `n` to a food card's Appetite for good, and remembers `source` as why. */
export function changeFoodAppetite(item: ItemInstance, n: number, source: string): void {
  if (!n) return;
  // An older card's change, from before it was remembered, keeps its words.
  const from = { ...(item.appetiteFrom ?? unexplained(item)) };
  item.appetiteMod = (item.appetiteMod ?? 0) + n;
  const total = (from[source] ?? 0) + n;
  if (total) from[source] = total;
  else delete from[source];
  item.appetiteFrom = from;
}

/** An older card's change, from before `appetiteFrom`: by its sign. */
function unexplained(item: ItemInstance): Record<string, number> {
  const mod = item.appetiteMod ?? 0;
  if (!mod) return {};
  return { [mod < 0 ? FROM_BEFORE.loss : FROM_BEFORE.gain]: mod };
}
