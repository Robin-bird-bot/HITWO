import { describe, expect, it } from 'vitest';
import { ITEMS } from '../../content';
import type { ItemId, ScavengeCard } from '../../engine';
import { takeLabel } from './cardLook';

/** An item find of this kind, holding the first item of its type. */
function find(type: 'toolFind' | 'foodFind' | 'clothesFind', itemType: string): ScavengeCard {
  const item = Object.values(ITEMS).find((d) => d.type === itemType)!.id as ItemId;
  return { type, rarity: 'rare', node: 'forest', items: [item], flipped: true };
}

describe('the Take button on an item find (36-phase-12b.md, section 8)', () => {
  it('says the kind of item, never its name', () => {
    for (const [type, itemType, label] of [
      ['clothesFind', 'clothes', 'TAKE CLOTHES'],
      ['toolFind', 'tool', 'TAKE TOOL'],
      ['foodFind', 'food', 'TAKE FOOD'],
    ] as const) {
      const card = find(type, itemType);
      const name = ITEMS[card.items![0]!]!.name.toUpperCase();
      const words = takeLabel(card, [], card.items![0]!);
      expect(words).toBe(label);
      expect(words).not.toContain(name);
    }
  });

  it('still names resources and caps', () => {
    expect(
      takeLabel({ type: 'caps', rarity: 'common', node: null, caps: 3, flipped: true }, [], null),
    ).toBe('TAKE 3 CAPS');
  });
});
