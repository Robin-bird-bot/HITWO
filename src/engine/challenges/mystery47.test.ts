/**
 * Mystery spaces (47-opportunities-and-new-challenges.md, section 15.6): a
 * challenge or an opportunity, 50–50, at a random tier from I to III in
 * every biome; never placed by the pool, and "?" to scouting.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { BIOME_IDS } from '../../content/biomes';
import { CARDS } from '../../content/challenges';
import { createGame } from '../newGame';
import { fixtureGame, fixtureHiker } from '../test/fixtures';
import type { GameState, Tile } from '../types';
import { mysteryRoll, pickForTile } from './pick';
import { challengeTiles, placePool } from './pool';
import { revealCardOn } from './reveal';

const HIKERS = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));

describe('47 section 15.6: Mystery spaces', () => {
  it('about half challenges and half opportunities, Tiers I–III only', () => {
    const kinds = { challenge: 0, opportunity: 0 };
    const tiers = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const s = fixtureGame({ seed, challenges: true });
      for (const t of Object.values(s.section.tiles)) {
        const roll = mysteryRoll(s, t);
        kinds[roll.kind as 'challenge' | 'opportunity']++;
        tiers.add(roll.tier);
      }
    }
    const share = kinds.opportunity / (kinds.opportunity + kinds.challenge);
    expect(share).toBeGreaterThan(0.42);
    expect(share).toBeLessThan(0.58);
    expect([...tiers].sort()).toEqual([1, 2, 3]);
    expect(BALANCE.mystery).toEqual({ tiers: [1, 3], opportunity: 0.5 });
  });

  it('the roll is fixed for the tile (the same on a reload)', () => {
    const s = fixtureGame({ seed: 9, challenges: true });
    const t = s.section.tiles.L!;
    expect(mysteryRoll(structuredClone(s), t)).toEqual(mysteryRoll(s, t));
  });

  it('in every biome, landing draws a card of the rolled kind at its tier', () => {
    for (const biome of BIOME_IDS) {
      for (let seed = 1; seed <= 12; seed++) {
        const s = fixtureGame({ seed, challenges: true });
        s.section.biome = biome;
        const tile = s.section.tiles.L!;
        tile.special = 'mystery';
        const picked = pickForTile(s, s.rng, tile, []);
        expect(picked, `${biome} ${seed}`).toBeDefined();
        const card = CARDS[picked!.cardId]!;
        const roll = mysteryRoll(s, tile);
        expect(picked!.tier).toBe(roll.tier);
        expect(picked!.shownTier).toBe(roll.tier);
        expect(['challenge', 'opportunity']).toContain(card.kind);
        // Its rolled kind, unless nothing of that kind fits the tile.
        if (card.kind !== roll.kind) expect(roll.kind).toBe('opportunity');
      }
    }
  });

  it('never placed by the pool, and never revealed early', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const s: GameState = createGame({ seed, hikers: HIKERS, startingResources: false });
      const tiles = Object.values(s.section.tiles).filter(
        (t): t is Tile => t.kind === 'normal' && !t.visited,
      );
      // Make a few unplaced tiles Mystery spaces and place the pool again.
      for (const t of tiles.slice(0, 3)) {
        t.special = 'mystery';
        delete t.revealedCard;
      }
      placePool(s);
      for (const t of tiles.slice(0, 3)) {
        expect(challengeTiles(s)).not.toContain(t);
        expect(t.revealedCard).toBeUndefined();
        expect(revealCardOn(s, t.id, 'Test')).toBeUndefined();
        expect(t.revealedCard).toBeUndefined();
      }
    }
  });
});
