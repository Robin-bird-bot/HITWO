/**
 * The December 4 challenges (47-opportunities-and-new-challenges.md,
 * sections 8, 9.1, 9.3 and 12): each card's punishment, Coastal Cliff's
 * over-the-edge hikers, and the cards for one biome.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS, CHALLENGES } from '../../content/challenges';
import { changesBetween } from '../changes';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { BiomeId, GameState } from '../types';
import { cardFits } from './pick';
import { challengeTiles, fitsTile, placePool, placedTier } from './pool';
import { createGame } from '../newGame';
import { fixtureHiker } from '../test/fixtures';
import type { ChallengeDef } from './types';

const FALLS = BALANCE.challenges.fall.conditions as readonly string[];

/** Ash and Birch on L (they came from T), with a challenge open there. */
function opened(cardId: string, tier = 1, biome: BiomeId = 'meadow'): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  s.section.biome = biome;
  for (const id of ['ash', 'birch']) {
    place(s, id, 'L', { energy: 8, appetite: 8, morale: 8 });
    hiker(s, id).cameFrom = 'T';
    hiker(s, id).inventory.resources = { fish: 2, berries: 2 };
  }
  return run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId: 'L', tier } });
}

/** Ash passes, Birch fails; Birch's changes. */
function birchFails(cardId: string, tier = 1, extra: { fell?: string[]; flies?: number } = {}) {
  const s = opened(cardId, tier);
  const after = run(s, {
    type: 'resolveMinigameChallenge',
    outcome: {
      passed: ['ash'],
      ...(extra.fell ? { fell: extra.fell } : {}),
      ...(extra.flies ? { pays: { birch: { flies: extra.flies } } } : {}),
    },
    spent: [],
  });
  return {
    s,
    after,
    birch: hiker(after, 'birch'),
    changes: changesBetween(s, after, ['birch']).birch!,
  };
}

const kinds = (cs: { kind: string }[]) => cs.map((c) => c.kind);

describe('47 section 8: each new card’s punishment', () => {
  it('Rope Swing: go back, and a Fall', () => {
    const { birch } = birchFails('rope-swing');
    expect(birch.tileId).toBe('T');
    expect(birch.conditions.some((c) => FALLS.includes(c.id))).toBe(true);
  });

  it('Honey Beekout: each bee dropped costs Energy, pass or fail; failing, Allergies for a day', () => {
    const s = opened('honey-beekout');
    const per = BALANCE.minigames.beekout.energyPerDrop;
    const after = run(s, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['ash'], pays: { ash: { energy: 1 * per }, birch: { energy: 3 * per } } },
      spent: [],
    });
    const ash = hiker(after, 'ash');
    const birch = hiker(after, 'birch');
    expect(ash.stats.energy).toBe(8 - per);
    expect(ash.conditions.some((c) => c.id === 'allergies')).toBe(false);
    expect(birch.stats.energy).toBe(8 - 3 * per);
    expect(birch.conditions.find((c) => c.id === 'allergies')).toMatchObject({
      remaining: BALANCE.challenges.dec4.beekoutAllergyDays,
      unit: 'days',
    });
    // Failing with no drops (the clock ran out): Allergies only.
    const { birch: b2, changes } = birchFails('honey-beekout');
    expect(b2.stats.energy).toBe(8);
    expect(kinds(changes)).toEqual(['condition']);
  });

  it('Line-Off: the ants carry off Food', () => {
    const { s, birch } = birchFails('line-off');
    const food = (h: typeof birch) =>
      (h.inventory.resources.fish ?? 0) + (h.inventory.resources.berries ?? 0);
    expect(food(birch)).toBeLessThan(food(hiker(s, 'birch')));
  });

  it('Abandoned Ranger Station: Bleeding below Tier III, an injury from Tier III', () => {
    expect(
      birchFails('abandoned-ranger-station', 2).birch.conditions.some((c) => c.id === 'bleeding'),
    ).toBe(true);
    expect(birchFails('abandoned-ranger-station', 3).birch.injuries).toBe(1);
  });

  it('Rock Skipping: Energy', () => {
    expect(birchFails('rock-skipping').birch.stats.energy).toBeLessThan(8);
  });

  it('Floor Is Lava: go back, and Burning by tier', () => {
    for (const tier of [1, 3, 5] as const) {
      const { birch } = birchFails('floor-is-lava', tier);
      expect(birch.tileId).toBe('T');
      const burning = birch.conditions.find((c) => c.id === 'burning');
      expect(burning?.stacks, `Tier ${tier}`).toBe(BALANCE.challenges.dec4.lavaBurning[tier]);
    }
  });

  it('Rattlesnake: go back, and Bleeding', () => {
    const { birch } = birchFails('rattlesnake');
    expect(birch.tileId).toBe('T');
    expect(birch.conditions.some((c) => c.id === 'bleeding')).toBe(true);
  });

  it('Mosquito Swatter: 1 Energy each mosquito, and Appetite at the limit', () => {
    const { s, birch } = birchFails('mosquito-swatter', 1, { flies: 3 });
    expect(birch.stats.energy).toBe(hiker(s, 'birch').stats.energy - 3);
    expect(birch.stats.appetite).toBeLessThan(8);
    // Pass or fail, each one that got through costs Energy.
    const s2 = opened('mosquito-swatter');
    const after = run(s2, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['ash', 'birch'], pays: { ash: { flies: 1 } } },
      spent: [],
    });
    expect(hiker(after, 'ash').stats.energy).toBe(7);
  });

  it('Fossil Dig: Appetite', () => {
    expect(birchFails('fossil-dig').birch.stats.appetite).toBeLessThan(8);
  });
});

describe('47 section 8.6: Coastal Cliff', () => {
  it('short of the goal: go back, and Energy', () => {
    const { birch } = birchFails('coastal-cliff');
    expect(birch.tileId).toBe('T');
    expect(birch.stats.energy).toBeLessThan(8);
    expect(birch.conditions.some((c) => FALLS.includes(c.id))).toBe(false);
  });

  it('over the edge: a Fall, nothing else, and they stay on the tile', () => {
    const { birch, changes, after } = birchFails('coastal-cliff', 2, { fell: ['birch'] });
    expect(birch.tileId).toBe('L');
    expect(birch.stats.energy).toBe(8);
    const fall = birch.conditions.filter((c) => FALLS.includes(c.id));
    expect(fall).toEqual([expect.objectContaining({ remaining: 2, unit: 'phases' })]);
    expect(changes[0]).toMatchObject({ kind: 'move', text: 'STAYS ON THE TILE' });
    const event = after.log.findLast((e) => e.kind === 'challenge');
    expect(
      event?.kind === 'challenge' && event.results.find((r) => r.hikerId === 'birch')?.fell,
    ).toBe(true);
  });

  it('only a failed hiker on the tile can go over the edge', () => {
    const s = opened('coastal-cliff');
    expect(() =>
      run(s, {
        type: 'resolveMinigameChallenge',
        outcome: { passed: ['ash'], fell: ['ash'] },
        spent: [],
      }),
    ).toThrow(/over the edge/);
  });
});

describe('47 section 9.3: cards for one biome', () => {
  const biomeCards = CHALLENGES.filter((c) => c.biomes?.length);

  it('the five biome challenges, each in its own biome', () => {
    expect(Object.fromEntries(biomeCards.map((c) => [c.id, c.biomes]))).toEqual({
      rattlesnake: ['highDesert'],
      'mosquito-swatter': ['marshland'],
      'fossil-dig': ['paintedHills'],
      'coastal-cliff': ['oregonCoast'],
      'floor-is-lava': ['lavaLands'],
      // Dec 5 (48, section 9).
      'ember-watch': ['lavaLands'],
      hailstorm: ['alpine', 'glacierFields'],
      // Dec 6, evening (52, section 4).
      'leaf-search': ['autumnHardwoods'],
      'beach-glass': ['oregonCoast'],
      'pile-jump': ['autumnHardwoods'],
      'cliff-dive': ['oregonCoast'],
      'leaf-raker': ['autumnHardwoods'],
    });
    expect(
      CARDS['rock-skipping']?.kind === 'challenge' && CARDS['rock-skipping'].biomes,
    ).toBeFalsy();
  });

  it('a biome card never fits another biome', () => {
    const s = fixtureGame({ seed: 1, challenges: true });
    const tile = s.section.tiles.L!;
    tile.nodes = [
      { type: 'forest', revealed: true },
      { type: 'river', revealed: true },
    ];
    for (const card of biomeCards) {
      for (const biome of ['meadow', 'alpine', ...card.biomes!] as BiomeId[]) {
        s.section.biome = biome;
        const fits = fitsTile(card as ChallengeDef, s, tile, 5);
        if (!card.biomes!.includes(biome)) {
          expect(fits, `${card.id} in ${biome}`).toBe(false);
          expect(cardFits(card, s, tile, [], 3)).toBe(false);
        }
      }
    }
  });

  it('each biome card joins its biome’s pool when a tile fits it', () => {
    const HIKERS = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));
    for (const card of biomeCards) {
      let joined = 0;
      for (let seed = 1; seed <= 16; seed++) {
        const s = createGame({ seed, hikers: HIKERS, startingResources: false });
        const biome = card.biomes![0]!;
        s.section.biome = biome;
        for (const t of Object.values(s.section.tiles)) delete t.revealedCard;
        // Only where a tile fits it (Floor Is Lava needs a Mountain).
        const its = challengeTiles(s).filter((t) =>
          fitsTile(card as ChallengeDef, s, t, placedTier(s, t)),
        );
        placePool(s);
        if (!its.length) continue;
        if (s.section.pool?.includes(card.id)) {
          joined += 1;
          continue;
        }
        // Left out only when another of the biome's own cards has each of its
        // tiles (Leaf Search and Pile Jump on the one Forest tile).
        for (const t of its) {
          const there = CARDS[t.revealedCard!.cardId] as ChallengeDef;
          expect(there.biomes, `${card.id}, seed ${seed}`).toContain(biome);
        }
      }
      expect(joined, card.id).toBeGreaterThan(3);
    }
  });
});
