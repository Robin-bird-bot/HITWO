/** Cooking and making at the Trailhead (87-online-co-op.md, section 2.3). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { ITEMS } from '../content/items';
import { ART_ITEMS } from '../content/artGallery';
import { RESOURCES } from '../content/resources';
import { recipeSize } from '../engine/items/recipe';
import {
  emptyPouch,
  make,
  payFor,
  putFind,
  recipesFor,
  withMade,
  without,
  type Pouch,
} from './campCraft';

const max = BALANCE.online.trailhead.pouchMax;
const full: Pouch = {
  finds: Object.fromEntries(RESOURCES.map((r) => [r.id, max])),
  made: [],
};

describe('the pouch', () => {
  it('holds [9] of each resource', () => {
    let { pouch, got } = putFind(emptyPouch(), 'wood', 2);
    expect([got, pouch.finds.wood]).toEqual([2, 2]);
    ({ pouch, got } = putFind({ ...pouch, finds: { wood: max - 1 } }, 'wood', 2));
    expect([got, pouch.finds.wood]).toEqual([1, max]);
    expect(putFind(pouch, 'wood', 1)).toEqual({ pouch, got: 0 });
  });

  it('gives and takes what was made', () => {
    const p = withMade(withMade(emptyPouch(), { id: 'coffee', q: 3 }), { id: 'jerky', q: 1 });
    expect(without(p, 0).made).toEqual([{ id: 'jerky', q: 1 }]);
  });
});

describe('the recipes', () => {
  it('are the ones the pass has seen, by tier then name', () => {
    const { seen, hidden } = recipesFor('food', ['coffee', 'butterfinger', 'thermos', 'shovel']);
    expect(seen.map((d) => d.id)).toEqual(['butterfinger', 'coffee', 'thermos']);
    const all = recipesFor('food', [], true);
    expect(all.hidden).toBe(0);
    expect(hidden).toBe(all.seen.length - 3);
    // Trinkets have none, and neither do the phone apps.
    expect(all.seen.every((d) => d.type === 'food' && !!d.recipe)).toBe(true);
    expect(recipesFor('tool', ['amazin']).seen).toEqual([]);
  });

  it('can all be paid from a full pouch, and take just what they say', () => {
    for (const def of ART_ITEMS.filter((d) => d.recipe && d.type !== 'trinket')) {
      const take = payFor(full.finds, def.recipe!);
      expect(take, def.id).not.toBeNull();
      const n = Object.values(take!).reduce<number>((a, b) => a + (b ?? 0), 0);
      expect(n, def.id).toBe(recipeSize(def.recipe!));
    }
  });
});

describe('paying', () => {
  it('the named resources first, then ANY from what there’s most of', () => {
    const recipe = [
      { n: 2, any: true as const },
      { n: 2, ids: ['wood' as const] },
    ];
    expect(payFor({ wood: 3, moss: 1 }, recipe)).toEqual({ wood: 3, moss: 1 });
    expect(payFor({ wood: 2, clay: 5 }, recipe)).toEqual({ wood: 2, clay: 2 });
  });

  it('one kind of a node takes the node there’s most of', () => {
    const recipe = [
      {
        n: 3,
        nodes: ['forest', 'river', 'wildlife', 'mountain'] as const,
        sameNode: true as const,
      },
    ];
    expect(payFor({ wood: 2, fish: 2, clay: 2 }, recipe)).toEqual({ fish: 2, clay: 1 });
    expect(payFor({ wood: 2, fish: 2 }, recipe)).toBeNull();
  });

  it('is refused when short, and takes nothing', () => {
    const coffee = ITEMS.coffee!;
    expect(make(emptyPouch(), coffee, 3)).toBeNull();
    const after = make(full, coffee, 4)!;
    expect(after.made).toEqual([{ id: 'coffee', q: 4 }]);
    const left = Object.values(after.finds).reduce<number>((a, b) => a + (b ?? 0), 0);
    expect(left).toBe(max * RESOURCES.length - recipeSize(coffee.recipe!));
    expect(full.finds.wood).toBe(max);
  });
});
