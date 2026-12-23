/**
 * Presents (85-holiday-hikers-skill-trails.md, section 2): making the four
 * colors with Grammy's and Lelf's steps, opening all five, and the places a
 * Present never turns up. The hikers' own steps are in
 * src/content/trails/hikersDec22.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import {
  craftableItems,
  findableItems,
  ITEMS,
  TABLE_ITEMS,
  TIER_3_ITEMS,
} from '../../content/items';
import { insideOf, presentExtras, presentLine, PRESENT_ID } from '../../content/items/presents';
import { RESOURCES } from '../../content/resources';
import { STATION_THEMES } from '../../content/stations';
import { stepLevelOf } from '../../content/trails/trees';
import { DEC22 as S } from '../../content/trails/treesDec22';
import { validateAction } from '../applyAction';
import { presentRecipesFor } from '../effects';
import { bagSlots } from '../inventory';
import { deserialize, serialize } from '../save';
import { fromUsedOrLost, openStation } from '../station/stock';
import { rollTrailShop } from '../station/trail';
import { presentParts } from './presents';
import { fixtureGame, hiker, place, run, trailGame } from '../test/fixtures';
import { learnStep } from '../trails';
import type {
  Action,
  GameState,
  PresentColor,
  PresentInside,
  PresentTier,
  ResourceId,
} from '../types';
import { noteGone } from './gone';
import { makeItem } from './make';
import { flipQuality, makePresent } from './presents';

const P = BALANCE.presents;
const GRAMMY = 'grammyClause';
const MOM = 'mom';

/** Grammy (the makers' steps) and Mom (who opens), at 5 Morale with plenty of Energy. */
function party(seed = 4, start = 'grammyClause-red'): GameState {
  const s = trailGame([[GRAMMY, start], MOM], { seed });
  for (const h of s.hikers) place(s, h.id, 'T', { energy: 10, appetite: 10, morale: 5 });
  return s;
}

/** Learns a step up to this level (once from the start, it's at Level 1). */
function toLevel(s: GameState, hikerId: string, stepId: string, level: number): GameState {
  while (stepLevelOf(hiker(s, hikerId), stepId) < level) learnStep(s, hiker(s, hikerId), stepId);
  return s;
}

const stock = (s: GameState, id: string, resources: Partial<Record<ResourceId, number>>) => {
  hiker(s, id).inventory.resources = { ...resources };
  return s;
};

const make = (color: PresentColor, tier: PresentTier, extra: object = {}): Action => ({
  type: 'wrapPresent',
  hikerId: GRAMMY,
  color,
  tier,
  ...extra,
});

const recipe = (s: GameState, color: PresentColor, tier: PresentTier) =>
  presentRecipesFor(s, hiker(s, GRAMMY)).find((r) => r.color === color && r.tier === tier);

const held = (s: GameState, id: string) => hiker(s, id).inventory.bag;
const presentsOf = (s: GameState, id: string) => held(s, id).filter((i) => i.itemId === PRESENT_ID);

/** Puts a Present in a hiker's bag. */
function give(s: GameState, id: string, inside: Partial<PresentInside> = {}): string {
  const p = makePresent(s, { color: 'red', tier: 1, quality: 3, ...inside });
  hiker(s, id).inventory.bag.push(p);
  return p.uid;
}

/** Opens a fresh Present for Mom. */
function open(s: GameState, inside: Partial<PresentInside> = {}): GameState {
  const itemUid = give(s, MOM, inside);
  return run(s, { type: 'openPresent', hikerId: MOM, itemUid });
}

const flip = (index: number): Action => ({ type: 'craftFlip', index });
const typeOf = (itemId: string) => ITEMS[itemId]!.type;
/** Each row of the deal's types. */
const rowsOf = (s: GameState) =>
  [0, 3, 6].map((at) => [
    ...new Set(s.crafting!.options.slice(at, at + 3).map((o) => typeOf(o.itemId))),
  ]);

describe('making a Red Present (3.1)', () => {
  it('costs 5, 4, 4, 3, 3 of one node, and adds 0, 0, 1, 1, 2 Quality', () => {
    const seen = [1, 2, 3, 4, 5].map((level) => {
      const s = toLevel(party(), GRAMMY, S.red, level);
      const r = recipe(s, 'red', 1)!;
      return [r.cost.kind === 'oneNode' && r.cost.n, r.quality, r.limit];
    });
    expect(seen).toEqual([
      [5, 0, 5],
      [4, 0, 5],
      [4, 1, 5],
      [3, 1, 5],
      [3, 2, 5],
    ]);
  });

  it('II and III: Tiers II and III at 6, 5, 4, 3 and 7, 6, 5, 4, up to Quality 2 to 5', () => {
    const at = (stepId: string, tier: PresentTier) =>
      [1, 2, 3, 4].map((level) => {
        const s = party();
        toLevel(s, GRAMMY, S.redII, 1);
        const r = recipe(toLevel(s, GRAMMY, stepId, level), 'red', tier)!;
        return [r.cost.kind === 'oneNode' && r.cost.n, r.limit];
      });
    expect(at(S.redII, 2)).toEqual([
      [6, 2],
      [5, 3],
      [4, 4],
      [3, 5],
    ]);
    expect(at(S.redIII, 3)).toEqual([
      [7, 2],
      [6, 3],
      [5, 4],
      [4, 5],
    ]);
    expect(recipe(party(), 'red', 2)).toBeUndefined();
  });

  it('pays any mix of one node, never a mix of nodes, and takes the action', () => {
    const s = stock(party(), GRAMMY, { wood: 3, mushroom: 1, fish: 4 });
    expect(validateAction(s, make('red', 1))).toBe('Needs 5 resources of one node here.');
    stock(s, GRAMMY, { wood: 3, mushroom: 2, fish: 4 });
    const after = run(s, make('red', 1));
    expect(hiker(after, GRAMMY).inventory.resources).toMatchObject({ fish: 4 });
    expect(hiker(after, GRAMMY).inventory.resources.wood ?? 0).toBe(0);
    expect(hiker(after, GRAMMY).inventory.resources.mushroom ?? 0).toBe(0);
    expect(hiker(after, GRAMMY).acted).toBe(true);
    const [made] = presentsOf(after, GRAMMY);
    expect(insideOf(made)).toMatchObject({ color: 'red', tier: 1, maker: GRAMMY });
    expect(insideOf(made).kept).toBeUndefined();
  });

  it('others on the tile put in resources too; the maker’s own go first', () => {
    const s = stock(stock(party(), GRAMMY, { wood: 2 }), MOM, { wood: 4 });
    const after = run(s, make('red', 1));
    expect(hiker(after, GRAMMY).inventory.resources.wood ?? 0).toBe(0);
    expect(hiker(after, MOM).inventory.resources.wood).toBe(1);
  });

  it('the Quality limit comes last: Red Present 5’s 2 more never passes Tier II’s limit of 2', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 25; seed++) {
      const s = toLevel(toLevel(party(seed), GRAMMY, S.red, 5), GRAMMY, S.redII, 1);
      const after = run(stock(s, GRAMMY, { wood: 6 }), make('red', 2));
      seen.add(insideOf(presentsOf(after, GRAMMY)[0]).quality);
    }
    expect([...seen]).toEqual([2]);
    // With the limit at 5 the same 2 more shows: never below 3.
    for (let seed = 1; seed <= 25; seed++) {
      const s = toLevel(party(seed), GRAMMY, S.red, 5);
      const after = run(stock(s, GRAMMY, { wood: 3 }), make('red', 1));
      expect(insideOf(presentsOf(after, GRAMMY)[0]).quality).toBeGreaterThanOrEqual(3);
    }
  });

  it('not with a full bag, and gives the craft’s XP for its tier', () => {
    const s = stock(party(), GRAMMY, { wood: 5 });
    const after = run(s, make('red', 1));
    expect(after.party!.xp - s.party!.xp).toBeGreaterThanOrEqual(BALANCE.xp.craft[0]!);
    const full = stock(party(), GRAMMY, { wood: 5 });
    const g = hiker(full, GRAMMY);
    while (g.inventory.bag.length < bagSlots(full, g).total) give(full, GRAMMY);
    expect(validateAction(full, make('red', 1))).toBe(
      'Grammy Clause’s bag is full. Make room for the Present first.',
    );
  });

  it('someone who hasn’t learned it can’t', () => {
    const s = stock(party(), MOM, { wood: 9 });
    expect(validateAction(s, { ...make('red', 1), hikerId: MOM } as Action)).toBe(
      'Mom doesn’t know how to make that Present.',
    );
  });
});

describe('making a Yellow Present (3.2)', () => {
  it('3 of the same, then 2 and 3 pairs; always Quality 5', () => {
    const s = party(4, 'grammyClause-yellow');
    toLevel(toLevel(s, GRAMMY, S.yellowII, 1), GRAMMY, S.yellowIII, 1);
    expect([1, 2, 3].map((t) => recipe(s, 'yellow', t as PresentTier)?.cost)).toEqual([
      { kind: 'same', n: 3, groups: 1 },
      { kind: 'same', n: 2, groups: 2 },
      { kind: 'same', n: 2, groups: 3 },
    ]);
    stock(s, GRAMMY, { wood: 2, moss: 2 });
    expect(validateAction(s, make('yellow', 1))).toBe('Needs 3 of the same resource here.');
    expect(validateAction(s, make('yellow', 3))).toBe('Needs 3 pairs of resources here.');
    for (let seed = 1; seed <= 12; seed++) {
      const one = stock(party(seed, 'grammyClause-yellow'), GRAMMY, { wood: 3 });
      const after = run(one, make('yellow', 1));
      expect(insideOf(presentsOf(after, GRAMMY)[0]).quality).toBe(5);
    }
    const two = run(s, make('yellow', 2));
    expect(insideOf(presentsOf(two, GRAMMY)[0])).toMatchObject({ tier: 2, quality: 5 });
    expect(hiker(two, GRAMMY).inventory.resources.wood ?? 0).toBe(0);
    expect(hiker(two, GRAMMY).inventory.resources.moss ?? 0).toBe(0);
  });
});

describe('making a Purple Present (3.3)', () => {
  it('5, 5, 5, 4, 4 different ones, 0, 1, 1, 1, 1 Quality; II and III cost 6 and 7 with limits', () => {
    const start = () => party(4, 'grammyClause-jack');
    const one = [1, 2, 3, 4, 5].map((level) => {
      const r = recipe(toLevel(start(), GRAMMY, S.purple, level), 'purple', 1)!;
      return [r.cost.kind === 'different' && r.cost.n, r.quality, r.kept?.steady];
    });
    expect(one).toEqual([
      [5, 0, undefined],
      [5, 1, undefined],
      [5, 1, [2]],
      [4, 1, [2]],
      [4, 1, [2, 3]],
    ]);
    const at = (stepId: string, tier: PresentTier) =>
      [1, 2, 3, 4, 5].map((level) => {
        const s = toLevel(start(), GRAMMY, S.purpleII, 1);
        const r = recipe(toLevel(s, GRAMMY, stepId, level), 'purple', tier)!;
        return [r.cost.kind === 'different' && r.cost.n, r.limit];
      });
    expect(at(S.purpleII, 2)).toEqual([
      [6, 3],
      [6, 4],
      [5, 4],
      [5, 5],
      [4, 5],
    ]);
    expect(at(S.purpleIII, 3)).toEqual([
      [7, 3],
      [7, 4],
      [6, 4],
      [6, 5],
      [5, 5],
    ]);
  });

  it('two of the same resource don’t count twice', () => {
    const s = stock(party(4, 'grammyClause-jack'), GRAMMY, { wood: 4, moss: 1, fish: 1, fur: 1 });
    expect(validateAction(s, make('purple', 1))).toBeTruthy();
    stock(s, GRAMMY, { wood: 4, moss: 1, fish: 1, fur: 1, stone: 1 });
    expect(validateAction(s, make('purple', 1))).toBeNull();
  });

  it('keeps its maker’s levels: raising the step later doesn’t change it', () => {
    const s = toLevel(party(4, 'grammyClause-jack'), GRAMMY, S.purple, 3);
    const all = Object.fromEntries(RESOURCES.map((r) => [r.id, 1]));
    const after = run(stock(s, GRAMMY, all), make('purple', 1));
    toLevel(after, GRAMMY, S.purple, 5);
    expect(insideOf(presentsOf(after, GRAMMY)[0]).kept).toEqual({ steady: [2] });
    // And its card says so, whoever carries it.
    expect(presentExtras(insideOf(presentsOf(after, GRAMMY)[0]))).toEqual([
      'The 2nd flip keeps its Quality.',
    ]);
  });
});

describe('making a Green Present (4.3)', () => {
  const lelf = (seed = 4) => {
    const s = trailGame([['lelf', 'lelf-scavenger'], MOM], { seed });
    place(s, 'lelf', 'T', { energy: 10 });
    return toLevel(toLevel(s, 'lelf', S.labourerII, 1), 'lelf', S.workshop, 1);
  };
  const green = (extra: object): Action =>
    ({ type: 'wrapPresent', hikerId: 'lelf', color: 'green', tier: 1, ...extra }) as Action;

  it('takes a Present’s place at its tier, 2 Quality less, full of the type picked', () => {
    const s = stock(lelf(), 'lelf', { metal: 1, wood: 1 });
    const uid = give(s, 'lelf', { color: 'purple', tier: 3, quality: 4, kept: { steady: [2] } });
    const after = run(s, green({ itemType: 'tool', presentUid: uid }));
    expect(held(after, 'lelf')).toHaveLength(1);
    expect(insideOf(held(after, 'lelf')[0])).toEqual({
      color: 'green',
      tier: 3,
      quality: 2,
      type: 'tool',
      maker: 'lelf',
    });
    expect(hiker(after, 'lelf').inventory.resources.metal ?? 0).toBe(0);
  });

  it('never below Quality 1; loses 2, 1, 1, 0; and 1 resource fewer from Level 3', () => {
    const made = [1, 2, 3, 4].map((level) => {
      const s = stock(toLevel(lelf(), 'lelf', S.workshop, level), 'lelf', { stone: 9 });
      const uid = give(s, 'lelf', { quality: 3 });
      const after = run(s, green({ itemType: 'shelter', presentUid: uid }));
      return [
        insideOf(held(after, 'lelf')[0]).quality,
        9 - (hiker(after, 'lelf').inventory.resources.stone ?? 0),
      ];
    });
    expect(made).toEqual([
      [1, 3],
      [2, 3],
      [2, 2],
      [3, 2],
    ]);
    const s = stock(lelf(), 'lelf', { fur: 2 });
    const uid = give(s, 'lelf', { quality: 1 });
    const after = run(s, green({ itemType: 'clothes', presentUid: uid }));
    expect(insideOf(held(after, 'lelf')[0]).quality).toBe(1);
  });

  it('works with a full bag, but not without a Present or from a Black one', () => {
    const s = stock(lelf(), 'lelf', { fish: 2 });
    expect(validateAction(s, green({ itemType: 'food' }))).toBe(
      'Lelf needs a Present to turn into a Green one.',
    );
    give(s, 'lelf', { color: 'black' });
    expect(validateAction(s, green({ itemType: 'food' }))).toBe(
      'Lelf needs a Present to turn into a Green one.',
    );
    const h = hiker(s, 'lelf');
    while (h.inventory.bag.length < bagSlots(s, h).total) give(s, 'lelf');
    expect(validateAction(s, green({ itemType: 'food' }))).toBeNull();
  });

  it('starts on a type there’s enough for, or Food', () => {
    const s = lelf();
    const type = () => {
      const h = hiker(s, 'lelf');
      return presentParts(s, h, presentRecipesFor(s, h)[0]!)!.picks.itemType;
    };
    give(s, 'lelf');
    for (const h of s.hikers) h.inventory.resources = {};
    expect(type()).toBe('food');
    hiker(s, 'lelf').inventory.resources = { metal: 1, wood: 1 };
    expect(type()).toBe('tool');
    hiker(s, 'lelf').inventory.resources = { metal: 1, wood: 1, fish: 2 };
    expect(type()).toBe('food');
  });
});

describe('opening one (2.2)', () => {
  it('costs the action and 2 Energy; a Black one 1', () => {
    const colors: PresentColor[] = ['red', 'yellow', 'purple', 'green', 'black'];
    const spent = colors.map((color) => {
      const after = open(party(), { color });
      expect(hiker(after, MOM).acted).toBe(true);
      expect(presentsOf(after, MOM)).toHaveLength(0);
      return 10 - hiker(after, MOM).stats.energy;
    });
    expect(spent).toEqual([2, 2, 2, 2, 1]);
  });

  it('not without an action, or the Energy', () => {
    const s = party();
    const itemUid = give(s, MOM);
    const act: Action = { type: 'openPresent', hikerId: MOM, itemUid };
    const acted = structuredClone(s);
    hiker(acted, MOM).acted = true;
    expect(validateAction(acted, act)).toBe('Mom has already acted this morning.');
    // Too tired to pay for it is too tired to act, which says so first.
    hiker(s, MOM).stats.energy = 1;
    expect(validateAction(s, act)).toMatch(/Exhausted/);
  });

  it('Red: 9 cards of one type at its tier and Quality, never trinkets; 3 flips, 1 kept', () => {
    const types = new Set<string>();
    for (let seed = 1; seed <= 25; seed++) {
      const s = open(party(seed), { tier: 2, quality: 4 });
      const { options, flips, present } = s.crafting!;
      expect(options).toHaveLength(9);
      const [type] = [...new Set(options.map((o) => typeOf(o.itemId)))];
      expect(rowsOf(s)).toEqual([[type], [type], [type]]);
      types.add(type!);
      expect(options.every((o) => ITEMS[o.itemId]!.tier === 2)).toBe(true);
      expect(options.every((o) => o.quality === undefined || o.quality === 4)).toBe(true);
      expect([flips, present?.keeps]).toEqual([3, 1]);
    }
    expect([...types].sort()).toEqual(['clothes', 'food', 'shelter', 'tool']);
  });

  it('keeps one card, as a card of its Quality', () => {
    const s = run(open(party(), { quality: 5 }), flip(0), flip(4));
    const want = s.crafting!.options[4]!;
    const after = run(s, { type: 'craftTake', index: 4 });
    expect(after.crafting).toBeUndefined();
    expect(held(after, MOM).map((i) => i.itemId)).toEqual([want.itemId]);
    // It isn't a craft: nobody learns or counts it.
    expect(hiker(after, MOM).crafted ?? {}).toEqual({});
  });

  it('Red Present IV: the bottom row another type, then the top one too', () => {
    const one = rowsOf(open(party(), { kept: { rows: 1 } }));
    expect(one[0]).toEqual(one[1]);
    expect(one[2]).not.toEqual(one[1]);
    const two = rowsOf(open(party(), { kept: { rows: 2 } }));
    expect(two.every((r) => r.length === 1)).toBe(true);
    expect(new Set(two.flat()).size).toBe(3);
  });

  it('Purple: every card its own type, and each flip after the first 1 Quality less', () => {
    const types = new Set<string>();
    for (let seed = 1; seed <= 10; seed++)
      for (const o of open(party(seed), { color: 'purple' }).crafting!.options)
        types.add(typeOf(o.itemId));
    expect(types.size).toBe(5);

    const falls = (quality: 1 | 2 | 3 | 4 | 5, steady?: number[]) =>
      [1, 2, 3].map((nth) =>
        flipQuality({ color: 'purple', quality, ...(steady ? { steady } : {}) }, nth),
      );
    expect(falls(5)).toEqual([5, 4, 3]);
    expect(falls(5, [2])).toEqual([5, 5, 4]);
    expect(falls(5, [2, 3])).toEqual([5, 5, 5]);
    expect(falls(2)).toEqual([2, 1, 1]);
    expect(flipQuality({ color: 'red', quality: 4 }, 3)).toBe(4);
  });

  it('Purple: the card turned over has the Quality of its flip', () => {
    for (let seed = 1; seed <= 6; seed++) {
      let s = open(party(seed), { color: 'purple', quality: 5 });
      [2, 0, 7].forEach((index, i) => {
        s = run(s, flip(index));
        const card = s.crafting!.options[index]!;
        const def = ITEMS[card.itemId]!;
        if (card.quality && !def.fixedQuality) expect(card.quality).toBe(5 - i);
      });
    }
  });

  it('Purple Present IV: the opener gets a random good condition', () => {
    const before = hiker(party(), MOM).conditions.length;
    const after = open(party(), { color: 'purple', kept: { good: { n: 2, unit: 'phases' } } });
    expect(hiker(after, MOM).conditions).toHaveLength(before + 1);
  });

  it('Yellow: 1 item at once at Quality 5; more, and a tier higher, by the opener’s Morale', () => {
    const items = (inside: Partial<PresentInside>, morale: number) => {
      const s = party();
      hiker(s, MOM).stats.morale = morale;
      const after = open(s, { color: 'yellow', quality: 5, ...inside });
      expect(after.crafting).toBeUndefined();
      return held(after, MOM).map((i) => ITEMS[i.itemId]!.tier);
    };
    expect(items({}, 5)).toEqual([1]);
    const extras = { kept: { extras: [10, 8] } };
    expect(items(extras, 7)).toHaveLength(1);
    expect(items(extras, 8)).toHaveLength(2);
    expect(items(extras, 10)).toHaveLength(3);
    const higher = { kept: { higher: { chance: 1, morale: 8 } } };
    expect(items(higher, 7)).toEqual([1]);
    expect(items(higher, 8)).toEqual([2]);
    // A Tier III one reaches Tier IV.
    expect(items({ ...higher, tier: 3 }, 8)).toEqual([4]);
  });

  it('Yellow Present IV: a deal instead, of one type or a type a row; the extras are keeps', () => {
    const one = open(party(), { color: 'yellow', quality: 5, kept: { grid: 'one' } });
    expect(new Set(rowsOf(one).flat()).size).toBe(1);
    expect(one.crafting!.present!.keeps).toBe(1);
    const s = party();
    hiker(s, MOM).stats.morale = 10;
    let rows = open(s, { color: 'yellow', quality: 5, kept: { grid: 'rows', extras: [10, 8] } });
    expect(new Set(rowsOf(rows).flat()).size).toBe(3);
    expect(rows.crafting!.present!.keeps).toBe(3);
    rows = run(rows, flip(0), flip(3), flip(6), { type: 'craftTake', index: 0 });
    expect(validateAction(rows, { type: 'craftTake', index: 0 })).toBe('That one is already kept.');
    rows = run(rows, { type: 'craftTake', index: 3 }, { type: 'craftTake', index: 6 });
    expect(rows.crafting).toBeUndefined();
    expect(held(rows, MOM)).toHaveLength(3);
  });

  it('Green: a deal of its type, tier and Quality', () => {
    const s = open(party(), { color: 'green', tier: 3, quality: 2, type: 'clothes' });
    expect(rowsOf(s)).toEqual([['clothes'], ['clothes'], ['clothes']]);
    expect(s.crafting!.options.every((o) => ITEMS[o.itemId]!.tier === 3)).toBe(true);
    expect(s.crafting!.options.every((o) => o.quality === 2)).toBe(true);
  });

  it('Black: 1 random item at its tier and Quality', () => {
    const types = new Set<string>();
    for (let seed = 1; seed <= 25; seed++) {
      const [item, ...rest] = held(open(party(seed), { color: 'black', tier: 2 }), MOM);
      expect(rest).toEqual([]);
      expect(ITEMS[item!.itemId]!.tier).toBe(2);
      types.add(typeOf(item!.itemId));
    }
    expect(types.size).toBeGreaterThan(3);
  });

  it('never holds a Present, an Advent Chocolate or an event-only item', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const tier of [1, 2, 3] as const) {
        for (const o of open(party(seed), { color: 'purple', tier }).crafting!.options)
          expect(ITEMS[o.itemId]!.notFound, o.itemId).toBeFalsy();
      }
    }
  });

  it('an item with no room waits on the tile, and is picked up when there is', () => {
    const s = party();
    const mom = hiker(s, MOM);
    mom.stats.morale = 10;
    const { total } = bagSlots(s, mom);
    while (mom.inventory.bag.length < total - 1)
      mom.inventory.bag.push(makeItem(s, 'coffee', { quality: 3 }));
    // Opening makes 1 space for 2 items.
    const after = open(s, { color: 'yellow', quality: 5, kept: { extras: [10] } });
    expect(held(after, MOM)).toHaveLength(total);
    expect(after.section.tiles.T!.waiting).toHaveLength(1);
    const waiting = after.section.tiles.T!.waiting![0]!;
    expect(waiting.for).toBe(MOM);
    const bar = held(after, MOM)[0]!.uid;
    const later = run(after, { type: 'give', fromId: MOM, toId: GRAMMY, itemUid: bar });
    expect(later.section.tiles.T!.waiting).toBeUndefined();
    expect(held(later, MOM).some((i) => i.uid === waiting.item.uid)).toBe(true);
  });

  it('a Present, a deal of one and a waiting item survive a save', () => {
    const s = open(party(), { color: 'purple', kept: { steady: [2] } });
    give(s, GRAMMY, { color: 'green', tier: 2, quality: 5, type: 'shelter' });
    s.section.tiles.T!.waiting = [{ item: makeItem(s, 'coffee'), for: MOM }];
    const back = deserialize(serialize(s));
    expect(back.ok && back.state).toEqual(s);
  });
});

describe('its words', () => {
  it('say what’s inside, with no code-like wording', () => {
    const all: PresentInside[] = [
      { color: 'red', tier: 2, quality: 3 },
      { color: 'green', tier: 1, quality: 3, type: 'tool' },
      { color: 'yellow', tier: 3, quality: 5 },
      { color: 'black', tier: 3, quality: 1 },
    ];
    expect(all.map(presentLine)).toEqual([
      'A Tier II grid of one type: Food, Clothes, Tools or Shelter.',
      'A Tier I grid of Tools.',
      '1 random Tier III item of any type, at Quality 5.',
      '1 random Tier III item of any type.',
    ]);
    expect(
      presentExtras({
        color: 'yellow',
        tier: 1,
        quality: 5,
        kept: { higher: { chance: 0.25, morale: 8 }, extras: [10, 10] },
      }),
    ).toEqual(['At 8 Morale or more: a 25% chance of a tier higher.', 'At 10 Morale: 2 more.']);
  });
});

describe('never in a random pool', () => {
  it('not among the items any pool draws from', () => {
    expect(ITEMS[PRESENT_ID]?.type).toBe('present');
    expect(TABLE_ITEMS.some((d) => d.type === 'present')).toBe(false);
    expect(TIER_3_ITEMS).not.toContain(PRESENT_ID);
    for (const type of ['tool', 'clothes', 'food', 'shelter', 'trinket'] as const) {
      for (const tier of [1, 2, 3, 4]) {
        for (const id of [PRESENT_ID, 'adventChocolate']) {
          expect(findableItems(type, tier).map((d) => d.id)).not.toContain(id);
          expect(craftableItems(type, tier).map((d) => d.id)).not.toContain(id);
        }
      }
    }
  });

  it('never stocked: shops, both Rocco shops, bundles, Mystery Items, Merchants and Traders', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = fixtureGame({ seed });
      // A Present used up or lost isn't logged for Rocco, even when someone tries.
      noteGone(s, PRESENT_ID);
      expect(s.usedOrLost?.[PRESENT_ID]).toBeUndefined();
      s.usedOrLost = { [PRESENT_ID]: 3, coffee: 1 };
      expect(fromUsedOrLost(s, 6)).toEqual(['coffee']);
      for (let i = 0; i < STATION_THEMES.length; i++) {
        const v = openStation(s);
        const ids = [
          ...v.items.map((o) => o.item.itemId),
          ...v.bundles.flatMap((b) => (b.item ? [b.item.itemId] : [])),
        ];
        expect(ids, v.themeId).not.toContain(PRESENT_ID);
      }
      for (const feature of ['merchant', 'trader'] as const) {
        const tile = { ...s.section.tiles.L!, feature };
        delete tile.shop;
        rollTrailShop(s, tile);
        const shop = tile.shop!;
        const ids =
          shop.kind === 'trader'
            ? shop.trades.map((t) => t.item.itemId)
            : shop.offers.flatMap((o) => ('item' in o && o.item ? [o.item.itemId] : []));
        expect(ids).not.toContain(PRESENT_ID);
      }
    }
  });

  it('stations won’t buy one', () => {
    const s = party();
    const itemUid = give(s, MOM);
    const at = run(s, { type: 'debug', op: { kind: 'openStation' } });
    expect(validateAction(at, { type: 'sell', hikerId: MOM, itemUid })).toBe(
      'The station doesn’t buy Presents.',
    );
    expect(P.sellable).toBe(false);
  });
});
