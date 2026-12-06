/**
 * The Overlook (51-past-hikes-pop-up-shops-and-trail-signs.md, section 6.3):
 * landing reveals every connected tile, for good, once.
 */
import { describe, expect, it } from 'vitest';
import { adjacentTileIds } from '../map';
import { createGame } from '../newGame';
import { fixtureGame, fixtureHiker, run } from '../test/fixtures';
import type { GameState, Tile } from '../types';
import { cardShown } from './reveal';
import { overlookArrival } from './overlook';

const HIKERS = ['finn', 'mom', 'ellie'].map((id) => fixtureHiker(id));
const game = (seed: number) => createGame({ seed, hikers: HIKERS, startingResources: false });
const overlooksOf = (s: GameState): Tile[] =>
  Object.values(s.section.tiles).filter((t) => t.special === 'overlook');

/** The first seeds whose first biome has an Overlook. */
const SEEDS: number[] = [];
for (let seed = 1; SEEDS.length < 6 && seed < 400; seed++) {
  if (overlooksOf(game(seed)).length) SEEDS.push(seed);
}

describe('51 §6.3: the Overlook', () => {
  it('reveals every connected tile: its nodes, and its card or that it has none', () => {
    expect(SEEDS.length).toBeGreaterThan(2);
    for (const seed of SEEDS) {
      const s = game(seed);
      const look = overlooksOf(s)[0]!;
      s.hikers[0]!.tileId = look.id;
      overlookArrival(s, [s.hikers[0]!.id], look.id);
      for (const id of adjacentTileIds(s.section, look.id)) {
        const t = s.section.tiles[id]!;
        if (t.kind !== 'normal' || t.visited) continue;
        expect(t.nodes.every((n) => n.revealed)).toBe(true);
        if (t.special === 'mystery') continue;
        // A card shows face up, or Scout's quiet check says there's none.
        expect(cardShown(t) || t.scan?.has === false).toBe(true);
      }
      const e = s.log.at(-1)!;
      expect(e.kind).toBe('overlook');
      if (e.kind === 'overlook') {
        expect(e.tileId).toBe(look.id);
        expect(e.tileIds.length).toBeGreaterThan(0);
        expect(e.tileIds.every((id) => adjacentTileIds(s.section, look.id).includes(id))).toBe(
          true,
        );
      }
    }
  });

  it('happens once per Overlook', () => {
    const s = game(SEEDS[0]!);
    const look = overlooksOf(s)[0]!;
    overlookArrival(s, [s.hikers[0]!.id], look.id);
    expect(s.section.tiles[look.id]!.overlooked).toBe(true);
    const after = structuredClone(s);
    overlookArrival(s, [s.hikers[1]!.id], look.id);
    expect(s).toEqual(after);
  });

  it('only on an Overlook', () => {
    const s = game(SEEDS[0]!);
    const other = Object.values(s.section.tiles).find((t) => t.kind === 'normal' && !t.special)!;
    const before = structuredClone(s);
    overlookArrival(s, [s.hikers[0]!.id], other.id);
    expect(s).toEqual(before);
  });

  it('a hiker moving onto one reveals its neighbors', () => {
    const s0 = fixtureGame();
    const near = adjacentTileIds(s0.section, 'L').filter((id) => {
      const t = s0.section.tiles[id]!;
      return t.kind === 'normal' && !t.visited && id !== s0.hikers[0]!.tileId;
    });
    expect(near.length).toBeGreaterThan(0);
    for (const id of near) for (const n of s0.section.tiles[id]!.nodes) n.revealed = false;
    s0.section.tiles.L!.special = 'overlook';
    const s = run(s0, { type: 'move', hikerId: 'ash', toTileId: 'L' });
    for (const id of near) {
      expect(s.section.tiles[id]!.nodes.every((n) => n.revealed)).toBe(true);
    }
    expect(s.log.some((e) => e.kind === 'overlook' && e.tileId === 'L')).toBe(true);
  });
});
