/**
 * The Advent Chocolate (85-holiday-hikers-skill-trails.md, section 4.5): only
 * Lelf's Advent Calendar gives it, one a morning. Its Appetite, its condition
 * and its bites are its own (`ItemInstance.chocolate`), with Lelf's levels
 * when it was given. Its wrapper is one of Wyatt's six, for looks only. Kept
 * out of TABLE_ITEMS, as a Present is, so it's in no random pool.
 */
import { BALANCE } from '../../config/balance';
import type { ItemDef } from '../../engine/effects';
import type { ChocolateInside, ItemInstance } from '../../engine/types';
import { CONDITIONS } from '../conditions';
import { item } from './build';

export const ADVENT_CHOCOLATE = 'adventChocolate';

const WRAPPERS = ['brown', 'green', 'red', 'blue', 'purple', 'orange'] as const;

/** A chocolate's art name (for ASSETS.itemArt), by its wrapper: brown for one without. */
export const chocolateArt = (choc?: Pick<ItemInstance, 'colorway'>): string =>
  `advent-chocolate/advent-chocolate-${WRAPPERS[(choc?.colorway ?? 1) - 1] ?? 'brown'}`;

const C = BALANCE.presents.chocolate;

/** A chocolate with nothing said about it (a card in a list): a Quality 3 one. */
const plainChocolate = (): ChocolateInside => ({
  appetite: C.appetite[2] ?? 1,
  n: C.phases,
  unit: 'phases',
  bites: C.bites,
});

/** "+1 Appetite. Lucky for 1 phase." */
export function chocolateLine(choc: Pick<ItemInstance, 'chocolate'> | undefined): string {
  const c = choc?.chocolate ?? plainChocolate();
  const word = c.unit === 'days' ? 'day' : 'phase';
  const parts = [
    ...(c.appetite > 0 ? [`+${c.appetite} Appetite.`] : []),
    ...(c.condition
      ? [
          `${CONDITIONS[c.condition]?.name ?? c.condition} for ${c.n} ${word}${c.n === 1 ? '' : 's'}.`,
        ]
      : []),
  ];
  return parts.join(' ') || 'Nothing.';
}

export const ADVENT_CHOCOLATE_ITEM: ItemDef = item({
  id: ADVENT_CHOCOLATE,
  name: 'Advent Chocolate',
  type: 'food',
  tier: 1,
  // Its card reads its own line instead (chocolateLine).
  text: 'A treat from Lelf’s Advent Calendar.',
  bites: C.bites,
  notCrafted: true,
  notFound: true,
  notSold: true,
  notBought: true,
  art: chocolateArt(),
  onEat: (e) => {
    const c = e.item.chocolate ?? plainChocolate();
    if (c.appetite) e.appetite(c.appetite);
    if (!c.condition) return;
    // Advent Calendar III: no bad condition for the hikers it covers.
    if (CONDITIONS[c.condition]?.kind === 'negative' && e.spared()) return;
    e.condition(c.condition, c.n, c.unit);
  },
});
