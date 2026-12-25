/** Memory Puzzle with one pick per player per try (docs/design/88-minigames-online.md, section 6). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { nextFloat, pick } from '../../engine/rng';
import { playShared, sharedTable, type SharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import {
  canPick,
  MEMORY_RULES as RULES,
  newMemory,
  pickerOf,
  result,
  type MemoryAct,
  type MemoryState,
} from './logic';

const M = BALANCE.minigames.memory;
const TWO = { ana: 0, abe: 0, bo: 1 };
const THREE = { ana: 0, bo: 1, cy: 2 };
const game = (seats: Record<string, number>, tier: 1 | 2 | 3 = 1, seed = 6) =>
  newMemory({ tier, seats }, Object.keys(seats), seed);
const steps = (sec: number) => Math.ceil(sec / RULES.sec);
/** On to the first pick (the preview and the swaps are over). */
const toPlay = (t: SharedTable<MemoryState, MemoryAct>) => {
  const ready = (s: MemoryState) => s.phase === 'play' && !s.round!.sliding;
  for (let k = 0; k < 4000 && !t.sims.every((s) => ready(s.now())); k++) t.run(1);
};
const shut = (s: MemoryState) =>
  s.cards.flatMap((id, pos) => (id !== null && !s.matched[id] && !s.up.includes(id) ? [pos] : []));
/** A card that matches the one that's up, or doesn't. */
const other = (s: MemoryState, match: boolean) =>
  shut(s).find((pos) => (s.cardSet[s.cards[pos]!] === s.cardSet[s.up[0]!]) === match)!;

describe('Memory Puzzle together', () => {
  it('two players take turns picking, through matches and misses', () => {
    const t = sharedTable(game(TWO), RULES, [0, 3]);
    toPlay(t);
    const s = () => t.sims[0]!.now();
    const by: number[] = [];
    for (const match of [true, false, true]) {
      by.push(pickerOf(s())!);
      t.act(pickerOf(s())!, { k: 'flip', pos: shut(s())[0]! });
      t.run(8);
      by.push(pickerOf(s())!);
      t.act(pickerOf(s())!, { k: 'flip', pos: other(s(), match) });
      t.run(8);
      toPlay(t);
    }
    expect(by).toEqual([0, 1, 0, 1, 0, 1]);
    expect(s().matched.filter(Boolean)).toHaveLength(4);
    expect(t.sims[1]!.now()).toEqual(s());
  });

  it('with three, the two picks go round: A B, C A, B C', () => {
    const t = sharedTable(game(THREE), RULES, [0]);
    toPlay(t);
    let s = t.sims[0]!.now();
    const by: number[] = [];
    for (let k = 0; k < 6; k++) {
      by.push(pickerOf(s)!);
      const pos = s.up.length ? other(s, true) : shut(s)[0]!;
      s = RULES.act(s, { k: 'flip', pos }, by.at(-1)!);
    }
    expect(by).toEqual([0, 1, 2, 0, 1, 2]);
    expect(s.matched.filter(Boolean)).toHaveLength(6);
  });

  it('a pick by someone whose pick it isn’t is refused', () => {
    const t = sharedTable(game(THREE), RULES, [0, 2, 2]);
    toPlay(t);
    const s = t.sims[0]!.now();
    for (const seat of [1, 2, 3]) {
      expect(canPick(s, seat)).toBe(false);
      expect(RULES.act(s, { k: 'flip', pos: shut(s)[0]! }, seat)).toBe(s);
    }
    // Nor while the cards show, or swap.
    expect(canPick(game(THREE), 0)).toBe(false);
    // The same card twice isn't a pick.
    const up = RULES.act(s, { k: 'flip', pos: shut(s)[0]! }, 0);
    expect(RULES.act(up, { k: 'flip', pos: shut(s)[0]! }, 1)).toBe(up);
    expect(up.round!.picks).toBe(1);
  });

  it('a player who’s gone is passed over', () => {
    const t = sharedTable(game(THREE), RULES, [0]);
    toPlay(t);
    const s = RULES.act(t.sims[0]!.now(), { k: 'flip', pos: shut(t.sims[0]!.now())[0]! }, 0);
    expect(pickerOf(RULES.act(s, { k: 'pass' }, 1))).toBe(2);
    expect(RULES.act(s, { k: 'pass' }, 2)).toBe(s);
  });

  it('the preview, the swaps and a miss go by the one clock', () => {
    const t = sharedTable(game(TWO, 2), RULES, [0, 4]);
    const start = t.sims[0]!.now();
    t.run(steps(start.previewSec) - 2);
    for (const s of t.sims) expect(s.now().phase).toBe('preview');
    t.run(4);
    for (const s of t.sims) expect(s.now().phase).toBe('swaps');
    toPlay(t);
    const s = () => t.sims[0]!.now();
    expect(s().cards).not.toEqual(start.cards);
    t.act(0, { k: 'flip', pos: shut(s())[0]! });
    t.run(6);
    t.act(1, { k: 'flip', pos: other(s(), false) });
    t.run(6);
    for (const sim of t.sims) expect(sim.now().phase).toBe('miss');
    t.run(steps(M.missShowSec));
    for (const sim of t.sims) expect(sim.now().up).toEqual([]);
    expect(t.sims[1]!.now()).toEqual(s());
  });

  it('a player’s hikers count together, and it ends the same on three devices', () => {
    for (const tier of [1, 3] as const) {
      const start = newMemory(
        { tier, seats: { ...THREE, abe: 0 } },
        ['ana', 'abe', 'bo', 'cy'],
        tier,
      );
      expect(new Set(start.sets.map((x) => x.hiker))).toEqual(new Set(['ana', 'bo', 'cy']));
      const ends = playShared(
        start,
        RULES,
        (s, seat, mem, rng, time): MemoryAct | null => {
          if (!canPick(s, seat) || time < ((mem.next as number | undefined) ?? 0)) return null;
          mem.next = time + 0.4;
          const pos = s.up.length ? other(s, nextFloat(rng) < 0.7) : pick(rng, shut(s));
          return pos === undefined ? null : { k: 'flip', pos };
        },
        { sec: 240, seed: tier },
      );
      expect(ends[0]!.phase).toBe('over');
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      const passed = result(ends[0]!).safe;
      expect(passed.includes('ana')).toBe(passed.includes('abe'));
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });
});
