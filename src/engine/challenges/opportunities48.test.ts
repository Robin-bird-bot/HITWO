/**
 * The December 5 opportunities (48-hikers-games-and-gallery.md, section
 * 6.12): Citro Tub's extra picks paid in caps from the party purse.
 */
import { describe, expect, it } from 'vitest';
import { validateAction } from '../applyAction';
import { changesBetween } from '../changes';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { GameState } from '../types';

/** Ash and Birch on a tile (L by default), with a card open there. */
function opened(cardId: string, tileId = 'L', seed = 6): GameState {
  const s = fixtureGame({ seed, challenges: true });
  place(s, 'ash', tileId, { energy: 5, appetite: 5, morale: 5 });
  place(s, 'birch', tileId, { energy: 5, appetite: 5, morale: 5 });
  const open = run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId } });
  expect(open.challenge?.cardId).toBe(cardId);
  return open;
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
