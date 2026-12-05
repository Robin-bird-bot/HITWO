import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { resourceMemoryBot } from './bot';
import { flip, newResourceMemory, result, tick, type ResourceMemoryState } from './logic';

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
    let g = newResourceMemory({ tier: 3, pool: POOL }, ['a'], 3);
    g = tick(g, RM.tiers[3].previewSec + 0.01);
    const gold = g.cards.find((c) => c.golden)!;
    const [x, y] = pairOf(g, gold.pair);
    g = flip(flip(g, x!), y!);
    expect(g.wins.a?.resources).toHaveLength(2);
  });

  it('a miss costs a life; no lives ends the turn and the next hiker gets a new deal', () => {
    let s = play(newResourceMemory({ tier: 1, pool: POOL, lives: 1 }, ['a', 'b'], 4));
    const a = s.cards.findIndex((c) => c.pair === 0);
    const b = s.cards.findIndex((c) => c.pair === 1);
    s = flip(flip(s, a), b);
    expect(s.phase).toBe('miss');
    expect(s.livesLeft).toBe(0);
    s = tick(s, RM.missSec + 0.01);
    expect(s.turns.at).toBe(1);
    expect(s.phase).toBe('preview');
    expect(result({ ...s, over: true }).safe).toEqual(['a', 'b']);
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
