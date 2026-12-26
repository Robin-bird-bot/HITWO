/**
 * Level-ups roll for skill points (44-phase-12g.md, section 14; test 15).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { ITEMS } from '../content/items';
import { TRAITS } from '../content/traits';
import { validateAction } from './applyAction';
import { gainXp } from './xp';
import { bagSlots } from './inventory';
import { makeItem } from './items/make';
import {
  bonusXpFor,
  lastRoll as lastRollId,
  leastPoints,
  peekLevelRoll,
  rollOutcomes,
  waitingRoll,
} from './levelRoll';
import { nextFloat } from './rng';
import { deserialize, serialize } from './save';
import { fixtureGame, hiker, run, trailGame } from './test/fixtures';
import { learnStep } from './trails';
import type { Action, GameState, LevelRollForce } from './types';
import { xpForLevel } from './xp';

const R = BALANCE.trails.levelRoll;
const ROLL: Action = { type: 'rollLevel' };
const force = (outcome: LevelRollForce | null): Action => ({
  type: 'debug',
  op: { kind: 'forceRoll', outcome },
});

/** The fixture party, at this party level with that many rolls waiting. */
function leveled(level: number, seed = 1): GameState {
  const s = fixtureGame({ seed });
  gainXp(s, hiker(s, 'ash'), xpForLevel(level), 'checkpoint', 'test');
  return s;
}
const lastRoll = (s: GameState) => s.log.findLast((e) => e.kind === 'levelRoll');

describe('online, two players stop the reel at once (87, section 4.7)', () => {
  it('the second STOP is for the roll that’s over, so only one level rolls', () => {
    const s = leveled(2);
    expect(waitingRoll(s)).toBe(1);
    const seen = lastRollId(s);
    const first = run(s, force(1), { type: 'rollLevel', after: seen });
    expect(waitingRoll(first)).toBe(2);
    expect(validateAction(first, { type: 'rollLevel', after: seen })).not.toBeNull();
    // Having seen it, the next level's reel stops as ever.
    expect(validateAction(first, { type: 'rollLevel', after: lastRollId(first) })).toBeNull();
    expect(validateAction(first, ROLL)).toBeNull();
  });
});

/** Runs `fn` with Wise III giving roll points again (a stand-in for any step that does). */
function withRollBonus(points: number, fn: () => void) {
  const hooks = TRAITS['hershal-support-t3']!.hooks as { levelRollBonus?: () => number };
  const was = hooks.levelRollBonus;
  hooks.levelRollBonus = () => points;
  try {
    fn();
  } finally {
    if (was) hooks.levelRollBonus = was;
    else delete hooks.levelRollBonus;
  }
}

describe('44 test 15: a level gives a roll', () => {
  it('a level adds a waiting roll and no points', () => {
    const s = leveled(1);
    expect(s.party).toMatchObject({ level: 1, points: 0, rolls: [1] });
    const two = leveled(3);
    expect(two.party).toMatchObject({ level: 3, points: 0, rolls: [1, 2, 3] });
  });

  it('the odds: the bands’ points share 92.5%, Bonus XP 6% and the trinket 1.5%', () => {
    for (const level of [1, 2, 3, 4, 5, 6, 7, 12]) {
      const list = rollOutcomes(level);
      expect(list.reduce((a, o) => a + o.chance, 0)).toBeCloseTo(1, 9);
      expect(list.find((o) => o.kind === 'xp')?.chance).toBe(R.bonusXp);
      expect(list.find((o) => o.kind === 'trinket')?.chance).toBe(R.trinket);
    }
    // 73-wise-and-the-night-reel.md, section 3: what each outcome gives, never below the least.
    const points = (level: number) =>
      rollOutcomes(level).flatMap((o) => (o.kind === 'points' ? [o.points] : []));
    expect(points(1)).toEqual([1, 2, 3]);
    expect(points(2)).toEqual([2, 3]);
    expect(points(3)).toEqual([3, 4]);
    expect(points(4)).toEqual([4]);
    expect(points(5)).toEqual([5]);
    expect(points(7)).toEqual([5]);
    // Level 3: +1, +2 and +3 join as +3 (97 of 100 weights), +4 keeps its 3, of the 92.5%.
    expect(rollOutcomes(3).find((o) => o.points === 3)?.chance).toBeCloseTo(0.97 * 0.925, 9);
    expect(rollOutcomes(3).find((o) => o.points === 4)?.chance).toBeCloseTo(0.03 * 0.925, 9);
    // Level 2: +2 at 85%, +3 at 7.4%.
    expect(rollOutcomes(2).find((o) => o.points === 2)?.chance).toBeCloseTo(0.92 * 0.925, 9);
    expect(rollOutcomes(2).find((o) => o.points === 3)?.chance).toBeCloseTo(0.08 * 0.925, 9);
  });

  it('the same seed lands on the same points as before the outcomes were joined', () => {
    for (const level of [2, 3, 4, 5, 8]) {
      const band = R.bands.find((b) => level <= b.upTo)!;
      const weights = Object.entries(band.points)
        .map(([n, w]) => ({ n: Number(n), w }))
        .sort((a, b) => a.n - b.n);
      const total = weights.reduce((a, e) => a + e.w, 0);
      const rest = 1 - R.bonusXp - R.trinket;
      for (let seed = 1; seed <= 40; seed++) {
        const s = leveled(level, seed);
        s.party!.rolls = [level];
        // Before the join: land on a band value, then raise it to the least.
        let r = nextFloat(structuredClone(s.rng));
        let was: number | 'xp' | 'trinket' = 'trinket';
        for (const e of weights) {
          const chance = (e.w / total) * rest;
          if (r < chance) {
            was = Math.max(e.n, leastPoints(level));
            break;
          }
          r -= chance;
        }
        if (was === 'trinket' && r < R.bonusXp) was = 'xp';
        const e = lastRoll(run(s, ROLL));
        expect(e?.kind === 'levelRoll' && (e.outcome === 'points' ? e.points : e.outcome)).toBe(
          was,
        );
      }
    }
  });

  it('rollLevel gives points in the level’s range, with a fixed seed', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      let s = leveled(1, seed);
      // Points, or a special first: roll until a level's points come in.
      for (let i = 0; i < 10 && s.party?.rolls?.[0] === 1; i++) {
        if (s.party?.trinket) s = run(s, { type: 'giveRollTrinket', hikerId: 'ash' });
        s = run(s, ROLL);
      }
      const e = s.log.findLast((x) => x.kind === 'levelRoll' && x.outcome === 'points');
      if (e?.kind !== 'levelRoll') continue;
      expect([1, 2, 3]).toContain(e.points);
      seen.add(e.points ?? 0);
    }
    expect([...seen].sort()).toEqual([1, 2, 3]);
    // The same seed and actions land the same.
    const a = run(leveled(5, 7), ROLL);
    const b = run(leveled(5, 7), ROLL);
    expect(lastRoll(a)).toEqual(lastRoll(b));
  });

  it('points: the party gains them and the level’s roll is done', () => {
    const s = run(leveled(2), force(3), ROLL);
    expect(s.party).toMatchObject({ points: 3, rolls: [2] });
    expect(lastRoll(s)).toMatchObject({ level: 1, outcome: 'points', points: 3 });
    // A forced 1 at Level 2 lands on Level 2's least, 2 (73, section 3: no tile shows less).
    const both = run(s, force(1), ROLL);
    expect(both.party?.points).toBe(5);
    expect(lastRoll(both)).toMatchObject({ level: 2, points: 2 });
    expect(lastRoll(both)).not.toHaveProperty('landed');
    expect(both.party?.rolls).toBeUndefined();
    expect(validateAction(both, ROLL)).toMatch(/No level/);
  });

  it('Bonus XP adds 20% of what the next level needs, and the roll waits', () => {
    // Level 3 to 4 needs 50: +10.
    expect(bonusXpFor(3)).toBe(Math.round((xpForLevel(4) - xpForLevel(3)) * R.bonusShare));
    expect(bonusXpFor(3)).toBe(10);
    let s = leveled(3);
    s = run(s, force(1), ROLL, force(1), ROLL);
    const xp = s.party!.xp;
    s = run(s, force('xp'), ROLL);
    expect(s.party!.xp).toBe(xp + 10);
    expect(s.party?.rolls).toEqual([3]);
    expect(lastRoll(s)).toMatchObject({ level: 3, outcome: 'xp', xp: 10 });
  });

  it('Bonus XP that reaches another level: that roll comes after this one', () => {
    let s = leveled(2);
    s = run(s, force(1), ROLL);
    // Just short of level 3.
    gainXp(s, hiker(s, 'ash'), xpForLevel(3) - s.party!.xp - 1, 'checkpoint', 'test');
    s = run(s, force('xp'), ROLL);
    expect(s.party?.level).toBe(3);
    expect(s.party?.rolls).toEqual([2, 3]);
  });

  it('a free trinket waits for its carrier, goes in their bag, and the roll waits', () => {
    let s = run(leveled(1), force('trinket'), ROLL);
    const item = s.party?.trinket;
    expect(item).toBeDefined();
    expect(ITEMS[item!.itemId]?.type).toBe('trinket');
    expect(item?.quality).toBe(R.trinketQuality);
    expect(s.party?.rolls).toEqual([1]);
    expect(validateAction(s, ROLL)).toMatch(/carries/);
    s = run(s, { type: 'giveRollTrinket', hikerId: 'birch' });
    expect(hiker(s, 'birch').inventory.bag.map((i) => i.uid)).toContain(item!.uid);
    expect(s.party?.trinket).toBeUndefined();
    expect(validateAction(s, { type: 'giveRollTrinket', hikerId: 'ash' })).toMatch(/no free/);
    expect(validateAction(s, ROLL)).toBeNull();
  });

  it('a full bag can’t take it; every bag full: caps instead', () => {
    const s = leveled(1);
    const fill = (id: string) => {
      const h = hiker(s, id);
      while (h.inventory.bag.length < bagSlots(s, h).total) {
        h.inventory.bag.push(makeItem(s, 'pelmeni', { quality: 3 }));
      }
    };
    fill('ash');
    const one = run(s, force('trinket'), ROLL);
    expect(validateAction(one, { type: 'giveRollTrinket', hikerId: 'ash' })).toMatch(/full/);
    for (const h of s.hikers) fill(h.id);
    const caps = s.caps;
    const all = run(s, force('trinket'), ROLL);
    expect(all.party?.trinket).toBeUndefined();
    expect(all.caps).toBe(caps + R.fullBagCaps);
    expect(lastRoll(all)).toMatchObject({ outcome: 'trinket', caps: R.fullBagCaps });
    expect(all.party?.rolls).toEqual([1]);
  });

  // No step gives roll points since Wise III changed (77, section 5.1): a stand-in hook does.
  it('a step’s roll bonus adds its points to each roll’s', () => {
    withRollBonus(1, () => {
      const s = trailGame([['hershal', 'hershal-support']]);
      for (const id of ['hershal-support-t2', 'hershal-support-t3']) {
        learnStep(s, hiker(s, 'hershal'), id);
      }
      s.party = { xp: 0, level: 0, points: 0 };
      gainXp(s, hiker(s, 'hershal'), xpForLevel(1), 'checkpoint', 'test');
      const after = run(s, force(2), ROLL);
      expect(after.party?.points).toBe(3);
      expect(lastRoll(after)).toMatchObject({ points: 2, wise: 1 });
    });
  });

  it('the reel’s peek lands where the roll does', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const s = leveled(4, seed);
      const peek = peekLevelRoll(s);
      const after = run(s, ROLL);
      // The peek's copy numbers its event the same as the real one.
      expect(peek).toEqual(lastRoll(after));
    }
    expect(peekLevelRoll(fixtureGame())).toBeNull();
  });

  it('Tier II costs 2, Tier III 3 and Tier IV 4; a level costs its tier (80, section 3)', () => {
    expect(BALANCE.trails.cost).toEqual({
      tier2: 2,
      tier3: 3,
      tier4: 4,
      openTree: 2,
      levelByTier: { 1: 1, 2: 2, 3: 3, 4: 4 },
    });
  });

  it('an old save loads with its points and no rolls', () => {
    const s = leveled(2);
    const old = JSON.parse(serialize(s)) as {
      saveVersion: number;
      party: { points: number; rolls?: number[] };
    };
    old.saveVersion = 35;
    old.party.points = 2;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state.party).toMatchObject({ level: 2, points: 2 });
    expect(loaded.state.party?.rolls).toBeUndefined();
    expect(validateAction(loaded.state, ROLL)).toMatch(/No level/);
  });
});

describe('more skill points: a level-up gives at least the level reached, up to 5 (58, section 12.1)', () => {
  /** The fixture party at this level, with only this level's roll waiting. */
  function at(level: number): GameState {
    const s = leveled(level);
    s.party!.rolls = [level];
    return s;
  }

  it('the least: the level reached, up to 5', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 20].map((l) => leastPoints(l))).toEqual([
      1, 2, 3, 4, 5, 5, 5, 5, 5,
    ]);
    expect(R.least).toEqual({ perLevel: 1, upTo: 5 });
  });

  it('reaching Level 3, a roll of 1 gives 3', () => {
    const s = run(at(3), force(1), ROLL);
    expect(s.party?.points).toBe(3);
    expect(lastRoll(s)).toMatchObject({ level: 3, outcome: 'points', points: 3 });
    expect(lastRoll(s)).not.toHaveProperty('landed');
  });

  it('Level 8: a roll of 3 gives 5, and a roll of 5 stays 5', () => {
    const three = run(at(8), force(3), ROLL);
    expect(three.party?.points).toBe(5);
    expect(lastRoll(three)).toMatchObject({ level: 8, points: 5 });
    expect(lastRoll(three)).not.toHaveProperty('landed');
    const five = run(at(8), force(5), ROLL);
    expect(five.party?.points).toBe(5);
    expect(lastRoll(five)).toMatchObject({ level: 8, points: 5 });
    expect(lastRoll(five)).not.toHaveProperty('landed');
  });

  it('a roll at or above the least is as it lands; Wise III still adds on top', () => {
    const four = run(at(3), force(4), ROLL);
    expect(four.party?.points).toBe(4);
    expect(lastRoll(four)).not.toHaveProperty('landed');
    withRollBonus(1, () => {
      const s = trailGame([['hershal', 'hershal-support']]);
      for (const id of ['hershal-support-t2', 'hershal-support-t3']) {
        learnStep(s, hiker(s, 'hershal'), id);
      }
      s.party = { xp: xpForLevel(4), level: 4, points: 0, rolls: [4] };
      const after = run(s, force(1), ROLL);
      expect(after.party?.points).toBe(4 + 1);
      expect(lastRoll(after)).toMatchObject({ points: 4, wise: 1 });
      expect(lastRoll(after)).not.toHaveProperty('landed');
    });
  });

  it('Bonus XP and the free trinket still roll again', () => {
    const xp = run(at(5), force('xp'), ROLL);
    expect(xp.party?.points).toBe(0);
    expect(xp.party?.rolls?.[0]).toBe(5);
    const trinket = run(at(5), force('trinket'), ROLL);
    expect(trinket.party?.points).toBe(0);
    expect(trinket.party?.rolls).toEqual([5]);
  });

  it('expected points by level match the spec’s table (no Wise, no rerolls)', () => {
    const expected = (level: number) => {
      const list = rollOutcomes(level).filter((o) => o.kind === 'points');
      const total = list.reduce((a, o) => a + o.chance, 0);
      return list.reduce(
        (a, o) => a + (Math.max(o.points ?? 0, leastPoints(level)) * o.chance) / total,
        0,
      );
    };
    expect(expected(2)).toBeCloseTo(2.1, 1);
    expect(expected(3)).toBeCloseTo(3.0, 1);
    for (const level of [4, 5, 6, 7, 10])
      expect(expected(level)).toBeCloseTo(Math.min(level, 5), 1);
  });
});
