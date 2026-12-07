/**
 * Dec 7 (53-dec-7-fixes-games-and-dodge-weather.md, section 20): Magic Dust
 * and Magic Hammer. Keep trinkets that change everything their hiker crafts,
 * and use 1 Mana a craft instead of 1 a day; at 0 Mana they're gone.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ITEMS, craftableItems, isOffered } from '../../content/items';
import { fireCraft } from '../effects';
import { RESOURCES } from '../../content/resources';
import { deserialize, serialize } from '../save';
import { seedRng } from '../rng';
import { fixtureGame, hiker, run, toNight, END } from '../test/fixtures';
import type { Action, GameState, ItemInstance, ItemTypeName, ResourceId } from '../types';
import { craftQuality, craftSetup, dealCraft } from './craft';
import { fullMana, makeItem } from './make';
import type { Quality } from './quality';
import { itemText } from './text';
import { drainMana } from './wear';

const DUST = BALANCE.items.magicDust;
const HAMMER = BALANCE.items.magicHammer;
const tierOf = (id: string) => ITEMS[id]?.tier ?? 0;

/** Ash with plenty of every resource and Energy. */
function stocked(seed = 3): GameState {
  const s = fixtureGame({ seed });
  const ash = hiker(s, 'ash');
  ash.inventory.resources = Object.fromEntries(RESOURCES.map((r) => [r.id, 9])) as Partial<
    Record<ResourceId, number>
  >;
  ash.stats.energy = 10;
  return s;
}

/** Puts a trinket in Ash's bag at this Quality. */
function carry(s: GameState, itemId: string, quality: Quality = 3): ItemInstance {
  const item = makeItem(s, itemId, { quality });
  hiker(s, 'ash').inventory.bag.push(item);
  return item;
}

/** Ash's copy of this item now (undefined once it's gone). */
const mine = (s: GameState, uid: string) =>
  hiker(s, 'ash').inventory.bag.find((i) => i.uid === uid);

const craft = (itemType: ItemTypeName, extra: Partial<Action> = {}): Action =>
  ({ type: 'craft', hikerId: 'ash', itemType, ...extra }) as Action;

/** A general recipe crafted start to finish: deal, flip the first card, keep it. */
function craftOne(s: GameState, itemType: ItemTypeName, extra: Partial<Action> = {}): GameState {
  hiker(s, 'ash').acted = false;
  return run(
    s,
    craft(itemType, extra),
    { type: 'craftFlip', index: 0 },
    { type: 'craftTake', index: 0 },
  );
}

describe('Magic Dust and Magic Hammer: the trinkets', () => {
  it('are Keep trinkets of Tier III and IV, offered wherever trinkets come from', () => {
    const dust = ITEMS.magicDust!;
    const hammer = ITEMS.magicHammer!;
    expect([dust.type, dust.trinket, dust.tier, dust.manaPer]).toEqual([
      'trinket',
      'keep',
      DUST.tier,
      'craft',
    ]);
    expect([hammer.type, hammer.trinket, hammer.tier, hammer.manaPer]).toEqual([
      'trinket',
      'keep',
      HAMMER.tier,
      'craft',
    ]);
    // The trinket deal, the level reel and shops all draw from the offered trinkets.
    expect(isOffered(dust) && isOffered(hammer)).toBe(true);
    expect(craftableItems('trinket', DUST.tier).map((d) => d.id)).toContain('magicDust');
    expect(craftableItems('trinket', HAMMER.tier).map((d) => d.id)).toContain('magicHammer');
  });

  it('Mana [3] and [2] at every Quality, and the words doc’s text', () => {
    const s = stocked();
    for (const q of [1, 2, 3, 4, 5] as Quality[]) {
      expect(fullMana(ITEMS.magicDust!, q)).toBe(DUST.mana);
      expect(fullMana(ITEMS.magicHammer!, q)).toBe(HAMMER.mana);
      expect(carry(s, 'magicDust', q).durability).toBe(DUST.mana);
      expect(itemText(ITEMS.magicDust!, q)).toBe(
        `Everything this hiker crafts is +${DUST.quality[q - 1]} Quality. Uses 1 Mana a craft.`,
      );
    }
    expect(itemText(ITEMS.magicHammer!, 3)).toBe(
      'Everything this hiker crafts is 1 tier higher. Uses 1 Mana a craft.',
    );
  });
});

describe('Magic Dust', () => {
  it('+1 Quality at its Quality 1–2, +2 at 3–4, +3 at 5', () => {
    const plain = stocked();
    const base = craftSetup(plain, hiker(plain, 'ash'), 'food').quality;
    const added = ([1, 2, 3, 4, 5] as Quality[]).map((q) => {
      const s = stocked();
      carry(s, 'magicDust', q);
      return craftSetup(s, hiker(s, 'ash'), 'food').quality - base;
    });
    expect(added).toEqual([1, 1, 2, 2, 3]);
    expect(added).toEqual([...DUST.quality]);
  });

  it('never past Quality 5', () => {
    const s = stocked();
    carry(s, 'magicDust', 5);
    const setup = craftSetup(s, hiker(s, 'ash'), 'tool');
    const seen = new Set<number>();
    for (let seed = 1; seed <= 80; seed++) {
      const q = craftQuality(seedRng(seed), 'trowel', setup)!;
      seen.add(q);
      expect(q).toBeLessThanOrEqual(5);
      expect(q).toBeGreaterThanOrEqual(4);
    }
    expect(seen.has(5)).toBe(true);
  });

  it('uses 1 Mana a craft (a deal or a blueprint), and it’s gone at 0', () => {
    let s = stocked();
    const dust = carry(s, 'magicDust');
    s = craftOne(s, 'tool');
    expect(mine(s, dust.uid)?.durability).toBe(DUST.mana - 1);
    s = run(s, { type: 'debug', op: { kind: 'learnBlueprint', hikerId: 'ash', itemId: 'trowel' } });
    hiker(s, 'ash').acted = false;
    s = run(s, craft('tool', { blueprint: 'trowel' }));
    expect(mine(s, dust.uid)?.durability).toBe(DUST.mana - 2);
    s = craftOne(s, 'food');
    expect(mine(s, dust.uid)).toBeUndefined();
    expect(s.log.findLast((e) => e.kind === 'itemGone')).toMatchObject({
      kind: 'itemGone',
      hikerId: 'ash',
      itemId: 'magicDust',
      cause: 'Magic Dust',
    });
  });

  it('a Dust just crafted spends nothing for the craft that made it', () => {
    const s = stocked();
    const fresh = carry(s, 'magicDust');
    fireCraft(s, hiker(s, 'ash'), 'magicDust', 'trinket', { item: fresh });
    expect(mine(s, fresh.uid)?.durability).toBe(DUST.mana);
  });
});

describe('Magic Hammer', () => {
  it('raises every card of a deal 1 tier, and keeping one uses 1 Mana', () => {
    let s = stocked();
    const hammer = carry(s, 'magicHammer');
    hiker(s, 'ash').acted = false;
    s = run(s, craft('tool', { tier: 1 }));
    const cards = s.crafting!.options;
    expect(cards.every((o) => tierOf(o.itemId) >= 2 && o.raised)).toBe(true);
    s = run(s, { type: 'craftFlip', index: 0 }, { type: 'craftTake', index: 0 });
    const made = hiker(s, 'ash').inventory.bag.find((i) => i.uid !== hammer.uid)!;
    expect(tierOf(made.itemId)).toBeGreaterThanOrEqual(2);
    expect(mine(s, hammer.uid)?.durability).toBe(HAMMER.mana - 1);
  });

  it('a craft already at Tier IV stays IV and uses no Mana', () => {
    let s = stocked();
    hiker(s, 'ash').craftTier = { tool: 4 };
    const hammer = carry(s, 'magicHammer');
    hiker(s, 'ash').acted = false;
    s = run(s, craft('tool', { tier: 4 }));
    expect(s.crafting!.options.every((o) => tierOf(o.itemId) === 4 && !o.raised)).toBe(true);
    s = run(s, { type: 'craftFlip', index: 0 }, { type: 'craftTake', index: 0 });
    expect(mine(s, hammer.uid)?.durability).toBe(HAMMER.mana);
  });

  it('never past IV: a Tier III deal is all IV, and trinket cards rolled at IV aren’t raised', () => {
    const s = stocked();
    carry(s, 'magicHammer');
    const setup = craftSetup(s, hiker(s, 'ash'), 'tool');
    expect(setup.tiers).toBe(HAMMER.tiers);
    for (let seed = 1; seed <= 20; seed++) {
      const t = { ...s, rng: seedRng(seed) };
      for (const o of dealCraft(t, 'tool', 3, setup)) expect(tierOf(o.itemId)).toBe(4);
      const trinkets = dealCraft(t, 'trinket', 1, craftSetup(t, hiker(t, 'ash'), 'trinket'));
      for (const o of trinkets) {
        expect(tierOf(o.itemId)).toBeGreaterThanOrEqual(2);
        expect(tierOf(o.itemId)).toBeLessThanOrEqual(4);
        if (!o.raised) expect(tierOf(o.itemId)).toBe(4);
      }
    }
  });

  it('a blueprint makes its own item: not raised, no Mana', () => {
    let s = stocked();
    const hammer = carry(s, 'magicHammer');
    s = run(s, { type: 'debug', op: { kind: 'learnBlueprint', hikerId: 'ash', itemId: 'trowel' } });
    s = run(s, craft('tool', { blueprint: 'trowel' }));
    expect(hiker(s, 'ash').inventory.bag.some((i) => i.itemId === 'trowel')).toBe(true);
    expect(mine(s, hammer.uid)?.durability).toBe(HAMMER.mana);
  });

  it('gone at 0 Mana, after its second raised craft', () => {
    let s = stocked();
    const hammer = carry(s, 'magicHammer');
    s = craftOne(s, 'tool', { tier: 1 });
    s = craftOne(s, 'clothes', { tier: 1 });
    expect(mine(s, hammer.uid)).toBeUndefined();
    expect(s.log.findLast((e) => e.kind === 'itemGone')).toMatchObject({
      itemId: 'magicHammer',
      cause: 'Magic Hammer',
    });
  });

  it('works at a station’s Workbench too: its tier, plus 1', () => {
    let s = stocked();
    s = run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'businessman' } });
    const hammer = carry(s, 'magicHammer');
    s = run(s, craft('tool'));
    // The Workbench crafts tools at Tier II; the Hammer makes them III.
    expect(s.crafting!.options.every((o) => tierOf(o.itemId) >= 3 && o.raised)).toBe(true);
    s = run(s, { type: 'craftFlip', index: 0 }, { type: 'craftTake', index: 0 });
    expect(mine(s, hammer.uid)?.durability).toBe(HAMMER.mana - 1);
  });

  it('a raised deal keeps its mark through a save', () => {
    let s = stocked();
    const hammer = carry(s, 'magicHammer');
    s = run(s, craft('tool', { tier: 1 }), { type: 'craftFlip', index: 0 });
    const loaded = deserialize(serialize(s));
    if (!loaded.ok) throw new Error('load failed');
    const after = run(loaded.state, { type: 'craftTake', index: 0 });
    expect(mine(after, hammer.uid)?.durability).toBe(HAMMER.mana - 1);
  });
});

describe('Mana a craft, not a day', () => {
  it('a day’s camp step leaves them alone, but still drains a Lucky Clover', () => {
    let s = stocked();
    const dust = carry(s, 'magicDust');
    const hammer = carry(s, 'magicHammer');
    const clover = carry(s, 'luckyClover');
    const cloverMana = clover.durability!;
    drainMana(s);
    expect(mine(s, dust.uid)?.durability).toBe(DUST.mana);
    expect(mine(s, hammer.uid)?.durability).toBe(HAMMER.mana);
    expect(mine(s, clover.uid)?.durability).toBe(cloverMana - 1);
    // A whole day and night: still full.
    s = run(toNight(s), END);
    expect(s.day).toBe(2);
    expect(mine(s, dust.uid)?.durability).toBe(DUST.mana);
    expect(mine(s, hammer.uid)?.durability).toBe(HAMMER.mana);
  });
});
