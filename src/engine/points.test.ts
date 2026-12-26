/** Skill points in co-op (97-co-op-changes.md, section 7): each player's own. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { ITEMS } from '../content/items';
import { TRAITS } from '../content/traits';
import { validateAction } from './applyAction';
import type { PlayerIndex } from './coop';
import { bagSlots } from './inventory';
import { makeItem } from './items/make';
import { createGame } from './newGame';
import {
  bonusXpFor,
  lastRoll,
  leastLifts,
  leastPoints,
  peekLevelRoll,
  rollOutcomes,
} from './levelRoll';
import { applyAs, validateAs, viewFor } from './online';
import {
  addPoints,
  nextRoller,
  playersOn,
  pointsFor,
  pointsOf,
  rollsOf,
  shareOf,
  shareUp,
  trinketOf,
} from './points';
import { deserialize, serialize } from './save';
import {
  COOP_PLAYERS,
  fixtureGame,
  fixtureHiker,
  fixtureSection,
  hiker,
  run,
  trailGame,
} from './test/fixtures';
import { beforeFirstAction, learnStep, pointsSpentOn, resetTrails, treesOf } from './trails';
import type { Action, GameState, LevelRollForce } from './types';
import { addPartyXp, xpForLevel } from './xp';

const force = (outcome: LevelRollForce | null): Action => ({
  type: 'debug',
  op: { kind: 'forceRoll', outcome },
});
const roll = (player: PlayerIndex): Action => ({ type: 'rollLevel', player });
const lastE = (s: GameState) => s.log.findLast((e) => e.kind === 'levelRoll');

/** ash, birch, cedar, dot: who plays each, passing the device, at this party level. */
function pass(owners: PlayerIndex[], level = 0): GameState {
  const s = fixtureGame({ coop: { order: 'normal', owners } });
  if (level) addPartyXp(s, xpForLevel(level));
  return s;
}
function online(owners: PlayerIndex[], level = 0): GameState {
  const s = fixtureGame({ online: owners });
  if (level) addPartyXp(s, xpForLevel(level));
  return s;
}

describe('97 section 7: a player’s share', () => {
  it('is their hikers out of the party’s, counting the ones still on the hike', () => {
    const s = online([0, 0, 1, 2]);
    expect(([0, 1, 2] as const).map((p) => shareOf(s, p))).toEqual([
      { n: 2, of: 4 },
      { n: 1, of: 4 },
      { n: 1, of: 4 },
    ]);
    hiker(s, 'birch').status = 'abandoned';
    expect(shareOf(s, 0)).toEqual({ n: 1, of: 3 });
    // Someone with nobody left has no reel.
    hiker(s, 'dot').status = 'abandoned';
    expect(playersOn(s)).toEqual([0, 1]);
    expect(shareOf(s, 1)).toEqual({ n: 1, of: 2 });
  });

  it('rounds up, so it’s never 0', () => {
    expect([1, 2, 3, 4, 5].map((n) => shareUp(n, { n: 1, of: 4 }))).toEqual([1, 1, 1, 1, 2]);
    expect([1, 2, 3, 4, 5].map((n) => shareUp(n, { n: 1, of: 2 }))).toEqual([1, 1, 2, 2, 3]);
    expect([1, 2, 3, 4, 5].map((n) => shareUp(n, { n: 3, of: 4 }))).toEqual([1, 2, 3, 3, 4]);
    expect(shareUp(5, { n: 1, of: 1 })).toBe(5);
  });

  it('the least is scaled the same way', () => {
    const half = { n: 1, of: 2 };
    // Wyatt's example: Level 5, two hikers each, at least 3 each.
    expect(leastPoints(5, half)).toBe(3);
    expect(leastPoints(5)).toBe(5);
    expect([1, 2, 3, 4, 5, 9].map((l) => leastPoints(l, { n: 1, of: 4 }))).toEqual([
      1, 1, 1, 1, 2, 2,
    ]);
    for (const share of [half, { n: 1, of: 4 }, { n: 3, of: 4 }, { n: 1, of: 3 }])
      for (let level = 1; level <= 12; level++) {
        const list = rollOutcomes(level, share);
        const points = list.flatMap((o) => (o.kind === 'points' ? [o.points!] : []));
        // The usual outcomes, each at their share, the same ones joined.
        const usual = rollOutcomes(level).flatMap((o) => (o.kind === 'points' ? [o.points!] : []));
        expect(points).toEqual([...new Set(usual.map((n) => shareUp(n, share)))]);
        expect(points[0]).toBeGreaterThanOrEqual(1);
        expect(list.reduce((n, o) => n + o.chance, 0)).toBeCloseTo(1, 9);
      }
    expect(leastLifts(5)).toBe(true);
    expect(leastLifts(1)).toBe(false);
  });

  it('Bonus XP is their share of the usual', () => {
    expect(bonusXpFor(3, { n: 1, of: 2 })).toBe(
      Math.round(((xpForLevel(4) - xpForLevel(3)) * BALANCE.trails.levelRoll.bonusShare) / 2),
    );
    expect(bonusXpFor(3, { n: 1, of: 1 })).toBe(bonusXpFor(3));
  });
});

describe('97 section 7: a reel each', () => {
  it('a level is a roll for every player, and their points go to them alone', () => {
    let s = pass([0, 0, 1, 1], 1);
    expect(s.party).toMatchObject({ points: 0, rollsBy: { 0: [1], 1: [1] } });
    expect(s.party?.rolls).toBeUndefined();
    s = run(s, force(3), roll(0));
    expect(lastE(s)).toMatchObject({ player: 0, level: 1, points: 2 });
    expect([pointsOf(s, 0), pointsOf(s, 1)]).toEqual([2, 0]);
    expect([rollsOf(s, 0), rollsOf(s, 1)]).toEqual([[], [1]]);
    expect(validateAction(s, roll(0))).toBe('No level is waiting for a roll.');
    s = run(s, force(1), roll(1));
    expect([pointsOf(s, 0), pointsOf(s, 1)]).toEqual([2, 1]);
    expect(s.party?.points).toBe(0);
    expect(s.party?.rollsBy).toBeUndefined();
  });

  it('go in player order, level by level', () => {
    let s = pass([0, 1, 1, 1], 2);
    const order: [number, number][] = [];
    for (let p = nextRoller(s); p !== undefined; p = nextRoller(s)) {
      order.push([rollsOf(s, p)[0]!, p]);
      s = run(s, force(1), roll(p));
    }
    expect(order).toEqual([
      [1, 0],
      [1, 1],
      [2, 0],
      [2, 1],
    ]);
  });

  it('the reel’s own look at what comes is what the roll gives', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = fixtureGame({ seed, coop: { order: 'normal', owners: [0, 1, 1, 1] } });
      addPartyXp(s, xpForLevel(4));
      const e = peekLevelRoll(s, 1)!;
      expect(lastE(run(s, roll(1)))).toEqual(e);
      if (e.outcome === 'points')
        expect(rollOutcomes(1, { n: 3, of: 4 }).some((o) => o.points === e.points)).toBe(true);
    }
  });

  it('Bonus XP goes on the shared bar, and a level it reaches is a roll for everyone', () => {
    let s = pass([0, 0, 1, 1], 1);
    s.party!.xp = xpForLevel(2) - 1;
    s = run(s, force('xp'), roll(1));
    expect(lastE(s)).toMatchObject({
      player: 1,
      outcome: 'xp',
      xp: bonusXpFor(1, { n: 2, of: 4 }),
    });
    expect(s.party?.level).toBe(2);
    expect([rollsOf(s, 0), rollsOf(s, 1)]).toEqual([
      [1, 2],
      [1, 2],
    ]);
    expect(nextRoller(s)).toBe(0);
  });

  it('a free trinket goes to one of their own hikers, or is caps with their bags full', () => {
    let s = pass([0, 0, 1, 1], 1);
    s = run(s, force('trinket'), roll(1));
    expect(trinketOf(s, 1)).toBeDefined();
    expect(trinketOf(s, 0)).toBeUndefined();
    expect(nextRoller(s)).toBe(1);
    expect(validateAction(s, roll(1))).toBe('Pick who carries the free trinket first.');
    // Player 1's own reel is free to go.
    expect(validateAction(s, roll(0))).toBeNull();
    expect(validateAction(s, { type: 'giveRollTrinket', hikerId: 'ash' })).not.toBeNull();
    s = run(s, { type: 'giveRollTrinket', hikerId: 'dot' });
    expect(ITEMS[hiker(s, 'dot').inventory.bag.at(-1)!.itemId]?.type).toBe('trinket');
    expect(trinketOf(s, 1)).toBeUndefined();

    const full = pass([0, 0, 1, 1], 1);
    for (const id of ['cedar', 'dot']) {
      const h = hiker(full, id);
      while (h.inventory.bag.length < bagSlots(full, h).total)
        h.inventory.bag.push(makeItem(full, 'granola-bar'));
    }
    expect(lastE(run(full, force('trinket'), roll(1)))?.caps).toBeGreaterThan(0);
    expect(lastE(run(full, force('trinket'), roll(0)))?.caps).toBeUndefined();
  });

  it('a hiker’s own bonus points go to their player, whole', () => {
    const hooks = TRAITS['hershal-support-t3']!.hooks as { levelRollBonus?: () => number };
    const was = hooks.levelRollBonus;
    hooks.levelRollBonus = () => 2;
    try {
      let s = pass([0, 0, 1, 1], 1);
      const h = hiker(s, 'cedar');
      h.trails = { learned: ['hershal-support-t1', 'hershal-support-t2', 'hershal-support-t3'] };
      h.slots = [{ type: 'any', traitId: 'hershal-support-t3' } as never];
      s = run(s, force(1), roll(0), force(1), roll(1));
      expect([pointsOf(s, 0), pointsOf(s, 1)]).toEqual([1, 3]);
    } finally {
      if (was) hooks.levelRollBonus = was;
      else delete hooks.levelRollBonus;
    }
  });
});

describe('97 section 7: online, each on their own device', () => {
  it('everyone spins their own at once, and nobody else’s', () => {
    let s = online([0, 0, 1, 2], 1);
    expect(validateAs(s, roll(1), 2)).toBe('That’s Bo’s reel.');
    expect(validateAs(s, roll(1), 0)).toBe('That’s Bo’s reel.');
    s = applyAs(s, { type: 'rollLevel', after: 0 }, 2);
    expect(lastE(s)).toMatchObject({ player: 2 });
    // What someone else rolled doesn't hold up this player's STOP.
    expect(validateAs(s, { type: 'rollLevel', after: 0 }, 1)).toBeNull();
    if (rollsOf(s, 2).length)
      expect(validateAs(s, { type: 'rollLevel', after: 0 }, 2)).toBe('It’s rolled already.');
    expect(lastRoll(s, 1)).toBe(0);
    expect(lastRoll(s, 2)).toBe(lastE(s)!.id);
    expect(lastRoll(s, 2, lastE(s)!.id - 1)).toBe(0);
  });

  it('the host spins for a player who’s away, and it’s theirs when they’re back', () => {
    let s = online([0, 0, 1, 2], 1);
    s = applyAs(s, { type: 'playFor', player: 1 }, 0);
    expect(shareOf(s, 1)).toEqual({ n: 1, of: 4 });
    expect(shareOf(s, 0)).toEqual({ n: 2, of: 4 });
    s = applyAs(s, force(3), 0);
    s = applyAs(s, roll(1), 0);
    expect([pointsOf(s, 0), pointsOf(s, 1)]).toEqual([0, 1]);
    // They spend them on that player's hikers meanwhile.
    expect(pointsFor(s, 'cedar')).toBe(1);
    s = applyAs(s, { type: 'handBack', player: 1 }, 0);
    expect(pointsOf(viewFor(s, 1), 1)).toBe(1);
    expect(validateAs(s, roll(1), 0)).toBe('That’s Bo’s reel.');
  });

  it('PLAY ON ALONE: everyone’s points are the one player’s', () => {
    let s = online([0, 0, 1, 2], 2);
    s = applyAs(s, { type: 'debug', op: { kind: 'partyPoints', points: 2 } }, 0);
    s = applyAs(s, roll(0), 0);
    const had = ([0, 1, 2] as const).reduce<number>((n, p) => n + pointsOf(s, p), 0);
    const alone = applyAs(s, { type: 'playOnAlone' }, 0);
    expect(alone.coop).toBeUndefined();
    expect(alone.party).toMatchObject({ points: had, rolls: [1, 2] });
    expect(alone.party?.pointsBy).toBeUndefined();
    expect(alone.party?.rollsBy).toBeUndefined();
  });
});

/** Wyatt (player 1's) and Mom (player 2's), with their Skill Trails, at night. */
function treed(mode: 'pass' | 'online'): GameState {
  const owners: PlayerIndex[] = [0, 1];
  const s = trailGame(
    ['wyatt', 'mom'],
    mode === 'pass' ? { coop: { order: 'normal', owners } } : { online: owners },
  );
  addPartyXp(s, xpForLevel(4));
  s.phase = 'night';
  s.coop!.turn.at = `${s.day}-night`;
  addPoints(s, 0, 4);
  addPoints(s, 1, 3);
  return s;
}
const second = (s: GameState, id: string) => treesOf(hiker(s, id))!.trees[0]!.steps[1]!.id;

describe('97 section 7: spending them', () => {
  it('only your own points, on your own hikers (pass and play: whoever holds the device)', () => {
    let s = treed('pass');
    const mine: Action = { type: 'learnStep', hikerId: 'wyatt', stepId: second(s, 'wyatt') };
    const hers: Action = { type: 'learnStep', hikerId: 'mom', stepId: second(s, 'mom') };
    expect(validateAction(s, mine)).toBeNull();
    expect(validateAction(s, hers)).toBe(`That’s ${s.coop!.players[1].name}’s hiker.`);
    s = run(s, mine);
    expect([pointsOf(s, 0), pointsOf(s, 1)]).toEqual([2, 3]);
    s = run(s, { type: 'passDevice', player: 1 });
    expect(validateAction(s, hers)).toBeNull();
    s = run(s, hers);
    expect([pointsOf(s, 0), pointsOf(s, 1)]).toEqual([2, 1]);
  });

  it('online too', () => {
    let s = treed('online');
    const hers: Action = { type: 'learnStep', hikerId: 'mom', stepId: second(s, 'mom') };
    expect(validateAs(s, hers, 0)).toMatch(/hiker\.$/);
    expect(validateAs(s, hers, 1)).toBeNull();
    s = applyAs(s, hers, 1);
    expect([pointsOf(s, 0), pointsOf(s, 1)]).toEqual([4, 1]);
  });

  it('a step needs its player’s points, however many the others have', () => {
    const s = treed('pass');
    s.party!.pointsBy = { 0: 9, 1: 1 };
    s.coop!.holder = 1;
    expect(validateAction(s, { type: 'learnStep', hikerId: 'mom', stepId: second(s, 'mom') })).toBe(
      'Needs 2 points.',
    );
  });

  it('a respec gives them back to that hiker’s player', () => {
    const s = treed('pass');
    const h = hiker(s, 'mom');
    learnStep(s, h, second(s, 'mom'));
    const spent = pointsSpentOn(h);
    expect(spent).toBeGreaterThan(0);
    const before = [pointsOf(s, 0), pointsOf(s, 1)];
    resetTrails(s, h);
    expect([pointsOf(s, 0), pointsOf(s, 1)]).toEqual([before[0], before[1]! + spent]);
  });
});

describe('97 section 7: the points a hike starts with', () => {
  it('Black Diamond’s 6 are shared out, and each can spend theirs until one of their own acts', () => {
    const owners = [0, 1, 1, 1] as const;
    const s = createGame({
      seed: 3,
      difficulty: 'blackDiamond',
      section: fixtureSection(),
      hikers: ['ash', 'birch', 'cedar', 'dot'].map((id, i) => ({
        ...fixtureHiker(id),
        player: owners[i]!,
      })),
      coop: { players: structuredClone(COOP_PLAYERS), order: 'normal' },
    });
    expect([pointsOf(s, 0), pointsOf(s, 1)]).toEqual([2, 5]);
    expect(rollsOf(s, 0)).toEqual([]);
    hiker(s, 'ash').acted = true;
    expect([beforeFirstAction(s, 0), beforeFirstAction(s, 1)]).toEqual([false, true]);
  });
});

describe('97 section 7: older co-op saves', () => {
  const older = (s: GameState, points: number, rolls?: number[]) => {
    const save = JSON.parse(serialize(s)) as Record<string, unknown>;
    save.saveVersion = 79;
    save.party = { xp: 90, level: 3, points, ...(rolls ? { rolls } : {}) };
    const loaded = deserialize(JSON.stringify(save));
    if (!loaded.ok) throw new Error(loaded.reason);
    return loaded.state;
  };

  it('split the party’s points by share, rounded down, with the rest to player 1', () => {
    const s = older(online([0, 1, 1, 2]), 7, [3]);
    expect(s.party).toMatchObject({ points: 0, pointsBy: { 0: 3, 1: 3, 2: 1 } });
    expect(([0, 1, 2] as const).map((p) => rollsOf(s, p))).toEqual([[3], [3], [3]]);
    expect(s.party?.rolls).toBeUndefined();
    const half = older(pass([0, 0, 1, 1]), 5);
    expect([pointsOf(half, 0), pointsOf(half, 1)]).toEqual([3, 2]);
    // Saved and opened again, they stay.
    const again = deserialize(serialize(half));
    expect(again.ok && again.state.party).toEqual(half.party);
  });

  it('single player is as it was', () => {
    const s = older(fixtureGame(), 5, [3]);
    expect(s.party).toEqual({ xp: 90, level: 3, points: 5, rolls: [3] });
    const next = run(s, force(4), { type: 'rollLevel' });
    expect(next.party).toMatchObject({ points: 9 });
    expect(next.party?.pointsBy).toBeUndefined();
    expect(lastE(next)).not.toHaveProperty('player');
  });
});
