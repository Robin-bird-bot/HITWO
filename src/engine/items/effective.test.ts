/**
 * Item cards show changed numbers (59-injuries-slots-and-black-diamond.md,
 * section 16; test in section 23): `effectiveNumbers` gives the numbers the
 * holder would really get, and they match what eating really gives.
 */
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../../content/items';
import { BALANCE } from '../../config/balance';
import { applyEffects } from '../challenges/applyEffects';
import { addCondition } from '../conditions';
import { deserialize, serialize } from '../save';
import { fixtureGame, hiker, place, run, trailGame } from '../test/fixtures';
import type { CardRolls, GameState, ItemInstance } from '../types';
import { effectiveNumbers, numberChanges, whyLine } from './effective';
import { changeFoodAppetite } from './foodChange';
import { makeItem } from './make';
import type { Quality } from './quality';
import { itemText, itemTextParts } from './text';

function food(s: GameState, id: string, itemId: string, quality: Quality = 3): ItemInstance {
  const item = makeItem(s, itemId, { quality });
  hiker(s, id).inventory.bag.push(item);
  return item;
}

/** The Appetite a bite really gives: eat one and see. */
function bite(s: GameState, id: string, item: ItemInstance): number {
  const before = hiker(s, id).stats.appetite;
  const after = run(s, { type: 'eat', hikerId: id, itemUid: item.uid });
  return hiker(after, id).stats.appetite - before;
}

const appetiteOf = (s: GameState, id: string, item: ItemInstance) =>
  effectiveNumbers(s, hiker(s, id), item).appetite!;

const KHACHAPURI = BALANCE.itemNumbers.khachapuri?.appetite as number;

/** No rolls: the food effects below need none. */
const ROLLS: CardRolls = { x: { n: 0, chance: 0 }, y: {}, includes: {}, luck: 0 };

describe('59 §16: item cards show changed numbers', () => {
  it('Khachapuri after Meatball Soup shows +1 and equals what a bite gives', () => {
    let s = fixtureGame();
    place(s, 'ash', 'T', { appetite: 1 });
    const soup = food(s, 'ash', 'meatballSoup');
    const k = food(s, 'ash', 'khachapuri');
    expect(appetiteOf(s, 'ash', k)).toEqual({ value: KHACHAPURI, base: KHACHAPURI, why: [] });
    s = run(s, { type: 'eat', hikerId: 'ash', itemUid: soup.uid });
    const card = hiker(s, 'ash').inventory.bag.find((i) => i.itemId === 'khachapuri')!;
    const shown = appetiteOf(s, 'ash', card);
    expect(shown).toEqual({
      value: KHACHAPURI + 1,
      base: KHACHAPURI,
      why: [{ n: 1, source: 'Meatball Soup' }],
    });
    expect(shown.why.map(whyLine)).toEqual(['+1 from Meatball Soup']);
    expect(bite(s, 'ash', card)).toBe(shown.value);
  });

  it('a challenge’s −1 shows lowered, and equals what a bite gives', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { appetite: 1 });
    const k = food(s, 'ash', 'khachapuri');
    applyEffects(
      s,
      {
        card: { name: 'Flies' },
        source: { kind: 'card', id: 'flies' },
        tileId: 'T',
        targets: [hiker(s, 'ash')],
        onTile: [hiker(s, 'ash')],
        rolls: ROLLS,
      },
      [{ op: 'foodAppetite', delta: -1 }],
    );
    const shown = appetiteOf(s, 'ash', k);
    expect(shown).toMatchObject({ value: KHACHAPURI - 1, base: KHACHAPURI });
    expect(shown.why.map(whyLine)).toEqual(['−1 from a challenge']);
    expect(bite(s, 'ash', k)).toBe(shown.value);
  });

  it('Food Poisoning shows −2, never below 0, and equals what a bite gives', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { appetite: 1 });
    addCondition(s, hiker(s, 'ash'), 'foodPoisoning', 1, 'days', 'test');
    const k = food(s, 'ash', 'khachapuri');
    const shown = appetiteOf(s, 'ash', k);
    expect(shown).toMatchObject({ value: KHACHAPURI - 2, base: KHACHAPURI });
    expect(shown.why.map(whyLine)).toEqual(['−2 from Food Poisoning']);
    expect(bite(s, 'ash', k)).toBe(shown.value);
    const p = food(s, 'ash', 'pelmeni');
    expect(appetiteOf(s, 'ash', p).value).toBe(0);
    expect(bite(s, 'ash', p)).toBe(0);
  });

  it('Jerky never loses Appetite value, but shows a gain', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { appetite: 1 });
    const j = food(s, 'ash', 'jerky');
    changeFoodAppetite(j, -1, 'a challenge');
    expect(appetiteOf(s, 'ash', j)).toEqual({ value: 2, base: 2, why: [] });
    expect(bite(s, 'ash', j)).toBe(2);
    const raised = food(s, 'ash', 'jerky');
    changeFoodAppetite(raised, 1, 'Meatball Soup');
    const shown = appetiteOf(s, 'ash', raised);
    expect(shown).toMatchObject({ value: 3, base: 2 });
    expect(shown.why.map(whyLine)).toEqual(['+1 from Meatball Soup']);
    expect(bite(s, 'ash', raised)).toBe(3);
  });

  it('the holder’s eat bonus (Food Fiend) shows with its step’s name, and equals the eat', () => {
    const s = trailGame([['cody', 'cody-hardy']]);
    place(s, 'cody', 'T', { appetite: 0 });
    // One bite left: Cody eats just the one.
    const k = food(s, 'cody', 'khachapuri');
    k.bitesLeft = 1;
    const bonus = BALANCE.trails.foodFiend.bonus[0]!;
    const shown = appetiteOf(s, 'cody', k);
    expect(shown.value).toBe(KHACHAPURI + bonus);
    expect(shown.why).toHaveLength(1);
    expect(shown.why[0]!.n).toBe(bonus);
    expect(bite(s, 'cody', k)).toBe(shown.value);
  });

  it('a bonus with Food Poisoning: one sum, Food Poisoning once', () => {
    const s = trailGame([['cody', 'cody-hardy']]);
    place(s, 'cody', 'T', { appetite: 0 });
    addCondition(s, hiker(s, 'cody'), 'foodPoisoning', 1, 'days', 'test');
    const k = food(s, 'cody', 'khachapuri');
    k.bitesLeft = 1;
    changeFoodAppetite(k, 1, 'Meatball Soup');
    const bonus = BALANCE.trails.foodFiend.bonus[0]!;
    const shown = appetiteOf(s, 'cody', k);
    expect(shown.value).toBe(KHACHAPURI + 1 + bonus - 2);
    expect(bite(s, 'cody', k)).toBe(shown.value);
  });

  it('Dog Food colors the number for the holder: dogs or everyone else', () => {
    const s = fixtureGame();
    const dog = s.hikers.find((h) => h.family === 'dog');
    const person = s.hikers.find((h) => h.family !== 'dog')!;
    const item = makeItem(s, 'dogFood', { quality: 3 });
    changeFoodAppetite(item, 1, 'Meatball Soup');
    const forPerson = effectiveNumbers(s, person, item);
    expect(forPerson.others!.value).toBe(forPerson.others!.base + 1);
    expect(forPerson.dogs!.value).toBe(forPerson.dogs!.base);
    if (dog) {
      const forDog = effectiveNumbers(s, dog, item);
      expect(forDog.dogs!.value).toBe(forDog.dogs!.base + 1);
    }
  });

  it('itemText takes the changes: the value in the words, marked with its base', () => {
    const s = fixtureGame();
    const k = food(s, 'ash', 'khachapuri');
    changeFoodAppetite(k, 1, 'Meatball Soup');
    const def = ITEMS.khachapuri!;
    const changes = numberChanges(effectiveNumbers(s, hiker(s, 'ash'), k));
    expect(changes).toEqual({ appetite: { value: KHACHAPURI + 1, base: KHACHAPURI } });
    expect(itemText(def, 3)).toBe(`+${KHACHAPURI} Appetite.`);
    expect(itemText(def, 3, undefined, changes)).toBe(`+${KHACHAPURI + 1} Appetite.`);
    expect(itemTextParts(def, 3, undefined, changes)).toEqual([
      '+',
      { key: 'appetite', text: String(KHACHAPURI + 1), value: KHACHAPURI + 1, base: KHACHAPURI },
      ' Appetite.',
    ]);
    // Unchanged numbers stay plain words.
    expect(itemTextParts(def, 3, undefined, {})).toEqual([`+${KHACHAPURI} Appetite.`]);
  });

  it('every printed food Appetite is a value now, so it can be colored', () => {
    for (const id of ['pelmeni', 'trailMix', 'jerky', 'costcoSample', 'smores', 'popcorn']) {
      expect(itemText(ITEMS[id]!, 3), id).toMatch(/^\+\d Appetite/);
      expect(ITEMS[id]!.values?.appetite, id).toBeDefined();
    }
  });

  it('a card from an older save reads its change by its sign; the reasons save and load', () => {
    const s = fixtureGame();
    const k = food(s, 'ash', 'khachapuri');
    k.appetiteMod = -1;
    expect(appetiteOf(s, 'ash', k).why.map(whyLine)).toEqual(['−1 from a challenge']);
    k.appetiteMod = 1;
    expect(appetiteOf(s, 'ash', k).why.map(whyLine)).toEqual(['+1 from Meatball Soup']);
    // A change on top keeps the older one's words.
    changeFoodAppetite(k, -1, 'a challenge');
    expect(k).toMatchObject({
      appetiteMod: 0,
      appetiteFrom: { 'Meatball Soup': 1, 'a challenge': -1 },
    });
    const back = deserialize(serialize(s));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    const loaded = hiker(back.state, 'ash').inventory.bag.find((i) => i.uid === k.uid)!;
    expect(loaded.appetiteFrom).toEqual({ 'Meatball Soup': 1, 'a challenge': -1 });
    expect(appetiteOf(back.state, 'ash', loaded)).toMatchObject({
      value: KHACHAPURI,
      base: KHACHAPURI,
    });
  });

  it('a night event’s change names its creature', () => {
    const s = fixtureGame();
    const k = food(s, 'ash', 'khachapuri');
    applyEffects(
      s,
      {
        card: { name: 'Raccoons' },
        source: { kind: 'night', id: 'raccoons' },
        tileId: 'T',
        targets: [hiker(s, 'ash')],
        onTile: [hiker(s, 'ash')],
        rolls: ROLLS,
        night: true,
      },
      [{ op: 'foodAppetite', delta: -1 }],
    );
    expect(appetiteOf(s, 'ash', k).why.map(whyLine)).toEqual(['−1 from Raccoons']);
  });
});
