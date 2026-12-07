/**
 * Dodge's sand floor (52-gallery-dodge-biome-games-and-muffin.md, section 2;
 * 53-dec-7-fixes-games-and-dodge-weather.md, section 8): a 6 × 6 grid over
 * the box with a few seeded sand cells by tier, in clumps, never the start,
 * never a whole row or column; drawn as one smooth shape with rounded outer
 * corners; ×0.45 speed on sand, ice wins, the cells stretch with the box,
 * and the demo bot goes around.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng, shuffle } from '../../engine/rng';
import { SNOW_ANIMALS } from './animals';
import { dodgeBot } from './bot';
import type { Box } from './geometry';
import { DODGE_FLOORS, effectiveBox, isDodgeFloor, newDodge, onSand, step } from './logic';
import {
  besideCells,
  cellOf,
  cellsTouching,
  fillsLine,
  onSandAt,
  patchPath,
  placeClumps,
  roundCorners,
  SAND_GRID,
  sandCellRect,
  sandWaypoint,
  startCells,
} from './sand';
import type { DodgeState, Tier } from './types';

const S = BALANCE.minigames.dodge.sand;
const D = BALANCE.minigames.dodge;
const ONE = ['finn'];
const DT = 1 / 60;
const TIERS: Tier[] = [1, 2, 3, 4, 5];
const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7919 + 3);
const calm = (s: DodgeState): DodgeState => ({ ...s, nextAttackAt: Infinity });
const sandy = (tier: Tier, seed: number) =>
  newDodge({ animal: 'bees', tier, floor: 'sand' }, ONE, seed);
const speed = (s: DodgeState) => Math.hypot(s.vel.x, s.vel.y);
const middle = (box: Box, cell: number) => {
  const r = sandCellRect(box, cell);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
};
const col = (c: number) => c % SAND_GRID;
const row = (c: number) => Math.floor(c / SAND_GRID);
const LINE = Array.from({ length: SAND_GRID }, (_, i) => i);
/** The whole rows and columns these cells cover ("r2", "c4"). */
const fullLines = (set: ReadonlySet<number>): string[] => [
  ...LINE.filter((r) => LINE.every((c) => set.has(r * SAND_GRID + c))).map((r) => `r${r}`),
  ...LINE.filter((c) => LINE.every((r) => set.has(r * SAND_GRID + c))).map((c) => `c${c}`),
];
/** Sides shared between two cells. */
const sharedSides = (set: ReadonlySet<number>): number =>
  [...set].reduce((n, c) => n + besideCells(c).filter((b) => b > c && set.has(b)).length, 0);
/** The clumps: groups of cells joined by their sides. */
function clumpsOf(set: ReadonlySet<number>): number[][] {
  const left = new Set(set);
  const out: number[][] = [];
  for (const start of set) {
    if (!left.has(start)) continue;
    const group = [start];
    left.delete(start);
    for (let i = 0; i < group.length; i++) {
      for (const b of besideCells(group[i]!)) {
        if (left.delete(b)) group.push(b);
      }
    }
    out.push(group);
  }
  return out;
}
/** The old way, for comparison: shuffled cells under the same rules. */
function scattered(rng: ReturnType<typeof seedRng>, want: number): number[] {
  const blocked = startCells();
  const set = new Set<number>();
  const all = Array.from({ length: SAND_GRID * SAND_GRID }, (_, i) => i);
  for (const c of shuffle(rng, all)) {
    if (set.size >= want) break;
    if (!blocked.has(c) && !fillsLine(set, c)) set.add(c);
  }
  return [...set];
}

describe('52 section 2: where the sand is', () => {
  it('a floor of its own: SAND beside normal, ice and hot', () => {
    expect(DODGE_FLOORS).toEqual(['normal', 'ice', 'hot', 'sand']);
    expect(isDodgeFloor('sand')).toBe(true);
    expect(isDodgeFloor('auto')).toBe(false);
    expect(S.grid).toBe(6);
  });

  it('the tier’s count of cells: 6, 7, 8, 9 and 10', () => {
    expect(TIERS.map((t) => S.cells[t])).toEqual([6, 7, 8, 9, 10]);
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const s = sandy(tier, seed);
        expect(s.sand, `${tier}/${seed}`).toHaveLength(S.cells[tier]);
        expect(new Set(s.sand).size).toBe(S.cells[tier]);
        for (const c of s.sand!) expect(c >= 0 && c < SAND_GRID * SAND_GRID).toBe(true);
      }
    }
  });

  it('never where the sprite starts (the middle, where four cells meet)', () => {
    expect(cellsTouching({ x: 0.5, y: 0.5 }).sort((a, b) => a - b)).toEqual([14, 15, 20, 21]);
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const s = sandy(tier, seed);
        for (const c of [14, 15, 20, 21]) expect(s.sand).not.toContain(c);
        expect(onSand(s)).toBe(false);
      }
    }
  });

  it('never a whole row or column (53, section 8: this replaces “never three in a row”)', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const set = new Set(sandy(tier, seed).sand);
        expect(fullLines(set), `${tier}/${seed}`).toEqual([]);
      }
    }
    // The check itself: the sixth of a row or a column fills it; five don't, nor across a row's end.
    expect(fillsLine(new Set([0, 1, 2, 3, 4]), 5)).toBe(true);
    expect(fillsLine(new Set([0, 6, 12, 18, 30]), 24)).toBe(true);
    expect(fillsLine(new Set([0, 1, 2, 3]), 4)).toBe(false);
    expect(fillsLine(new Set([2, 3, 4, 5, 6]), 7)).toBe(false);
    // Three in a row is fine now.
    expect(fillsLine(new Set([0, 1]), 2)).toBe(false);
  });

  it('in clumps (53, section 8): [2] seeds ([3] at IV–V), growing [75] % of the time', () => {
    expect(TIERS.map((t) => S.seeds[t])).toEqual([2, 2, 2, 3, 3]);
    expect(S.grow).toBe(0.75);
    // Every clump grows from a seed: with no growing, the cells are all seeds; with
    // nothing but growing, the seeds' clumps (at most the seed count of them).
    const blocked = startCells();
    for (const seed of SEEDS.slice(0, 10)) {
      const all = placeClumps(seedRng(seed), 10, 3, blocked, new Set(), 1);
      expect(clumpsOf(new Set(all)).length).toBeLessThanOrEqual(3);
      expect(all).toHaveLength(10);
    }
    // Clumpier than random: more sides shared between cells, on average, than the
    // same count scattered at random under the same rules.
    for (const tier of TIERS) {
      let clumped = 0;
      let random = 0;
      for (const seed of SEEDS) {
        clumped += sharedSides(new Set(sandy(tier, seed).sand));
        random += sharedSides(new Set(scattered(seedRng(seed), S.cells[tier])));
      }
      expect(clumped, `tier ${tier}`).toBeGreaterThan(random * 1.4);
    }
  });

  it('seeded: the same seed, the same sand; other seeds, other sand', () => {
    expect(sandy(3, 42).sand).toEqual(sandy(3, 42).sand);
    const all = new Set(SEEDS.map((seed) => sandy(3, seed).sand!.join(',')));
    expect(all.size).toBeGreaterThan(SEEDS.length / 2);
  });

  it('other floors have no sand and draw nothing more from the game’s randomness', () => {
    const plain = newDodge({ animal: 'bees', tier: 2 }, ONE, 9);
    expect(plain.sand).toBeUndefined();
    expect(newDodge({ animal: 'bees', tier: 2, floor: 'normal' }, ONE, 9).rng).toEqual(plain.rng);
    expect(newDodge({ animal: 'bees', tier: 2, floor: 'hot' }, ONE, 9).sand).toBeUndefined();
  });
});

describe('52 section 2: on sand', () => {
  it('the sprite moves at ×0.45, by where its middle is', () => {
    expect(S.speed).toBe(0.45);
    const s0 = calm(sandy(2, 11));
    const box = effectiveBox(s0);
    const cell = s0.sand![0]!;
    const onIt = { ...s0, pos: middle(box, cell) };
    expect(onSand(onIt)).toBe(true);
    const dir = { x: col(cell) < 3 ? 1 : -1, y: 0 };
    expect(speed(step(onIt, DT, dir))).toBeCloseTo(D.moveSpeed * S.speed);
    // Off the sand (a start cell): full speed.
    const off = { ...s0, pos: middle(box, 14) };
    expect(onSand(off)).toBe(false);
    expect(speed(step(off, DT, dir))).toBeCloseTo(D.moveSpeed);
  });

  it('ice wins over sand (the Freeagle’s oil puddles), and the snow animals get none', () => {
    const s0 = calm(sandy(2, 11));
    const box = effectiveBox(s0);
    const icy = { ...s0, ice: true, pos: middle(box, s0.sand![0]!) };
    const dir = { x: col(s0.sand![0]!) < 3 ? 1 : -1, y: 0 };
    // On ice the top speed is the full one, sand or not.
    let s = icy;
    for (let i = 0; i < 10; i++) s = step(s, DT, dir);
    expect(speed(s)).toBeGreaterThan(D.moveSpeed * S.speed);
    for (const animal of SNOW_ANIMALS) {
      expect(newDodge({ animal, tier: 3, floor: 'sand' }, ONE, 4).sand, animal).toBeUndefined();
    }
  });

  it('the cells follow the box: a shrunk box shrinks them, and a spot stays on sand', () => {
    const big: Box = { cx: 160, cy: 120, w: 180, h: 150 };
    const small: Box = { cx: 160, cy: 110, w: 90, h: 60 };
    const sand = [7, 28];
    for (const cell of sand) {
      const a = sandCellRect(big, cell);
      const b = sandCellRect(small, cell);
      expect(b.w).toBeCloseTo(a.w / 2);
      expect(b.h).toBeCloseTo(a.h * 0.4);
      expect(onSandAt(big, sand, middle(big, cell))).toBe(true);
      expect(onSandAt(small, sand, middle(small, cell))).toBe(true);
      expect(cellOf(small, middle(small, cell))).toBe(cell);
    }
    // The same spot in scene units isn't sand once the box has moved under it.
    expect(onSandAt(small, sand, middle(big, 28))).toBe(false);
  });
});

describe('52 section 2: the demo bot goes around', () => {
  const box: Box = { cx: 160, cy: 120, w: 180, h: 180 };

  it('straight when the way is clear, around a cell in the way', () => {
    // From (1, 2) to (3, 2) with sand at (2, 2) between them.
    const from = middle(box, 13);
    const to = middle(box, 15);
    expect(sandWaypoint(box, [], from, to)).toEqual(to);
    expect(sandWaypoint(box, [30], from, to)).toEqual(to);
    const way = sandWaypoint(box, [14], from, to);
    expect(way).not.toEqual(to);
    expect(onSandAt(box, [14], way)).toBe(false);
    expect(row(cellOf(box, way))).not.toBe(2);
  });

  it('it steers off sand more often than not', () => {
    let s = calm(sandy(4, 21));
    const mem: Record<string, unknown> = {};
    const botRng = seedRng(77);
    let onIt = 0;
    const steps = 60 * 6;
    for (let i = 0; i < steps; i++) {
      const input = dodgeBot(s, mem, botRng, s.time) ?? { x: 0, y: 0 };
      s = step(s, DT, input);
      if (onSand(s)) onIt++;
    }
    // The sand is 9 of 36 cells: the bot spends well under that share on it.
    expect(onIt / steps).toBeLessThan(S.cells[4] / 36);
  });
});

describe('53 section 8: one smooth shape', () => {
  const box: Box = { cx: 160, cy: 120, w: 120, h: 120 };

  it('a corner is rounded where both neighbours on it aren’t sand (the box’s edge counts as not)', () => {
    // A lone cell: all four corners.
    expect(roundCorners(new Set([7]), 7)).toEqual([true, true, true, true]);
    // Two side by side (7 and 8): only the outer corners.
    const pair = new Set([7, 8]);
    expect(roundCorners(pair, 7)).toEqual([true, false, false, true]);
    expect(roundCorners(pair, 8)).toEqual([false, true, true, false]);
    // An L (7, 8 and 14 under 8): 8's bottom right is inside the clump, its top right still round.
    const ell = new Set([7, 8, 14]);
    expect(roundCorners(ell, 8)).toEqual([false, true, false, false]);
    expect(roundCorners(ell, 14)).toEqual([false, false, true, true]);
    // In the box's corner: rounded too, as in the mock-up.
    expect(roundCorners(new Set([0]), 0)[0]).toBe(true);
  });

  it('the path: a cell each, rounded by [45] % of a cell, with no outline', () => {
    expect(S.round).toBe(0.45);
    const one = patchPath(box, [7]);
    // One subpath, with four arcs of 45 % of a 20-unit cell.
    expect(one.match(/M/g)).toHaveLength(1);
    expect(one.match(/A9 9 0 0 1/g)).toHaveLength(4);
    // Starts at the top edge, just right of the rounded corner: cell 7 is (1, 1) → x 120, y 80.
    expect(one.startsWith('M129 80')).toBe(true);
    // A clump: a subpath a cell, all wound the same way, and only the outer corners round.
    const two = patchPath(box, [7, 8]);
    expect(two.match(/M/g)).toHaveLength(2);
    expect(two.match(/A9 9/g)).toHaveLength(4);
    // Cells of a clump reach a hair into each other, so no seam shows.
    expect(two).toContain('L140.05 80');
    expect(patchPath(box, [])).toBe('');
  });

  it('the shape follows the box', () => {
    const small: Box = { cx: 160, cy: 110, w: 60, h: 60 };
    // Cell 0 in a 60-unit box: 10-unit cells, rounded by 4.5, from (130, 80).
    expect(patchPath(small, [0]).startsWith('M134.5 80')).toBe(true);
  });
});
