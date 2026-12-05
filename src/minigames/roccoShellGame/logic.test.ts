/**
 * Rocco's Shell Game (48-hikers-games-and-gallery.md, section 6.10):
 * Raccoon Shuffle's game, giving. Its tiers and shuffle; prize cards on the
 * ladder (one big, one medium, the rest small); a prize bin wins its card,
 * an empty one nothing; the take-away hauls off prize bins (never the
 * last); everyone passes, with no double or nothing.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { addPrize } from '../prizes/prizes';
import { playing } from '../quick/turns';
import { binAt, fillPrizes, pickBin, takenAt, takeCount, tick } from '../raccoonShuffle/logic';
import { TIERS } from '../types';
import { shellGameBot } from './bot';
import { cardPrize, newShellGame, result, type ShellGameState } from './logic';

const RS = BALANCE.minigames.raccoonShuffle;
const PZ = BALANCE.minigames.prizes;
const R = BALANCE.minigames.roccoShellGame.prizes;
const POOL = ['wood', 'fish', 'stone'];
const DT = 1 / 120;

const runUntil = (s0: ShellGameState, until: (s: ShellGameState) => boolean, sec = 60) => {
  let s = s0;
  for (let t = 0; t < sec && !s.over && !until(s); t += DT) s = tick(s, DT);
  return s;
};
const toPick = (s: ShellGameState) => runUntil(s, (x) => x.phase === 'pick');
const slotWith = (s: ShellGameState, prize: boolean) =>
  s.slots.findIndex((id, k) => !!s.bins[id]!.card === prize && !takenAt(s, k));

describe('Rocco’s Shell Game (Raccoon Shuffle, giving)', () => {
  it.each(TIERS)(
    'Tier %i: Raccoon Shuffle’s bins, empties and swaps; one big prize, one medium, the rest small',
    (tier) => {
      const t = RS.tiers[tier];
      const s = newShellGame({ tier, pool: POOL, night: 'off' }, ['a'], 10 + tier);
      expect(s.giving).toBe(true);
      expect(s.bins).toHaveLength(t.bins);
      expect(s.bins.filter((b) => !b.card)).toHaveLength(t.empty);
      expect(s.swapsTotal).toBe(t.swaps);
      const sizes = s.bins.flatMap((b) => (b.card ? [b.card.size] : []));
      expect(sizes.filter((x) => x === 'big')).toHaveLength(R.big);
      expect(sizes.filter((x) => x === 'medium')).toHaveLength(R.medium);
      expect(sizes.filter((x) => x === 'small')).toHaveLength(t.bins - t.empty - R.big - R.medium);
    },
  );

  it('prize cards are on the ladder: resources from the place, or a stat from Tier II', () => {
    let stats = 0;
    for (let seed = 1; seed <= 200; seed++) {
      for (const tier of TIERS) {
        for (const b of fillPrizes(seedRng(seed), tier, POOL, RS.tiers[tier].empty)) {
          const c = b.card;
          if (!c) continue;
          if (c.kind === 'resource') {
            expect(POOL).toContain(c.id);
            expect(c.count).toBe(PZ.resources[c.size!][tier]);
          } else {
            stats += 1;
            expect(tier).toBeGreaterThan(1);
            if (c.size === 'small')
              expect(c).toMatchObject({ stat: 'morale', amount: PZ.morale[tier] });
            else {
              expect(['energy', 'appetite']).toContain(c.stat);
              expect(c.amount).toBe(PZ.stat[c.size as 'medium' | 'big'][tier]);
            }
          }
        }
      }
    }
    expect(stats).toBeGreaterThan(0);
  });

  it('a Plush hiker never gets an Appetite card', () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const b of fillPrizes(seedRng(seed), 5, POOL, 3, true))
        expect(b.card?.kind === 'stat' && b.card.stat === 'appetite').toBe(false);
    }
  });

  it('a prize bin wins its card; an empty one wins nothing; everyone passes', () => {
    let s = toPick(newShellGame({ tier: 1, pool: POOL, night: 'off' }, ['a', 'b'], 3));
    const won = binAt(s, slotWith(s, true)).card!;
    s = pickBin(s, slotWith(s, true));
    s = runUntil(s, (x) => playing(x.turns) && x.phase === 'show' && x.time > 0);
    s = toPick(runUntil(s, (x) => playing(x.turns)));
    s = pickBin(s, slotWith(s, false));
    s = runUntil(s, () => false);
    expect(s.over).toBe(true);
    const r = result(s);
    expect(r.safe).toEqual(['a', 'b']);
    expect(r.hit).toEqual([]);
    expect(r.wins?.a).toEqual(addPrize({}, cardPrize(won)));
    expect(Object.keys(r.wins?.a ?? {})).not.toEqual([]);
    expect(r.wins?.b).toEqual({});
  });

  it('no double or nothing: one pick and the next hiker’s up', () => {
    let s = toPick(newShellGame({ tier: 2, pool: POOL, night: 'off' }, ['a', 'b'], 4));
    s = pickBin(s, slotWith(s, true));
    s = runUntil(s, (x) => x.turns.at === 1);
    expect(s.record.a).toBeDefined();
    expect(s.turns.at).toBe(1);
  });

  it.each([3, 4, 5] as const)(
    'Tier %i: Rocco hauls off prize bins at the end, never the last one',
    (tier) => {
      for (let seed = 1; seed <= 20; seed++) {
        let s = newShellGame({ tier, pool: POOL, night: 'off' }, ['a'], seed);
        expect(takeCount(s)).toBe(RS.tiers[tier].takeAway);
        s = toPick(s);
        expect(s.hauls).toHaveLength(RS.tiers[tier].takeAway);
        for (const h of s.hauls) expect(s.bins[h.bin]!.card).not.toBeNull();
        const left = s.slots.filter((id, k) => s.bins[id]!.card && !takenAt(s, k));
        expect(left.length).toBeGreaterThan(0);
      }
    },
  );

  it.each(TIERS)('Tier %i: the bot plays every hiker to the end', (tier) => {
    let s = newShellGame({ tier, pool: POOL, night: 'off' }, ['a', 'b', 'c'], 20 + tier);
    const mem = {};
    const rng = seedRng(5);
    for (let t = 0; t < 200 && !s.over; t += DT) {
      const slot = shellGameBot(s, mem, rng, t);
      if (slot !== null) s = pickBin(s, slot);
      s = tick(s, DT);
    }
    expect(s.over).toBe(true);
    // It follows the big prize, so at Tier I (nothing taken) everyone wins something.
    if (tier === 1)
      for (const id of ['a', 'b', 'c'])
        expect(Object.keys(result(s).wins?.[id] ?? {})).not.toEqual([]);
  });
});
