/**
 * The December 5 opportunities (48-hikers-games-and-gallery.md, sections
 * 6.12 and 6.13): Citro Tub's extra picks paid in caps from the party purse,
 * and Firefly Catch, an opportunity now, in saves made while it was a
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

describe('Citro Tub: extra picks cost caps from the party purse', () => {
  it('takes the caps each hiker paid, and their end-screen row shows it as a loss', () => {
    const s = opened('citro-tub');
    s.caps = 6;
    const after = run(s, {
      type: 'resolveMinigameOpportunity',
      wins: { ash: { energy: 2, capsPaid: 4 }, birch: { morale: 1, capsPaid: 2 } },
    });
    expect(after.caps).toBe(0);
    expect(hiker(after, 'ash').stats.energy).toBe(7);
    expect(hiker(after, 'birch').stats.morale).toBe(6);
    const lost = after.log.filter((e) => e.kind === 'lost' && e.caps);
    expect(lost.map((e) => (e.kind === 'lost' ? [e.hikerId, e.caps] : []))).toEqual([
      ['ash', 4],
      ['birch', 2],
    ]);
    const changes = changesBetween(s, after, ['ash', 'birch']);
    expect(changes.ash).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'caps', count: -4, gain: false, text: 'CAPS' }),
      ]),
    );
  });

  it('refuses caps the party doesn’t have, and a number that isn’t one', () => {
    const s = opened('citro-tub');
    s.caps = 3;
    expect(
      validateAction(s, {
        type: 'resolveMinigameOpportunity',
        wins: { ash: { capsPaid: 2 }, birch: { capsPaid: 2 } },
      }),
    ).toBe('The party doesn’t have the caps.');
    expect(
      validateAction(s, { type: 'resolveMinigameOpportunity', wins: { ash: { capsPaid: -1 } } }),
    ).toBe('That isn’t a number of caps.');
    expect(
      validateAction(s, { type: 'resolveMinigameOpportunity', wins: { ash: { capsPaid: 2 } } }),
    ).toBeNull();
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
