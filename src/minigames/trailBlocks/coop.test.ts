/**
 * Trail Blocks in pass and play (72-pass-and-play.md, section 7.3): the game
 * measured in chunks, so a player's part is their hikers' chunks; the last
 * swing of a part plays out, then the game stands still until the handoff,
 * and the next player's first hiker swings on. The work stays the party's.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { resumeRun } from '../coop';
import {
  activeHiker,
  chunksSpent,
  newTrailBlocks,
  press,
  result,
  tick,
  type TrailBlocksState,
} from './logic';

const B = BALANCE.minigames.trailBlocks;
// Ann and Bea are player 1's, Cal is player 2's.
const ORDER = ['ann', 'bea', 'cal'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;

const game = () => newTrailBlocks({ version: 'chop', tier: 1, coop: OWNERS }, ORDER, 1);
const at = (s: TrailBlocksState, pos: number): TrailBlocksState => ({
  ...s,
  marker: { ...s.marker, pos },
});
/** Waits out the swing and the freeze. */
const settle = (s: TrailBlocksState) => tick(s, Math.max(B.swingSec, B.freezeSec) + 0.01, false);
const miss = (s: TrailBlocksState) => settle(press(at(s, 0.5)));
const resume = (s: TrailBlocksState): TrailBlocksState => ({ ...s, coop: resumeRun(s.coop!) });

describe('Trail Blocks in pass and play', () => {
  it('splits the chunks by player: 2 + 1 hikers is 2 chunks and 1', () => {
    const s = game();
    expect(s.coop?.parts).toEqual([
      { side: 0, from: 0, to: 2 },
      { side: 1, from: 2, to: 3 },
    ]);
    expect(chunksSpent(s)).toBe(0);
  });

  it('spends only the part’s player’s chunks, in line order', () => {
    let s = game();
    while (activeHiker(s) === 'ann') s = miss(s);
    expect(activeHiker(s)).toBe('bea');
    expect(s.coop?.at).toBe(0);
    expect(s.coop?.wait).toBe(false);
    expect(s.chunks[2]).toBe(B.chunk);
  });

  it('the last swing of a part plays out, then it stands still until the handoff', () => {
    let s = game();
    while (activeHiker(s) !== 'cal') s = press(at(settle(s), 0.5));
    // The swing that emptied Bea's chunk plays out first: the part has changed, no handoff yet.
    expect(s.phase).toBe('swing');
    expect(s.coop?.at).toBe(1);
    expect(s.coop?.wait).toBe(false);
    s = settle(s);
    expect(s.coop?.wait).toBe(true);
    expect(chunksSpent(s)).toBe(2);
    // Nothing moves, and a press does nothing while it waits.
    expect(tick(s, 1, false)).toBe(s);
    expect(press(at(s, 0.001))).toEqual(at(s, 0.001));
    // CONTINUE: Cal swings on from the same moment, with the work kept.
    s = resume(s);
    const work = s.work;
    s = settle(press(at(s, 0.001)));
    expect(s.lastSwing?.quality).toBe('perfect');
    expect(s.work).toBe(work + B.perfect);
    expect(s.chunks[2]).toBeLessThan(B.chunk);
    expect(s.ranOut).toEqual(['ann', 'bea']);
  });

  it('everyone out: nobody gets past, and only the hikers who ran out pay', () => {
    let s = game();
    for (let k = 0; k < 100 && s.phase !== 'out'; k++) {
      s = miss(s);
      if (s.coop?.wait) s = resume(s);
    }
    expect(s.phase).toBe('out');
    expect(s.ranOut).toEqual(ORDER);
    expect(result(s).safe).toEqual([]);
  });

  it('cleared in the first part: no handoff, and the whole party moves on', () => {
    let s = game();
    s = { ...s, work: s.total - 1 };
    s = settle(press(at(s, 0.001)));
    expect(s.phase).toBe('cleared');
    expect(s.coop?.wait).toBe(false);
    expect(result(s).safe).toEqual(ORDER);
  });

  it('lines up each player’s chunks together, the first hiker’s player first', () => {
    const s = newTrailBlocks({ version: 'chop', tier: 1, coop: OWNERS }, ['ann', 'cal', 'bea'], 1);
    expect(s.order).toEqual(['ann', 'bea', 'cal']);
  });

  it('one player’s hikers only: no split, as today', () => {
    let s = newTrailBlocks(
      { version: 'chop', tier: 1, coop: { ann: 0, bea: 0 } },
      ['ann', 'bea'],
      1,
    );
    expect(s.coop?.parts).toEqual([{ side: 0, from: 0, to: 2 }]);
    while (activeHiker(s) === 'ann') s = miss(s);
    expect(s.coop?.wait).toBe(false);
  });
});
