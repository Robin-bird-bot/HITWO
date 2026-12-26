/** Trades between two players' hikers (97-co-op-changes.md, section 5), in pass and play and online. */
import { describe, expect, it } from 'vitest';
import { applyAction, validateAction } from './applyAction';
import { bagSlots, resourceLimit } from './inventory';
import { validateAs } from './online/apply';
import { game, play } from './online/testing';
import { deserialize, serialize } from './save';
import { fixtureGame, hiker, place, run } from './test/fixtures';
import type { Action, GameState, ItemInstance, TradeSide } from './types';

const thing = (uid: string, itemId = 'trailMix'): ItemInstance => ({ uid, itemId, bitesLeft: 2 });
const side = (items: string[] = [], resources: TradeSide['resources'] = {}): TradeSide => ({
  items,
  resources,
});
/** Ash (player 1) and Cedar (player 2), each with things to trade. */
function stocked(s: GameState): GameState {
  hiker(s, 'ash').inventory.bag = [thing('a1', 'binoculars'), thing('a2')];
  hiker(s, 'ash').inventory.resources = { wood: 6, stone: 4 };
  hiker(s, 'cedar').inventory.bag = [thing('c1', 'bandages'), thing('c2', 'binoculars')];
  hiker(s, 'cedar').inventory.resources = { meat: 3 };
  return s;
}
const passPlay = () => stocked(fixtureGame({ coop: { order: 'normal', owners: [0, 0, 1, 1] } }));
const online = () => stocked(game());
const swap = (gives: TradeSide, gets: TradeSide, from = 'ash', to = 'cedar'): Action => ({
  type: 'swap',
  hikerId: from,
  withId: to,
  gives,
  gets,
});

describe('a trade', () => {
  it('goes both ways at once, as one free action', () => {
    const s = passPlay();
    const after = run(s, swap(side(['a1'], { wood: 3 }), side(['c1'], { meat: 2 })));
    expect(hiker(after, 'ash').inventory.bag.map((i) => i.uid)).toEqual(['a2', 'c1']);
    expect(hiker(after, 'ash').inventory.resources).toEqual({ wood: 3, stone: 4, meat: 2 });
    expect(hiker(after, 'cedar').inventory.bag.map((i) => i.uid)).toEqual(['c2', 'a1']);
    expect(hiker(after, 'cedar').inventory.resources).toEqual({ meat: 1, wood: 3 });
    expect(hiker(after, 'ash').acted).toBe(false);
    expect(hiker(after, 'cedar').acted).toBe(false);
    expect(hiker(after, 'ash').stats).toEqual(hiker(s, 'ash').stats);
    expect(after.log.filter((e) => e.id >= s.nextEventId)).toEqual([
      expect.objectContaining({
        kind: 'swap',
        fromId: 'ash',
        toId: 'cedar',
        gives: { items: ['binoculars'], resources: { wood: 3 } },
        gets: { items: ['bandages'], resources: { meat: 2 } },
      }),
    ]);
    const saved = deserialize(serialize(after));
    expect(saved.ok && saved.state.log).toEqual(after.log);
  });

  it('all of a resource leaves none', () => {
    const after = run(passPlay(), swap(side([], { wood: 6 }), side([], { meat: 3 })));
    expect(hiker(after, 'ash').inventory.resources).toEqual({ stone: 4, meat: 3 });
    expect(hiker(after, 'cedar').inventory.resources).toEqual({ wood: 6 });
  });

  it('can ask for nothing or give nothing, but not both', () => {
    const s = passPlay();
    expect(validateAction(s, swap(side(['a1']), side()))).toBeNull();
    expect(validateAction(s, swap(side(), side(['c1'])))).toBeNull();
    expect(validateAction(s, swap(side(), side()))).toBe('Pick at least one thing.');
    expect(validateAction(s, swap(side([], { wood: 0 }), side()))).toBe('Pick at least one thing.');
  });

  it('only of things they have, in whole numbers', () => {
    const s = passPlay();
    expect(validateAction(s, swap(side([], { wood: 7 }), side()))).toBe('Ash doesn’t have that.');
    expect(validateAction(s, swap(side(), side(['a1'])))).toBe('Cedar doesn’t have that.');
    expect(validateAction(s, swap(side(['a1', 'a1']), side()))).toBe('Ash doesn’t have that.');
    expect(validateAction(s, swap(side([], { wood: 1.5 }), side()))).toBe(
      'Pick how many to trade.',
    );
    expect(validateAction(s, swap(side([], { wood: -1 }), side()))).toBe('Pick how many to trade.');
  });

  it('is between two players’ hikers, in co-op only', () => {
    expect(validateAction(passPlay(), swap(side(['a1']), side(), 'ash', 'birch'))).toBe(
      'Pick another player’s hiker.',
    );
    expect(validateAction(stocked(fixtureGame()), swap(side(['a1']), side()))).toBe(
      'Only in co-op.',
    );
  });

  it('reaches the same tile, or anywhere with a Walkie-Talkie on for either', () => {
    const s = online();
    place(s, 'cedar', 'L');
    const trade = swap(side(['a1']), side(['c1']));
    expect(validateAs(s, trade, 0)).toBe('Cedar isn’t on this tile.');
    for (const [who, by] of [
      ['ash', 0],
      ['cedar', 1],
    ] as const) {
      const t = structuredClone(s);
      hiker(t, who).inventory.bag.push({ ...thing('w', 'walkieTalkie'), usesLeft: 1 });
      const on: Action = { type: 'useItem', hikerId: who, itemUid: 'w', targetId: who };
      expect(validateAs(play(t, [by, on]), trade, 0), who).toBeNull();
    }
  });

  it('isn’t for a hiker who’s out', () => {
    const s = passPlay();
    hiker(s, 'cedar').status = 'passedOut';
    expect(validateAction(s, swap(side(['a1']), side()))).not.toBeNull();
  });
});

describe('room for it', () => {
  it('a full bag is named, whichever side it’s on', () => {
    const s = passPlay();
    const fill = (id: string) => {
      const h = hiker(s, id);
      const room = bagSlots(s, h).total - h.inventory.bag.length;
      h.inventory.bag.push(...Array.from({ length: room }, (_, i) => thing(`${id}${i}x`)));
    };
    fill('cedar');
    expect(validateAction(s, swap(side(['a1']), side()))).toBe('Cedar’s bag is full.');
    // One for one fits a full bag.
    expect(validateAction(s, swap(side(['a1']), side(['c1'])))).toBeNull();
    fill('ash');
    expect(validateAction(s, swap(side(), side(['c1'])))).toBe('Ash’s bag is full.');
  });

  it('so are full resources', () => {
    const s = passPlay();
    const room = resourceLimit(s, hiker(s, 'cedar'));
    hiker(s, 'cedar').inventory.resources = { meat: room };
    expect(validateAction(s, swap(side([], { wood: 1 }), side()))).toBe(
      'Cedar’s resources are full.',
    );
    expect(validateAction(s, swap(side([], { wood: 2 }), side([], { meat: 2 })))).toBeNull();
  });

  it('one whose bag has shrunk can still trade evenly', () => {
    const s = passPlay();
    const h = hiker(s, 'cedar');
    const over = bagSlots(s, h).total + 1 - h.inventory.bag.length;
    h.inventory.bag.push(...Array.from({ length: over }, (_, i) => thing(`o${i}`)));
    expect(validateAction(s, swap(side(['a1']), side(['c1'])))).toBeNull();
    expect(validateAction(s, swap(side(['a1']), side()))).toBe('Cedar’s bag is full.');
  });
});

describe('whose it is to say', () => {
  it('pass and play: sent by the player whose turn it is', () => {
    const s = passPlay();
    expect(validateAction(s, swap(side(['a1']), side(['c1'])))).toBeNull();
    expect(validateAction(s, swap(side(['c1']), side(['a1']), 'cedar', 'ash'))).toMatch(
      /^That’s .*’s hiker\.$/,
    );
  });

  it('online: by the one who said yes, with their own hiker', () => {
    const s = online();
    const yes = swap(side(['c1']), side(['a1']), 'cedar', 'ash');
    expect(validateAs(s, yes, 1)).toBeNull();
    expect(validateAs(s, yes, 0)).toMatch(/^That’s .*’s hiker\.$/);
    const after = play(s, [1, yes]);
    expect(hiker(after, 'ash').inventory.bag.map((i) => i.uid)).toEqual(['a2', 'c1']);
  });

  it('is refused once something in it has gone', () => {
    const s = online();
    const yes = swap(side(['c1']), side(['a1']), 'cedar', 'ash');
    const gone = play(s, [0, { type: 'dropItem', hikerId: 'ash', itemUid: 'a1' }]);
    expect(validateAs(gone, yes, 1)).toBe('Ash doesn’t have that.');
    expect(() => applyAction(gone, yes)).toThrow();
  });
});
