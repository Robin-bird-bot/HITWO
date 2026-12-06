/**
 * Raccoon Cards' new look (50-gallery-mode-fixes-and-new-looks.md, section
 * 10): the panels' words, IN THE DECK's pips, THE POT's ladder, THIS TURN,
 * the buttons' keys, and Rocco the dealer: what he says, and that he laughs
 * when you're wrong.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { minigameHiker } from '../../../minigames/hikers';
import { RACCOON_CARDS_POPUP } from '../../../minigames/popups/dec5';
import { MISTAKE_RED, MISTAKE_RED_DARK } from '../../../minigames/palette';
import {
  deckLeft,
  guess,
  newRaccoonCards,
  takeIt,
  tick,
  type RaccoonCardsState,
} from '../../../minigames/raccoonCards/logic';
import { PREVIEWS } from '../runners';
import {
  DeckPanel,
  NextCard,
  PotContents,
  PotLadder,
  RoccoDealer,
  ThisTurn,
} from './RaccoonCardsArt';
import {
  BUTTONS,
  COUNTER,
  LADDER,
  POT_TAG,
  potLines,
  potTag,
  roccoSays,
  rungLook,
} from './raccoonCardsLook';

const RC = BALANCE.minigames.raccoonCards;
const PZ = BALANCE.minigames.prizes;
const HIKERS = ['finn', 'ellie', 'mom'].map((id) => minigameHiker(id));
const svg = (el: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement('svg', null, el));

const start = (tier: 1 | 2 | 3 | 4 | 5 = 2) => newRaccoonCards({ tier }, ['finn'], ['wood'], 3);
const settle = (s: RaccoonCardsState) => {
  for (let i = 0; i < 40 && s.phase === 'flip'; i++) s = tick(s, 0.05);
  return s;
};
/** Rocco's card is a card of this number (swapped with one from the deck: still 30 in all). */
function withCard(s: RaccoonCardsState, value: number): RaccoonCardsState {
  if (s.card.value === value) return s;
  const i = s.deck.findIndex((c) => c.value === value);
  const card = s.deck[i]!;
  const deck = s.deck.map((c, k) => (k === i ? s.card : c));
  return { ...s, card, deck, history: [{ card, guess: null, went: null }] };
}
/** The hiker guesses, and the next card turned up is one of this number from the deck. */
function draw(s: RaccoonCardsState, value: number, g: 'higher' | 'lower'): RaccoonCardsState {
  const i = s.deck.findIndex((c) => c.value === value);
  const deck = [s.deck[i]!, ...s.deck.filter((_, k) => k !== i)];
  return settle(guess({ ...s, deck }, g));
}
/** A hiker who turned up 4 ▲ 9 ▼ 7, then guessed lower again and drew a 9. */
const wrongAtSeven = (): RaccoonCardsState =>
  draw(draw(draw(withCard(start(), 4), 9, 'higher'), 7, 'lower'), 9, 'lower');
/** The filled pips in IN THE DECK. */
const pips = (html: string) =>
  [0, 1, 2]
    .map((p) => html.split(`translate(${COUNTER.x + 18 + p * 8} `).length - 1)
    .reduce((a, b) => a + b, 0);

describe('Raccoon Cards’ screen', () => {
  it('has the panels, the ladder, Rocco’s first line and the buttons with their keys', () => {
    const Still = PREVIEWS.raccoonCards!;
    const html = renderToStaticMarkup(
      createElement(Still, { settings: { tier: 2 }, hikers: HIKERS }),
    );
    const s = newRaccoonCards(
      { tier: 2 },
      HIKERS.map((h) => h.id),
      ['wood'],
      1,
    );
    for (const word of ['IN THE DECK', 'THE POT', 'THIS TURN', `${3 * RC.high - 1} LEFT`]) {
      expect(html).toContain(`>${word}</text>`);
    }
    for (const rung of ['SMALL', 'MEDIUM', 'BIG', 'DOUBLE'])
      expect(html).toContain(`>${rung}</text>`);
    expect(html).toContain(`>IT&#x27;S A ${s.card.value}.</text>`);
    expect(html).toContain('>FEELING LUCKY?</text>');
    expect(html).toContain('RIGHT 0/4');
    // Rocco is the new pixel dealer, smug; the backdrop and deck are crisp PNG layers.
    expect(html).toContain('minigames/raccoon-cards/rocco-smug.png');
    expect(html).toContain('minigames/raccoon-cards/bg.png');
    expect(html).toContain('minigames/raccoon-cards/deck.png');
    expect(html).toContain('image-rendering:pixelated');
    // The buttons say their keys; nothing in the pot to take yet.
    for (const [word, key] of [
      ['▲ HIGHER', '↑'],
      ['▼ LOWER', '↓'],
      ['TAKE THE POT', 'T'],
    ]) {
      expect(html).toContain(`<span>${word}</span><span class=`);
      expect(html).toContain(`>${key}</span></button>`);
    }
    expect(html).toMatch(/disabled=""[^>]*><span>TAKE THE POT<\/span>/);
    // The pop-up's controls name the same buttons.
    expect(RACCOON_CARDS_POPUP.controls.map((c) => c.action)).toEqual([
      'HIGHER',
      'LOWER',
      'TAKE THE POT',
    ]);
    // Every pip still in the deck is filled: three of each number but the one turned up.
    expect(pips(html)).toBe(3 * RC.high - 1);
  });

  it('shows what’s in the pot on a tag under THE POT, from the first right guess', () => {
    // Nothing in the pot yet: no tag.
    expect(potLines(start().pot)).toEqual([]);
    expect(svg(createElement(PotContents, { lines: [] }))).toBe('<svg></svg>');
    // 4 ▲ 9 at Tier I (no stat prizes there): a small prize of wood.
    const s = draw(withCard(start(1), 4), 9, 'higher');
    expect(s.step).toBe(1);
    const lines = potLines(s.pot);
    expect(lines).toEqual([`${PZ.resources.small[1]} WOOD`]);
    expect(svg(createElement(PotContents, { lines }))).toContain(`>${lines[0]}</text>`);
    // A line for each kind, and stats in the same words as the winnings.
    expect(potLines({ kind: 'resources', ids: ['wood', 'fish', 'wood'] })).toEqual([
      '2 WOOD',
      '1 FISH',
    ]);
    expect(potLines({ kind: 'stat', stat: 'energy', n: 4 })).toEqual(['+4 ENERGY']);
  });

  it('the pot’s tag fits between the ladder and the buttons, in two columns past four kinds', () => {
    const kinds = (n: number) => Array.from({ length: n }, (_, k) => `${k + 1} MUSHROOM`);
    expect(POT_TAG.y).toBeGreaterThanOrEqual(LADDER.y + 128);
    for (const n of [1, 4, 5, 8, 12]) {
      const tag = potTag(kinds(n));
      expect(POT_TAG.y + tag.h).toBeLessThan(BUTTONS.y);
      expect(new Set(tag.at.map((a) => a.x)).size).toBe(n > POT_TAG.rows ? 2 : 1);
      for (const a of tag.at) expect(a.y).toBeLessThan(POT_TAG.y + tag.h);
    }
    // The biggest prize has at most this many kinds (the double keeps the kinds), so two columns hold it.
    expect(Math.max(...Object.values(PZ.resources.big))).toBeLessThanOrEqual(2 * POT_TAG.rows);
  });

  it('IN THE DECK fills a pip for each card of a number still in the deck', () => {
    const s = wrongAtSeven();
    const left = deckLeft(s);
    // Turned up this turn: 4, 9, 7 and 9.
    expect(s.history.map((t) => t.card.value)).toEqual([4, 9, 7, 9]);
    expect([left[4], left[7], left[9], left[1]]).toEqual([2, 2, 1, 3]);
    const counts = Array.from({ length: RC.high }, (_, i) => left[i + 1] ?? 0);
    const html = svg(createElement(DeckPanel, { left: counts }));
    expect(html).toContain('>IN THE DECK</text>');
    expect(pips(html)).toBe(counts.reduce((a, b) => a + b, 0));
    expect(pips(html)).toBe(3 * RC.high - 4);
  });

  it('THIS TURN: the turn’s cards and the arrows picked, the wrong one in red', () => {
    const s = wrongAtSeven();
    const html = svg(createElement(ThisTurn, { history: s.history, lost: true, tie: false }));
    expect(html).toContain('>THIS TURN</text>');
    expect(html).toContain('>WRONG!</text>');
    expect(html).toContain(`fill="${MISTAKE_RED}"`);
    // Four small cards, and an arrow between each.
    expect(html.match(/translate\(\d+ 165\)/g)).toHaveLength(4);
    expect(html.match(/translate\(\d+ 172\)/g)).toHaveLength(3);
    const right = svg(
      createElement(ThisTurn, { history: s.history.slice(0, 3), lost: false, tie: false }),
    );
    expect(right).not.toContain('WRONG!');
    expect(right).not.toContain(MISTAKE_RED);
  });

  it('a tie that draws again says so', () => {
    let s = start(2);
    s = draw(withCard(s, 5), 5, 'higher');
    expect(s.tie).toBe(true);
    expect(svg(createElement(ThisTurn, { history: s.history, lost: false, tie: s.tie }))).toContain(
      '>A TIE: ROCCO DRAWS AGAIN.</text>',
    );
  });

  it('THE POT: rungs reached go dark with the marker on the pot; lost, they go red', () => {
    expect(rungLook(0, 2, false)).toMatchObject({ marker: false, dotted: false });
    expect(rungLook(1, 2, false)).toMatchObject({ marker: true, dotted: false });
    expect(rungLook(2, 2, false)).toMatchObject({ marker: false, dotted: true });
    expect(rungLook(1, 2, true)).toMatchObject({ marker: false, label: '#F0C9BF' });
    expect(rungLook(1, 2, true).box.f).toBe(MISTAKE_RED_DARK);
    expect(svg(createElement(PotLadder, { step: 2, lost: true }))).toContain(MISTAKE_RED_DARK);
    expect(svg(createElement(PotLadder, { step: 2, lost: false }))).not.toContain(MISTAKE_RED_DARK);
  });
});

describe('Rocco the dealer', () => {
  it('a new card: “It’s a 7. Feeling lucky?”', () => {
    const s = withCard(start(), 7);
    expect(roccoSays(s)).toEqual({ mood: 'smug', lines: ["It's a 7.", 'Feeling lucky?'] });
  });

  it('a right guess: “Hmph. Lucky. Again?”', () => {
    const s = draw(withCard(start(), 3), 8, 'higher');
    expect(s.step).toBe(1);
    expect(roccoSays(s)).toEqual({ mood: 'smug', lines: ['Hmph. Lucky.', 'Again?'] });
  });

  it('a wrong guess: he laughs, “Heh heh heh! The pot’s mine.”', () => {
    const s = wrongAtSeven();
    expect(s.phase).toBe('lost');
    const says = roccoSays(s);
    expect(says).toEqual({ mood: 'laugh', lines: ['Heh heh heh!', "The pot's mine."] });
    const html = svg(createElement(RoccoDealer, { mood: says.mood }));
    expect(html).toContain('minigames/raccoon-cards/rocco-laugh.png');
    // The card that lost is turned up with a red edge and the stamp.
    const card = svg(
      createElement(NextCard, { phase: s.phase, next: s.next, flipK: 1, deckLeft: 20 }),
    );
    expect(card).toContain(`fill="${MISTAKE_RED}"`);
    expect(card).toContain('minigames/raccoon-cards/stamp.png');
    expect(card).not.toContain('deck.png');
  });

  it('a pot taken: “Fine, take it. Come back soon!”', () => {
    const s = takeIt(draw(withCard(start(), 3), 8, 'higher'));
    expect(s.phase).toBe('took');
    expect(roccoSays(s)).toEqual({ mood: 'smug', lines: ['Fine, take it.', 'Come back soon!'] });
  });
});
