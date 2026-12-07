/**
 * The food audit (54-difficulty-storm-and-food.md, section 1): eleven foods
 * with Wyatt's numbers, each card's words at Quality 3 (54-game-text.md,
 * "Food cards"), and the three foods that remember who has eaten from them.
 */
import { describe, expect, it } from 'vitest';
import { ITEMS, craftableItems, findableItems } from '.';
import { hasCondition } from '../../engine/conditions';
import { makeItem } from '../../engine/items/make';
import { QUALITIES, valueAt, type Quality } from '../../engine/items/quality';
import { itemText } from '../../engine/items/text';
import { itemPrice } from '../../engine/station/prices';
import { fixtureGame, hiker, place, run } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';

const def = (id: string) => ITEMS[id]!;
const at = (id: string, key: string) => QUALITIES.map((q) => valueAt(def(id).values?.[key], q));
const bites = (id: string) => QUALITIES.map((q) => valueAt(def(id).bites ?? 1, q));

function food(s: GameState, id: string, itemId: string, quality: Quality = 3): string {
  const item = makeItem(s, itemId, { quality });
  hiker(s, id).inventory.bag.push(item);
  return item.uid;
}
const eat = (hikerId: string, itemUid: string) => ({ type: 'eat' as const, hikerId, itemUid });

describe('the food audit: bites and values by Quality', () => {
  it.each([
    ['energyDrink', [1, 1, 1, 1, 2]],
    ['pumpkinPie', [2, 3, 3, 3, 4]],
    ['oldSpaghettiFactory', [2, 3, 3, 3, 4]],
    ['smokedSalmon', [1, 2, 2, 2, 3]],
    ['meatballSoup', [1, 2, 2, 2, 3]],
    ['butterfinger', [1, 2, 2, 2, 3]],
    ['cheeseSouffle', [1, 1, 1, 1, 1]],
    ['thermos', [2, 3, 3, 3, 4]],
    ['khachapuri', [1, 2, 2, 2, 3]],
    ['popcorn', [3, 4, 4, 4, 5]],
    ['caprisun', [1, 2, 2, 2, 3]],
  ])('%s has %j bites', (id, want) => {
    expect(bites(id)).toEqual(want);
  });

  it('each bite’s numbers follow the table', () => {
    expect(at('energyDrink', 'energy')).toEqual([2, 3, 3, 3, 4]);
    expect(at('energyDrink', 'energized')).toEqual([0, 2, 2, 2, 2]);
    expect(at('energyDrink', 'buzzed')).toEqual([1, 1, 0, 0, 0]);
    expect(at('pumpkinPie', 'appetite')).toEqual([2, 2, 2, 2, 2]);
    expect(at('pumpkinPie', 'motivated')).toEqual([0, 1, 1, 1, 1]);
    expect(at('oldSpaghettiFactory', 'appetite')).toEqual([2, 3, 3, 4, 5]);
    expect(at('oldSpaghettiFactory', 'happy')).toEqual([0, 1, 1, 1, 1]);
    expect(at('smokedSalmon', 'appetite')).toEqual([2, 3, 3, 4, 5]);
    expect(at('meatballSoup', 'appetite')).toEqual([2, 3, 3, 3, 4]);
    expect(at('butterfinger', 'appetite')).toEqual([1, 2, 2, 2, 3]);
    expect(at('butterfinger', 'phases')).toEqual([0, 1, 1, 1, 2]);
    expect(at('butterfinger', 'butterfingers')).toEqual([1, 1, 0, 0, 0]);
    expect(at('cheeseSouffle', 'appetite')).toEqual([6, 7, 8, 9, 10]);
    expect(at('cheeseSouffle', 'full')).toEqual([0, 1, 1, 1, 1]);
  });

  it('every card reads as the words doc has it at Quality 3', () => {
    const text = (id: string, q: Quality = 3) => itemText(def(id), q);
    expect(text('energyDrink')).toBe('+3 Energy, and 2 stacks of Energized for 1 day.');
    expect(text('energyDrink', 2)).toBe(
      '+3 Energy, and 2 stacks of Energized for 1 day. Then Buzzed for 1 day.',
    );
    expect(text('energyDrink', 1)).toBe('+2 Energy. Then Buzzed for 1 day.');
    expect(text('pumpkinPie')).toBe('+2 Appetite, and Motivated for 1 day.');
    expect(text('oldSpaghettiFactory')).toBe(
      '+3 Appetite. Each hiker’s first bite: Happy for 1 day.',
    );
    expect(text('smokedSalmon')).toBe('+3 Appetite and 1 random positive condition.');
    expect(text('meatballSoup')).toBe(
      '+3 Appetite. First bite: every other food card carried by hikers on this tile gives +1 Appetite for good.',
    );
    expect(text('meatballSoup', 1)).toBe(
      '+2 Appetite. First bite: every other food card this hiker carries gives +1 Appetite for good.',
    );
    expect(text('butterfinger')).toBe('+2 Appetite. First bite: Lucky for 1 phase.');
    expect(text('butterfinger', 2)).toBe(
      '+2 Appetite. First bite: Lucky for 1 phase. Also Butterfingers for 1 phase.',
    );
    expect(text('cheeseSouffle')).toBe('+8 Appetite, Full for 1 day.');
  });
});

describe('the food audit: what a bite does', () => {
  it('Kirkland Energy Drink: Energy, 2 stacks of Energized, and Buzzed only at Quality 1–2', () => {
    let s = fixtureGame();
    place(s, 'ash', 'T', { energy: 3 });
    s = run(s, eat('ash', food(s, 'ash', 'energyDrink')));
    const ash = hiker(s, 'ash');
    expect(ash.stats.energy).toBe(6);
    const energized = ash.conditions.find((c) => c.id === 'energized');
    expect(energized).toMatchObject({ remaining: 1, unit: 'days', stacks: 2 });
    expect(energized?.then).toBeUndefined();

    let t = fixtureGame();
    t = run(t, eat('ash', food(t, 'ash', 'energyDrink', 2)));
    expect(hiker(t, 'ash').conditions.find((c) => c.id === 'energized')?.then).toMatchObject({
      id: 'buzzed',
      remaining: 1,
    });

    let u = fixtureGame();
    u = run(u, eat('ash', food(u, 'ash', 'energyDrink', 1)));
    expect(hasCondition(hiker(u, 'ash'), 'energized')).toBe(false);
    expect(hasCondition(hiker(u, 'ash'), 'buzzed')).toBe(true);
  });

  it('Old Spaghetti Factory: Happy on each hiker’s first bite, once each', () => {
    let s = fixtureGame();
    place(s, 'ash', 'T', { morale: 5 });
    place(s, 'birch', 'T', { morale: 5 });
    const uid = food(s, 'ash', 'oldSpaghettiFactory'); // 3 bites at Quality 3
    s = run(s, eat('ash', uid));
    expect(hasCondition(hiker(s, 'ash'), 'happy')).toBe(true);
    // Happy goes; a second bite by the same hiker doesn't bring it back.
    hiker(s, 'ash').conditions = hiker(s, 'ash').conditions.filter((c) => c.id !== 'happy');
    s = run(s, eat('ash', uid));
    expect(hasCondition(hiker(s, 'ash'), 'happy')).toBe(false);
    // Passed to Birch: their first bite is Happy.
    const card = hiker(s, 'ash').inventory.bag.find((i) => i.uid === uid)!;
    hiker(s, 'ash').inventory.bag = hiker(s, 'ash').inventory.bag.filter((i) => i !== card);
    hiker(s, 'birch').inventory.bag.push(card);
    s = run(s, eat('birch', uid));
    expect(hasCondition(hiker(s, 'birch'), 'happy')).toBe(true);
    expect(s.hikers.find((h) => h.id === 'birch')?.inventory.bag).toEqual([]);
  });

  it('Meatball Soup: other food gets +1 Appetite on the first bite only', () => {
    let s = fixtureGame();
    const other = food(s, 'birch', 'pelmeni');
    const soup = food(s, 'ash', 'meatballSoup'); // 2 bites at Quality 3
    s = run(s, eat('ash', soup));
    const pelmeni = () => hiker(s, 'birch').inventory.bag.find((i) => i.uid === other);
    expect(pelmeni()?.appetiteMod).toBe(1);
    s = run(s, eat('ash', soup));
    expect(pelmeni()?.appetiteMod).toBe(1);
  });

  it('Butterfinger: Tier I, and Lucky only on the first bite', () => {
    expect(def('butterfinger').tier).toBe(1);
    expect(findableItems('food', 1).map((i) => i.id)).toContain('butterfinger');
    expect(findableItems('food', 2).map((i) => i.id)).not.toContain('butterfinger');
    expect(craftableItems('food', 1).map((i) => i.id)).toContain('butterfinger');
    // It keeps its recipe: Grass 1, Oil 1, Salt 1, any 1.
    expect(def('butterfinger').recipe?.map((p) => p.n)).toEqual([1, 1, 1, 1]);
    // Its price follows Tier I.
    expect(itemPrice('butterfinger', 3)).toBe(itemPrice('khachapuri', 3));

    let s = fixtureGame();
    const uid = food(s, 'ash', 'butterfinger'); // 2 bites at Quality 3
    s = run(s, eat('ash', uid));
    expect(hasCondition(hiker(s, 'ash'), 'lucky')).toBe(true);
    hiker(s, 'ash').conditions = [];
    s = run(s, eat('ash', uid));
    expect(hasCondition(hiker(s, 'ash'), 'lucky')).toBe(false);
  });

  it('Pumpkin Pie: Motivated with every slice', () => {
    let s = fixtureGame();
    const uid = food(s, 'ash', 'pumpkinPie');
    s = run(s, eat('ash', uid));
    expect(hasCondition(hiker(s, 'ash'), 'motivated')).toBe(true);
    hiker(s, 'ash').conditions = [];
    s = run(s, eat('ash', uid));
    expect(hasCondition(hiker(s, 'ash'), 'motivated')).toBe(true);
  });

  it('Cheese Soufflé: Full for 1 day, none at Quality 1', () => {
    let s = fixtureGame();
    s = run(s, eat('ash', food(s, 'ash', 'cheeseSouffle')));
    expect(hiker(s, 'ash').conditions.find((c) => c.id === 'full')).toMatchObject({
      remaining: 1,
      unit: 'days',
    });
    let t = fixtureGame();
    t = run(t, eat('ash', food(t, 'ash', 'cheeseSouffle', 1)));
    expect(hasCondition(hiker(t, 'ash'), 'full')).toBe(false);
  });

  it('a card from an older save with fewer bites still gives its first bite', () => {
    let s = fixtureGame();
    const uid = food(s, 'ash', 'butterfinger');
    // An older Butterfinger had 1 bite.
    hiker(s, 'ash').inventory.bag.find((i) => i.uid === uid)!.bitesLeft = 1;
    s = run(s, eat('ash', uid));
    expect(hasCondition(hiker(s, 'ash'), 'lucky')).toBe(true);
  });
});
