/**
 * Every device has the same hike (87-online-co-op.md, section 5.2): the same
 * actions in the same order make the same state, and a fingerprint shows it.
 */
import { describe, expect, it } from 'vitest';
import { samples } from '../../test/slow';
import type { PlayerIndex } from '../coop';
import { isHikeOver } from '../health';
import { deserialize, serialize } from '../save';
import type { GameState } from '../types';
import { fingerprint } from './fingerprint';
import { done, game, plan, play, script } from './testing';

describe('87 section 5.2: the same hike on every device', () => {
  /** Two, three and four players, with everything a hike can bring. */
  const OWNERS: PlayerIndex[][] = [
    [0, 0, 1, 1],
    [0, 0, 1, 2],
    [0, 1, 2, 3],
  ];
  const STEPS = 120;

  // 40 of them with SLOW_TESTS; 5 by default.
  it.each(
    samples(
      Array.from({ length: 40 }, (_, i) => i + 1),
      5,
    ),
  )(
    'made-up hike %i: never gets stuck, and is the same on a copy that came over the network',
    (seed) => {
      const start = game(OWNERS[seed % OWNERS.length]!, {
        seed,
        weather: true,
        nightEvents: true,
        challenges: true,
      });
      const actions = script(start, STEPS, seed * 31);
      const here = play(start, ...actions);
      // It ran out of things to do only if the hike is over.
      if (actions.length < STEPS) expect(isHikeOver(here)).toBe(true);
      // Between actions, windows are with their players, and it's nobody's view.
      const { scavenge, crafting, crates, geoCache, traitPick } = here;
      expect([scavenge, crafting, crates, geoCache, traitPick, here.coop!.as]).toEqual(
        Array(6).fill(undefined),
      );
      const sent = deserialize(serialize(start));
      if (!sent.ok) throw new Error('it should read back');
      const there = play(sent.state, ...actions);
      expect(there).toEqual(here);
      expect(fingerprint(there)).toBe(fingerprint(here));
    },
  );

  it('is different for a different hike, and the same whatever order it was written in', () => {
    const s = game();
    const other = play(s, [0, plan('ash', 'L')], done(0));
    expect(fingerprint(other)).not.toBe(fingerprint(s));
    const shuffled = Object.fromEntries(Object.entries(s).reverse()) as unknown as GameState;
    expect(fingerprint(shuffled)).toBe(fingerprint(s));
    const hurt = structuredClone(s);
    hurt.hikers[3]!.stats.energy -= 1;
    expect(fingerprint(hurt)).not.toBe(fingerprint(s));
  });

  it('the engine has no clock and no dice of its own', () => {
    const files = import.meta.glob<string>('/src/engine/**/*.ts', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    expect(Object.keys(files).length).toBeGreaterThan(100);
    const found = Object.entries(files)
      .filter(([f]) => !f.endsWith('.test.ts') && !f.endsWith('/rng.ts'))
      .filter(([, text]) => /\b(Date\.now|performance\.now|Math\.random|new Date)\s*\(/.test(text))
      .map(([f]) => f);
    expect(found).toEqual([]);
  });
});
