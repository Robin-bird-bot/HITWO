/**
 * The Woods Monster's attacks since Dec 22, part 3
 * (docs/design/84-woods-monster-entrance-gift-and-song.md, section 5): six
 * candles at Tier V, and fire from the walls from Tier III.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { TIERS, type Tier } from '../types';
// First: the attacks' files import each other.
import { newDodge, type DodgeState } from './logic';
import {
  CANDLES,
  candleAt,
  candlesAt,
  FIRE,
  fireRows,
  flameShapes,
  rowsAt,
  type FireRowsPart,
  type FlamePart,
} from './attacks/monster';
import { edges, type Box } from './geometry';
import { rulesFor } from './library';
import type { Point } from './shapes';
import type { AttackCtx, World } from './types';

const D = BALANCE.minigames.dodge;
const F = D.fire;
const FOUR = ['finn', 'mom', 'ellie', 'wyatt'];
const game = (tier: Tier, seed = 7) =>
  newDodge({ animal: 'monster', tier, attack: 'all', lives: 99, lengthSec: 60 }, FOUR, seed);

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

/** One fire's floor and ceiling flames, and the walls' as they're picked with the sprite at `pos`. */
function fire(tier: Tier, seed: number, pos?: Point) {
  const s = game(tier);
  const at = pos ?? s.pos;
  const parts = FIRE.start(ctxFor(s, seed, at)).parts;
  const flames = parts.filter((p): p is FlamePart => p.kind === 'flame');
  const rows = parts.find((p): p is FireRowsPart => p.kind === 'fireRows');
  let id = 5000;
  const world = (time: number): World =>
    ({
      ...s,
      time,
      pos: at,
      aim: at,
      rng: seedRng(seed + 99),
      nextId: () => id++,
    }) as unknown as World;
  const walls = rows
    ? ((rulesFor(rows).update!(rows, world(rows.activeAt + 0.001)).spawn ?? []) as FlamePart[])
    : [];
  return { s, flames, rows, walls, world };
}

describe('84 §5.1: six candles at Tier V', () => {
  it('the middle pair stands halfway between the others, and moves with the box', () => {
    expect(TIERS.map(candlesAt)).toEqual([2, 2, 2, 4, 6]);
    expect(CANDLES).toHaveLength(6);
    const s = game(5);
    const small: Box = { ...s.box, w: D.monster.shrunk[0], h: D.monster.shrunk[1] };
    for (const box of [s.box, small])
      for (const [k, above, below] of [
        [4, 0, 2],
        [5, 1, 3],
      ] as const) {
        const c = candleAt(k, box);
        expect(c.y).toBeCloseTo((candleAt(above, box).y + candleAt(below, box).y) / 2);
        expect(c.x).toBe(candleAt(above, box).x);
      }
    expect(candleAt(4, small).y).not.toBe(candleAt(4, s.box).y);
  });
});

describe('84 §5.2: fire from the walls', () => {
  it('from Tier III and never below', () => {
    expect(TIERS.map((t) => !!fireRows(t))).toEqual([false, false, true, true, true]);
    for (const tier of TIERS)
      for (let seed = 1; seed <= 25; seed++) {
        const { rows, walls } = fire(tier, seed);
        expect(!!rows).toBe(tier >= 3);
        expect(walls.some((p) => p.wall === 'left')).toBe(tier >= 3);
        expect(walls.some((p) => p.wall === 'right')).toBe(tier >= 3);
      }
  });

  it('the ceiling, the floor, the left wall, then the right: never two at once', () => {
    for (const tier of [3, 4, 5] as const)
      for (let seed = 1; seed <= 25; seed++) {
        const { flames, walls } = fire(tier, seed);
        const all = [...flames, ...walls];
        const waves = [1, 2, 3, 4].map((w) => all.filter((p) => p.wave === w));
        expect(waves[0]!.every((p) => p.ceiling)).toBe(true);
        expect(waves[1]!.every((p) => !p.ceiling && !p.wall)).toBe(true);
        expect(waves[2]!.every((p) => p.wall === 'left')).toBe(true);
        expect(waves[3]!.every((p) => p.wall === 'right')).toBe(true);
        const gone = (p: FlamePart) => p.activeAt + p.riseSec + p.flickerSec + p.sinkSec;
        for (let w = 1; w < 4; w++) {
          if (!waves[w]!.length || !waves[w - 1]!.length) continue;
          const last = Math.max(...waves[w - 1]!.map(gone));
          expect(Math.min(...waves[w]!.map((p) => p.activeAt))).toBeGreaterThanOrEqual(last - 1e-9);
        }
      }
  });

  it('the rows are picked as the floor’s wave starts sinking, and every one warns first', () => {
    for (const tier of [3, 4, 5] as const)
      for (let seed = 1; seed <= 25; seed++) {
        const { rows, flames, walls, world } = fire(tier, seed);
        const floor = flames.find((p) => p.wave === 2);
        if (floor)
          expect(rows!.activeAt).toBeCloseTo(floor.activeAt + floor.riseSec + floor.flickerSec);
        // Not a moment sooner.
        expect(rulesFor(rows!).update!(rows!, world(rows!.activeAt - 0.01)).spawn).toBeUndefined();
        for (const p of walls)
          expect(p.activeAt - p.warnAt).toBeGreaterThanOrEqual(D.warnMinSec - 1e-9);
      }
  });

  it('safe rows never burn, one is within reach, and the sprite’s row waits for the second wave', () => {
    for (const tier of [3, 4, 5] as const) {
      const s = game(tier);
      const e = edges(s.box);
      for (let seed = 1; seed <= 60; seed++) {
        const pos = { x: s.box.cx, y: e.top + 6 + ((seed * 13) % (s.box.h - 12)) };
        const { rows, walls } = fire(tier, seed, pos);
        const n = rows!.rows;
        const [lo, hi] = fireRows(tier)!;
        expect(n).toBeGreaterThanOrEqual(lo);
        expect(n).toBeLessThanOrEqual(hi);
        const rowOf = (p: FlamePart) => Math.round(p.u * n - 0.5);
        const burns = new Set(walls.map(rowOf));
        const safe = Array.from({ length: n }, (_, r) => r).filter((r) => !burns.has(r));
        expect(safe.length).toBe(Math.min(n - 1, rows!.safe));
        const middle = (r: number) => e.top + ((r + 0.5) * s.box.h) / n;
        expect(safe.some((r) => Math.abs(middle(r) - pos.y) <= F.reachToSafe)).toBe(true);
        // Wherever the sprite stands, the first wall's wave isn't on it.
        const here = rowsAt(s.box, n, pos.y);
        for (const p of walls.filter((x) => x.wall === 'left'))
          expect(here).not.toContain(rowOf(p));
      }
    }
  });

  it('a wall’s flame reaches across from its wall, and is a sprite’s-width of its row', () => {
    const { s, walls } = fire(5, 3);
    const e = edges(s.box);
    const left = walls.find((p) => p.wall === 'left')!;
    const [body] = flameShapes(left, s.box, left.activeAt + left.riseSec + 0.05);
    if (body?.kind !== 'rect') throw new Error();
    expect(body.x).toBeCloseTo(e.left);
    expect(body.w).toBeGreaterThan(body.h);
    const right = walls.find((p) => p.wall === 'right')!;
    const [other] = flameShapes(right, s.box, right.activeAt + right.riseSec + 0.05);
    if (other?.kind !== 'rect') throw new Error();
    expect(other.x + other.w).toBeCloseTo(e.right);
  });
});
