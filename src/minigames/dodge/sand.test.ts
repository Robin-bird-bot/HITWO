/**
 * Dodge's sand floor (52-gallery-dodge-biome-games-and-muffin.md, section 2):
 * a 6 × 6 grid over the box with a few seeded sand cells by tier, never the
 * start, never three in a row; ×0.45 speed on sand, ice wins, the cells
 * stretch with the box, and the demo bot goes around.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { SNOW_ANIMALS } from './animals';
import { dodgeBot } from './bot';
import type { Box } from './geometry';
import { DODGE_FLOORS, effectiveBox, isDodgeFloor, newDodge, onSand, step } from './logic';
import {
  cellOf,
  cellsTouching,
  makesThree,
  onSandAt,
  SAND_GRID,
  sandCellRect,
  sandWaypoint,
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

  it('never three in a row, across or down', () => {
    for (const tier of TIERS) {
      for (const seed of SEEDS) {
        const set = new Set(sandy(tier, seed).sand);
        for (const c of set) {
          const across = [0, 1, 2].every((i) => col(c) + i < SAND_GRID && set.has(c + i));
          const down = [0, 1, 2].every((i) => set.has(c + i * SAND_GRID));
          expect(across || down, `${tier}/${seed} at ${c}`).toBe(false);
        }
      }
    }
    // The check itself: two in a row, and a third would make three.
    expect(makesThree(new Set([0, 1]), 2)).toBe(true);
    expect(makesThree(new Set([0, 2]), 1)).toBe(true);
    expect(makesThree(new Set([0, 12]), 6)).toBe(true);
    // Not across the end of a row.
    expect(makesThree(new Set([4, 5]), 6)).toBe(false);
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
