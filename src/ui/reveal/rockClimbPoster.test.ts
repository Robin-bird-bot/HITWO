/**
 * Rock Climb's poster (55-medium-fixes-caps-and-the-shop.md, section 8): every
 * challenge card with a poster file shows that poster on its tile (the
 * challenge pop-up, the Infoboard) and in the card reveal, through
 * `posterKeyOf` like the Gallery. Rock Climb, a passing challenge, also keeps
 * it when it's left face up on its tile and someone lands there again.
 */
import { describe, expect, it } from 'vitest';
import { CARDS } from '../../content';
import { posterKeyOf } from '../../content/posters';
import { applyAction } from '../../engine/applyAction';
import type { ChallengeDef } from '../../engine/challenges/types';
import { END, fixtureGame, hiker, place, run } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import { popupFor } from '../challenge/minigameOnTile';
import { tilePoster } from '../gallery/gallery';
import { posterOf } from '../infoboard/posters';
import { cardPicture, posterFile, posterFor } from './posterPath';
import { revealCard, revealCardsFor } from './revealFor';

const challenges = Object.values(CARDS).filter((c): c is ChallengeDef => c.kind === 'challenge');

/** Each card with each of its versions (or none), and the poster file it has, if any. */
const withPosters = challenges.flatMap((card) => {
  const versions = card.minigame?.versions?.length
    ? card.minigame.versions.map((_, i) => i)
    : [undefined];
  return versions.flatMap((v) => {
    const key = posterKeyOf(card, v);
    return key ? [{ card, version: v, file: posterFile(key) }] : [];
  });
});

/** A hike with this card open on tile M, Ash there. */
function openOn(cardId: string, version?: number): GameState {
  const s = fixtureGame({ challenges: true });
  place(s, 'ash', 'M');
  return applyAction(s, {
    type: 'debug',
    op: {
      kind: 'openChallenge',
      cardId,
      tileId: 'M',
      tier: 2,
      ...(version !== undefined ? { version } : {}),
    },
  });
}

describe('55 §8: every card with a poster shows it, on its tile and in the reveal', () => {
  it('has posters to check, Rock Climb’s among them', () => {
    expect(withPosters.length).toBeGreaterThan(40);
    expect(withPosters.find((p) => p.card.id === 'rock-climb')?.file).toMatch(
      /posters\/rock-climb\.webp$/,
    );
  });

  it('the reveal, the wide frames and the Gallery all show the file', () => {
    for (const { card, version, file } of withPosters) {
      expect(posterFor(card, version), card.id).toBe(file);
      expect(revealCard(card, 2, version).poster, card.id).toBe(file);
      expect(cardPicture(card, version), card.id).toBe(file);
    }
  });

  it('the challenge pop-up on its tile shows the file', () => {
    let checked = 0;
    for (const { card, version, file } of withPosters.filter((p) => p.card.minigame)) {
      const s = openOn(card.id, version);
      const open = s.challenge;
      expect(open?.cardId, card.id).toBe(card.id);
      expect(popupFor(s, open!)?.poster, card.id).toBe(file);
      expect(revealCardsFor(open!)[0]?.poster, card.id).toBe(file);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(40);
  });

  it('the Infoboard shows a card’s own poster', () => {
    const s = fixtureGame();
    for (const { card, version, file } of withPosters.filter((p) => p.version === undefined)) {
      expect(posterOf(s, card.id)?.art, card.id).toBe(file);
      expect(version).toBeUndefined();
    }
  });

  it('a Gallery tile for Rock Climb shows the same file', () => {
    expect(tilePoster({ cardId: 'rock-climb' } as Parameters<typeof tilePoster>[0], 2)).toMatch(
      /posters\/rock-climb\.webp$/,
    );
  });
});

describe('55 §8: Rock Climb, left face up on its tile', () => {
  it('opens with its poster, and again with it after nobody got past', () => {
    let s = openOn('rock-climb');
    expect(s.challenge?.cardId).toBe('rock-climb');
    expect(popupFor(s, s.challenge!)?.poster).toMatch(/posters\/rock-climb\.webp$/);

    // Nobody passes: it stays on the tile, face up, and Ash goes back.
    s = applyAction(s, {
      type: 'resolveMinigameChallenge',
      outcome: { passed: [] },
      spent: [],
    });
    expect(s.section.tiles.M?.revealedCard?.cardId).toBe('rock-climb');
    const back = hiker(s, 'ash').tileId;
    expect(back).not.toBe('M');

    // Landing there again deals it face up, with its poster.
    s = run(s, END);
    hiker(s, 'ash').stats.appetite = 10;
    s = applyAction(s, { type: 'move', hikerId: 'ash', toTileId: 'M' });
    expect(s.challenge).toMatchObject({ cardId: 'rock-climb', faceUp: true });
    expect(revealCardsFor(s.challenge!)[0]?.poster).toMatch(/posters\/rock-climb\.webp$/);
    expect(popupFor(s, s.challenge!)?.poster).toMatch(/posters\/rock-climb\.webp$/);
  });
});
