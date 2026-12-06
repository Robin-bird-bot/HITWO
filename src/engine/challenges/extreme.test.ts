/**
 * Extreme challenge spaces (49-tutorial-gallery-and-rewards.md, sections 7
 * and 11): rarer than challenge spaces, none in the first biome's first
 * section, a challenge 2 or more tiers higher (capped at V), and one more
 * reward crate.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS } from '../../content/challenges';
import { challengeSpaceReason } from '../items/scout';
import { createGame } from '../newGame';
import { seedRng } from '../rng';
import { fixtureGame, fixtureHiker, hiker, place, run } from '../test/fixtures';
import { generateSection } from '../trail/generate';
import type { GameState, Section } from '../types';
import { extremeRoll, extremeTier, pickForTile, spaceTier, tileTier } from './pick';
import { placedTier } from './pool';
import { revealTile } from './reveal';

const X = BALANCE.extreme;
const W = BALANCE.trail.specialWeights;
const extremes = (s: Section) => Object.values(s.tiles).filter((t) => t.special === 'extreme');

/** The fixture trail, L made an extreme space. */
function onExtreme(seed = 3): GameState {
  const s = fixtureGame({ seed, challenges: true });
  return run(s, { type: 'debug', op: { kind: 'setSpecial', tileId: 'L', special: 'extreme' } });
}

describe('where extreme spaces go', () => {
  it('rarer than challenge spaces', () => {
    expect(W.extreme).toBeGreaterThan(0);
    expect(W.extreme).toBeLessThan(W.challenge);
  });

  it('later sections have them', () => {
    let found = 0;
    for (let seed = 1; seed <= 80; seed++) {
      found += extremes(generateSection(seedRng(seed), { biome: 'meadow', tier: 2 })).length;
    }
    expect(found).toBeGreaterThan(0);
  });

  it('none in the first biome’s first section', () => {
    const hikers = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));
    for (let seed = 1; seed <= 80; seed++) {
      const first = generateSection(seedRng(seed), { biome: 'meadow', tier: 1, first: true });
      expect(extremes(first)).toEqual([]);
      const game = createGame({ seed, hikers, startingResources: false });
      expect(extremes(game.section)).toEqual([]);
    }
  });
});

describe('the tier', () => {
  it('2 more, then a [25%] chance of 1 more, then a [10%] chance of 1 more', () => {
    const s = fixtureGame({ seed: 11 });
    const rolls = Array.from({ length: 4000 }, (_, i) => extremeRoll(s, { id: `t${i}` }));
    const share = (n: number) => rolls.filter((r) => r >= n).length / rolls.length;
    expect(Math.min(...rolls)).toBe(X.minTiers);
    expect(Math.max(...rolls)).toBe(X.minTiers + X.moreChances.length);
    expect(share(3)).toBeGreaterThan(0.2);
    expect(share(3)).toBeLessThan(0.3);
    expect(share(4)).toBeGreaterThan(0.01);
    expect(share(4)).toBeLessThan(0.05);
  });

  it('at least 2 above the biome’s, never above V, fixed for the tile', () => {
    let capped = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = onExtreme(seed);
      s.sectionIndex = seed % 4;
      for (const id of ['L', 'M', 'R']) {
        const tile = { ...s.section.tiles[id]!, special: 'extreme' as const };
        tile.tierBonus = seed % 3;
        const base = tileTier(s, tile);
        const { tier, added } = extremeTier(s, tile);
        expect(tier).toBeGreaterThanOrEqual(Math.min(X.cap, base + X.minTiers));
        expect(tier).toBeLessThanOrEqual(5);
        expect(tier - added).toBe(Math.min(X.cap, base));
        expect(extremeTier(s, tile)).toEqual({ tier, added });
        expect(spaceTier(s, tile)).toBe(tier);
        if (tier === 5 && base + extremeRoll(s, tile) > 5) capped += 1;
      }
    }
    expect(capped).toBeGreaterThan(0);
  });

  it('placed and picked at that tier, Tier III’s list scaled above III', () => {
    const s = onExtreme();
    const tile = s.section.tiles.L!;
    const { tier } = extremeTier(s, tile);
    expect(placedTier(s, tile)).toBe(tier);
    place(s, 'ash', 'L');
    const picked = pickForTile(s, s.rng, tile, [hiker(s, 'ash')]);
    expect(picked?.shownTier).toBe(tier);
    expect(picked?.tier).toBe(Math.min(3, tier));
    expect(CARDS[picked!.cardId]?.kind).toBe('challenge');
  });
});

describe('landing on one', () => {
  it('opens its challenge as an extreme space, with the tiers it added', () => {
    const s = onExtreme();
    place(s, 'ash', 'L');
    revealTile(s, 'L', ['ash']);
    const tile = s.section.tiles.L!;
    const { tier, added } = extremeTier(s, tile);
    expect(s.challenge).toMatchObject({ tileId: 'L', special: 'extreme', extraTiers: added });
    expect(s.challenge?.shownTier ?? s.challenge?.tier).toBe(tier);
  });

  it('the debug panel can open one on any tile', () => {
    const s = fixtureGame({ seed: 5, challenges: true });
    place(s, 'ash', 'M');
    const after = run(s, {
      type: 'debug',
      op: { kind: 'openSpace', tileId: 'M', space: 'extreme' },
    });
    expect(after.challenge).toMatchObject({ tileId: 'M', special: 'extreme' });
    expect(after.challenge?.extraTiers).toBeGreaterThanOrEqual(0);
  });

  it('setSpecial makes a plain tile one, and back', () => {
    const s = onExtreme();
    expect(s.section.tiles.L!.special).toBe('extreme');
    const back = run(s, { type: 'debug', op: { kind: 'setSpecial', tileId: 'L', special: null } });
    expect(back.section.tiles.L!.special).toBeNull();
  });

  it('Fib Social can’t turn one into a challenge space', () => {
    const s = onExtreme();
    expect(challengeSpaceReason(s.section.tiles.L!)).toBe('That space can’t change.');
  });
});
