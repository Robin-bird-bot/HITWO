/**
 * The Geocache (76-daily-paths-geocache-and-gallery.md, section 3; tests in
 * 3.5): count, type and tier from the seed, the tier shift by hikers on the
 * tile and its cap, openers past the last capsule, full bags, LEAVE IT,
 * one opening per tile, everything else waiting, and pass and play.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content';
import { validateAction } from '../applyAction';
import { bagSlots } from '../inventory';
import { makeItem } from '../items/make';
import { deserialize, serialize } from '../save';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { Action, GameState, HikerId } from '../types';
import { capsuleTier, geoCacheDone, nextOpener, pickers, rollCapsule, shiftRow } from './geoCache';

const G = BALANCE.rewards.geoCache;
const CAP = BALANCE.rewards.crates.itemTierCap;

/** A Geocache on L with these hikers on it (the rest stay on the trailhead). */
function atCache(ids: readonly HikerId[], seed = 3, coop?: Parameters<typeof fixtureGame>[0]) {
  const s = fixtureGame({ seed, ...coop });
  s.section.tiles.L!.special = 'geoCache';
  for (const id of ids) place(s, id, 'L');
  return s;
}

const OPEN: Action = { type: 'openGeoCache', tileId: 'L' };
const pick = (hikerId: HikerId, index: number): Action => ({
  type: 'pickCapsule',
  hikerId,
  index,
});
const give = (index: number, to: HikerId | 'lost'): Action => ({ type: 'giveCapsule', index, to });

/** Opens it, then keeps only `n` capsules (a test's own count). */
function openWith(s: GameState, n: number): GameState {
  const after = run(s, OPEN);
  const offer = after.geoCache!;
  while (offer.capsules.length < n) offer.capsules.push({ ...offer.capsules[0]! });
  offer.capsules.length = n;
  return after;
}

function fillBag(s: GameState, id: HikerId): void {
  const h = hiker(s, id);
  while (h.inventory.bag.length < bagSlots(s, h).total)
    h.inventory.bag.push(makeItem(s, 'trailMix'));
}

describe('opening it', () => {
  it('OPEN THE GEOCACHE rolls the capsules for the hikers on the tile, in party order', () => {
    const after = run(atCache(['dot', 'ash', 'birch']), OPEN);
    const offer = after.geoCache!;
    expect(offer.tileId).toBe('L');
    expect(offer.openers).toEqual(['ash', 'birch', 'dot']);
    expect(offer.capsules.length).toBeGreaterThanOrEqual(1);
    expect(offer.capsules.length).toBeLessThanOrEqual(4);
    expect(after.section.tiles.L!.geoCacheOpened).toBe(true);
  });

  it('count, type and tier come from the seed', () => {
    const a = run(atCache(['ash', 'birch'], 7), OPEN).geoCache;
    const b = run(atCache(['ash', 'birch'], 7), OPEN).geoCache;
    expect(a).toEqual(b);
    const many = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(
      (seed) => run(atCache(['ash'], seed), OPEN).geoCache!,
    );
    expect(new Set(many.map((o) => o.capsules.length)).size).toBeGreaterThan(1);
    expect(new Set(many.flatMap((o) => o.capsules.map((c) => c.type))).size).toBeGreaterThan(1);
  });

  it('each capsule holds an item of its type and tier, with a Quality, never a shelter', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const c of run(atCache(['ash'], seed), OPEN).geoCache!.capsules) {
        const def = ITEMS[c.itemId]!;
        expect(def.type).toBe(c.type);
        expect(def.tier).toBe(c.tier);
        expect(c.type).not.toBe('shelter');
        expect(BALANCE.rewards.crates.itemQuality).toContain(c.quality);
      }
    }
  });

  it('nobody on the tile, or not a Geocache: no', () => {
    expect(validateAction(atCache([]), OPEN)).toBe('Nobody is at the Geocache.');
    const plain = atCache(['ash']);
    plain.section.tiles.L!.special = null;
    expect(validateAction(plain, OPEN)).toBe('There’s no Geocache here.');
  });

  it('a passed-out hiker on the tile doesn’t open one', () => {
    const s = atCache(['ash', 'birch']);
    hiker(s, 'birch').status = 'passedOut';
    expect(run(s, OPEN).geoCache!.openers).toEqual(['ash']);
  });
});

describe('the tier (3.2)', () => {
  const shifts = (hikers: number, base = 2) => {
    const s = fixtureGame({ seed: 11 });
    return new Set(Array.from({ length: 300 }, () => capsuleTier(s, base, hikers) - base));
  };

  it('the shift follows the hiker count: fewer hikers, better finds', () => {
    expect([...shifts(1)].sort()).toEqual([1, 2]);
    expect([...shifts(2)].sort()).toEqual([0, 1, 2]);
    expect([...shifts(3)].sort()).toEqual([0, 1, 2]);
    expect([...shifts(4)].sort()).toEqual([-1, 0, 1]);
    expect(shiftRow(6)).toEqual(shiftRow(4));
  });

  it('it stays within I and the cap', () => {
    expect(shifts(1, CAP)).toEqual(new Set([0]));
    expect(Math.min(...[...shifts(4, 1)].map((d) => d + 1))).toBe(1);
  });

  it('no item of a tier: a lower one', () => {
    const s = fixtureGame({ seed: 5 });
    for (let i = 0; i < 40; i++) expect(rollCapsule(s, 9)?.tier).toBeLessThanOrEqual(CAP);
  });

  it('the weights are the spec’s', () => {
    expect(G.countWeights).toEqual([45, 30, 17, 8]);
    expect(G.typeWeights).toEqual({ tool: 30, clothes: 25, food: 30, trinket: 15 });
  });
});

describe('opening and giving (3.3)', () => {
  it('in party order, one each; past the last capsule, none', () => {
    let s = openWith(atCache(['ash', 'birch', 'cedar']), 2);
    expect(pickers(s.geoCache!)).toEqual(['ash', 'birch']);
    expect(nextOpener(s.geoCache!)).toBe('ash');
    expect(validateAction(s, pick('birch', 0))).toBe('It’s Ash’s pick.');
    s = run(s, pick('ash', 1));
    expect(validateAction(s, pick('birch', 0))).toMatch(/^Give the .+ to a hiker first\.$/);
    s = run(s, give(1, 'cedar'));
    expect(validateAction(s, pick('birch', 1))).toBe('That capsule is open.');
    s = run(s, pick('birch', 0), give(0, 'birch'));
    expect(nextOpener(s.geoCache!)).toBeUndefined();
    expect(validateAction(s, pick('cedar', 0))).toBe('Every capsule is open.');
    expect(geoCacheDone(s.geoCache!)).toBe(true);
  });

  it('the item goes into the bag at its Quality, with the log lines', () => {
    let s = openWith(atCache(['ash', 'birch']), 1);
    const capsule = s.geoCache!.capsules[0]!;
    const before = hiker(s, 'birch').inventory.bag.length;
    s = run(s, pick('ash', 0), give(0, 'birch'));
    const bag = hiker(s, 'birch').inventory.bag;
    expect(bag).toHaveLength(before + 1);
    expect(bag.at(-1)).toMatchObject({ itemId: capsule.itemId, quality: capsule.quality });
    expect(s.geoCache!.capsules[0]).toMatchObject({ openedBy: 'ash', givenTo: 'birch' });
    const geo = s.log.filter((e) => e.kind === 'geoCache');
    expect(geo.map((e) => e.kind === 'geoCache' && [e.step, e.hikerId])).toEqual([
      ['opened', 'ash'],
      ['given', 'birch'],
    ]);
  });

  it('a full bag can’t be picked; a hiker off the tile neither', () => {
    const s = run(openWith(atCache(['ash', 'birch']), 1), pick('ash', 0));
    fillBag(s, 'birch');
    expect(validateAction(s, give(0, 'birch'))).toBe('Birch’s bag is full.');
    expect(validateAction(s, give(0, 'dot'))).toBe('Give it to a hiker on this tile.');
    expect(validateAction(s, give(0, 'lost'))).toBe('Someone here has room for it.');
    expect(validateAction(s, give(0, 'ash'))).toBeNull();
  });

  it('every bag full: LEAVE IT, and it’s lost with the log line', () => {
    let s = run(openWith(atCache(['ash', 'birch']), 1), pick('ash', 0));
    fillBag(s, 'ash');
    fillBag(s, 'birch');
    expect(validateAction(s, give(0, 'ash'))).toBe('Ash’s bag is full.');
    s = run(s, give(0, 'lost'));
    expect(s.geoCache!.capsules[0]!.givenTo).toBe('lost');
    expect(s.log.at(-1)).toMatchObject({ kind: 'geoCache', step: 'lost' });
  });

  it('CONTINUE once every capsule is open; the tile can’t be opened twice', () => {
    let s = openWith(atCache(['ash']), 2);
    expect(validateAction(s, { type: 'closeGeoCache' })).toBe('Open every capsule first.');
    s = run(s, pick('ash', 0), give(0, 'ash'));
    // One hiker, two capsules: the other is lost when it closes.
    expect(validateAction(s, { type: 'closeGeoCache' })).toBeNull();
    s = run(s, { type: 'closeGeoCache' });
    expect(s.geoCache).toBeUndefined();
    expect(validateAction(s, OPEN)).toBe('This Geocache is already open.');
  });

  it('everything else waits while it’s open', () => {
    const s = run(atCache(['ash', 'birch']), OPEN);
    expect(validateAction(s, { type: 'move', hikerId: 'ash', toTileId: 'C' })).toBe(
      'Finish the Geocache first.',
    );
    expect(validateAction(s, { type: 'endPhase' })).toBe('Finish the Geocache first.');
  });

  it('an open Geocache saves and loads', () => {
    const s = run(openWith(atCache(['ash', 'birch']), 2), pick('ash', 0));
    const back = deserialize(serialize(s));
    expect(back.ok && back.state.geoCache).toEqual(s.geoCache);
    expect(back.ok && back.state.section.tiles.L!.geoCacheOpened).toBe(true);
  });
});

describe('pass and play (3.4)', () => {
  // Ash and Cedar are Ana's (player 1), Birch and Dot are Bo's.
  const coop = { coop: { order: 'normal' as const, owners: [0, 1, 0, 1] as const } };

  it('the other player can’t pick or give for the opener', () => {
    let s = openWith(atCache(['ash', 'birch'], 3, coop), 2);
    expect(s.coop!.holder).toBe(0);
    s = run(s, pick('ash', 0), give(0, 'birch'));
    // Birch is Bo's: Ana is holding the device.
    expect(validateAction(s, pick('birch', 1))).toBe('That’s Bo’s hiker.');
    s = run(s, { type: 'passDevice', player: 1 }, pick('birch', 1));
    expect(s.geoCache!.capsules[1]!.openedBy).toBe('birch');
    const back = run(s, { type: 'passDevice', player: 0 });
    expect(validateAction(back, give(1, 'ash'))).toBe('That’s Bo’s hiker.');
  });

  it('either player can CONTINUE, and it opens on anyone’s turn', () => {
    let s = openWith(atCache(['ash'], 3, coop), 1);
    s = run(s, pick('ash', 0), give(0, 'ash'), { type: 'passDevice', player: 1 });
    expect(validateAction(s, { type: 'closeGeoCache' })).toBeNull();
  });
});
