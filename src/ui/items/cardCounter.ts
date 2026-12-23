/**
 * An item card's counter (docs/design/31-trailmate-item-cards.md, section 2):
 * what's left and the most there can be at its Quality, which the LEDs and
 * the "3/4" show.
 */
import { ITEMS } from '../../content';
import { fullCounters, type ItemInstance, type Quality } from '../../engine';

export type Counters = Pick<
  ItemInstance,
  | 'quality'
  | 'usesLeft'
  | 'madeUses'
  | 'bitesLeft'
  | 'durability'
  | 'deploymentsLeft'
  | 'node'
  | 'everyNode'
  | 'colorway'
  | 'present'
  | 'chocolate'
>;

/** What's left and the most there can be, for the counter. */
export function counterOf(
  itemId: string,
  item: Counters | undefined,
  quality: Quality | undefined,
): { left: number; max: number } {
  const def = ITEMS[itemId];
  if (!def) return { left: 0, max: 0 };
  // Shelters (Phase 10.6): the times it can still be set up. An Advent Chocolate's bites are its own.
  const full = item?.chocolate ? { bitesLeft: item.chocolate.bites } : fullCounters(def, quality);
  // A tool made with more uses (Beautiful View II) shows them in its most.
  const made = full.usesLeft !== undefined ? (item?.madeUses ?? 0) : 0;
  const max =
    (full.usesLeft ?? full.bitesLeft ?? full.durability ?? full.deploymentsLeft ?? 0) + made;
  const own = item?.usesLeft ?? item?.bitesLeft ?? item?.durability ?? item?.deploymentsLeft;
  return { left: Math.min(max, own ?? max), max };
}
