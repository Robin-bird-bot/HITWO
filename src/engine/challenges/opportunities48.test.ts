/**
 * The December 5 opportunities (48-hikers-games-and-gallery.md, sections
 * 6.12 and 6.13): Citro Tub's conditions (it plays Gone Fishin's game now:
 * 77-new-hikers-citro-tub-and-sounds.md, section 6), and Firefly Catch, an opportunity now, in saves made while it was a
 * challenge (in the pool, on a tile, or open).
 */
import { describe, expect, it } from 'vitest';
import { validateAction } from '../applyAction';
import { changesBetween } from '../changes';
import { deserialize, serialize } from '../save';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { GameState } from '../types';
import { boardOf, posterIds, validateInfoboard } from './infoboard';
import { revealTile } from './reveal';

/** Ash and Birch on a tile (L by default), with a card open there. */
function opened(cardId: string, tileId = 'L', seed = 6): GameState {
  const s = fixtureGame({ seed, challenges: true });
  place(s, 'ash', tileId, { energy: 5, appetite: 5, morale: 5 });
  place(s, 'birch', tileId, { energy: 5, appetite: 5, morale: 5 });
  const open = run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId } });
  expect(open.challenge?.cardId).toBe(cardId);
  return open;
}

/** A save and a load, as the game does them. */
function reload(s: GameState): GameState {
  const loaded = deserialize(serialize(s));
  if (!loaded.ok) throw new Error(`The save didn’t load: ${loaded.reason}`);
  return loaded.state;
}

describe('Citro Tub: its bottles’ conditions (77-new-hikers-citro-tub-and-sounds.md, section 6.3)', () => {
  it('Energized comes in stacks, Inspired and Happy for phases, and the end screen shows them', () => {
    const s = opened('citro-tub');
    expect(s.challenge?.cardId).toBe('citro-tub');
    const after = run(s, {
      type: 'resolveMinigameOpportunity',
      wins: {
        ash: { conditions: [{ id: 'energized', length: 1, unit: 'days', stacks: 3 }] },
        birch: {
          conditions: [
            { id: 'inspired', length: 2, unit: 'phases' },
            { id: 'happy', length: 1, unit: 'phases' },
          ],
        },
      },
    });
    expect(hiker(after, 'ash').conditions.find((c) => c.id === 'energized')).toMatchObject({
      stacks: 3,
      remaining: 1,
      unit: 'days',
    });
    expect(hiker(after, 'birch').conditions.find((c) => c.id === 'inspired')).toMatchObject({
      remaining: 2,
      unit: 'phases',
    });
    expect(hiker(after, 'birch').conditions.some((c) => c.id === 'happy')).toBe(true);
    const changes = changesBetween(s, after, ['ash', 'birch']);
    expect(changes.ash?.length).toBeGreaterThan(0);
  });

  it('plays Gone Fishin’s hook game, and the luck game’s caps are gone', () => {
    const s = opened('citro-tub');
    s.caps = 6;
    const after = run(s, {
      type: 'resolveMinigameOpportunity',
      wins: { ash: { energy: 2 }, birch: { morale: 1 } },
    });
    expect(after.caps).toBe(6);
    expect(validateAction(s, { type: 'resolveMinigameOpportunity', wins: { ash: {} } })).toBeNull();
  });
});

describe('Firefly Catch in a save from when it was a challenge (48, section 6.13)', () => {
  it('open: it loads, and plays out as the opportunity (everyone keeps what they caught)', () => {
    const s = opened('firefly-catch');
    // As the challenge flow left it: opened on a Challenge space, looked at.
    s.challenge = { ...s.challenge!, special: 'challenge', looked: true };
    delete s.challenge.usedBy;
    const loaded = reload(s);
    expect(loaded.challenge?.cardId).toBe('firefly-catch');
    const after = run(loaded, {
      type: 'resolveMinigameOpportunity',
      wins: { ash: { energy: 2, resources: ['wood'] }, birch: { items: ['any'] } },
    });
    expect(after.challenge).toBeUndefined();
    expect(hiker(after, 'ash').stats.energy).toBe(7);
    expect(hiker(after, 'ash').inventory.resources.wood).toBe(
      (hiker(loaded, 'ash').inventory.resources.wood ?? 0) + 1,
    );
    // No pass or fail, so no penalty and no challenge line.
    expect(after.log.some((e) => e.kind === 'challenge')).toBe(false);
    expect(hiker(after, 'birch').stats.energy).toBe(5);
  });

  it('on a tile: landing there opens the opportunity', () => {
    const s = fixtureGame({ seed: 6, challenges: true });
    place(s, 'ash', 'L', { energy: 5, appetite: 5, morale: 5 });
    place(s, 'birch', 'L', { energy: 5, appetite: 5, morale: 5 });
    s.section.tiles.L!.revealedCard = { cardId: 'firefly-catch', tier: 2, scale: 1, hidden: true };
    const loaded = reload(s);
    revealTile(loaded, 'L', ['ash', 'birch']);
    expect(loaded.challenge).toMatchObject({ cardId: 'firefly-catch', hikerIds: ['ash', 'birch'] });
    const after = run(loaded, {
      type: 'resolveMinigameOpportunity',
      wins: { ash: { energy: 1 }, birch: {} },
    });
    expect(after.challenge).toBeUndefined();
    expect(hiker(after, 'ash').stats.energy).toBe(6);
  });

  it('in the pool: it loads, gets no poster, and PIN ONE MORE never picks it', () => {
    const s = fixtureGame({ seed: 6, challenges: true });
    s.section.pool = [...(s.section.pool ?? []), 'firefly-catch'];
    const loaded = reload(s);
    expect(loaded.section.pool).toContain('firefly-catch');
    expect(posterIds(loaded)).not.toContain('firefly-catch');
    expect(boardOf(loaded).faceUp).not.toContain('firefly-catch');
    // Every real poster up: there's nothing left to pin.
    place(loaded, 'ash', loaded.section.trailheadId);
    loaded.caps = 10;
    loaded.section.infoboard = { faceUp: posterIds(loaded), found: [] };
    expect(validateInfoboard(loaded, { type: 'infoboardPin' })).toBe('Every poster is up.');
  });
});
