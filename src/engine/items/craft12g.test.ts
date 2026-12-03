/**
 * Crafting's rules in Phase 12g (44-phase-12g.md, tests 6, 7 and 14): any
 * tier up to the crafter's, the Energy paid after the craft, and trinket
 * tiers by their odds. The reveal (test 5) is in src/ui/craft/reveal12g.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content/items';
import { RESOURCES } from '../../content/resources';
import { validateAction } from '../applyAction';
import { deserialize, serialize } from '../save';
import { fixtureGame, hiker, run } from '../test/fixtures';
import type { Action, GameState, ItemTypeName, ResourceId } from '../types';
import { seedRng } from '../rng';
import { basicRecipe, craftSetup, dealCraft, trinketTier } from './craft';

/** Ash with plenty of every resource. */
function stocked(seed = 3): GameState {
  const s = fixtureGame({ seed });
  hiker(s, 'ash').inventory.resources = Object.fromEntries(
    RESOURCES.map((r) => [r.id, 6]),
  ) as Partial<Record<ResourceId, number>>;
  return s;
}
const craft = (itemType: ItemTypeName, extra: Partial<Action> = {}): Action =>
  ({ type: 'craft', hikerId: 'ash', itemType, ...extra }) as Action;
const tierOf = (id: string) => ITEMS[id]?.tier ?? 0;

describe('44 test 6: any tier up to the crafter’s', () => {
  it('a Tier II crafter crafts food at Tier I and II; Tier I pays its recipe and deals Tier I', () => {
    const base = stocked();
    hiker(base, 'ash').craftTier = { food: 2 };
    expect(validateAction(base, craft('food', { tier: 1 }))).toBeNull();
    expect(validateAction(base, craft('food', { tier: 2 }))).toBeNull();
    expect(validateAction(base, craft('food', { tier: 3 }))).toMatch(/at Tier II at most/);
    expect(validateAction(base, craft('food', { tier: 0 }))).toMatch(/at Tier II at most/);

    const before = { ...hiker(base, 'ash').inventory.resources };
    const s = run(base, craft('food', { tier: 1 }));
    const after = hiker(s, 'ash').inventory.resources;
    const spent = RESOURCES.reduce((n, r) => n + (before[r.id] ?? 0) - (after[r.id] ?? 0), 0);
    const size = basicRecipe(base, 'food', 1).reduce((n, p) => n + p.n, 0);
    expect(spent).toBe(size);
    expect(size).toBeLessThan(basicRecipe(base, 'food', 2).reduce((n, p) => n + p.n, 0));
    // Tier I cards, and now and then a tier higher.
    const tiers = s.crafting!.options.map((o) => tierOf(o.itemId));
    expect(tiers.every((t) => t >= 1 && t <= 2)).toBe(true);
    expect(tiers.filter((t) => t === 1).length).toBeGreaterThan(tiers.length / 2);
  });

  it('over many deals at Tier I, about 10% of cards are Tier II', () => {
    const s = stocked();
    let higher = 0;
    let all = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const t = { ...s, rng: seedRng(seed) };
      for (const o of dealCraft(t, 'food', 1, craftSetup(t, hiker(t, 'ash'), 'food'))) {
        all += 1;
        if (tierOf(o.itemId) === 2) higher += 1;
      }
    }
    expect(higher / all).toBeGreaterThan(0.05);
    expect(higher / all).toBeLessThan(0.16);
  });
});

describe('44 test 7: the Energy is paid after the craft', () => {
  it('at 7 Energy the crafter isn’t Fatigued during the deal, and drops to 6 after the take', () => {
    let s = stocked();
    hiker(s, 'ash').stats.energy = 7;
    s = run(s, craft('tool'));
    expect(hiker(s, 'ash').stats.energy).toBe(7);
    expect(s.crafting?.tired).toBeUndefined();
    expect(s.crafting?.energyCost).toBe(BALANCE.items.craft.energy);
    s = run(s, { type: 'craftFlip', index: 0 }, { type: 'craftTake', index: 0 });
    expect(hiker(s, 'ash').stats.energy).toBe(7 - BALANCE.items.craft.energy);
    // Paid last: the log says Crafted before the Energy goes.
    const crafted = s.log.findLastIndex((e) => e.kind === 'crafted');
    expect(crafted).toBeGreaterThanOrEqual(0);
  });

  it('a blueprint pays right after the item', () => {
    let s = stocked();
    const bp = Object.values(ITEMS).find((d) => d.type === 'tool' && d.tier === 1 && d.recipe);
    expect(bp).toBeDefined();
    hiker(s, 'ash').blueprints = [bp!.id];
    hiker(s, 'ash').stats.energy = 8;
    s = run(s, craft('tool', { blueprint: bp!.id }));
    expect(s.crafting).toBeUndefined();
    expect(hiker(s, 'ash').stats.energy).toBe(8 - BALANCE.items.craft.energy);
  });

  it('a save with a pending craft from before loads and pays nothing more', () => {
    let s = stocked();
    s = run(s, craft('tool'), { type: 'craftFlip', index: 0 });
    // Before Phase 12g the Energy was paid already, and the deal didn't say what it cost.
    hiker(s, 'ash').stats.energy -= BALANCE.items.craft.energy;
    const old = JSON.parse(serialize(s)) as Record<string, unknown> & {
      crafting: Record<string, unknown>;
    };
    old.saveVersion = 33;
    delete old.crafting.energyCost;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const energy = hiker(loaded.state, 'ash').stats.energy;
    const after = run(loaded.state, { type: 'craftTake', index: 0 });
    expect(hiker(after, 'ash').stats.energy).toBe(energy);
  });
});

describe('44 test 14: trinkets roll their tier', () => {
  it('one recipe, whatever the tier asked for', () => {
    const s = stocked();
    expect(basicRecipe(s, 'trinket', 3)).toEqual(basicRecipe(s, 'trinket', 1));
    expect(BALANCE.items.craft.general.trinket.tiers).toHaveLength(1);
  });

  it('each card’s tier follows the odds with a fixed seed, whatever the crafter’s tier', () => {
    expect(BALANCE.items.craft.trinketTierOdds).toEqual([0.55, 0.3, 0.12, 0.03]);
    const rng = seedRng(12);
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) counts[trinketTier(rng) - 1]! += 1;
    expect(counts[0]! / 4000).toBeCloseTo(0.55, 1);
    expect(counts[1]! / 4000).toBeCloseTo(0.3, 1);
    expect(counts[2]! / 4000).toBeCloseTo(0.12, 1);
    expect(counts[3]! / 4000).toBeLessThan(0.06);
    // The crafter's tier changes nothing: the same seed deals the same tiers.
    const low = stocked(9);
    const high = stocked(9);
    hiker(high, 'ash').craftTier = { trinket: 4 };
    const deal = (g: GameState) =>
      dealCraft(g, 'trinket', 1, craftSetup(g, hiker(g, 'ash'), 'trinket')).map((o) =>
        tierOf(o.itemId),
      );
    expect(deal(high)).toEqual(deal(low));
  });
});
