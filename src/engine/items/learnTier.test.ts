/**
 * Learning the next tier by crafting (58-hikers-unlocks-and-crafters.md,
 * sections 12.2 and 25): five of a tier teach the next, per type, with the
 * Workbench and catalogues on top and never above IV. Traits' Quality limits
 * stay on the tiers that come only from traits. The words on screen are
 * tested in src/ui/craft/tierWords.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content/items';
import { RESOURCES } from '../../content/resources';
import { deserialize, SAVE_VERSION, serialize } from '../save';
import { fixtureGame, hiker, run, trailGame } from '../test/fixtures';
import type { Action, GameState, ItemTypeName, ResourceId } from '../types';
import { craftSetup, craftTier } from './craft';
import { makeItem } from './make';
import { countCraftedTier, craftedAt, learnedCraftTier } from './learnTier';

const C = BALANCE.items.craft;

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
const learnedEvents = (s: GameState) => s.log.filter((e) => e.kind === 'craftTierLearned');
const tier1Tool = Object.values(ITEMS).find((d) => d.type === 'tool' && d.tier === 1 && d.recipe);

describe('58 section 12.2: five of a tier teach the next', () => {
  it('[5] is the number, Wyatt’s to change', () => {
    expect(C.learnAfter).toBe(5);
    expect(C.maxTier).toBe(4);
  });

  it('5 Tier I tools let a hiker craft Tier II tools, not Tier II food', () => {
    const s = stocked();
    const ash = hiker(s, 'ash');
    for (let i = 0; i < C.learnAfter - 1; i++) countCraftedTier(s, ash, 'tool', 1);
    expect(craftTier(s, ash, 'tool')).toBe(1);
    expect(learnedEvents(s)).toHaveLength(0);

    countCraftedTier(s, ash, 'tool', 1);
    expect(craftedAt(ash, 'tool', 1)).toBe(5);
    expect(craftTier(s, ash, 'tool')).toBe(2);
    expect(craftTier(s, ash, 'food')).toBe(1);
    expect(learnedEvents(s)).toEqual([
      expect.objectContaining({ hikerId: 'ash', itemType: 'tool', tier: 2, crafted: 5 }),
    ]);
    // A sixth says nothing more.
    countCraftedTier(s, ash, 'tool', 1);
    expect(learnedEvents(s)).toHaveLength(1);
  });

  it('5 at Tier II teach Tier III, and so on, never above IV', () => {
    const ash = hiker(stocked(), 'ash');
    ash.crafted = { tool: { 1: 5, 2: 5 } };
    expect(learnedCraftTier(ash, 'tool')).toBe(3);
    ash.crafted = { tool: { 1: 5, 2: 5, 3: 5, 4: 5 } };
    expect(learnedCraftTier(ash, 'tool')).toBe(4);
    // Tier II needs 5 at Tier I: 4 here and 4 there teach nothing.
    ash.crafted = { food: { 1: 4, 2: 4 } };
    expect(learnedCraftTier(ash, 'food')).toBe(1);
  });

  it('with a Workbench, Tier III; never above IV', () => {
    const s = run(fixtureGame({ seed: 5 }), {
      type: 'debug',
      op: { kind: 'openStation', themeId: 'businessman' },
    });
    const ash = hiker(s, 'ash');
    expect(craftTier(s, ash, 'tool')).toBe(2);
    ash.crafted = { tool: { 1: 5 } };
    expect(craftTier(s, ash, 'tool')).toBe(3);
    expect(craftTier(s, ash, 'food')).toBe(2);
    ash.crafted = { tool: { 1: 5, 2: 5, 3: 5 } };
    expect(craftTier(s, ash, 'tool')).toBe(4);
  });

  it('trinkets are a type of their own, and teach nothing (their tier is rolled)', () => {
    const s = stocked();
    const ash = hiker(s, 'ash');
    for (let i = 0; i < 5; i++) countCraftedTier(s, ash, 'trinket', 1);
    expect(craftedAt(ash, 'trinket', 1)).toBe(5);
    expect(craftedAt(ash, 'tool', 1)).toBe(0);
    expect(learnedCraftTier(ash, 'trinket')).toBe(1);
    expect(craftTier(s, ash, 'tool')).toBe(1);
    expect(learnedEvents(s)).toHaveLength(0);
  });
});

describe('58 section 12.2: crafting counts', () => {
  it('a blueprint craft counts, and the fifth teaches the tier with a log line', () => {
    expect(tier1Tool).toBeDefined();
    let s = stocked();
    hiker(s, 'ash').blueprints = [tier1Tool!.id];
    hiker(s, 'ash').crafted = { tool: { 1: 4 } };
    s = run(s, craft('tool', { blueprint: tier1Tool!.id }));
    expect(craftedAt(hiker(s, 'ash'), 'tool', 1)).toBe(5);
    expect(craftTier(s, hiker(s, 'ash'), 'tool')).toBe(2);
    const made = s.log.findLastIndex((e) => e.kind === 'crafted');
    const learned = s.log.findLastIndex((e) => e.kind === 'craftTierLearned');
    expect(learned).toBeGreaterThan(made);
  });

  it('a deal counts the tier of the card taken; a trinket counts as a trinket', () => {
    let s = stocked();
    s = run(s, craft('food', { tier: 1 }), { type: 'craftFlip', index: 0 });
    const taken = ITEMS[s.crafting!.options[0]!.itemId]!;
    s = run(s, { type: 'craftTake', index: 0 });
    expect(hiker(s, 'ash').crafted).toEqual({ food: { [taken.tier]: 1 } });

    let t = stocked(4);
    t = run(t, craft('trinket'), { type: 'craftFlip', index: 0 });
    const trinket = ITEMS[t.crafting!.options[0]!.itemId]!;
    t = run(t, { type: 'craftTake', index: 0 });
    expect(hiker(t, 'ash').crafted).toEqual({ trinket: { [trinket.tier]: 1 } });
  });

  it('the highest of learned and traits, with a catalogue still 1 on top, never above IV', () => {
    const s = trailGame([['gdog', 'gdog-chef']]);
    const gdog = hiker(s, 'gdog');
    expect(craftTier(s, gdog, 'food')).toBe(2);
    // Learned Tier II as well: still II.
    gdog.crafted = { food: { 1: 5 } };
    expect(craftTier(s, gdog, 'food')).toBe(2);
    gdog.crafted = { food: { 1: 5, 2: 5 } };
    expect(craftTier(s, gdog, 'food')).toBe(3);
    gdog.inventory.bag.push(makeItem(s, 'cookBook', { quality: 3 }));
    expect(craftTier(s, gdog, 'food')).toBe(4);
    gdog.crafted = { food: { 1: 5, 2: 5, 3: 5 } };
    expect(craftTier(s, gdog, 'food')).toBe(4);
  });
});

describe('58 section 12.2: traits’ Quality limits only on tiers from traits', () => {
  it('Gdog’s Artisan Chef limits Tier II food until he learns Tier II by crafting', () => {
    const s = trailGame([['gdog', 'gdog-chef']]);
    const gdog = hiker(s, 'gdog');
    const limit = (tier: number) => craftSetup(s, gdog, 'food').limit(tier);
    expect(limit(2)).toBe(2);
    gdog.crafted = { food: { 1: 5 } };
    expect(craftTier(s, gdog, 'food')).toBe(2);
    expect(limit(2)).toBe(5);
    expect(limit(1)).toBe(5);
  });
});

describe('58 section 23: saves', () => {
  it('the counts round-trip', () => {
    const s = stocked();
    hiker(s, 'ash').crafted = { tool: { 1: 5, 2: 1 }, trinket: { 3: 1 } };
    const loaded = deserialize(serialize(s));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(hiker(loaded.state, 'ash').crafted).toEqual({ tool: { 1: 5, 2: 1 }, trinket: { 3: 1 } });
    expect(craftTier(loaded.state, hiker(loaded.state, 'ash'), 'tool')).toBe(2);
  });

  it('a hike in progress from before loads with none, and counts from here', () => {
    const s = stocked();
    const old = JSON.parse(serialize(s)) as { saveVersion: number };
    old.saveVersion = 60;
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(61);
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    expect(hiker(loaded.state, 'ash').crafted).toBeUndefined();
    expect(craftTier(loaded.state, hiker(loaded.state, 'ash'), 'tool')).toBe(1);
    countCraftedTier(loaded.state, hiker(loaded.state, 'ash'), 'tool', 1);
    expect(craftedAt(hiker(loaded.state, 'ash'), 'tool', 1)).toBe(1);
  });
});
