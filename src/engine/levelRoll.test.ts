/**
 * Level-ups roll for skill points (44-phase-12g.md, section 14; test 15).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { ITEMS } from '../content/items';
import { validateAction } from './applyAction';
import { gainXp } from './xp';
import { bagSlots } from './inventory';
import { makeItem } from './items/make';
import { bonusXpFor, peekLevelRoll, rollOutcomes } from './levelRoll';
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
    const points = (level: number) =>
      rollOutcomes(level).flatMap((o) => (o.kind === 'points' ? [o.points] : []));
    expect(points(1)).toEqual([1, 2, 3]);
    expect(points(4)).toEqual([1, 2, 3, 4]);
    expect(points(5)).toEqual([2, 3, 4, 5]);
    expect(points(7)).toEqual([3, 4, 5]);
    // Level 3: +2 is 45 of 100 points weights, of the 92.5%.
    expect(rollOutcomes(3).find((o) => o.points === 2)?.chance).toBeCloseTo(0.45 * 0.925, 9);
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
    const both = run(s, force(1), ROLL);
    expect(both.party?.points).toBe(4);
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

  it('Wise III adds its points to each roll’s', () => {
    const s = trailGame([['hershal', 'hershal-support']]);
    for (const id of ['hershal-support-t2', 'hershal-support-t3']) {
      learnStep(s, hiker(s, 'hershal'), id);
    }
    s.party = { xp: 0, level: 0, points: 0 };
    gainXp(s, hiker(s, 'hershal'), xpForLevel(1), 'checkpoint', 'test');
    const after = run(s, force(2), ROLL);
    expect(after.party?.points).toBe(2 + BALANCE.trails.wiseIII.points[0]!);
    expect(lastRoll(after)).toMatchObject({ points: 2, wise: BALANCE.trails.wiseIII.points[0] });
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

  it('Tier II costs 2 and Tier III 3', () => {
    expect(BALANCE.trails.cost).toMatchObject({ tier2: 2, tier3: 3, openTree: 2, level: 1 });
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
