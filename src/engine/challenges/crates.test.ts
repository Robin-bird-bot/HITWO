/**
 * Reward crates after a challenge space (49-tutorial-gallery-and-rewards.md,
 * sections 6 and 11): how many, the picks, the amounts by tier, the items'
 * Quality, and only after a passed challenge space, through both ways a
 * challenge is finished.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS, ITEMS } from '../../content';
import { validateAction } from '../applyAction';
import { revealTile } from './reveal';
import { deserialize, serialize } from '../save';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { Action, GameState, HikerId, SpecialSpace } from '../types';
import { crateAmounts, crateCount, rollCrate } from './crates';
import type { MinigameOutcome } from './minigame';

const C = BALANCE.rewards.crates;

/** Ash and Birch on L, with a minigame challenge open there, L being this space. */
function opened(space: SpecialSpace | null, cardId = 'bee-attack', tier = 2): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  place(s, 'ash', 'L');
  place(s, 'birch', 'L');
  hiker(s, 'ash').cameFrom = 'T';
  hiker(s, 'birch').cameFrom = 'T';
  s.section.tiles.L!.special = space;
  return run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId: 'L', tier } });
}

const finish = (outcome: MinigameOutcome): Action => ({
  type: 'resolveMinigameChallenge',
  outcome,
  spent: [],
});

const pick = (hikerId: HikerId, index: number): Action => ({ type: 'pickCrate', hikerId, index });

describe('how many crates', () => {
  it('3 for one hiker, 1 more for each more, 1 more on an extreme space', () => {
    expect([1, 2, 3, 4].map((n) => crateCount(n, false))).toEqual([3, 4, 5, 6]);
    expect([1, 2, 3, 4].map((n) => crateCount(n, true))).toEqual([4, 5, 6, 7]);
    expect(crateCount(0, true)).toBe(0);
  });

  it('a challenge space passed by two: 4 crates; by one: 3', () => {
    expect(
      run(opened('challenge'), finish({ passed: ['ash', 'birch'] })).crates?.crates,
    ).toHaveLength(4);
    const one = run(opened('challenge'), finish({ passed: ['birch'] })).crates;
    expect(one?.crates).toHaveLength(3);
    expect(one?.pickers).toEqual(['birch']);
  });

  it('an extreme space gives one more crate', () => {
    const after = run(opened('extreme'), finish({ passed: ['ash', 'birch'] }));
    expect(after.crates).toMatchObject({ extreme: true, pickers: ['ash', 'birch'] });
    expect(after.crates?.crates).toHaveLength(5);
  });
});

describe('only after a passed challenge space', () => {
  it('not after an ordinary challenge', () => {
    expect(run(opened(null), finish({ passed: ['ash', 'birch'] })).crates).toBeUndefined();
  });

  it('not when everyone failed', () => {
    expect(run(opened('challenge'), finish({ passed: [] })).crates).toBeUndefined();
  });

  it('not after SKIP IT: nobody played', () => {
    const s = opened('challenge', 'gun-bear-attack', 3);
    expect(run(s, finish({ passed: [], skipped: true })).crates).toBeUndefined();
  });

  it('not after an opportunity on a challenge space', () => {
    const opp = Object.values(CARDS).find((c) => c.kind === 'opportunity' && !c.minigame)!;
    const open = opened('challenge', opp.id, 1);
    expect(open.challenge?.cardId).toBe(opp.id);
    expect(open.challenge?.special).toBeUndefined();
  });

  it('the old reward is gone', () => {
    expect('spaceRewards' in BALANCE.challenges).toBe(false);
    const after = run(opened('challenge'), finish({ passed: ['ash'] }));
    const event = after.log.findLast((e) => e.kind === 'challenge');
    expect(event?.kind === 'challenge' && event.results.some((r) => 'reward' in r)).toBe(false);
    expect(hiker(after, 'ash').inventory.bag).toHaveLength(0);
    expect(hiker(after, 'ash').conditions.map((c) => c.id)).not.toContain('lucky');
  });
});

describe('picking', () => {
  const offered = () => run(opened('challenge'), finish({ passed: ['ash', 'birch'] }));

  it('the hikers who passed pick in party order, each a different crate', () => {
    const s = offered();
    expect(validateAction(s, pick('birch', 0))).toBe('It’s Ash’s pick.');
    const a = run(s, pick('ash', 1));
    expect(validateAction(a, pick('birch', 1))).toBe('That crate is taken.');
    expect(validateAction(a, pick('birch', 9))).toBe('Pick a crate.');
    const b = run(a, pick('birch', 3));
    expect(b.crates?.picks).toEqual({ ash: 1, birch: 3 });
    expect(validateAction(b, pick('birch', 0))).toBe('Everyone has picked a crate.');
  });

  it('everything else waits for the crates', () => {
    const s = offered();
    expect(validateAction(s, { type: 'endPhase' })).toBe('Pick a crate first.');
    expect(validateAction(s, { type: 'claimCrates' })).toBe('Everyone picks a crate first.');
    expect(validateAction(s, { type: 'debug', op: { kind: 'giveCaps', caps: 1 } })).toBeNull();
  });

  it('CONTINUE gives each hiker their crate, and clears them', () => {
    const s = offered();
    const crates = s.crates!.crates;
    const after = run(s, pick('ash', 0), pick('birch', 1), { type: 'claimCrates' });
    expect(after.crates).toBeUndefined();
    for (const [id, i] of [
      ['ash', 0],
      ['birch', 1],
    ] as const) {
      const crate = crates[i]!;
      const before = hiker(s, id);
      const now = hiker(after, id);
      if (crate.label === 'item') {
        expect(now.inventory.bag.map((x) => x.itemId)).toContain(crate.itemId);
      } else if (crate.label === 'resources') {
        expect(now.inventory.resources[crate.resource!] ?? 0).toBeGreaterThan(
          before.inventory.resources[crate.resource!] ?? 0,
        );
      } else {
        expect(now.stats[crate.label]).toBeGreaterThanOrEqual(before.stats[crate.label]);
      }
    }
  });

  it('full bars stay full, a full pack leaves resources behind, a full bag the item', () => {
    const s = offered();
    s.crates!.crates = [
      { label: 'energy', amount: 3 },
      { label: 'resources', amount: 4, resource: 'wood' },
      { label: 'item', amount: 1, itemId: 'shovel', quality: 5 },
      { label: 'morale', amount: 3 },
    ];
    hiker(s, 'ash').stats.energy = 10;
    const after = run(s, pick('ash', 0), pick('birch', 1), { type: 'claimCrates' });
    expect(hiker(after, 'ash').stats.energy).toBe(10);
    const gained = after.log.findLast((e) => e.kind === 'gained' && e.hikerId === 'birch');
    expect(gained).toMatchObject({ resources: ['wood', 'wood', 'wood', 'wood'] });

    // Ash's pack full: the wood stays behind.
    const full = offered();
    full.crates!.crates[0] = { label: 'resources', amount: 3, resource: 'wood' };
    hiker(full, 'ash').inventory.resources = { stone: 99 };
    const left = run(full, pick('ash', 0), pick('birch', 1), { type: 'claimCrates' });
    expect(hiker(left, 'ash').inventory.resources.wood).toBeUndefined();
    expect(left.log.findLast((e) => e.kind === 'gained' && e.hikerId === 'ash')).toMatchObject({
      noRoom: 3,
    });
  });

  it('a tile landed on while the crates wait opens after they’re claimed', () => {
    const s = offered();
    place(s, 'cedar', 'M');
    revealTile(s, 'M', ['cedar']);
    expect(s.challenge).toBeUndefined();
    expect(s.challengeQueue).toHaveLength(1);
    const after = run(s, pick('ash', 0), pick('birch', 1), { type: 'claimCrates' });
    expect(after.challenge?.tileId).toBe('M');
  });

  it('a save keeps the crates and the picks', () => {
    const s = run(offered(), pick('ash', 2));
    const loaded = deserialize(serialize(s));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.crates).toEqual(s.crates);
  });
});

describe('what’s inside', () => {
  const rolled = (tier: number, extreme = false, n = 400) => {
    const s = fixtureGame({ seed: tier * 7 + (extreme ? 1 : 0) });
    return Array.from({ length: n }, () => rollCrate(s, tier, extreme));
  };

  it('every label comes up, repeats and all', () => {
    const labels = new Set(rolled(2).map((c) => c.label));
    expect([...labels].sort()).toEqual(['appetite', 'energy', 'item', 'morale', 'resources']);
  });

  it('amounts are in range for the shown tier (Tier I counts as Tier II)', () => {
    expect(crateAmounts(1)).toEqual(crateAmounts(2));
    expect(crateAmounts(2)).toMatchObject({ resources: [3, 4], energy: [2, 3], morale: [3, 4] });
    for (const tier of [1, 2, 3, 4, 5]) {
      const a = crateAmounts(tier);
      for (const c of rolled(tier)) {
        if (c.label === 'item') {
          expect(c.amount).toBe(1);
          expect(ITEMS[c.itemId!]?.tier).toBe(Math.min(C.itemTierCap, a.item));
          continue;
        }
        const [lo, hi] = a[c.label];
        expect(c.amount).toBeGreaterThanOrEqual(lo);
        expect(c.amount).toBeLessThanOrEqual(hi);
        if (c.label === 'resources') expect(c.resource).toBeDefined();
      }
    }
  });

  it('items are Quality 4 or 5, each some of the time; always 5 from an extreme space', () => {
    const items = rolled(3).filter((c) => c.label === 'item');
    expect(items.length).toBeGreaterThan(20);
    expect(new Set(items.map((c) => c.quality))).toEqual(new Set([4, 5]));
    const extreme = rolled(3, true).filter((c) => c.label === 'item');
    expect(extreme.length).toBeGreaterThan(20);
    expect(extreme.every((c) => c.quality === 5)).toBe(true);
  });

  it('the item arrives at its Quality', () => {
    const s = run(opened('challenge'), finish({ passed: ['ash'] }));
    s.crates!.crates[0] = { label: 'item', amount: 1, itemId: 'shovel', quality: 5 };
    const after = run(s, pick('ash', 0), { type: 'claimCrates' });
    const item = hiker(after, 'ash').inventory.bag.find((i) => i.itemId === 'shovel');
    expect(item?.quality).toBe(5);
  });

  it('the same seed rolls the same crates', () => {
    const a = run(opened('challenge'), finish({ passed: ['ash', 'birch'] }));
    const b = run(opened('challenge'), finish({ passed: ['ash', 'birch'] }));
    expect(a.crates).toEqual(b.crates);
  });
});
