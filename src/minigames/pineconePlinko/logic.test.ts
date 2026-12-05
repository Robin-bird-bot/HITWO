import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { TIERS } from '../types';
import { plinkoBot } from './bot';
import {
  aimAt,
  CHUTE,
  drop,
  fallSec,
  isMiddle,
  newPlinko,
  result,
  rollBoard,
  tick,
  type PlinkoState,
} from './logic';

const PP = BALANCE.minigames.pineconePlinko;
const POOL = ['wood', 'stone'];
const land = (s: PlinkoState) => tick(s, fallSec() + 0.01);
/** Past the hand-off to the next hiker. */
const handOff = (s: PlinkoState) => tick(s, BALANCE.minigames.quick.handoffSec + 0.01);

describe('Pinecone Plinko', () => {
  it('Dec 5: one drop per hiker, at every tier', () => {
    for (const tier of TIERS) {
      expect(PP.drops[tier]).toBe(1);
      let s = newPlinko({ tier, pool: POOL }, ['a', 'b'], 1);
      s = land(drop(s));
      expect(s.turns.at).toBe(1);
      s = land(drop(handOff(s)));
      expect(s.over).toBe(true);
    }
  });

  it('aims only inside the chute', () => {
    const s = newPlinko({ tier: 1, pool: POOL }, ['a'], 2);
    expect(aimAt(s, -5).aim).toBe(CHUTE.min);
    expect(aimAt(s, 99).aim).toBe(CHUTE.max);
  });

  it('the middle slots are common and the edges rare', () => {
    let middle = 0;
    let edge = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const s = drop(aimAt(newPlinko({ tier: 1, pool: POOL }, ['a'], seed), 2 + (seed % 5)));
      if (isMiddle(s.falling!.slot)) middle++;
      if (s.falling!.slot === 0 || s.falling!.slot === PP.slots - 1) edge++;
    }
    expect(middle).toBeGreaterThan(edge * 3);
    expect(edge).toBeGreaterThan(0);
  });

  it.each(TIERS)(
    'Tier %i: the board holds its prizes, placed at random, the big ones never in the middle 3',
    (tier) => {
      const places = new Set<string>();
      for (let seed = 1; seed <= 200; seed++) {
        const board = rollBoard(seedRng(seed), tier, POOL);
        expect(board).toHaveLength(PP.slots);
        const big = board.flatMap((p, k) => (p.size === 'big' ? [k] : []));
        expect(big).toHaveLength(PP.bigSlots);
        expect(board.filter((p) => p.size === 'medium')).toHaveLength(PP.mediumSlots);
        for (const k of big) expect(isMiddle(k)).toBe(false);
        places.add(big.join(','));
        // A resource prize is one kind, so its slot can show it.
        for (const { prize } of board)
          if (prize.kind === 'resources') expect(new Set(prize.ids).size).toBe(1);
        // Items only on the big slots.
        for (const { size, prize } of board) if (prize.kind === 'item') expect(size).toBe('big');
      }
      // They move from board to board.
      expect(places.size).toBeGreaterThan(5);
    },
  );

  it('each hiker gets a new board, and wins the prize the slot shows', () => {
    let s = newPlinko({ tier: 3, pool: POOL }, ['a', 'b'], 3);
    const first = s.board;
    s = drop(s);
    const shown = s.board[s.falling!.slot]!.prize;
    expect(s.falling!.prize).toEqual(shown);
    s = land(s);
    expect(s.board).not.toEqual(first);
    s = land(drop(handOff(s)));
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(['a', 'b']);
  });

  it('the bot drops for every hiker', () => {
    let s = newPlinko({ tier: 4, pool: POOL }, ['a', 'b', 'c'], 5);
    const mem = {};
    const rng = seedRng(4);
    for (let t = 0; t < 60 && !s.over; t += 0.05) {
      const a = plinkoBot(s, mem, rng, t);
      if (a === 'drop') s = drop(s);
      else if (a) s = aimAt(s, a.aim);
      s = tick(s, 0.05);
    }
    expect(s.over).toBe(true);
  });
});
