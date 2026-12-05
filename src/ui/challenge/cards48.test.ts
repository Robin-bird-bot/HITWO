/**
 * The ten new games on cards (48-hikers-games-and-gallery.md, section 9.11):
 * four minigame opportunities and six minigame challenges, with the nodes,
 * biomes, From tiers and punishments of section 9 and the words of
 * 48-game-text.md.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS } from '../../content/challenges';
import { endInfo, MINIGAMES } from '../../minigames/catalog';
import { cardText } from './cardText';
import { changesBetween } from '../../engine/changes';
import { fixtureGame, hiker, place, run } from '../../engine/test/fixtures';
import type { BiomeId, GameState } from '../../engine/types';
import type { ChallengeDef } from '../../engine/challenges/types';

const card = (id: string) => CARDS[id] as ChallengeDef;

/** Ash and Birch on L (they came from T), with a card open there. */
function opened(cardId: string, tier = 1, biome: BiomeId = 'meadow'): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  s.section.biome = biome;
  for (const id of ['ash', 'birch']) {
    place(s, id, 'L', { energy: 8, appetite: 8, morale: 8 });
    hiker(s, id).cameFrom = 'T';
  }
  return run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId: 'L', tier } });
}

describe('the four opportunities', () => {
  const rows: [string, string, ChallengeDef['nodes'], BiomeId[] | undefined][] = [
    ['cairn-stacker', 'cairnStacker', ['mountain'], undefined],
    ['raccoon-cards', 'raccoonCards', 'any', undefined],
    ['cocoa-counter', 'cocoaCounter', 'any', ['alpine', 'glacierFields']],
    ['campfire-sing-along', 'campfireSingAlong', 'any', undefined],
  ];

  it.each(rows)('%s: its game, nodes and biomes, from Tier I', (id, game, nodes, biomes) => {
    const c = card(id);
    expect(c.kind).toBe('opportunity');
    expect(c.minigame?.game).toBe(game);
    expect(c.tier).toBe(1);
    expect(c.nodes).toEqual(nodes);
    expect(c.biomes).toEqual(biomes);
    expect(c.scope).toBe('each');
  });

  it('everyone keeps their own winnings', () => {
    const s = opened('raccoon-cards');
    const after = run(s, {
      type: 'resolveMinigameOpportunity',
      wins: { ash: { morale: 2 }, birch: { energy: 1 } },
    });
    expect(after.challenge).toBeUndefined();
    expect(hiker(after, 'ash').stats.morale).toBe(10);
    expect(hiker(after, 'birch').stats.energy).toBe(9);
  });

  it('the card says what the game text says', () => {
    expect(card('cairn-stacker').rewardText).toEqual([
      'Stack a cairn for prizes at rows 4, 8 and 12. Take a prize, or keep stacking for a bigger one.',
    ]);
    expect(card('campfire-sing-along').rewardText).toEqual([
      'Sing round the fire: the better you sing, the more Morale.',
    ]);
  });
});

describe('the six challenges', () => {
  const rows: [string, string, number, ChallengeDef['nodes'], BiomeId[] | undefined][] = [
    ['berry-patch', 'berryPatch', 1, ['forest', 'wildlife'], undefined],
    ['ember-watch', 'emberWatch', 2, ['mountain', 'forest'], ['lavaLands']],
    ['hailstorm', 'hailstorm', 1, ['mountain'], ['alpine', 'glacierFields']],
    ['corral', 'corral', 2, ['wildlife'], undefined],
    ['logjam', 'logjam', 1, ['river'], undefined],
    ['trail-gauntlet', 'trailGauntlet', 3, 'any', undefined],
  ];

  it.each(rows)('%s: its game, From tier, nodes and biomes', (id, game, from, nodes, biomes) => {
    const c = card(id);
    expect(c.kind).toBe('challenge');
    expect(c.minigame?.game).toBe(game);
    expect(c.tier).toBe(from);
    expect(c.nodes).toEqual(nodes);
    expect(c.biomes).toEqual(biomes);
    // No Prepare of their own yet (TODO(wyatt)).
    expect(c.cost).toEqual([]);
  });

  it('the punishments read as the game text has them', () => {
    const text = (id: string) => cardText(card(id), card(id).penaltyText);
    expect(text('berry-patch')).toBe('If caught: lose 1–2 Appetite.');
    expect(text('ember-watch')).toBe('If failed: gain 1–2 Burning.');
    expect(text('hailstorm')).toBe('If failed: lose 1–2 Energy.');
    expect(text('corral')).toBe('If the rope snaps: lose 1–2 Energy.');
    expect(text('logjam')).toBe('If failed: lose 1–2 Energy.');
    expect(text('trail-gauntlet')).toMatch(/^If failed: lose \d(–\d)? Energy\.$/);
  });

  it('a hiker who fails Logjam loses Energy; one who passes doesn’t', () => {
    const s = opened('logjam');
    const after = run(s, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['ash'] },
      spent: [],
    });
    expect(hiker(after, 'ash').stats.energy).toBe(8);
    expect(hiker(after, 'birch').stats.energy).toBeLessThan(8);
  });

  it('a hiker who fails Ember Watch gains Burning', () => {
    const s = opened('ember-watch', 2, 'lavaLands');
    const after = run(s, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['ash'] },
      spent: [],
    });
    const changes = changesBetween(s, after, ['birch']).birch ?? [];
    expect(hiker(after, 'birch').conditions.some((c) => c.id === 'burning')).toBe(true);
    expect(changes.length).toBeGreaterThan(0);
    const [lo, hi] = BALANCE.challenges.dec5.emberBurning;
    const stacks = hiker(after, 'birch').conditions.find((c) => c.id === 'burning')?.stacks ?? 0;
    expect(stacks).toBeGreaterThanOrEqual(lo);
    expect(stacks).toBeLessThanOrEqual(hi);
  });

  it('the end screen names the patch, the meadow and the camp', () => {
    const info = (id: string) =>
      endInfo(
        MINIGAMES.find((m) => m.id === id)!,
        { tier: 1 },
      );
    expect(info('berryPatch').thing).toEqual({ name: 'patch' });
    expect(info('corral').thing).toEqual({ name: 'meadow' });
    expect(info('emberWatch').thing).toEqual({ name: 'camp' });
  });
});
