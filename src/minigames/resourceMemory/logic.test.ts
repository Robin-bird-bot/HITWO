import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { resourceMemoryBot } from './bot';
import {
  faceUp,
  flip,
  newResourceMemory,
  result,
  swapping,
  tick,
  type ResourceMemoryState,
} from './logic';

const RM = BALANCE.minigames.resourceMemory;
const POOL = ['wood', 'fish', 'stone', 'moss', 'clay', 'fur', 'salt', 'oil'];

const play = (s: ResourceMemoryState) => tick(s, RM.tiers[1].previewSec + 0.01);
const pairOf = (s: ResourceMemoryState, pair: number) =>
  s.cards.map((c, pos) => (c.pair === pair ? pos : -1)).filter((p) => p >= 0);

describe('Resource Memory', () => {
  it('deals the tier’s pairs face up for the preview, then plays', () => {
    const s = newResourceMemory({ tier: 1, pool: POOL }, ['a'], 1);
    expect(s.cards).toHaveLength(RM.tiers[1].pairs * 2);
    expect(s.phase).toBe('preview');
    expect(flip(s, 0)).toBe(s);
    expect(play(s).phase).toBe('play');
  });

  it('a match gives the hiker that resource; golden pairs give 2', () => {
    let s = play(newResourceMemory({ tier: 1, pool: POOL }, ['a'], 2));
    const [p, q] = pairOf(s, 0);
    s = flip(flip(s, p!), q!);
    expect(s.wins.a?.resources).toEqual([s.cards[p!]!.resource]);
    let g = newResourceMemory({ tier: 3, pool: POOL, swaps: 0 }, ['a'], 3);
    g = tick(g, RM.tiers[3].previewSec + 0.01);
    const gold = g.cards.find((c) => c.golden)!;
    const [x, y] = pairOf(g, gold.pair);
    g = flip(flip(g, x!), y!);
    expect(g.wins.a?.resources).toHaveLength(2);
  });

  it('wrong guesses: 1 allowed at Tier I, 1 more a tier', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      expect(RM.tiers[tier].wrong).toBe(tier);
      expect(newResourceMemory({ tier, pool: POOL }, ['a'], tier).wrongLeft).toBe(tier);
    }
  });

  it('an allowed wrong guess turns back over; one too many ends the turn, and the next hiker gets a new deal', () => {
    let s = play(newResourceMemory({ tier: 1, pool: POOL }, ['a', 'b'], 4));
    const a = s.cards.findIndex((c) => c.pair === 0);
    const b = s.cards.findIndex((c) => c.pair === 1);
    s = flip(flip(s, a), b);
    expect(s.phase).toBe('miss');
    expect(s.wrongLeft).toBe(0);
    s = tick(s, RM.missSec + 0.01);
    expect(s.turns.at).toBe(0);
    expect(s.phase).toBe('play');
    s = flip(flip(s, a), b);
    s = tick(s, RM.missSec + 0.01);
    expect(s.turns.at).toBe(1);
    expect(s.phase).toBe('preview');
    expect(result({ ...s, over: true }).safe).toEqual(['a', 'b']);
  });

  it('Tier III+: after the preview the cards swap places, face down, one swap at a time', () => {
    expect(RM.tiers[1].swaps).toBe(0);
    expect(RM.tiers[2].swaps).toBe(0);
    let s = newResourceMemory({ tier: 3, pool: POOL }, ['a'], 6);
    expect(s.swaps).toHaveLength(RM.tiers[3].swaps);
    for (const [a, b] of s.swaps) expect(a).not.toBe(b);
    const before = s.cards;
    s = tick(s, RM.tiers[3].previewSec + 0.01);
    expect(s.phase).toBe('shuffle');
    // Face down while they swap, and nothing to flip.
    expect(s.cards.some((_, pos) => faceUp(s, pos))).toBe(false);
    expect(flip(s, 0)).toBe(s);
    expect(swapping(s)).toMatchObject({ a: s.swaps[0]![0], b: s.swaps[0]![1] });
    s = tick(s, RM.swapSec);
    expect(s.swapsDone).toBe(1);
    const [a, b] = s.swaps[0]!;
    expect(s.cards[a]).toBe(before[b]);
    expect(s.cards[b]).toBe(before[a]);
    for (let k = 0; k < 200 && s.phase === 'shuffle'; k++) s = tick(s, 0.05);
    expect(s.phase).toBe('play');
    expect(s.swapsDone).toBe(s.swaps.length);
    // The same cards, moved.
    expect([...s.cards].sort((x, y) => x.pair - y.pair)).toEqual(
      [...before].sort((x, y) => x.pair - y.pair),
    );
    // Testing can turn them off.
    const none = newResourceMemory({ tier: 3, pool: POOL, swaps: 0 }, ['a'], 6);
    expect(tick(none, RM.tiers[3].previewSec + 0.01).phase).toBe('play');
  });

  it('Tier IV+: in the dark', () => {
    expect(newResourceMemory({ tier: 3, pool: POOL }, ['a'], 1).dark).toBe(false);
    expect(newResourceMemory({ tier: 4, pool: POOL }, ['a'], 1).dark).toBe(true);
    expect(newResourceMemory({ tier: 5, pool: POOL }, ['a'], 1).dark).toBe(true);
    expect(newResourceMemory({ tier: 1, pool: POOL, dark: true }, ['a'], 1).dark).toBe(true);
  });

  it('matching everything ends the turn with every pair won', () => {
    let s = play(newResourceMemory({ tier: 1, pool: POOL }, ['a'], 5));
    for (let pair = 0; pair < s.pairs; pair++) {
      const [p, q] = pairOf(s, pair);
      s = flip(flip(s, p!), q!);
    }
    expect(s.over).toBe(true);
    expect(s.wins.a?.resources).toHaveLength(RM.tiers[1].pairs);
  });

  it('the bot follows the swaps', () => {
    let s = newResourceMemory({ tier: 3, pool: POOL }, ['a'], 8);
    const mem: Record<string, unknown> = {};
    const rng = seedRng(8);
    for (let t = 0; t < 30 && s.phase !== 'play'; t += 0.05) {
      resourceMemoryBot(s, mem, rng, t);
      s = tick(s, 0.05);
    }
    resourceMemoryBot(s, mem, rng, 99);
    const seen = mem.seen as Record<number, number>;
    const known = Object.entries(seen);
    const right = known.filter(([pos, pair]) => s.cards[Number(pos)]!.pair === pair);
    expect(known.length).toBeGreaterThan(s.cards.length / 4);
    expect(right.length).toBe(known.length);
  });

  it('the bot wins something at every tier', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      let s = newResourceMemory({ tier, pool: POOL }, ['a', 'b'], 10 + tier);
      const mem = {};
      const rng = seedRng(tier);
      for (let t = 0; t < 400 && !s.over; t += 0.05) {
        const pos = resourceMemoryBot(s, mem, rng, t);
        if (pos !== null) s = flip(s, pos);
        s = tick(s, 0.05);
      }
      expect(s.over).toBe(true);
      expect(
        (s.wins.a?.resources?.length ?? 0) + (s.wins.b?.resources?.length ?? 0),
      ).toBeGreaterThan(2);
    }
  });
});
