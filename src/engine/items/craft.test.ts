import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content/items';
import { validateAction } from '../applyAction';
import { addCondition } from '../conditions';
import { deserialize, serialize } from '../save';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { Action, GameState, ItemTypeName, PaidSlot, ResourceId } from '../types';
import { craftableItems } from '../../content/items';
import { seedRng } from '../rng';
import { autoPay, basicRecipe, craftQuality, craftSetup, dealCraft, paymentReason } from './craft';
import { recipeSize } from './recipe';
import { freeMoveFor } from './freeMoves';
import { makeItem, fullDurability } from './make';
import { setUpShelterOn } from './shelters';

const give = (s: GameState, id: string, res: Partial<Record<ResourceId, number>>) => {
  hiker(s, id).inventory.resources = { ...res };
};

const craft = (hikerId: string, itemType: ItemTypeName, extra: Partial<Action> = {}): Action =>
  ({ type: 'craft', hikerId, itemType, ...extra }) as Action;
const flip = (index: number): Action => ({ type: 'craftFlip', index });

/** Ash with what a Tier 1 tool needs: 2 Wood, then Stone and Moss. */
function toolReady(seed = 1): GameState {
  const s = fixtureGame({ seed });
  give(s, 'ash', { wood: 2, stone: 2, moss: 1 });
  return s;
}

describe('recipes', () => {
  it('a basic recipe grows with the tier', () => {
    const s = fixtureGame();
    expect(basicRecipe(s, 'tool', 1)).toEqual([
      { n: 2, ids: ['metal', 'wood'] },
      { n: 3, nodes: ['mountain', 'forest'] },
    ]);
    // Key, accents (any mix), broad (37-item-tiers.md, section 4).
    expect(basicRecipe(s, 'tool', 2)).toEqual([
      { n: 2, ids: ['metal', 'wood'] },
      { n: 1, ids: ['flint', 'oil'], mix: true },
      { n: 4, nodes: ['mountain', 'forest'] },
    ]);
    expect(basicRecipe(s, 'tool', 3).map((p) => p.n)).toEqual([3, 2, 4]);
    expect(basicRecipe(s, 'tool', 4).map((p) => p.n)).toEqual([3, 2, 2, 4]);
    expect(basicRecipe(s, 'food', 4).map((p) => p.ids ?? p.nodes)).toEqual([
      ['fish', 'meat', 'mushroom'],
      ['salt'],
      ['grass'],
      ['forest', 'river'],
    ]);
    // Phase 10.6: the generic shelter craft is 5, not 6.
    expect(basicRecipe(s, 'shelter', 1)).toEqual([
      { n: 3, ids: ['wood', 'stone'] },
      { n: 2, any: true },
    ]);
  });

  it('trinkets: 5 different resources from the seed, a new set after each trinket', () => {
    const s = fixtureGame({ seed: 4 });
    const first = basicRecipe(s, 'trinket', 1).map((p) => p.ids?.[0]);
    expect(first).toHaveLength(5);
    expect(new Set(first).size).toBe(5);
    expect(basicRecipe(fixtureGame({ seed: 4 }), 'trinket', 1).map((p) => p.ids?.[0])).toEqual(
      first,
    );
    // Tier II adds 1 of shell, bones or metal; Tier IV 1 each.
    expect(basicRecipe(s, 'trinket', 2)).toHaveLength(6);
    expect(basicRecipe(s, 'trinket', 4).slice(5)).toEqual([
      { n: 1, ids: ['shell'], mix: true },
      { n: 1, ids: ['bones'], mix: true },
      { n: 1, ids: ['metal'], mix: true },
    ]);

    let t = fixtureGame({ seed: 4 });
    give(t, 'ash', Object.fromEntries(first.map((id) => [id, 1])));
    t = run(t, craft('ash', 'trinket'), flip(0), { type: 'craftTake', index: 0 });
    expect(basicRecipe(t, 'trinket', 1).map((p) => p.ids?.[0])).not.toEqual(first);
  });
});

describe('paying', () => {
  it('fills from the crafter first, then the others on the tile; the key is all one resource', () => {
    const s = fixtureGame();
    give(s, 'ash', { wood: 2, moss: 1 });
    give(s, 'birch', { metal: 3, stone: 2 });
    const slots = autoPay(s, hiker(s, 'ash'), basicRecipe(s, 'tool', 1));
    expect(slots).toEqual([
      { from: 'ash', resource: 'wood' },
      { from: 'ash', resource: 'wood' },
      { from: 'ash', resource: 'moss' },
      { from: 'birch', resource: 'metal' },
      { from: 'birch', resource: 'metal' },
    ]);
  });

  it('leaves a space empty when nothing fits, and says how many more', () => {
    const s = fixtureGame();
    give(s, 'ash', { wood: 2 });
    for (const id of ['birch', 'cedar', 'dot']) give(s, id, {});
    const recipe = basicRecipe(s, 'tool', 1);
    const slots = autoPay(s, hiker(s, 'ash'), recipe);
    expect(slots.filter((x) => !x)).toHaveLength(3);
    expect(paymentReason(s, hiker(s, 'ash'), recipe, slots)).toBe(
      'Needs 3 more resources on this tile.',
    );
  });

  it('refuses a mixed key, more than a hiker has, and hikers on another tile', () => {
    const s = fixtureGame();
    give(s, 'ash', { wood: 1, metal: 1, stone: 3 });
    give(s, 'birch', { stone: 1 });
    const recipe = basicRecipe(s, 'tool', 1);
    const slot = (from: string, resource: ResourceId): PaidSlot => ({ from, resource });
    const stones = [slot('ash', 'stone'), slot('ash', 'stone'), slot('ash', 'stone')];
    expect(
      paymentReason(s, hiker(s, 'ash'), recipe, [
        slot('ash', 'wood'),
        slot('ash', 'metal'),
        ...stones,
      ]),
    ).toBe('The key resource has to be all the same one.');
    expect(
      paymentReason(s, hiker(s, 'ash'), recipe, [
        slot('ash', 'wood'),
        slot('ash', 'wood'),
        ...stones,
      ]),
    ).toBe('Ash doesn’t have that many.');
    // Birch gives from another tile.
    give(s, 'ash', { wood: 2, stone: 2 });
    place(s, 'birch', 'L');
    expect(
      paymentReason(s, hiker(s, 'ash'), recipe, [
        slot('ash', 'wood'),
        slot('ash', 'wood'),
        slot('ash', 'stone'),
        slot('ash', 'stone'),
        slot('birch', 'stone'),
      ]),
    ).toBe('Only hikers on this tile can chip in.');
  });
});

describe('a basic craft', () => {
  it('uses the action, pays, and deals 9 tools face down, with 3 flips', () => {
    const s = run(toolReady(), craft('ash', 'tool'));
    expect(hiker(s, 'ash').acted).toBe(true);
    expect(hiker(s, 'ash').inventory.resources).toEqual({});
    expect(s.crafting?.options).toHaveLength(BALANCE.items.craft.deal.cards);
    expect(s.crafting).toMatchObject({ flips: BALANCE.items.craft.deal.flips, flipped: [] });
    for (const o of s.crafting?.options ?? []) {
      expect(ITEMS[o.itemId]?.type).toBe('tool');
      expect(o.quality).toBeGreaterThanOrEqual(1);
    }
    expect(validateAction(s, { type: 'endPhase' })).toBe(
      'Finish crafting first: keep one of the cards.',
    );
  });

  it('flip 3, then keep 1 of the flipped: no keeping a card face down, no 4th flip', () => {
    let s = run(toolReady(), craft('ash', 'tool'));
    expect(validateAction(s, { type: 'craftTake', index: 0 })).toBe('Flip that card over first.');
    s = run(s, flip(0), flip(4), flip(8));
    expect(validateAction(s, flip(4))).toBe('That card is already face up.');
    expect(validateAction(s, flip(2))).toBe('No flips left. Keep one of the cards face up.');
    expect(validateAction(s, { type: 'craftTake', index: 2 })).toBe('Flip that card over first.');
    // Flips not used are lost: KEEP works once one card is face up (Claude's call).
    const t = run(run(toolReady(), craft('ash', 'tool')), flip(3));
    expect(validateAction(t, { type: 'craftTake', index: 3 })).toBeNull();
  });

  it('taking one puts it in the bag and teaches its blueprint', () => {
    let s = run(toolReady(), craft('ash', 'tool'));
    const option = s.crafting?.options[1];
    s = run(s, flip(1), { type: 'craftTake', index: 1 });
    expect(s.crafting).toBeUndefined();
    expect(hiker(s, 'ash').inventory.bag[0]).toMatchObject({
      itemId: option?.itemId,
      quality: option?.quality,
    });
    expect(hiker(s, 'ash').blueprints).toEqual([option?.itemId]);
    expect(s.counters.crafted.ash).toEqual({ tool: 1 });
    expect(s.log.findLast((e) => e.kind === 'crafted')).toMatchObject({
      kind: 'crafted',
      learned: true,
      blueprint: false,
    });
  });

  it('now and then a card is a tier higher; never "Not crafted" items', () => {
    let higher = 0;
    let cards = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = run(toolReady(seed), craft('ash', 'tool'));
      for (const o of s.crafting?.options ?? []) {
        cards += 1;
        if ((ITEMS[o.itemId]?.tier ?? 1) > 1) higher += 1;
        expect(ITEMS[o.itemId]?.notCrafted).toBeFalsy();
      }
    }
    expect(higher / cards).toBeGreaterThan(0.03);
    expect(higher / cards).toBeLessThan(0.2);
  });

  it('needs room in the bag, and Inept hikers can’t craft', () => {
    const s = toolReady();
    hiker(s, 'ash').inventory.bag = Array.from({ length: 4 }, () => makeItem(s, 'pelmeni'));
    expect(validateAction(s, craft('ash', 'tool'))).toBe(
      'Ash’s bag is full. Make room for what they craft first.',
    );
    const t = toolReady();
    addCondition(t, hiker(t, 'ash'), 'inept', 1, 'days', 'test');
    expect(validateAction(t, craft('ash', 'tool'))).toBe('Ash is Inept and can’t craft.');
  });
});

describe('blueprints', () => {
  it('a known blueprint makes exactly that item, no pick', () => {
    let s = fixtureGame();
    give(s, 'ash', { metal: 1, wood: 2, stone: 3 });
    expect(validateAction(s, craft('ash', 'tool', { blueprint: 'trowel' }))).toBe(
      'Ash doesn’t know that blueprint.',
    );
    s = run(s, { type: 'debug', op: { kind: 'learnBlueprint', hikerId: 'ash', itemId: 'trowel' } });
    s = run(s, craft('ash', 'tool', { blueprint: 'trowel' }));
    expect(s.crafting).toBeUndefined();
    expect(hiker(s, 'ash').inventory.bag[0]?.itemId).toBe('trowel');
    expect(s.log.findLast((e) => e.kind === 'crafted')).toMatchObject({
      kind: 'crafted',
      blueprint: true,
    });
  });

  it('only up to the crafter’s tier for that type', () => {
    let s = fixtureGame();
    give(s, 'ash', { metal: 3, flint: 1, bones: 1, oil: 1, wood: 1, stone: 2 });
    s = run(s, {
      type: 'debug',
      op: { kind: 'learnBlueprint', hikerId: 'ash', itemId: 'swissArmyKnife' },
    });
    expect(validateAction(s, craft('ash', 'tool', { blueprint: 'swissArmyKnife' }))).toContain(
      'needs Tier II',
    );
    s = run(s, {
      type: 'debug',
      op: { kind: 'setCraftTier', hikerId: 'ash', itemType: 'tool', tier: 2 },
    });
    expect(validateAction(s, craft('ash', 'tool', { blueprint: 'swissArmyKnife' }))).toBeNull();
  });

  it('the Weather Totem: whatever the crafter’s tier (37-item-tiers.md, section 3)', () => {
    let s = fixtureGame();
    give(s, 'ash', { metal: 3, wood: 2, flint: 2, shell: 2, stone: 2 });
    s = run(s, {
      type: 'debug',
      op: { kind: 'learnBlueprint', hikerId: 'ash', itemId: 'weatherTotem' },
    });
    expect(validateAction(s, craft('ash', 'tool', { blueprint: 'weatherTotem' }))).toBeNull();
  });

  it('tool and clothes blueprints are 6 / 7 / 9 / 11 resources at Tiers I–IV', () => {
    const size = BALANCE.items.craft.blueprintSize;
    for (const def of Object.values(ITEMS)) {
      if (!def.recipe || (def.type !== 'tool' && def.type !== 'clothes') || def.rollsNode) continue;
      expect(recipeSize(def.recipe), def.name).toBe(size[def.tier]);
    }
    // Poo Bag 6 → 7, Swiss Army Knife 9 → 7, Survival Kit 7 → 9, Drone Camera 9 → 11.
    expect(recipeSize(ITEMS.pooBag!.recipe!)).toBe(7);
    expect(recipeSize(ITEMS.swissArmyKnife!.recipe!)).toBe(7);
    expect(recipeSize(ITEMS.survivalKit!.recipe!)).toBe(9);
    expect(recipeSize(ITEMS.droneCamera!.recipe!)).toBe(11);
  });

  it('Birkenstocks: the crafter picks their node', () => {
    let s = fixtureGame();
    give(s, 'ash', { wood: 2, fur: 1, moss: 3 });
    s = run(s, {
      type: 'debug',
      op: { kind: 'learnBlueprint', hikerId: 'ash', itemId: 'birkenstocks' },
    });
    expect(validateAction(s, craft('ash', 'clothes', { blueprint: 'birkenstocks' }))).toBe(
      'Pick a node for the Birkenstocks.',
    );
    s = run(s, craft('ash', 'clothes', { blueprint: 'birkenstocks', node: 'river' }));
    expect(hiker(s, 'ash').inventory.bag[0]?.node).toBe('river');
  });
});

describe('what changes a craft', () => {
  it('Luck from Morale, Lucky and being a Dog; Tunnel Vision deals fewer cards', () => {
    const s = fixtureGame();
    const ash = hiker(s, 'ash');
    const base = craftSetup(s, ash, 'tool').luck; // Morale 10
    addCondition(s, ash, 'lucky', 1, 'days', 'test');
    expect(craftSetup(s, ash, 'tool').luck).toBe(base + 1);
    ash.family = 'dog';
    expect(craftSetup(s, ash, 'tool').luck).toBe(base + 1 + BALANCE.items.craft.dogLuck);
    // A card fewer is a flip fewer now.
    addCondition(s, ash, 'tunnelVision', 1, 'days', 'test');
    expect(craftSetup(s, ash, 'tool').flips).toBe(BALANCE.items.craft.deal.flips - 1);
  });

  it('a Tailgate gives food crafted on its tile a flip; a Lodge adds Quality to tools and clothes', () => {
    const s = fixtureGame();
    place(s, 'ash', 'L');
    setUpShelterOn(s, 'L', 'tailgate', 4);
    expect(craftSetup(s, hiker(s, 'ash'), 'food').flips).toBe(BALANCE.items.craft.deal.flips + 1);
    expect(craftSetup(s, hiker(s, 'ash'), 'food').quality).toBe(0);
    delete s.section.tiles.L!.shelters;
    setUpShelterOn(s, 'L', 'lodge', 6);
    expect(craftSetup(s, hiker(s, 'ash'), 'tool').quality).toBe(1);
  });

  it('Engineering Vest: crafted clothes last longer', () => {
    let s = fixtureGame();
    give(s, 'ash', { moss: 3, fur: 1, metal: 1, oil: 1 });
    hiker(s, 'ash').inventory.equipped.body = makeItem(s, 'engineeringVest', { quality: 3 });
    s = run(s, {
      type: 'debug',
      op: { kind: 'learnBlueprint', hikerId: 'ash', itemId: 'plainShirt' },
    });
    s = run(s, craft('ash', 'clothes', { blueprint: 'plainShirt' }));
    const shirt = hiker(s, 'ash').inventory.bag[0];
    expect(shirt?.durability).toBe(fullDurability(ITEMS.plainShirt!, shirt?.quality) + 1);
  });

  it('Work Boots: a free move after crafting', () => {
    let s = toolReady();
    hiker(s, 'ash').inventory.equipped.feet = makeItem(s, 'workBoots', { quality: 3 });
    s = run(s, craft('ash', 'tool'), flip(0), { type: 'craftTake', index: 0 });
    expect(freeMoveFor(s, hiker(s, 'ash'))).toMatchObject({ itemId: 'workBoots', discount: 1 });
    expect(validateAction(s, { type: 'move', hikerId: 'ash', toTileId: 'L' })).toBeNull();
  });
});

describe('the deal and the Quality limit (37-item-tiers.md, sections 3 and 4)', () => {
  const setup = (s: GameState, limit = 5) => ({
    ...craftSetup(s, hiker(s, 'ash'), 'food'),
    limit: () => limit,
  });

  it('a Quality limit lowers a roll and never raises it, even with a +Quality bonus', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = fixtureGame({ seed });
      const free = craftQuality(seedRng(seed), 'pelmeni', { ...setup(s), quality: 2 });
      const capped = craftQuality(seedRng(seed), 'pelmeni', { ...setup(s, 2), quality: 2 });
      expect(capped).toBe(Math.min(free ?? 5, 2));
      expect(capped).toBeLessThanOrEqual(2);
    }
  });

  it('a Tier IV deal never holds a V; the Resource Pack counts double in Tier I deals', () => {
    let packs = 0;
    let tierOne = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = fixtureGame({ seed });
      for (const o of dealCraft(s, 'tool', 4, setup(s))) {
        expect(ITEMS[o.itemId]?.tier).toBeLessThanOrEqual(4);
      }
      for (const o of dealCraft(s, 'tool', 1, setup(s))) {
        if (ITEMS[o.itemId]?.tier !== 1) continue;
        tierOne += 1;
        if (o.itemId === 'resourcePack') packs += 1;
      }
    }
    // 2 entries among the Tier I tools: about twice a single tool's share (first deals have no repeats).
    const share = craftableItems('tool', 1).length;
    expect(packs / tierOne).toBeGreaterThan(1.3 / share);
  });

  it('9 cards even when the tier has fewer items: repeats once they run out', () => {
    const s = fixtureGame();
    const deal = dealCraft(s, 'shelter', 1, setup(s));
    expect(deal).toHaveLength(9);
    expect(new Set(deal.map((o) => o.itemId)).size).toBeLessThan(9);
  });
});

describe('teaching', () => {
  function taught(): GameState {
    const s = fixtureGame();
    hiker(s, 'ash').blueprints = ['shovel', 'wheelbarrow'];
    return s;
  }

  it('costs the teacher 3, 4, 6 or 8 Morale by tier (the Shovel is II, the Wheelbarrow III)', () => {
    let s = taught();
    s = run(s, { type: 'teach', hikerId: 'ash', toId: 'birch', itemId: 'shovel' });
    expect(hiker(s, 'birch').blueprints).toEqual(['shovel']);
    expect(hiker(s, 'ash').stats.morale).toBe(6);
    expect(hiker(s, 'ash').acted).toBe(false);
    s = run(s, { type: 'teach', hikerId: 'ash', toId: 'cedar', itemId: 'wheelbarrow' });
    expect(hiker(s, 'ash').stats.morale).toBe(0);
  });

  it('refuses a hiker who knows it, one on another tile, and a teacher without the Morale', () => {
    let s = taught();
    s = run(s, { type: 'teach', hikerId: 'ash', toId: 'birch', itemId: 'shovel' });
    expect(
      validateAction(s, { type: 'teach', hikerId: 'ash', toId: 'birch', itemId: 'shovel' }),
    ).toBe('Birch already knows the Shovel.');
    place(s, 'cedar', 'L');
    expect(
      validateAction(s, { type: 'teach', hikerId: 'ash', toId: 'cedar', itemId: 'shovel' }),
    ).toBe('Cedar isn’t on this tile.');
    hiker(s, 'ash').stats.morale = 5;
    expect(
      validateAction(s, { type: 'teach', hikerId: 'ash', toId: 'dot', itemId: 'wheelbarrow' }),
    ).toBe('Ash needs 6 Morale to teach the Wheelbarrow.');
  });
});

describe('saves', () => {
  it('an open craft survives a save and load', () => {
    const s = run(toolReady(), craft('ash', 'tool'));
    const loaded = deserialize(serialize(s));
    expect(loaded.ok && loaded.state).toEqual(s);
  });
});
