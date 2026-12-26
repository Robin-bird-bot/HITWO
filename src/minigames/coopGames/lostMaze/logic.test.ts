import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import type { Tier } from '../../types';
import { playOut } from '../playOut.testing';
import { standing, type Spot, type Way } from '../walk';
import { lostBot } from './bot';
import type { Garden } from './garden';
import type { Find } from './finds';
import {
  allFound,
  canTake,
  findsEach,
  foundBy,
  hollerIn,
  LOST_RULES,
  needs,
  newLost,
  outThere,
  passed,
  sees,
  type LostAct,
  type LostState,
} from './logic';

const LM = BALANCE.coopGames.lostMaze;
const { act, step, sec: DT } = LOST_RULES;
/** One long path, with a way down in the middle. */
const HALL: Garden = {
  w: 13,
  h: 5,
  rows: ['#############', '#...........#', '######.######', '######.######', '#############'],
  fountain: { x: 0, y: 4 },
  marks: [],
  gates: [
    { x: 1, y: 1 },
    { x: 11, y: 1 },
  ],
};
function hall(tier: Tier = 1, at: readonly Spot[] = HALL.gates): LostState {
  const s = newLost(tier, at.length, 5);
  return {
    ...s,
    map: { ...HALL, gates: at },
    walkers: at.map((p, i) => ({
      ...s.walkers[i]!,
      ...standing(p),
      walked: '0'.repeat(HALL.w * HALL.h),
    })),
    // Everyone has their things already.
    finds: at.flatMap((_, i) => Array.from({ length: findsEach(s) }, () => ({ ...OWN(i), by: i }))),
    gardener: null,
  };
}
const OWN = (of: number | null, x = 0): Find => ({ x, y: 1, kind: 'hat', of, by: null, at: 0 });
const run = (s: LostState, sec: number): LostState => {
  for (let t = 0; t < sec - 1e-9; t += DT) s = step(s, DT);
  return s;
};
const go = (s: LostState, place: number, ...ways: Way[]) => act(s, { k: 'go', ways }, place);
const holler: LostAct = { k: 'holler' };
const placeOf = (s: LostState, i: number) => [s.walkers[i]!.x, s.walkers[i]!.y];

describe('Lost in the Maze’s rules (89-co-op-games.md, section 7)', () => {
  it('walks while a way is held, and stops at a hedge', () => {
    let s = run(go(hall(), 0, 1), LM.stepSec * 3 + 0.02);
    expect(s.walkers[0]!.x).toBeGreaterThanOrEqual(4);
    s = go(s, 0);
    s = run(s, 1);
    const at = placeOf(s, 0);
    expect(placeOf(run(go(s, 0, 0), 1), 0)).toEqual(at);
    expect(placeOf(run(s, 1), 0)).toEqual(at);
  });

  it('keeps the paths a player has walked on their own screen', () => {
    const s = run(go(hall(), 0, 1), LM.stepSec * 4);
    const at = (x: number, y: number, i = 0) => s.walkers[i]!.walked[y * HALL.w + x];
    expect(at(3, 1)).toBe('1');
    expect(at(10, 1)).toBe('0');
    expect(at(3, 1, 1)).toBe('0');
  });

  it('a player sees only a little way round them', () => {
    const s = hall(3);
    expect(sees(s, 0, { x: 1 + LM.tiers[3].sees, y: 1 })).toBe(true);
    expect(sees(s, 0, { x: 2 + LM.tiers[3].sees, y: 1 })).toBe(false);
  });

  it('a holler marks where it came from, then waits', () => {
    const s = act(hall(), holler, 1);
    expect(s.walkers[1]!.holler).toEqual({ x: 11, y: 1, at: 0 });
    expect(hollerIn(s, 1)).toBeCloseTo(LM.hollerSec);
    const soon = run(s, LM.hollerSec / 2);
    expect(act(soon, holler, 1)).toBe(soon);
    const later = run(s, LM.hollerSec + 0.05);
    expect(act(later, holler, 1).walkers[1]!.holler!.at).toBeCloseTo(later.time);
  });

  it('they’ve met once everyone is within a tile of everyone else', () => {
    const near = run(hall(1, [HALL.gates[0]!, { x: 2, y: 1 }]), DT);
    expect(passed(near)).toBe(true);
    expect(LOST_RULES.over(near)).toBe(false);
    expect(LOST_RULES.over(run(near, LM.doneSec + 0.1))).toBe(true);
    const apart = run(hall(1, [HALL.gates[0]!, { x: 3, y: 1 }]), DT);
    expect(apart.end).toBeNull();
    // Two together isn't everyone.
    const three = [
      { x: 5, y: 1 },
      { x: 6, y: 1 },
    ];
    expect(run(hall(1, [...three, { x: 7, y: 1 }]), DT).end).toBeNull();
    expect(passed(run(hall(1, [...three, { x: 6, y: 2 }]), DT))).toBe(true);
  });

  it('a hiker picks up their own by walking onto it, and nobody else’s', () => {
    // Ana walks right from the left gate: Bo's comes first, then their own.
    const s: LostState = { ...hall(), finds: [OWN(1, 3), OWN(0, 5)] };
    const past = run(go(s, 0, 1), LM.stepSec * 6);
    expect(past.finds.map((f) => f.by)).toEqual([null, 0]);
    expect(past.finds[1]!.at).toBeGreaterThan(LM.stepSec * 3);
    expect([needs(past, 0), needs(past, 1)]).toEqual([0, 1]);
    const all = run(go(past, 1, 3), LM.stepSec * 9);
    expect(all.finds.map((f) => f.by)).toEqual([1, 0]);
    expect(allFound(all)).toBe(true);
  });

  it('a wild one counts for whoever takes it, and their own left over is gone', () => {
    const s: LostState = { ...hall(), finds: [OWN(0, 9), OWN(1, 10), OWN(null, 3)] };
    const took = run(go(s, 0, 1), LM.stepSec * 4);
    expect([foundBy(took, 0), needs(took, 0), needs(took, 1)]).toEqual([1, 0, 1]);
    expect(outThere(took, took.finds[0]!)).toBe(false);
    expect(outThere(took, took.finds[1]!)).toBe(true);
    // Nobody takes more than they need.
    expect(canTake(took, OWN(null), 0)).toBe(false);
    expect(canTake(took, OWN(null), 1)).toBe(true);
  });

  it('meeting before everyone has their things doesn’t end it', () => {
    const near = hall(1, [HALL.gates[0]!, { x: 2, y: 1 }]);
    const early = run({ ...near, finds: [near.finds[0]!, OWN(1, 4)] }, DT * 3);
    expect(early.end).toBeNull();
    expect(early.early).toBeCloseTo(0);
    // Once they have the last one, it takes another meeting.
    const has = run(go(early, 1, 1), LM.stepSec * 2.5);
    expect(allFound(has)).toBe(true);
    expect(has.end).toBeNull();
    expect(passed(run(go(go(has, 1), 0, 1), LM.stepSec * 4))).toBe(true);
  });

  it('fails when it’s dark, and the garden shows for a moment', () => {
    const s = run(hall(), LM.tiers[1].sec + 0.1);
    expect(s.end).toMatchObject({ won: false });
    expect(passed(s)).toBe(false);
    expect(LOST_RULES.over(s)).toBe(false);
    expect(LOST_RULES.over(run(s, LM.answerSec + 0.1))).toBe(true);
  });

  it('only Tiers IV and V have the gardener, and Food gives more time', () => {
    for (const tier of [1, 2, 3, 4, 5] as Tier[])
      expect(!!newLost(tier, 2, 3).gardener).toBe(tier >= 4);
    expect(newLost(2, 2, 3, { 'prep.extraSec': 10 }).total).toBe(LM.tiers[2].sec + 10);
  });

  it('whoever meets the gardener is back at their gate, and he rests', () => {
    let s = hall(4);
    s = { ...s, walkers: [{ ...s.walkers[0]!, ...standing({ x: 6, y: 1 }) }, s.walkers[1]!] };
    s = {
      ...s,
      gardener: { ...standing({ x: 6, y: 1 }), rest: 0, was: { x: 5, y: 1 } },
      walkers: s.walkers.map((w) => ({ ...w, walked: '1'.repeat(HALL.w * HALL.h) })),
    };
    const after = step(s, DT);
    expect(placeOf(after, 0)).toEqual([1, 1]);
    expect(after.sent).toMatchObject({ place: 0 });
    expect(after.gardener!.rest).toBeGreaterThan(0);
    expect(after.walkers[0]!.walked).toBe(s.walkers[0]!.walked);
  });

  it('he never comes near a gate', () => {
    for (const seed of samples([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3)) {
      let s = newLost(5, 4, seed);
      for (let t = 0; t < 60; t += DT) {
        s = step(s, DT);
        const g = s.gardener!;
        for (const o of s.map.gates)
          expect(Math.abs(o.x - g.x) + Math.abs(o.y - g.y)).toBeGreaterThanOrEqual(
            LM.gardener.gate,
          );
      }
    }
  });

  it('is plain data, and the same acts give the same game', () => {
    const play = () => {
      let s = newLost(5, 3, 21);
      s = run(go(s, 0, 0, 1), 2);
      s = act(s, holler, 2);
      return run(go(s, 1, 2), 5);
    };
    const s = play();
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
    expect(play()).toEqual(s);
  });

  it.each([1, 2, 3, 4, 5] as Tier[])(
    'Tier %i: the bots nearly always find each other',
    (tier) => {
      const seeds = samples(
        Array.from({ length: 20 }, (_, i) => i * 37 + 3),
        4,
      );
      let lost = 0;
      for (const players of [2, 3, 4])
        for (const seed of seeds) {
          const s = playOut(
            newLost(tier, players, seed),
            LOST_RULES,
            Array(players).fill(lostBot),
            {
              seed,
            },
          );
          expect(LOST_RULES.over(s)).toBe(true);
          if (!passed(s)) lost++;
        }
      expect(lost).toBeLessThanOrEqual(Math.max(1, seeds.length * 0.3));
    },
    60_000,
  );
});
