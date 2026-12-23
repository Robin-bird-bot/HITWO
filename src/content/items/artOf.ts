import type { ItemDef } from '../../engine/effects';
import type { ItemInstance } from '../../engine/types';
import { ADVENT_CHOCOLATE, chocolateArt } from './adventChocolate';
import { presentArt } from './presents';

/**
 * An item's art name (for ASSETS.itemArt): a Present's wrapping and an Advent
 * Chocolate's wrapper are the item's own; every other item's is its kind's
 * (null when there's none yet).
 */
export function artOf(
  def: ItemDef,
  item?: Pick<ItemInstance, 'present' | 'colorway'>,
): string | null | undefined {
  if (def.type === 'present') return presentArt(item);
  if (def.id === ADVENT_CHOCOLATE) return chocolateArt(item);
  return def.art;
}
