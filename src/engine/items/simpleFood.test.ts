/**
 * Food in Phase 12c (37-item-tiers.md, section 9): 33 foods and drinks are
 * on (11 switched back on, 7 new drinks), bites change with Quality, and
 * Rotisserie Chicken feeds every hiker on the tile.
 */
import { describe, expect, it } from 'vitest';
import {
  ITEMS,
  OFFERED_ITEMS,
  TIER_3_ITEMS,
  craftableItems,
  findableItems,
} from '../../content/items';
import { FOODS_ON } from '../../content/items/food';
import { STARTING_PARTY } from '../../content/characters';
import { validateAction } from '../applyAction';
import { createGame } from '../newGame';
import { openStation } from '../station/stock';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { Action, GameState } from '../types';
import { foodAppetiteEstimate } from './foodValue';
import { makeItem } from './make';
import { presentPool } from './presents';
import { valueAt, type Quality } from './quality';

const ON = new Set(FOODS_ON);
const isFood = (id: string) => ITEMS[id]?.type === 'food';

function give(s: GameState, who: string, itemId: string, quality: Quality = 3): string {
  const item = makeItem(s, itemId, { prefix: 'test', quality });
  hiker(s, who).inventory.bag.push(item);
  return item.uid;
}
const eat = (hikerId: string, itemUid: string, fromHikerId?: string): Action => ({
  type: 'eat',
  hikerId,
  itemUid,
  ...(fromHikerId ? { fromHikerId } : {}),
});

const OFF = [
  'adventCalendar',
  'butteredNoodles',
  'chocolateRose',
  'dominosPizza',
  'hotlipsPizzaStick',
  'salad',
  'salmon',
  'stinkyFeetPopcorn',
  'talentiIceCream',
];

describe('33 foods and drinks are on (37-item-tiers.md, section 7)', () => {
  it('every other food is switched off (Puked Nuggets stay, but are never found)', () => {
    const foods = Object.values(ITEMS).filter((d) => d.type === 'food');
    for (const d of foods) {
      // Advent Chocolates (85, section 4.4) are only ever given by Lelf.
      if (ON.has(d.id) || d.id === 'pukedNuggets' || d.id === 'adventChocolate')
        expect(d.enabled, d.id).toBeUndefined();
      else expect(d.enabled, d.id).toBe(false);
    }
    expect(FOODS_ON).toHaveLength(33);
    expect(
      foods
        .filter((d) => d.enabled === false)
        .map((d) => d.id)
        .sort(),
    ).toEqual(OFF);
  });

  it('only those come from scavenging, crafting, Presents and Tier III rewards', () => {
    const offeredFood = [
      ...[1, 2, 3, 4].flatMap((t) => findableItems('food', t)),
      ...[1, 2, 3, 4].flatMap((t) => craftableItems('food', t)),
      ...[1, 2, 3, 4].flatMap((t) => presentPool(t)).filter((d) => d.type === 'food'),
      ...TIER_3_ITEMS.map((id) => ITEMS[id]!).filter((d) => d.type === 'food'),
      ...OFFERED_ITEMS.filter((d) => d.type === 'food'),
    ];
    expect(offeredFood.length).toBeGreaterThan(0);
    for (const d of offeredFood) expect(ON.has(d.id) || d.id === 'pukedNuggets', d.id).toBe(true);
  });

  it('only those are sold at stations, over many runs', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const s = createGame({ seed, hikers: STARTING_PARTY });
      const visit = openStation(s);
      const sold = JSON.stringify(visit)
        .match(/"itemId":"(\w+)"/g)
        ?.map((m) => m.slice(10, -1));
      for (const id of sold ?? [])
        if (isFood(id)) expect(ON.has(id) || id === 'pukedNuggets', id).toBe(true);
    }
  });

  it('a switched-off food already in a pack still works', () => {
    let s = fixtureGame();
    place(s, 'ash', 'T', { appetite: 2 });
    const uid = give(s, 'ash', 'salad');
    s = run(s, eat('ash', uid));
    expect(hiker(s, 'ash').stats.appetite).toBeGreaterThan(2);
  });
});

describe('drinks restore Energy', () => {
  const DRINKS = [
    'coffee',
    'sevenUp',
    'citroDrink',
    'wine',
    'pinaColada',
    'venteCoffeeMisto',
    'energyDrink',
    'creekWater',
    'lacroix',
    'waterBottle',
    'hotCocoa',
    'thermos',
    'punchBowl',
  ];

  it('the 14 drinks are on (Caprisun is a drink that also gives Appetite)', () => {
    const drinks = Object.values(ITEMS).filter((d) => d.drink);
    expect(drinks.map((d) => d.id).sort()).toEqual([...DRINKS, 'caprisun'].sort());
    for (const d of drinks) {
      expect(d.type, d.id).toBe('food');
      expect(d.enabled, d.id).toBeUndefined();
    }
  });

  it('each gives Energy and no Appetite (but Kirkland’s, which is conditions only)', () => {
    for (const id of DRINKS.filter((d) => d !== 'energyDrink')) {
      for (let seed = 1; seed <= 3; seed++) {
        let s = fixtureGame({ seed });
        place(s, 'ash', 'T', { appetite: 2, energy: 2 });
        s = run(s, eat('ash', give(s, 'ash', id)));
        expect(hiker(s, 'ash').stats.appetite, id).toBe(2);
        expect(hiker(s, 'ash').stats.energy, id).toBeGreaterThan(2);
      }
    }
  });

  it('Coffee and Citro Drink give their plain Energy at Quality 1 (no Energized)', () => {
    for (const [id, n] of [
      ['coffee', 2],
      ['citroDrink', 2],
    ] as const) {
      let s = fixtureGame();
      place(s, 'ash', 'T', { energy: 2 });
      s = run(s, eat('ash', give(s, 'ash', id, 1)));
      expect(hiker(s, 'ash').stats.energy, id).toBe(2 + n);
    }
  });

  it('LaCroix: +3 Energy now, then −1 at the start of the next phase', () => {
    let s = fixtureGame();
    place(s, 'ash', 'T', { energy: 2 });
    s = run(s, eat('ash', give(s, 'ash', 'lacroix')));
    expect(hiker(s, 'ash').stats.energy).toBe(5);
    s = run(s, { type: 'endPhase' });
    expect(hiker(s, 'ash').stats.energy).toBe(4);
    expect(hiker(s, 'ash').later).toBeUndefined();
  });

  it('Creek Water: 1 to 4 Energy, rolled each sip', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      let s = fixtureGame({ seed });
      place(s, 'ash', 'T', { energy: 0 });
      s = run(s, eat('ash', give(s, 'ash', 'creekWater')));
      seen.add(hiker(s, 'ash').stats.energy);
    }
    expect([...seen].every((n) => n >= 1 && n <= 4)).toBe(true);
    expect(seen.size).toBeGreaterThan(2);
  });

  it('Punch Bowl: every hiker on the tile gains Energy and Morale', () => {
    let s = fixtureGame();
    for (const id of ['ash', 'birch']) place(s, id, 'T', { energy: 2, morale: 2 });
    place(s, 'cedar', 'L', { energy: 2, morale: 2 });
    s = run(s, eat('ash', give(s, 'ash', 'punchBowl', 5)));
    for (const id of ['ash', 'birch']) {
      expect(hiker(s, id).stats.energy, id).toBe(2 + 6);
      expect(hiker(s, id).stats.morale, id).toBe(2 + 4);
    }
    expect(hiker(s, 'cedar').stats.energy).toBe(2);
  });
});

describe('the foods match the table', () => {
  const bites = (id: string) =>
    ([1, 2, 3, 4, 5] as Quality[]).map((q) => valueAt(ITEMS[id]!.bites ?? 1, q));
  it('bites at Quality 1–5 (37-item-tiers.md, the Bites column)', () => {
    expect(bites('trailMix')).toEqual([2, 3, 3, 3, 4]);
    expect(bites('costcoSample')).toEqual([1, 2, 2, 2, 3]);
    expect(bites('pelmeni')).toEqual([3, 4, 4, 4, 5]);
    expect(bites('dogFood')).toEqual([2, 2, 2, 2, 2]);
    expect(bites('mysteryMeat')).toEqual([1, 1, 1, 1, 1]);
    expect(bites('smores')).toEqual([2, 2, 2, 2, 2]);
    expect(bites('jerky')).toEqual([2, 3, 3, 3, 4]);
    expect(bites('popcorn')).toEqual([3, 4, 4, 4, 5]); // the food audit (54, section 1)
    expect(bites('fishAndChips')).toEqual([2, 2, 2, 2, 2]);
    expect(bites('rotisserieChicken')).toEqual([2, 3, 3, 3, 4]);
    expect(bites('dinTaiFung')).toEqual([4, 5, 5, 5, 6]);
    expect(bites('waterBottle')).toEqual([3, 4, 4, 4, 5]);
  });

  it('tiers I–IV as the table has them', () => {
    const tier = (id: string) => ITEMS[id]!.tier;
    // Butterfinger moved to Tier I in the food audit (54, section 1).
    expect(
      ['costcoSample', 'khachapuri', 'caprisun', 'waterBottle', 'butterfinger'].map(tier),
    ).toEqual([1, 1, 1, 1, 1]);
    expect(['mysteryMeat', 'popcorn', 'smores', 'hotCocoa'].map(tier)).toEqual([2, 2, 2, 2]);
    expect(['meatballSoup', 'pumpkinPie', 'energyDrink', 'thermos'].map(tier)).toEqual([
      3, 3, 3, 3,
    ]);
    expect(['cheeseSouffle', 'dinTaiFung', 'rotisserieChicken', 'punchBowl'].map(tier)).toEqual([
      4, 4, 4, 4,
    ]);
  });

  it('Appetite per bite (a human, by day)', () => {
    const perBite = (id: string, q: Quality) =>
      foodAppetiteEstimate(ITEMS[id]!, q) / bites(id)[q - 1]!;
    expect(perBite('trailMix', 3)).toBe(2);
    expect(perBite('costcoSample', 3)).toBe(1);
    expect(perBite('dogFood', 3)).toBe(2);
    expect(perBite('smores', 3)).toBe(2);
    expect(perBite('jerky', 3)).toBe(2);
    expect(perBite('fishAndChips', 1)).toBe(2);
    expect(perBite('fishAndChips', 5)).toBe(4);
    expect(perBite('rotisserieChicken', 3)).toBe(3);
    expect(perBite('mysteryMeat', 3)).toBe(6); // 2–10, its middle
    // Din Tai Fung at Quality 3: 5 + 4 + 3 + 2 + 1.
    expect(foodAppetiteEstimate(ITEMS.dinTaiFung!, 3)).toBe(15);
  });

  it('Fish and Chips: +1 Morale on the first bite only', () => {
    let s = fixtureGame();
    place(s, 'ash', 'T', { appetite: 2, morale: 5 });
    const uid = give(s, 'ash', 'fishAndChips');
    s = run(s, eat('ash', uid));
    expect(hiker(s, 'ash').stats.morale).toBe(6);
    s = run(s, eat('ash', uid));
    expect(hiker(s, 'ash').stats.morale).toBe(6);
  });

  it('Mystery Meat gives 2 to 10 Appetite', () => {
    for (let seed = 1; seed <= 30; seed++) {
      let s = fixtureGame({ seed });
      place(s, 'ash', 'T', { appetite: 0 });
      s = run(s, eat('ash', give(s, 'ash', 'mysteryMeat')));
      const a = hiker(s, 'ash').stats.appetite;
      expect(a).toBeGreaterThanOrEqual(2);
      expect(a).toBeLessThanOrEqual(10);
    }
  });
});

describe('Rotisserie Chicken (reworked: Wyatt)', () => {
  it('a bite gives +3 Appetite to every hiker on the tile', () => {
    let s = fixtureGame();
    place(s, 'ash', 'T', { appetite: 2 });
    place(s, 'birch', 'T', { appetite: 2 });
    place(s, 'cedar', 'L', { appetite: 2 });
    const uid = give(s, 'ash', 'rotisserieChicken');
    s = run(s, eat('ash', uid));
    expect(hiker(s, 'ash').stats.appetite).toBe(5);
    expect(hiker(s, 'birch').stats.appetite).toBe(5);
    expect(hiker(s, 'cedar').stats.appetite).toBe(2);
    expect(hiker(s, 'ash').inventory.bag.find((i) => i.uid === uid)?.bitesLeft).toBe(2);
  });

  it('no food is a camp meal now: trade for it first', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T');
    place(s, 'birch', 'T');
    const chicken = give(s, 'ash', 'rotisserieChicken');
    expect(validateAction(s, eat('birch', chicken, 'ash'))).toMatch(/isn’t a camp meal/);
  });
});
