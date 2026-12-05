/**
 * The card reveal's engine side (47-opportunities-and-new-challenges.md,
 * section 3.1): an opened challenge knows whether its card was face up on
 * the map before anyone landed, and its opening carries the tier it shows.
 */
import { describe, expect, it } from 'vitest';
import { fixtureGame, place } from '../test/fixtures';
import { revealTile } from './reveal';

function landOn(hidden: boolean) {
  const s = fixtureGame({ seed: 4, challenges: true });
  place(s, 'ash', 'L');
  s.section.tiles.L!.revealedCard = {
    cardId: 'bee-attack',
    tier: 2,
    scale: 1,
    shownTier: 2,
    ...(hidden ? { hidden: true as const } : {}),
  };
  revealTile(s, 'L', ['ash']);
  return s;
}

describe('47 section 3.1: revealed before', () => {
  it('a card face up on the map opens face up, and its opening says so', () => {
    const s = landOn(false);
    expect(s.challenge).toMatchObject({ cardId: 'bee-attack', faceUp: true });
    expect(s.log.at(-1)).toMatchObject({
      kind: 'challengeOpened',
      cardId: 'bee-attack',
      tileId: 'L',
      tier: 2,
      faceUp: true,
    });
  });

  it('a card placed with the pool but not shown opens face down', () => {
    const s = landOn(true);
    expect(s.challenge?.cardId).toBe('bee-attack');
    expect(s.challenge?.faceUp).toBeUndefined();
    const opened = s.log.at(-1);
    expect(opened).toMatchObject({ kind: 'challengeOpened', tier: 2 });
    expect(opened && 'faceUp' in opened).toBe(false);
  });
});
