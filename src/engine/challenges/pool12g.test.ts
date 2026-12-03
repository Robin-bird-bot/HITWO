/**
 * More challenge variety (44-phase-12g.md, test 10): bigger pools, at most 2
 * tiles a card, no joined tiles alike, and the last biome's cards picked last.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CARDS } from '../../content/challenges';
import { createGame } from '../newGame';
import { fixtureHiker } from '../test/fixtures';
import type { GameState, Tile } from '../types';
import { placePool, poolCards } from './pool';

const PB = BALANCE.challenges.pool;
const HIKERS = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));
const game = (seed: number) => createGame({ seed, hikers: HIKERS, startingResources: false });
const placed = (s: GameState): Tile[] =>
  Object.values(s.section.tiles).filter(
    (t) => t.revealedCard && CARDS[t.revealedCard.cardId]?.kind === 'challenge',
  );

describe('44 test 10: more challenge variety', () => {
  it('the pool is challenge tiles ÷ 1.6, from 5 to 10 cards', () => {
    expect(PB).toMatchObject({ tilesPerCard: 1.6, min: 5, max: 10, maxTiles: 2 });
    for (let seed = 1; seed <= 20; seed++) {
      const s = game(seed);
      const n = placed(s).length;
      const want = Math.max(PB.min, Math.min(PB.max, Math.ceil(n / PB.tilesPerCard)));
      // Cards from outside can join when nothing in the pool fits a tile.
      expect(poolCards(s).length, `seed ${seed}`).toBeGreaterThanOrEqual(Math.min(want, n));
    }
  });

  it('with a fixed seed, no card sits on more than 2 tiles and no joined tiles share a card', () => {
    let pairs = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = game(seed);
      const tiles = placed(s);
      const on = new Map<string, number>();
      for (const t of tiles)
        on.set(t.revealedCard!.cardId, (on.get(t.revealedCard!.cardId) ?? 0) + 1);
      for (const [card, n] of on) expect(n, `seed ${seed}: ${card}`).toBeLessThanOrEqual(2);
      const cardOf = new Map(tiles.map((t) => [t.id, t.revealedCard!.cardId]));
      for (const line of s.section.lines) {
        const a = cardOf.get(line.a);
        const b = cardOf.get(line.b);
        if (!a || !b) continue;
        pairs++;
        expect(a, `seed ${seed}: ${line.a}–${line.b}`).not.toBe(b);
      }
    }
    expect(pairs).toBeGreaterThan(50);
  });

  it('fresh cards first: the last biome’s pool is picked last', () => {
    const s = game(5);
    const before = poolCards(s).map((c) => c.id);
    // The same section placed again with this pool as the last biome's.
    let repeats = 0;
    let total = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const t = game(seed);
      const first = poolCards(t).map((c) => c.id);
      for (const tile of Object.values(t.section.tiles)) delete tile.revealedCard;
      t.lastPool = first;
      placePool(t);
      const again = poolCards(t).map((c) => c.id);
      repeats += again.filter((id) => first.includes(id)).length;
      total += again.length;
    }
    // Most of the new pools are cards the last one didn't have.
    expect(repeats / total).toBeLessThan(0.35);
    expect(before.length).toBeGreaterThan(0);
  });
});
