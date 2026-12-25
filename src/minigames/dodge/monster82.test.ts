/**
 * The Woods Monster's changes of Dec 22
 * (docs/design/82-woods-monster-citro-tub-and-fixes.md, sections 1 and 4):
 * rune circles that let the next attack start, purple's pull, the orange
 * circle, signs, Tier III's step up, four candles from Tier IV, and Tier V's
 * gentler overlaps. (Fire's two waves are in `monster76.test.ts`.)
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { TIERS, type Tier } from '../types';
import { dodgeBot } from './bot';
import { edges, type Box } from './geometry';
import { rulesFor } from './library';
import { newDodge, partsPush, step, type DodgeState } from './logic';
import {
  CANDLES,
  candleAt,
  candlesAt,
  FIRE,
  HANDS,
  RITUAL,
  ritualsOn,
  rollRuneColors,
  RUNES,
  runeCount,
  starAt,
  WISPS,
  type RitualPart,
  type RuneColor,
  type RuneStarPart,
  type WispPart,
} from './attacks/monster';
import type { Point } from './shapes';
import type { AttackCtx, AttackDef, Part, World } from './types';

const D = BALANCE.minigames.dodge;
const RI = D.ritual;
const FOUR = ['finn', 'mom', 'ellie', 'wyatt'];
const DT = 1 / 60;

const game = (tier: Tier, attack: 'all' | 'ritual' = 'all', seed = 7) =>
  newDodge({ animal: 'monster', tier, attack, lives: 99, lengthSec: 60 }, FOUR, seed);

/** An attack's start, by hand: the sprite where asked. */
function ctxFor(s: DodgeState, seed: number, pos: Point = s.pos): AttackCtx {
  let id = 1000;
  return {
    level: 3,
    easy: false,
    time: 0,
    box: s.box,
    pos,
    rng: seedRng(seed),
    speed: 1,
    round: 1,
    nextId: () => id++,
    tweak: {},
    state: s,
  };
}

const worldAt = (s: DodgeState, time: number, pos: Point, box: Box = s.box): World => {
  let id = 5000;
  return {
    time,
    dt: DT,
    level: 3,
    easy: false,
    box,
    pos,
    aim: pos,
    sprites: [pos],
    rng: seedRng(1),
    nextId: () => id++,
    parts: [],
  };
};

/** A closed circle of a color in the middle of the box, from its own attack's fields. */
function circle(s: DodgeState, tier: Tier, color: RuneColor): RitualPart {
  const pos = { x: s.box.cx, y: s.box.cy };
  for (let seed = 1; seed < 400; seed++) {
    const made = RITUAL.start(ctxFor({ ...s, hudTier: tier }, seed, pos)).parts as RitualPart[];
    if (made[0]!.color === color) return made[0]!;
  }
  throw new Error(`no ${color} at Tier ${tier}`);
}

describe('82 §1.1: rune circles let the next attack start', () => {
  it('a rune circle’s round ends as it closes, and its circles outlive it', () => {
    for (const tier of TIERS) {
      const s = game(tier);
      for (let seed = 1; seed <= 20; seed++) {
        const made = RITUAL.start(ctxFor(s, seed));
        const parts = made.parts as RitualPart[];
        expect(made.endsAt).toBeCloseTo(parts[0]!.activeAt);
        for (const p of parts) expect(p.endAt).toBeGreaterThan(made.endsAt as number);
      }
    }
  });

  it('other attacks come while a circle is on, but never a second rune circle, nor Fire under a blue one', () => {
    let under = 0;
    for (const tier of [3, 5] as const) {
      for (let seed = 1; seed <= 12; seed++) {
        let s = game(tier, 'all', seed);
        for (let i = 0; i < 60 * 40 && !s.over; i++) {
          const on = ritualsOn(s.parts, s.time + DT);
          const before = s.starts.length;
          s = step(s, DT, { x: Math.sin(i / 25), y: Math.cos(i / 40) });
          if (s.starts.length === before || !on.length) continue;
          const started = s.starts.at(-1)!.attack;
          expect(started).not.toBe('ritual');
          if (on.some((p) => p.color === 'blue')) expect(started).not.toBe('fire');
          under++;
        }
      }
    }
    expect(under).toBeGreaterThan(20);
  });

  it('picked alone, the next rune circle still waits for the last to go', () => {
    let s = game(3, 'ritual');
    let rounds = 0;
    for (let i = 0; i < 60 * 30; i++) {
      s = step(s, DT, { x: 0, y: 0 });
      const on = new Set(ritualsOn(s.parts, s.time).map((p) => p.round));
      expect(on.size).toBeLessThanOrEqual(1);
      rounds = s.starts.length;
    }
    expect(rounds).toBeGreaterThan(3);
  });

  it('a color never clashes with a circle still on the board', () => {
    for (let seed = 1; seed <= 200; seed++) {
      expect(rollRuneColors(seedRng(seed), 5, 3, ['blue'])).not.toContain('red');
      expect(rollRuneColors(seedRng(seed), 5, 3, ['red'])).not.toContain('blue');
    }
  });
});

describe('82 §1.2: purple pulls you in', () => {
  const pushOf = (tier: Tier, pos: (c: RitualPart) => Point, time?: number) => {
    const s = game(tier);
    const c = circle(s, tier, 'purple');
    const at = pos(c);
    return { c, at, v: rulesFor(c).push!(c, worldAt(s, time ?? c.activeAt + 0.5, at)) };
  };

  it('hard inside, toward its middle', () => {
    for (const tier of TIERS) {
      const { c, at, v } = pushOf(tier, (p) => ({ x: p.cx + 12, y: p.cy - 9 }));
      expect(Math.hypot(v!.x, v!.y)).toBeCloseTo(RI.purple.pull);
      expect(v!.x / v!.y).toBeCloseTo((c.cx - at.x) / (c.cy - at.y));
      expect(Math.sign(v!.x)).toBe(-1);
    }
  });

  it('a little from anywhere in the box, from Tier II', () => {
    const far = (p: RitualPart) => ({ x: p.cx + p.r * RI.purple.grow + 10, y: p.cy });
    expect(pushOf(1, far).v).toBeNull();
    for (const tier of [2, 3, 4, 5] as const) {
      expect(pushOf(tier, far).v!.x).toBeCloseTo(-RI.purple.pullFar);
    }
  });

  it('not while it draws, nor once its time is up; and it settles at the middle', () => {
    const near = (p: RitualPart) => ({ x: p.cx + 5, y: p.cy });
    expect(pushOf(3, near, 0.4).v).toBeNull();
    const { c } = pushOf(3, near);
    expect(pushOf(3, near, c.endAt + 0.01).v).toBeNull();
    expect(pushOf(3, (p) => ({ x: p.cx, y: p.cy })).v).toBeNull();
  });

  it('two purples add up, and you can still walk out', () => {
    const s0 = game(3);
    const c = { ...circle(s0, 3, 'purple'), warnAt: 0, activeAt: 0, endAt: 99 };
    const s = { ...s0, time: 1, parts: [c, { ...c, id: 2 }], pos: { x: c.cx + 10, y: c.cy } };
    expect(partsPush(s).x).toBeCloseTo(-2 * RI.purple.pull);
    expect(D.moveSpeed * RI.purple.slow).toBeGreaterThan(RI.purple.pull);
  });
});

describe('82 §1.3: the orange circle', () => {
  it('its stars start outside it (or at the wall), and fly in to its middle', () => {
    const s = game(3);
    const e = edges(s.box);
    const c = circle(s, 3, 'orange');
    expect(c.endAt - c.activeAt).toBeCloseTo(RI.orange.sec);
    const rules = rulesFor(c);
    const at = c.activeAt + RI.orange.everySec;
    const out = rules.update!(c, worldAt(s, at, s.pos));
    const stars = (out.spawn ?? []) as RuneStarPart[];
    expect(stars).toHaveLength(RI.orange.stars);
    for (const star of stars) {
      const from = Math.hypot(star.x0 - c.cx, star.y0 - c.cy);
      expect(from).toBeGreaterThan(c.r);
      expect(from).toBeLessThanOrEqual(RI.orange.from * c.r + 1e-6);
      expect(star.x0).toBeGreaterThanOrEqual(e.left - 1e-6);
      expect(star.x0).toBeLessThanOrEqual(e.right + 1e-6);
      expect(star.y0).toBeGreaterThanOrEqual(e.top - 1e-6);
      expect(star.y0).toBeLessThanOrEqual(e.bottom + 1e-6);
      // It glows where it starts first, and only hits once it flies.
      const starRules = rulesFor(star);
      expect(star.activeAt - at).toBeCloseTo(RI.orange.showSec);
      expect(starRules.shapes(star, worldAt(s, at + 0.01, s.pos), at)).toEqual([]);
      // It ends at the middle.
      const there = star.activeAt + from / RI.orange.speed;
      expect(starAt(star, there).x).toBeCloseTo(c.cx);
      expect(starAt(star, there).y).toBeCloseTo(c.cy);
      expect(starRules.done(star, worldAt(s, there - 0.05, s.pos))).toBe(false);
      expect(starRules.done(star, worldAt(s, there + 0.001, s.pos))).toBe(true);
    }
    // Turning a little each time; no speed-up, which is yellow's alone.
    expect((out.part as RitualPart).starTurn! - c.starTurn!).toBeCloseTo(
      (RI.orange.turnDeg * Math.PI) / 180,
    );
    expect((out.part as RitualPart).boostUntil).toBeUndefined();
    expect(rules.speed!(c, worldAt(s, at, { x: c.cx, y: c.cy }))).toBe(1);
  });
});

describe('82 §1.4: a sign on each circle', () => {
  it('at Tiers I to IV, and none at Tier V', () => {
    for (const tier of TIERS) {
      const parts = RITUAL.start(ctxFor(game(tier), 3)).parts as RitualPart[];
      for (const p of parts) expect(!!p.sign).toBe(tier < 5);
    }
  });
});

describe('82 §1.6: Tier III steps up', () => {
  /** The fewest and the most parts an attack makes at a tier. */
  const range = (def: AttackDef, tier: Tier) => {
    const s = game(tier);
    const counts = Array.from({ length: 300 }, (_, k) => def.start(ctxFor(s, k + 1)).parts.length);
    return [Math.min(...counts), Math.max(...counts)];
  };

  it('hands, wisps and circles come in the table’s numbers', () => {
    expect(TIERS.map((t) => range(HANDS, t))).toEqual([
      [4, 6],
      [4, 6],
      [5, 7],
      [5, 7],
      [5, 8],
    ]);
    expect(TIERS.map((t) => range(WISPS, t))).toEqual([
      [3, 5],
      [3, 5],
      [4, 6],
      [5, 8],
      [6, 9],
    ]);
    const circles = (tier: Tier) => {
      const n = Array.from({ length: 200 }, (_, k) => runeCount(seedRng(k + 1), tier));
      return [Math.min(...n), Math.max(...n)];
    };
    expect(TIERS.map(circles)).toEqual([
      [1, 1],
      [1, 1],
      [1, 2],
      [1, 2],
      [2, 3],
    ]);
  });

  it('rune beams: 2 or 3, then 3, then 3 or 4 (or the 5-line star)', () => {
    const lines = (tier: Tier) => {
      const s = game(tier);
      const n = Array.from({ length: 200 }, (_, k) => RUNES.start(ctxFor(s, k + 1)).parts.length);
      return [...new Set(n)].sort();
    };
    expect(TIERS.map(lines)).toEqual([
      [2, 3, 5],
      [2, 3, 5],
      [3, 5],
      [3, 5],
      [3, 4, 5],
    ]);
  });

  it('he speeds up by tier', () => {
    expect(TIERS.map((t) => game(t).speed / D.levels[3].speed)).toEqual(
      [1, 1, 1.1, 1.1, 1.2].map((x) => expect.closeTo(x)),
    );
    // Only him.
    expect(newDodge({ animal: 'bear', tier: 5 }, FOUR, 1).speed).toBe(D.levels[3].speed);
  });
});

describe('82 §1.7: four candles from Tier IV (and six at Tier V: 84 §5.1)', () => {
  it('two below it, four from it, six at V, and the wisps take turns between them', () => {
    expect(TIERS.map(candlesAt)).toEqual([2, 2, 2, 4, 6]);
    expect(CANDLES).toHaveLength(6);
    for (const tier of TIERS) {
      const s = game(tier);
      const used = new Set<number>();
      for (let seed = 1; seed <= 40; seed++) {
        const wisps = WISPS.start(ctxFor(s, seed)).parts as WispPart[];
        wisps.forEach((p, k) => {
          expect(p.candle).toBe((wisps[0]!.candle + k) % candlesAt(tier));
          expect({ x: p.x, y: p.y }).toEqual(candleAt(p.candle, s.box));
          used.add(p.candle);
        });
      }
      expect(used.size).toBe(candlesAt(tier));
    }
  });

  it('the bottom two move with the box’s bottom edge; a wisp still on its candle goes along', () => {
    const s = game(4);
    const small: Box = { ...s.box, w: D.monster.shrunk[0], h: D.monster.shrunk[1] };
    const up = (s.box.h - small.h) / 2;
    expect(candleAt(2, small).y).toBeCloseTo(candleAt(2, s.box).y - up);
    expect(candleAt(0, small)).toEqual(candleAt(0, s.box));
    const wisp = (WISPS.start(ctxFor(s, 1)).parts as WispPart[]).find((p) => p.candle >= 2)!;
    const moved = rulesFor(wisp as Part).update!(
      wisp as never,
      worldAt(s, wisp.activeAt - 0.1, s.pos, small),
    ).part as WispPart;
    expect({ x: moved.x, y: moved.y }).toEqual(candleAt(wisp.candle, small));
  });
});

describe('82 §4: Tier V overlaps a little less', () => {
  it('less often, and starting later; his boss boost too', () => {
    expect(D.tiers[5].overlapChance).toBe(0.5);
    expect(D.overlapAfterSec[4]).toEqual([0.3, 0.8]);
    expect(D.overlapAfterSec[5]).toEqual([0.5, 1.1]);
    expect(game(5).overlapChance).toBeCloseTo(0.65);
    // An overlap starts within its tier's range of the attack it overlaps.
    for (const [overlaps, tier] of [
      ['auto', 5],
      ['on', 3],
    ] as const) {
      const [lo, hi] = D.overlapAfterSec[tier];
      let s = newDodge({ animal: 'bear', tier, overlaps, lives: 99, lengthSec: 60 }, FOUR, 4);
      while (!s.over) s = step(s, DT, { x: 0, y: 0 });
      const gaps = s.starts.flatMap((x, k) => {
        const after = k ? x.at - s.starts[k - 1]!.at : 0;
        return x.overlapped && after <= hi + DT ? [after] : [];
      });
      expect(gaps.length).toBeGreaterThan(2);
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(lo - DT);
    }
  });
});

describe('82 §1.8: the demo bot', () => {
  // Its party of four gets through Tiers III and IV about as often as before (nearly always).
  it.each([3, 4] as const)('someone is still standing at Tier %i, nearly always', (tier) => {
    let through = 0;
    const N = 10;
    for (let seed = 1; seed <= N; seed++) {
      let s = newDodge({ animal: 'monster', tier }, FOUR, seed);
      const memo = {};
      const rng = seedRng(seed + 100);
      while (!s.over) s = step(s, DT, dodgeBot(s, memo, rng, s.time) ?? { x: 0, y: 0 });
      if (FOUR.some((id) => s.lives[id]! > 0)) through++;
    }
    expect(through).toBeGreaterThanOrEqual(N - 1);
  });

  it('stays in its safe column for both of fire’s waves', () => {
    let hits = 0;
    let rounds = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let s = newDodge(
        { animal: 'monster', tier: 3, attack: FIRE.id, lives: 99, lengthSec: 20 },
        FOUR,
        seed,
      );
      const memo = {};
      const rng = seedRng(seed + 100);
      while (!s.over) s = step(s, DT, dodgeBot(s, memo, rng, s.time) ?? { x: 0, y: 0 });
      hits += Object.values(s.hits).reduce((a, b) => a + b, 0);
      rounds += s.starts.length;
    }
    expect(hits / rounds).toBeLessThan(0.15);
  });
});
