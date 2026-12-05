import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { snakeSlotsBot } from './bot';
import {
  canSpin,
  cashOut,
  newSnakeSlots,
  result,
  spin,
  teasing,
  tick,
  winSize,
  type Outcome,
  type SnakeSlotsState,
} from './logic';

const SS = BALANCE.minigames.snakeSlots;
const POOL = ['wood', 'fish', 'stone'];
const stop = (s: SnakeSlotsState) => tick(s, SS.reelStopSec[2] + 0.01);

describe('Snake Slots', () => {
  it('the first spin is free; the next one’s cost is shown first and comes from the hiker’s own pack', () => {
    let s = newSnakeSlots(
      { tier: 1, pool: POOL, packs: { a: { wood: 2 }, b: { fish: 1 } } },
      ['a', 'b'],
      1,
    );
    s = spin(s);
    expect(s.wins.a?.paid ?? []).toEqual([]);
    s = stop(s);
    expect(s.nextCost).toBe('wood');
    s = stop(spin(s));
    expect(s.wins.a?.paid).toEqual(['wood']);
    expect(s.packs.a).toEqual(['wood']);
    expect(s.packs.b).toEqual(['fish']);
  });

  it('with nothing to bet only Cash Out is left', () => {
    let s = stop(spin(newSnakeSlots({ tier: 1, pool: POOL, packs: {} }, ['a'], 2)));
    expect(s.nextCost).toBeNull();
    expect(canSpin(s)).toBe(false);
    s = cashOut(s);
    expect(s.over).toBe(true);
  });

  it('three snakes take back the last prize in the tray', () => {
    let s = newSnakeSlots({ tier: 1, pool: POOL, packs: { a: { wood: 9 } } }, ['a'], 3);
    s = {
      ...s,
      tray: [
        { kind: 'caps', n: 2 },
        { kind: 'caps', n: SS.lotOfCaps },
      ],
    };
    s = spin(s);
    s = { ...s, spinning: { ...s.spinning!, outcome: 'snakes', prize: { kind: 'nothing' } } };
    s = stop(s);
    expect(s.tray).toEqual([{ kind: 'caps', n: 2 }]);
    expect(s.last?.stolen).toEqual({ kind: 'caps', n: SS.lotOfCaps });
  });

  it('cash out banks the tray; the fifth spin cashes out on its own', () => {
    let s = newSnakeSlots({ tier: 2, pool: POOL, packs: { a: { wood: 9 } } }, ['a'], 4);
    for (let k = 0; k < SS.spins; k++) s = stop(spin(s));
    expect(s.over).toBe(true);
    expect(s.wins.a?.paid).toHaveLength(SS.spins - 1);
    expect(result(s).safe).toEqual(['a']);
  });

  it('the bot plays every hiker to the end', () => {
    let s = newSnakeSlots(
      { tier: 3, pool: POOL, packs: { a: { wood: 3 }, b: { fish: 2 } } },
      ['a', 'b'],
      5,
    );
    const mem = {};
    const rng = seedRng(9);
    for (let t = 0; t < 120 && !s.over; t += 0.05) {
      const a = snakeSlotsBot(s, mem, rng, t);
      if (a === 'spin') s = spin(s);
      if (a === 'cash') s = cashOut(s);
      s = tick(s, 0.05);
    }
    expect(s.over).toBe(true);
  });

  it('Dec 5: the caps line pays 5, and no spin pays more caps than that', () => {
    expect(SS.lotOfCaps).toBe(5);
    for (let seed = 1; seed <= 300; seed++) {
      const s = spin(newSnakeSlots({ tier: 5, pool: POOL, packs: {} }, ['a'], seed));
      const prize = s.spinning!.prize;
      if (prize.kind === 'caps') expect(prize.n).toBeLessThanOrEqual(5);
      if (s.spinning!.outcome === 'lotOfCaps') expect(prize).toEqual({ kind: 'caps', n: 5 });
    }
  });

  it('each win plays a packing row sound by its size', () => {
    const sizes = Object.fromEntries(
      (
        [
          'tier3',
          'shelter',
          'item',
          'lotOfCaps',
          'big',
          'small',
          'fewCaps',
          'snakes',
          'nothing',
        ] as Outcome[]
      ).map((o) => [o, winSize(o)]),
    );
    expect(sizes).toEqual({
      tier3: 'jackpot',
      shelter: 'jackpot',
      item: 'big',
      lotOfCaps: 'big',
      big: 'big',
      small: 'small',
      fewCaps: 'small',
      snakes: 'snakes',
      nothing: null,
    });
  });

  it('teases while the first two reels match and the third still spins', () => {
    let s = spin(newSnakeSlots({ tier: 1, pool: POOL, packs: {} }, ['a'], 7));
    s = { ...s, spinning: { ...s.spinning!, symbols: ['seven', 'seven', 'tent'] } };
    expect(teasing(s)).toBe(false);
    s = tick(s, SS.reelStopSec[1] + 0.01);
    expect(teasing(s)).toBe(true);
    const odd = { ...s, spinning: { ...s.spinning!, symbols: ['seven', 'tent', 'tent'] as const } };
    expect(teasing(odd)).toBe(false);
    s = tick(s, SS.reelStopSec[2]);
    expect(teasing(s)).toBe(false);
  });
});
