import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { beekoutBot } from './bot';
import {
  aim,
  beekoutWord,
  current,
  honeyLeft,
  launch,
  leewayOf,
  newBeekout,
  result,
  tick,
  toughness,
  type Bee,
  type BeekoutState,
} from './logic';

const BK = BALANCE.minigames.beekout;

function playBot(s0: BeekoutState, seed: number): BeekoutState {
  let s = s0;
  const mem = {};
  const rng = seedRng(seed);
  for (let k = 0; k < 120 * 400 && !s.over; k++) {
    const a = beekoutBot(s, mem, rng);
    if (a === 'launch') s = launch(s);
    else if (a) s = aim(s, a.x);
    s = tick(s, 1 / 120);
  }
  return s;
}

/** A bee about to drop past the dipper (moved away). */
const dropping = (x = 300): Bee => ({ x, y: 190, vx: 0, vy: 200, held: false });
/** Lets the dipper miss `bees` until something drops. */
function drop(s0: BeekoutState, bees: Bee[] = [dropping()]): BeekoutState {
  let s: BeekoutState = { ...aim(s0, 20), bees, jars: [] };
  const before = Object.values(s.drops).reduce((a, b) => a + b, 0);
  for (let k = 0; k < 60; k++) {
    s = tick(s, 1 / 60);
    if (Object.values(s.drops).reduce((a, b) => a + b, 0) > before) break;
  }
  return s;
}
/** The first standing block of a kind, broken by the next tick (one hit left, a bee inside it heading up). */
function breakA(s: BeekoutState, kind: string): BeekoutState {
  const k = s.blocks.findIndex((b) => b.kind === kind && b.hits > 0);
  const bl = s.blocks[k]!;
  const blocks = s.blocks.map((b, i) => (i === k ? { ...b, hits: 1 } : b));
  const bee: Bee = { x: bl.x + 14, y: bl.y + BK.block.h + 3.5, vx: 0, vy: -120, held: false };
  return tick({ ...s, blocks, bees: [bee] }, 1 / 60);
}

describe('Honey Beekout', () => {
  it('lays out the tier’s honey (with spares from Tier III), bee and swap bricks', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const s = newBeekout({ tier }, ['a'], tier);
      const t = BK.tiers[tier];
      expect(s.blocks).toHaveLength(t.rows * BK.cols);
      expect(s.blocks.filter((b) => b.kind === 'honey')).toHaveLength(t.honey + leewayOf(tier));
      expect(s.blocks.filter((b) => b.kind === 'bee')).toHaveLength(t.bees);
      expect(s.blocks.filter((b) => b.kind === 'swap')).toHaveLength(t.swaps);
      expect(s.need).toBe(t.honey);
    }
    expect([1, 2, 3, 4, 5].map((t) => leewayOf(t as 1))).toEqual([0, 0, 3, 1, 0]);
  });

  it('tougher toward the back: 3 hits, then 2, then 1', () => {
    const s = newBeekout({ tier: 3 }, ['a'], 1);
    const rowHits = (row: number) => s.blocks[row * BK.cols]!.hits;
    expect([0, 1, 2, 3].map(rowHits)).toEqual([3, 2, 1, 1]);
    expect([0, 1, 2].map((r) => toughness(1, r))).toEqual([2, 1, 1]);
    expect([0, 1, 2, 3].map((r) => toughness(5, r))).toEqual([3, 2, 2, 1]);
    // A hit that doesn't break it leaves it standing, one hit less.
    const k = s.blocks.findIndex((b) => b.hits === 3 && b.kind === 'comb');
    const bl = s.blocks[k]!;
    const bee: Bee = { x: bl.x + 14, y: bl.y + BK.block.h + 3.5, vx: 0, vy: -120, held: false };
    const after = tick({ ...s, bees: [bee] }, 1 / 60);
    expect(after.blocks[k]!.hits).toBe(2);
  });

  it('each hiker has 3 chances: every drop costs one (and Energy); the third hands over the dipper', () => {
    let s = launch(newBeekout({ tier: 1 }, ['a', 'b'], 1));
    s = drop(s);
    expect(s.chances.a).toBe(BK.chances - 1);
    expect(current(s)).toBe('a');
    // A new bee waits on the dipper.
    expect(s.bees.some((b) => b.held)).toBe(true);
    s = drop(drop(s));
    expect(s.out).toEqual(['a']);
    expect(current(s)).toBe('b');
    expect(s.handoff).toBeGreaterThan(0);
    expect(beekoutWord(s, 'a')).toBe('STUNG');
    expect(beekoutWord(s, 'b')).toBe('NOW');
    expect(result(s).pays).toEqual({ a: { energy: BK.chances * BK.energyPerDrop } });
  });

  it('brick bees cost a chance too when they drop', () => {
    let s = launch(newBeekout({ tier: 2 }, ['a'], 1));
    s = drop(s, [{ ...dropping(), brick: true, hitsLeft: 3 }]);
    expect(s.drops.a).toBe(1);
  });

  it('a bee brick lets out a slower bee that flies off after a few hits', () => {
    let s = launch(newBeekout({ tier: 2 }, ['a'], 1));
    s = breakA(s, 'bee');
    const brick = s.bees.find((b) => b.brick)!;
    expect(Math.hypot(brick.vx, brick.vy)).toBeCloseTo(s.speed * BK.brickBee.speed);
    expect(brick.hitsLeft).toBe(BK.brickBee.hits);
    // One hit left, bounced off the dipper: it flies off (no chance lost).
    const bee: Bee = { ...brick, x: 160, y: BK.paddleY - 4, vx: 0, vy: 100, hitsLeft: 1 };
    s = tick(aim({ ...s, bees: [bee] }, 160), 1 / 30);
    expect(s.bees.some((b) => b.brick)).toBe(false);
    expect(s.events.some((e) => e.kind === 'flyoff')).toBe(true);
    expect(s.drops.a ?? 0).toBe(0);
  });

  it('a swap brick passes the dipper on at once; the swapped hiker comes back with their chances', () => {
    let s = launch(newBeekout({ tier: 1 }, ['a', 'b', 'c'], 2));
    s = drop(s);
    s = breakA(s, 'swap');
    expect(s.queue).toEqual(['b', 'c', 'a']);
    expect(s.handoff).toBe(0);
    expect(s.chances.a).toBe(BK.chances - 1);
    // Alone, a swap brick changes nothing.
    let alone = launch(newBeekout({ tier: 1 }, ['a'], 2));
    alone = breakA(alone, 'swap');
    expect(alone.queue).toEqual(['a']);
  });

  it('a caught jar counts and adds time; the tier’s honey caught wins', () => {
    let s = newBeekout({ tier: 1 }, ['a', 'b'], 2);
    const k = s.blocks.findIndex((b) => b.kind === 'honey');
    const bl = s.blocks[k]!;
    s = {
      ...s,
      jars: [{ x: bl.x + 14, y: BK.paddleY - 2, block: k }],
      blocks: s.blocks.map((b, i) => (i === k ? { ...b, hits: 0 } : b)),
    };
    const clock = s.clock;
    s = tick(aim(s, bl.x + 14), 0.1);
    expect(s.caught).toBe(1);
    expect(s.clock).toBeCloseTo(clock - 0.1 + BK.jarSec);
    expect(honeyLeft(s)).toBe(BK.tiers[1].honey - 1);
    s = { ...s, caught: s.need - 1, out: ['b'], queue: ['a'] };
    s = { ...s, jars: [{ x: 160, y: BK.paddleY - 2, block: k }] };
    s = tick(aim(s, 160), 0.1);
    expect(s.won).toBe(true);
    expect(result(s).safe).toEqual(['a']);
  });

  it('up to Tier II a missed jar turns another brick into honey', () => {
    let s = newBeekout({ tier: 2 }, ['a'], 3);
    const honey = s.blocks.filter((b) => b.kind === 'honey' && b.hits > 0).length;
    const k = s.blocks.findIndex((b) => b.kind === 'honey');
    s = {
      ...s,
      blocks: s.blocks.map((b, i) => (i === k ? { ...b, hits: 0 } : b)),
      jars: [{ x: 300, y: BK.field.bottom - 1, block: k }],
    };
    s = tick(aim(s, 20), 0.1);
    expect(s.blocks.filter((b) => b.kind === 'honey' && b.hits > 0)).toHaveLength(honey);
    expect(s.events.some((e) => e.kind === 'grow')).toBe(true);
    expect(s.over).toBe(false);
  });

  it('from Tier III nothing grows back; it’s lost as soon as the honey runs short', () => {
    const tier = 4;
    let s = newBeekout({ tier }, ['a'], 4);
    const honey = s.blocks.map((b, k) => ({ b, k })).filter(({ b }) => b.kind === 'honey');
    expect(honey).toHaveLength(BK.tiers[tier].honey + leewayOf(tier));
    // Miss the one spare: still enough.
    const first = honey[0]!.k;
    s = {
      ...s,
      blocks: s.blocks.map((b, i) => (i === first ? { ...b, hits: 0 } : b)),
      jars: [{ x: 300, y: BK.field.bottom - 1, block: first }],
    };
    s = tick(aim(s, 20), 0.1);
    expect(s.blocks.filter((b) => b.kind === 'honey' && b.hits > 0)).toHaveLength(honey.length - 1);
    expect(s.over).toBe(false);
    // Miss one more: not enough left.
    const second = honey[1]!.k;
    s = {
      ...s,
      blocks: s.blocks.map((b, i) => (i === second ? { ...b, hits: 0 } : b)),
      jars: [{ x: 300, y: BK.field.bottom - 1, block: second }],
    };
    s = tick(aim(s, 20), 0.1);
    expect(s.over).toBe(true);
    expect(s.lost).toBe('honey');
    expect(result(s).safe).toEqual([]);
  });

  it('the clock runs out: everyone fails', () => {
    let s = newBeekout({ tier: 1 }, ['a', 'b'], 5);
    s = tick({ ...s, clock: 0.01 }, 1 / 60);
    expect(s.over).toBe(true);
    expect(s.lost).toBe('time');
    expect(result(s).safe).toEqual([]);
    expect(beekoutWord(s, 'a')).toBe('FAILED');
  });

  it('everyone stung: everyone fails, each paying for their drops', () => {
    let s = launch(newBeekout({ tier: 1 }, ['a'], 3));
    for (let k = 0; k < BK.chances && !s.over; k++) s = drop(s);
    expect(s.over).toBe(true);
    expect(s.lost).toBe('stung');
    const r = result(s);
    expect(r.safe).toEqual([]);
    expect(r.pays).toEqual({ a: { energy: BK.chances * BK.energyPerDrop } });
  });

  it('the bot clears the honey at Tier I most of the time', () => {
    let won = 0;
    for (let seed = 1; seed <= 10; seed++)
      won += playBot(newBeekout({ tier: 1 }, ['a', 'b', 'c'], seed), seed).won ? 1 : 0;
    expect(won).toBeGreaterThanOrEqual(7);
  });
});
