import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { shellGameBot } from './bot';
import {
  doubleIt,
  newShellGame,
  pickSlot,
  result,
  slotsAt,
  takeIt,
  tick,
  type ShellGameState,
} from './logic';

const RS = BALANCE.minigames.roccoShellGame;
const POOL = ['wood', 'fish'];
const toPick = (s: ShellGameState) => {
  let out = tick(s, RS.showSec + 0.01);
  out = tick(out, 30);
  return out;
};
const revealed = (s: ShellGameState) => tick(s, RS.revealSec + 0.01);

describe('Rocco’s Shell Game', () => {
  it('shows the prize, shuffles, then waits for a pick', () => {
    const s = newShellGame({ tier: 1, pool: POOL }, ['a'], 1);
    expect(s.stage).toBe('show');
    expect(s.swaps).toHaveLength(RS.tiers[1].swaps);
    expect(toPick(s).stage).toBe('pick');
  });

  it('the swaps move the bins; the prize bin is where the swaps put it', () => {
    const s = newShellGame({ tier: 3, pool: POOL }, ['a'], 2);
    const slots = slotsAt(s);
    expect([...slots].sort()).toEqual(Array.from({ length: s.bins }, (_, k) => k));
  });

  it('a right pick puts the prize in the pot; take it keeps it', () => {
    let s = toPick(newShellGame({ tier: 1, pool: POOL }, ['a'], 3));
    s = revealed(pickSlot(s, slotsAt(s)[s.prizeBin]!));
    expect(s.stage).toBe('choose');
    expect(s.pot).toEqual(s.prize);
    s = takeIt(s);
    expect(s.over).toBe(true);
    expect(result(s).wins?.a).not.toEqual({});
  });

  it('double or nothing doubles the prize; a wrong pick loses the pot', () => {
    let s = toPick(newShellGame({ tier: 1, pool: POOL }, ['a'], 4));
    s = revealed(pickSlot(s, slotsAt(s)[s.prizeBin]!));
    const pot = s.pot!;
    s = doubleIt(s);
    expect(s.doubles).toBe(1);
    expect(s.swaps.length).toBe(RS.tiers[1].swaps + RS.double.swaps);
    if (pot.kind === 'resources' && s.prize.kind === 'resources')
      expect(s.prize.ids).toHaveLength(pot.ids.length * 2);
    s = toPick(s);
    const wrong = (slotsAt(s)[s.prizeBin]! + 1) % s.bins;
    s = revealed(pickSlot(s, wrong));
    expect(s.over).toBe(true);
    expect(result(s).wins?.a).toEqual({});
  });

  it('the bot finishes every hiker’s turn', () => {
    let s = newShellGame({ tier: 5, pool: POOL }, ['a', 'b', 'c'], 5);
    const mem = {};
    const rng = seedRng(1);
    for (let t = 0; t < 300 && !s.over; t += 0.05) {
      const a = shellGameBot(s, mem, rng, t);
      if (a === 'take') s = takeIt(s);
      else if (a === 'double') s = doubleIt(s);
      else if (a) s = pickSlot(s, a.pick);
      s = tick(s, 0.05);
    }
    expect(s.over).toBe(true);
  });
});
