/** Trail Blocks with a board each (docs/design/88-minigames-online.md, section 2). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { mergeResults } from '../mergeResults';
import { packGame, partsOf, unpackGame, type Parts } from '../shared';
import { trailBlocksBot } from './bot';
import {
  copyBoxes,
  newTrailBlocks,
  powerAt,
  result,
  TRAIL_BLOCKS_RULES,
  VERSIONS,
  type TrailBlocksState,
  type Version,
} from './logic';

const B = BALANCE.minigames.trailBlocks;
const both = partsOf(TRAIL_BLOCKS_RULES);
const start = (version: Version): Parts<TrailBlocksState> => {
  const of = (ids: string[]) => newTrailBlocks({ version, tier: 2, others: 2 }, ids, 21);
  return { parts: { 0: of(['ana', 'bo']), 1: of(['cy']), 2: of(['di']) } };
};

describe('Trail Blocks together', () => {
  it('gives everyone the same pieces, and work for their own hikers', () => {
    const { parts } = start('river');
    expect(parts[1]!.spots).toEqual(parts[0]!.spots);
    expect(parts[2]!.zone).toBe(parts[0]!.zone);
    expect(parts[0]!.total).toBe(B.work[2].base + 2 * B.work[2].perHiker);
    expect(parts[1]!.total).toBe(B.work[2].base + B.work[2].perHiker);
  });

  it('a swing is only ever on the player’s own board', () => {
    const t = sharedTable(start('chop'), both, [0, 5, 9]);
    t.run(10);
    t.act(1, { swing: true });
    t.run(30);
    for (const s of t.sims) {
      expect(s.now().parts[1]!.swings).toBe(1);
      expect(s.now().parts[0]!.swings).toBe(0);
      expect(s.now().parts[2]!.swings).toBe(0);
    }
  });

  it('the Rockslide’s power fills while the button’s down, and lets go into a swing', () => {
    const t = sharedTable(start('rockslide'), both, [0, 5, 9]);
    t.act(2, { hold: true });
    t.run(40);
    for (const s of t.sims) expect(powerAt(s.now().parts[2]!)).toBeGreaterThan(0);
    expect(powerAt(t.sims[0]!.now().parts[0]!)).toBe(0);
    t.act(2, { hold: false });
    t.run(30);
    for (const s of t.sims) expect(s.now().parts[2]!.swings).toBe(1);
  });

  it('keeps the rings clear of the others’ boards', () => {
    const A = B.animals;
    const reach = A.ring.r + A.thickness[2] / 2 + A.weakReach;
    for (const others of [1, 2, 3]) {
      const boxes = copyBoxes(others);
      expect(boxes).toHaveLength(others);
      for (let seed = 0; seed < 40; seed++) {
        const { x, y } = newTrailBlocks(
          { version: 'animals', tier: 2, others },
          ['ana'],
          seed,
        ).ring;
        for (const b of boxes)
          expect(x + reach <= b.x || x - reach >= b.x + b.w || y - reach >= b.y + b.h).toBe(true);
      }
    }
    expect(copyBoxes(0)).toEqual([]);
  });

  it.each(VERSIONS.map((v) => v.id))('%s: bots play it to the end, the same everywhere', (v) => {
    const ends = playShared(
      start(v),
      both,
      (s, seat, mem, rng, time) => trailBlocksBot(s.parts[seat]!, mem, rng, time),
      { sec: 200 },
    );
    expect(both.over(ends[0]!)).toBe(true);
    for (const e of ends) expect(e).toEqual(ends[0]);
    expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    // Whoever cleared theirs moves on, and the bot clears its share.
    const all = mergeResults(Object.values(ends[0]!.parts).map(result));
    const cleared = Object.values(ends[0]!.parts).filter((p) => p.phase === 'cleared');
    expect(all.passing!.moveOn.sort()).toEqual(cleared.flatMap((p) => p.order).sort());
    expect(all.order).toHaveLength(4);
    expect(cleared.length).toBeGreaterThan(0);
  });
});
