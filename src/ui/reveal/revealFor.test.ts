/**
 * What the card reveal shows (47-opportunities-and-new-challenges.md,
 * sections 3.1, 10 and 15.5): the open card or a Split Path's two, their
 * posters and music, the face-up case, Minigame Master's passes, and the
 * cards as they render.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CARDS } from '../../content';
import { fixtureGame, place, run } from '../../engine/test/fixtures';
import type { ChallengeDef } from '../../engine/challenges/types';
import type { GameEvent, GameState } from '../../engine/types';
import { CardFace, CardReveal } from './CardReveal';
import { Poster } from './Poster';
import { ownPoster, posterFor, topoPaths } from './posterPath';
import { passedAsOpened, revealCardsFor, revealedBefore } from './revealFor';

function opened(cardId: string, tier = 2): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  place(s, 'ash', 'L');
  return run(s, { type: 'debug', op: { kind: 'openChallenge', cardId, tileId: 'L', tier } });
}

describe('47 section 3.1: the card the reveal deals', () => {
  it('a minigame challenge: its tier, poster and game, and the game’s music', () => {
    const s = opened('bee-attack', 2);
    const [card, ...rest] = revealCardsFor(s.challenge!);
    expect(rest).toEqual([]);
    expect(card).toMatchObject({ cardId: 'bee-attack', kind: 'challenge', tier: 2 });
    expect(card!.music).toMatchObject({
      place: 'minigame',
      game: (CARDS['bee-attack'] as ChallengeDef).minigame!.game,
      tier: 2,
    });
    expect(card!.poster).toBe(posterFor(CARDS['bee-attack'] as never));
  });

  it('a card with no poster yet points at its own poster file (the placeholder until it’s there)', () => {
    const card = CARDS['camp-cleanup']!;
    expect(card.art).toBe(false);
    expect(posterFor(card as never)).toBe(ownPoster('camp-cleanup'));
    expect(ownPoster('camp-cleanup')).toMatch(/posters\/camp-cleanup\.webp$/);
  });

  it('an opportunity deals the blue back', () => {
    const card = revealCardsFor({ ...opened('bee-attack').challenge!, cardId: 'gone-fishin' })[0];
    expect(card).toMatchObject({ cardId: 'gone-fishin', kind: 'opportunity' });
  });

  it('Hot Springs shows its soaks on the face', () => {
    const s = opened('hot-springs', 1);
    const [card] = revealCardsFor(s.challenge!);
    expect(card?.badge).toBe(`${s.challenge!.soaks} SOAKS`);
    expect(renderToStaticMarkup(createElement(CardFace, { card: card! }))).toContain(card!.badge!);
  });

  it('a Trial doesn’t reveal', () => {
    const trial = Object.values(CARDS).find((c) => c.kind === 'trial')!;
    expect(revealCardsFor({ ...opened('bee-attack').challenge!, cardId: trial.id })).toEqual([]);
  });

  it('revealed before: from the open challenge, then from its opening in the log', () => {
    const s = opened('bee-attack');
    expect(revealedBefore(s, 'L')).toBe(false);
    s.challenge!.faceUp = true;
    expect(revealedBefore(s, 'L')).toBe(true);
    const later = { ...s, challenge: undefined } as GameState;
    expect(revealedBefore(later, 'L')).toBe(false);
  });
});

describe('47 section 15.5: a Split Path deals two', () => {
  it('both cards, at the space’s tier; picking one keeps it', () => {
    const s = fixtureGame({ seed: 2, challenges: true });
    place(s, 'ash', 'L');
    const split = run(s, {
      type: 'debug',
      op: { kind: 'openSpace', tileId: 'L', space: 'choice' },
    });
    const open = split.challenge!;
    const cards = revealCardsFor(open);
    expect(cards.map((c) => c.cardId)).toEqual([open.cardId, open.alternative!.cardId]);
    const tier = open.shownTier ?? open.tier;
    expect(cards.every((c) => c.tier === tier)).toBe(true);
    const picked = run(split, { type: 'chooseChallenge', cardId: cards[1]!.cardId });
    expect(picked.challenge?.cardId).toBe(cards[1]!.cardId);
    expect(picked.challenge?.alternative).toBeUndefined();
  });

  it('renders two face-down cards and PICK ONE', () => {
    const s = fixtureGame({ seed: 2, challenges: true });
    place(s, 'ash', 'L');
    const split = run(s, {
      type: 'debug',
      op: { kind: 'openSpace', tileId: 'L', space: 'choice' },
    });
    const html = renderToStaticMarkup(
      createElement(CardReveal, {
        cards: revealCardsFor(split.challenge!),
        faceUp: false,
        landDelaySec: 1,
        onOpen() {},
        onDone() {},
      }),
    );
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toContain('PICK ONE');
    expect(html).toMatch(/cards\/backs\/challenge-\d\.webp/);
  });
});

describe('47 sections 3.1 and 10: the face-up card and the placeholder poster', () => {
  it('one card: its back first, and CLICK TO OPEN', () => {
    const html = renderToStaticMarkup(
      createElement(CardReveal, {
        cards: revealCardsFor(opened('bee-attack', 4).challenge!),
        faceUp: false,
        landDelaySec: 1,
        onOpen() {},
        onDone() {},
      }),
    );
    expect(html).toContain('cards/backs/challenge-4.webp');
    expect(html).toContain('CLICK TO OPEN');
    expect(html).not.toContain('PICK ONE');
  });

  it('the face: the poster, the name in a ribbon, the tier numeral', () => {
    const card = revealCardsFor(opened('camp-cleanup', 3).challenge!)[0]!;
    const html = renderToStaticMarkup(createElement(CardFace, { card }));
    expect(html).toContain(card.name.toUpperCase());
    expect(html).toContain('>III<');
    expect(html).toContain(ownPoster('camp-cleanup'));
  });

  it('the placeholder: the back’s color, faint topo lines, the name and POSTER COMING SOON', () => {
    const html = renderToStaticMarkup(
      createElement(Poster, { id: 'rope-swing', name: 'Rope Swing', kind: 'challenge', tier: 2 }),
    );
    expect(html).toContain('background:#A3202F');
    expect(html).toContain('Rope Swing');
    expect(html).toContain('POSTER COMING SOON');
    expect(html.match(/<path/g)).toHaveLength(12);
    expect(topoPaths('rope-swing')).toEqual(topoPaths('rope-swing'));
    expect(topoPaths('rope-swing')).not.toEqual(topoPaths('beekout'));
  });
});

describe('47 section 3.1: Minigame Master still gets the reveal', () => {
  const ev = (e: Record<string, unknown>) => ({ day: 1, phase: 'morning', ...e }) as GameEvent;
  it('a minigame card opened and passed in the same go', () => {
    const s = fixtureGame({ seed: 1 });
    const since = s.nextEventId;
    s.log.push(
      ev({ id: since, kind: 'challengeOpened', cardId: 'bee-attack', tileId: 'L', tier: 3 }),
      ev({
        id: since + 1,
        kind: 'challenge',
        cardId: 'bee-attack',
        tileId: 'L',
        party: false,
        results: [{ hikerId: 'birch', passed: true }],
      }),
    );
    const found = passedAsOpened(s, since);
    expect(found).toEqual([
      expect.objectContaining({ id: since, tileId: 'L', faceUp: false, hikerId: 'birch' }),
    ]);
    expect(found[0]!.card).toMatchObject({ cardId: 'bee-attack', tier: 3 });
    // Opened earlier, or still open: no extra reveal.
    expect(passedAsOpened(s, since + 1)).toEqual([]);
    s.log.pop();
    expect(passedAsOpened(s, since)).toEqual([]);
  });
});
