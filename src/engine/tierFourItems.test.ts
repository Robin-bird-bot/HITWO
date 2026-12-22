/** Item tiers stop at IV: a save's Tier V placeholders (80-trail-recap-icon-costs-and-tier-v.md, section 4). */
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../content/items';
import { fullCounters } from './items/make';
import { deserialize, serialize } from './save';
import { fixtureGame, hiker } from './test/fixtures';
import type { GameState, ItemInstance } from './types';

type Old = { saveVersion: number } & GameState;

/** A save from before Dec 21 with this done to it. */
function load(seed: number, change: (s: GameState) => void): GameState {
  const old = JSON.parse(serialize(fixtureGame())) as Old;
  old.saveVersion = 71;
  old.seed = seed;
  delete old.trail;
  change(old);
  const loaded = deserialize(JSON.stringify(old));
  if (!loaded.ok) throw new Error(loaded.reason);
  return loaded.state;
}

const tool: ItemInstance = { uid: 'item-9-0-tier3Tool', itemId: 'tier3Tool', quality: 4 };
const clothes: ItemInstance = {
  uid: 'c',
  itemId: 'tier3Clothes',
  quality: 2,
  durability: 11,
};
const charm: ItemInstance = { uid: 't', itemId: 'tier3Trinket' };

const isTierFour = (item: ItemInstance | undefined, type: string) => {
  const def = ITEMS[item?.itemId ?? ''];
  expect(def).toMatchObject({ type, tier: 4 });
  return def!;
};

describe('save 71 to 72: Tier V items', () => {
  it('a Tier V tool in a bag becomes a full Tier IV tool of the same Quality', () => {
    const s = load(5, (old) => {
      old.hikers[0]!.inventory.bag = [{ ...tool, usesLeft: 1 }];
    });
    const item = s.hikers[0]!.inventory.bag[0]!;
    const def = isTierFour(item, 'tool');
    expect(item).toEqual({ uid: tool.uid, itemId: def.id, quality: 4, ...fullCounters(def, 4) });
  });

  it('worn clothes become ones for the same slot, and the Lucky Charm a trinket', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = load(seed, (old) => {
        old.hikers[0]!.inventory.equipped = { body: { ...clothes } };
        old.hikers[1]!.inventory.bag = [{ ...charm }];
      });
      const worn = s.hikers[0]!.inventory.equipped.body;
      expect(isTierFour(worn, 'clothes').slot).toBe('body');
      expect(worn?.quality).toBe(2);
      isTierFour(s.hikers[1]!.inventory.bag[0], 'trinket');
    }
  });

  it('wherever it is: a shop’s counter, a level roll, the log', () => {
    const s = load(5, (old) => {
      const tile = Object.values(old.section.tiles)[0]!;
      tile.shop = {
        kind: 'trader',
        trades: [{ item: { ...tool }, wants: 'food' }],
      };
      old.party = { xp: 0, level: 1, points: 0, trinket: { ...charm } };
      old.log.push({
        id: 999,
        day: 1,
        phase: 'morning',
        kind: 'blueprintFound',
        hikerId: old.hikers[0]!.id,
        itemId: 'tier3Tool',
        cause: 'test',
      });
    });
    expect(JSON.stringify({ ...s, trail: null }).replaceAll(tool.uid, '')).not.toMatch(/"tier3/);
    const shop = Object.values(s.section.tiles)[0]!.shop;
    const traded = shop?.kind === 'trader' ? shop.trades[0]!.item : undefined;
    isTierFour(traded, 'tool');
    isTierFour(s.party?.trinket, 'trinket');
    // The log names the item the bag shows.
    const line = s.log.at(-1);
    expect(line?.kind === 'blueprintFound' ? line.itemId : '').toBe(traded?.itemId);
  });

  it('picks the same item at every load, by the save’s seed, and leaves the dice alone', () => {
    const at = (seed: number) =>
      load(seed, (old) => {
        old.hikers[0]!.inventory.bag = [{ ...tool }];
      });
    expect(at(5)).toEqual(at(5));
    expect(at(5).rng).toEqual(load(5, () => {}).rng);
    const picked = new Set(
      Array.from({ length: 20 }, (_, i) => hiker(at(i + 1), 'ash').inventory.bag[0]!.itemId),
    );
    expect(picked.size).toBeGreaterThan(3);
  });

  it('other items are left as they were', () => {
    const bag: ItemInstance[] = [{ uid: 'x', itemId: 'phone', quality: 3, usesLeft: 1 }];
    const s = load(5, (old) => {
      old.hikers[0]!.inventory.bag = structuredClone(bag);
    });
    expect(s.hikers[0]!.inventory.bag).toEqual(bag);
  });
});
