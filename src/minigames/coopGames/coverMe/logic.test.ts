import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import { TIERS } from '../../types';
import { playOut } from '../playOut.testing';
import { coverBot } from './bot';
import {
  berriesFor,
  COVER_RULES,
  coverJobs,
  newCover,
  passed,
  pickerAt,
  shooterAt,
  type CoverAct,
  type CoverState,
  type Wasp,
} from './logic';

const CM = BALANCE.coopGames.coverMe;
const { step, act, sec } = COVER_RULES;
const run = (s: CoverState, time: number): CoverState => {
  for (let k = 0; k < Math.round(time / sec); k++) s = step(s, sec);
  return s;
};
/** No wasps come by themselves. */
const quiet = (tier: 1 | 2 | 3 | 4 | 5 = 1, players = 2): CoverState => ({
  ...newCover(tier, players, 5),
  next: Infinity,
  hornets: [],
});
/** The first picker standing by a bush with this many berries. */
const atBush = (s: CoverState, berries = 3): CoverState => {
  const b = s.bushes[0]!;
  return {
    ...s,
    bushes: s.bushes.map((o, i) => (i ? o : { ...o, berries })),
    pickers: s.pickers.map((p, i) => (i ? p : { ...p, x: b.x + CM.bushR + 1, y: b.y })),
  };
};
const wasp = (s: CoverState, w: Partial<Wasp> = {}): Wasp => ({
  id: 900,
  hornet: false,
  left: 1,
  mode: 'near',
  since: s.time,
  after: 0,
  vx: 0,
  vy: 0,
  weaves: false,
  x: 160,
  y: 60,
  ...w,
});
const fire = (x: number, y: number): CoverAct => ({ k: 'fire', x, y });

describe('Cover Me!: the clearing (section 11)', () => {
  it('has every bush, apart, clear of the slingshots, the same for the same seed', () => {
    for (const tier of TIERS)
      for (let seed = 0; seed < 40; seed++) {
        const s = newCover(tier, 4, seed);
        expect(s.bushes).toHaveLength(CM.bushes);
        s.bushes.forEach((a, i) =>
          s.bushes.slice(i + 1).forEach((b) => {
            expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(CM.bushR * 2 + 6);
          }),
        );
        for (const o of s.shooters)
          for (const b of s.bushes) expect(Math.hypot(o.x - b.x, o.y - b.y)).toBeGreaterThan(40);
        expect(newCover(tier, 4, seed)).toEqual(s);
      }
  });

  it('gives 1st and 3rd the picking, 2nd and 4th a slingshot', () => {
    expect(coverJobs(4)).toEqual(['PICKS', 'SLINGSHOT', 'PICKS', 'SLINGSHOT']);
    expect([0, 1, 2, 3].map(pickerAt)).toEqual([0, null, 1, null]);
    expect([0, 1, 2, 3].map(shooterAt)).toEqual([null, 0, null, 1]);
    expect(newCover(1, 3, 1).pickers).toHaveLength(2);
    expect(newCover(1, 3, 1).shooters).toHaveLength(1);
    expect(TIERS.map((t) => berriesFor(t, 2))).toEqual([12, 16, 20, 24, 28]);
    expect(berriesFor(1, 3)).toBe(18);
  });
});

describe('Cover Me!: picking', () => {
  it('takes one berry every 0.6 s, standing still by a bush', () => {
    let s = atBush(quiet());
    s = run(s, CM.pickSec - 0.05);
    expect(s.berries).toBe(0);
    s = run(s, 0.1);
    expect(s.berries).toBe(1);
    s = run(s, CM.pickSec * 2);
    expect(s.berries).toBe(3);
    // It's bare now, and grows back.
    s = run(s, 2);
    expect(s.berries).toBe(3);
    expect(s.bushes[0]!.berries).toBe(0);
    s = run(s, CM.growSec);
    expect(s.berries).toBeGreaterThan(3);
  });

  it('starts over when they walk', () => {
    let s = run(atBush(quiet()), CM.pickSec - 0.1);
    s = run(act(s, { k: 'hold', ways: [1] }, 0), 0.05);
    s = run(act(s, { k: 'hold', ways: [] }, 0), 0.2);
    expect(s.berries).toBe(0);
  });

  it('walks round a bush, never through it or stuck on it', () => {
    let s = quiet();
    const b = s.bushes[0]!;
    s = { ...s, pickers: [{ ...s.pickers[0]!, x: b.x - 30, y: b.y }] };
    s = act(s, { k: 'hold', ways: [1] }, 0);
    for (let k = 0; k < 90; k++) {
      s = step(s, sec);
      const p = s.pickers[0]!;
      expect(Math.hypot(p.x - b.x, p.y - b.y)).toBeGreaterThan(CM.bushR - 1);
    }
    expect(s.pickers[0]!.x).toBeGreaterThan(b.x + CM.bushR);
  });
});

describe('Cover Me!: wasps', () => {
  it('drops two berries at a sting, never below none, and the wasp goes home', () => {
    for (const [had, left] of [
      [5, 3],
      [1, 0],
    ] as const) {
      let s = quiet();
      const p = s.pickers[0]!;
      s = { ...s, berries: had, wasps: [wasp(s, { x: p.x + 4, y: p.y })] };
      s = step(s, sec);
      expect(s.berries).toBe(left);
      expect(s.pickers[0]!.stings).toBe(1);
      expect(s.wasps[0]!.mode).toBe('away');
      expect(run(s, 8).wasps).toEqual([]);
    }
  });

  it('leaves them safe for a moment after', () => {
    let s = quiet();
    const p = s.pickers[0]!;
    s = {
      ...s,
      berries: 9,
      wasps: [wasp(s, { x: p.x + 4, y: p.y }), wasp(s, { id: 901, x: p.x - 4, y: p.y })],
    };
    expect(run(s, 0.2).berries).toBe(9 - CM.sting);
  });

  it('dives where they were, so stepping aside is enough', () => {
    const start = quiet(3);
    const p = start.pickers[0]!;
    const s = { ...start, berries: 9, wasps: [wasp(start, { x: p.x, y: p.y - CM.nearBy })] };
    const nearSec = CM.tiers[3].nearSec;
    // Standing still, it stings.
    expect(run(s, nearSec + 1).pickers[0]!.stings).toBe(1);
    // Stepping out of the way as it starts down, it doesn't.
    const dives = run(s, nearSec + 0.1);
    expect(dives.wasps[0]!.mode).toBe('dive');
    expect(run(act(dives, { k: 'hold', ways: [1] }, 0), 0.8).pickers[0]!.stings).toBe(0);
  });
});

describe('Cover Me!: the slingshot', () => {
  it('pops a wasp where it’s aimed, and misses one it isn’t', () => {
    const start = quiet();
    const s = { ...start, wasps: [wasp(start, { x: 200, y: 100, since: 99 })] };
    const hit = run(act(s, fire(200, 100), 1), 0.6);
    expect(hit.wasps).toEqual([]);
    expect(hit.shooters[0]!.hits).toBe(1);
    const missed = run(act(s, fire(60, 100), 1), 0.8);
    expect(missed.wasps).toHaveLength(1);
    expect(missed.cones).toEqual([]);
  });

  it('fires one pinecone every 0.6 s, and only from a slingshot', () => {
    const s = act(quiet(), fire(100, 100), 1);
    expect(s.cones).toHaveLength(1);
    expect(act(s, fire(100, 100), 1)).toBe(s);
    expect(act(run(s, CM.fireSec), fire(100, 100), 1).shooters[0]!.at).toBeCloseTo(CM.fireSec, 1);
    expect(act(quiet(), fire(100, 100), 0).cones).toEqual([]);
    expect(act(quiet(), { k: 'fire', x: NaN, y: 0 }, 1).cones).toEqual([]);
  });

  it('takes two hits for a hornet, and leaves it dizzy between', () => {
    const start = quiet(4);
    let s: CoverState = {
      ...start,
      wasps: [wasp(start, { x: 200, y: 100, hornet: true, left: 2, since: 99 })],
    };
    s = run(act(s, fire(200, 100), 1), 0.45);
    expect(s.wasps[0]).toMatchObject({ mode: 'dizzy', left: 1 });
    const w = s.wasps[0]!;
    s = run(act(run(s, 0.2), fire(w.x, w.y), 1), 0.6);
    expect(s.shooters[0]!.hits).toBeGreaterThanOrEqual(1);
  });

  it('meets hornets only from Tier IV: one, then two', () => {
    expect(TIERS.map((t) => newCover(t, 2, 1).hornets.length)).toEqual([0, 0, 0, 1, 2]);
  });
});

describe('Cover Me!: the end', () => {
  it('is won with a full basket, and lost when time runs out', () => {
    let s = { ...atBush(quiet()), berries: berriesFor(1, 2) - 1 };
    s = run(s, CM.pickSec + 0.05);
    expect(s.end?.won).toBe(true);
    expect(passed(s)).toBe(true);
    s = run(quiet(), CM.tiers[1].sec + 0.1);
    expect(s.end?.won).toBe(false);
    expect(run(s, CM.answerSec + 0.1).over).toBe(true);
  });

  it('gives more time for Food', () => {
    expect(newCover(1, 2, 1, { 'prep.extraSec': 10 }).left).toBe(CM.tiers[1].sec + 10);
  });
});

describe('Cover Me!: bots', () => {
  it('win every tier with two, three and four', { timeout: 60_000 }, () => {
    const all = TIERS.flatMap((tier) =>
      [2, 3, 4].flatMap((n) => [1, 2, 3, 4, 5].map((seed) => ({ tier, n, seed }))),
    );
    for (const { tier, n, seed } of samples(all, 15)) {
      const s = playOut(newCover(tier, n, seed * 31), COVER_RULES, Array(n).fill(coverBot), {
        seed,
      });
      expect(passed(s), `${tier} ${n} ${seed}`).toBe(true);
    }
  });

  it('can’t fill it at Tier V with nobody at the slingshot', { timeout: 60_000 }, () => {
    for (const seed of [1, 2, 3])
      expect(passed(playOut(newCover(5, 2, seed), COVER_RULES, [coverBot, null], { seed }))).toBe(
        false,
      );
  });
});
