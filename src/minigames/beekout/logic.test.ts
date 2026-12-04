import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { beekoutBot } from './bot';
import { aim, honeyLeft, launch, newBeekout, result, tick, type BeekoutState } from './logic';

const BK = BALANCE.minigames.beekout;

function playBot(s0: BeekoutState, seed: number): BeekoutState {
  let s = s0;
  const mem = {};
  const rng = seedRng(seed);
  for (let k = 0; k < 120 * 240 && !s.over; k++) {
    const a = beekoutBot(s, mem, rng);
    if (a === 'launch') s = launch(s);
    else if (a) s = aim(s, a.x);
    s = tick(s, 1 / 120);
  }
  return s;
}

describe('Beekout', () => {
  it('lays out the tier’s honey, bee and hard blocks', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const s = newBeekout({ tier }, ['a'], tier);
      const t = BK.tiers[tier];
      expect(s.blocks).toHaveLength(t.rows * BK.cols);
      expect(s.blocks.filter((b) => b.kind === 'honey')).toHaveLength(t.honey);
      expect(s.blocks.filter((b) => b.kind === 'bee')).toHaveLength(t.bees);
      expect(s.blocks.filter((b) => b.kind === 'hard')).toHaveLength(t.hard);
    }
  });

  it('a bee launches on its own; dropping the last bee stings the hiker and hands over the dipper', () => {
    let s = newBeekout({ tier: 1 }, ['a', 'b'], 1);
    s = tick(s, BK.launchSec + 0.01);
    expect(s.bees[0]!.held).toBe(false);
    // Move the dipper away and let the bee fall.
    s = aim(s, 20);
    s = { ...s, bees: [{ x: 300, y: 150, vx: 0, vy: 120, held: false }] };
    for (let k = 0; k < 120 && !s.stung.length; k++) s = tick(s, 1 / 60);
    expect(s.stung).toEqual(['a']);
    expect(s.bees[0]!.held).toBe(true);
  });

  it('honey blocks drop jars; a caught jar counts; a missed one grows back', () => {
    let s = newBeekout({ tier: 1 }, ['a'], 2);
    const k = s.blocks.findIndex((b) => b.kind === 'honey');
    const bl = s.blocks[k]!;
    s = {
      ...s,
      jars: [{ x: bl.x + 14, y: BK.paddleY - 2, block: k }],
      blocks: s.blocks.map((b, i) => (i === k ? { ...b, hits: 0 } : b)),
    };
    s = tick(aim(s, bl.x + 14), 0.1);
    expect(s.caught).toBe(1);
    s = { ...s, jars: [{ x: 300, y: BK.field.bottom - 1, block: k }] };
    s = tick(aim(s, 20), 0.1);
    expect(s.regrow).toHaveLength(1);
    expect(honeyLeft(s)).toBe(BK.tiers[1].honey);
  });

  it('everyone stung: everyone fails', () => {
    let s = newBeekout({ tier: 1 }, ['a'], 3);
    s = { ...aim(s, 20), bees: [{ x: 300, y: 170, vx: 0, vy: 200, held: false }] };
    for (let k = 0; k < 60 && !s.over; k++) s = tick(s, 1 / 60);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual([]);
  });

  it('the bot clears the honey at Tier I most of the time', () => {
    let won = 0;
    for (let seed = 1; seed <= 10; seed++)
      won += playBot(newBeekout({ tier: 1 }, ['a', 'b', 'c'], seed), seed).won ? 1 : 0;
    expect(won).toBeGreaterThanOrEqual(7);
  });
});
