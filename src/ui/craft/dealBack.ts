/**
 * A dealt craft card's back (47-opportunities-and-new-challenges.md, section
 * 15.1). A card that changed type shows what it is now while it's still face
 * down, not only once it's flipped:
 *
 * - **Chaotic Crafter's** card of another type: that type's back, with a
 *   ribbon across it in the type's color, "CHAOS: NOW A TOOL".
 * - **Wine Expert's** food-for-drink swap (or drink-for-food): the drink's
 *   or food's back, with "NOW A DRINK" (Claude's words: the spec gives the
 *   ribbon only for Chaotic Crafter).
 * - **Up to Interpretation's** card (77-new-hikers-citro-tub-and-sounds.md,
 *   section 2.3): its type's back, with "CHANGED".
 *
 * Every other card shows the deal's type, and each card of a Present its own
 * (85-holiday-hikers-skill-trails.md, section 2.2; Claude's call).
 */
import { ITEMS } from '../../content';
import type { ItemId, ItemType, ItemTypeName } from '../../engine';
import { DRINK_LOOK, TYPE_LOOK } from '../items/itemLook';

export interface DealBack {
  type: ItemType;
  drink?: true;
  /** The ribbon across the back, in the new type's color. */
  ribbon?: { text: string; color: string };
}

/** "A TOOL", "A DRINK", "CLOTHES". */
const asNoun = (label: string) => (label === 'Clothes' ? 'CLOTHES' : `A ${label.toUpperCase()}`);

export function dealBack(
  card: { itemId: ItemId; changed?: true; interpreted?: true },
  dealType: ItemTypeName,
  fromPresent = false,
): DealBack {
  const def = ITEMS[card.itemId];
  if (fromPresent && def) return { type: def.type, ...(def.drink ? { drink: true as const } : {}) };
  if (!card.changed || !def) return { type: dealType };
  const look = def.drink ? DRINK_LOOK : TYPE_LOOK[def.type];
  if (card.interpreted) {
    return {
      type: def.type,
      ...(def.drink ? { drink: true as const } : {}),
      ribbon: { text: 'CHANGED', color: look.accent },
    };
  }
  // Chaotic Crafter changes the type; Wine Expert swaps food and drink.
  const chaos = def.type !== dealType;
  return {
    type: def.type,
    ...(def.drink ? { drink: true as const } : {}),
    ribbon: {
      text: `${chaos ? 'CHAOS: ' : ''}NOW ${asNoun(look.label)}`,
      color: look.accent,
    },
  };
}
