/**
 * Hiker Dice's screens (49-tutorial-gallery-and-rewards.md, sections 5.4 and
 * 5.5): Line up's SIT OUT toggles, only for games that allow it; the
 * catalog entry; the pop-up with its words, bars and Prepare card, saying
 * OPPORTUNITY; the Gallery's sliders; and the still frame.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { testChallenge } from '../../../content/minigameChallenges';
import { HIKER_DICE, MINIGAME_BY_ID, defaultSettings } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import { POPUPS } from '../../../minigames/popups';
import { applyPrepare, cardsFor, slotsFor, expand, type Fills } from '../../../minigames/prepare';
import { isOpportunityGame } from '../../../minigames/types';
import { pageSettings, sliders } from '../../gallery/gallery';
import { ChallengePopup } from '../ChallengePopup';
import { LineUp } from '../LineUp';
import { PREVIEWS } from '../runners';

const HD = BALANCE.minigames.hikerDice;
const HIKERS = ['finn', 'mom', 'ellie'].map((id) => minigameHiker(id));
const IDS = HIKERS.map((h) => h.id);
const text = (p: readonly { text: string }[]) => p.map((x) => x.text).join('');
const count = (html: string, s: string) => html.split(s).length - 1;

describe('Line up: SIT OUT', () => {
  const lineUp = (sitOut: boolean) =>
    renderToStaticMarkup(
      createElement(LineUp, { hikers: HIKERS, onGo: () => {}, ...(sitOut ? { sitOut } : {}) }),
    );

  it('a toggle on each hiker’s card, only for a game hikers can sit out of', () => {
    const html = lineUp(true);
    expect(count(html, '>SIT OUT</button>')).toBe(3);
    expect(count(html, 'aria-pressed="false"')).toBe(3);
    expect(lineUp(false)).not.toContain('SIT OUT');
    // Nobody is told off before GO is pressed.
    expect(html).not.toContain('Someone has to play!');
  });

  it('only Hiker Dice lets hikers sit out', () => {
    const sitters = [...MINIGAME_BY_ID.values()].filter((m) => m.sitOut).map((m) => m.id);
    expect(sitters).toEqual(['hikerDice']);
  });
});

describe('Hiker Dice in the catalog', () => {
  it('is a Guess and luck game that plays as an opportunity, with Line up and SIT OUT', () => {
    expect(HIKER_DICE).toMatchObject({
      id: 'hikerDice',
      name: 'Hiker Dice',
      category: 'luck',
      opportunity: true,
      status: 'ready',
      lineUp: true,
      sitOut: true,
    });
    expect(isOpportunityGame(HIKER_DICE)).toBe(true);
    expect(HIKER_DICE.settings.map((s) => s.id)).toEqual(['tier', 'hikers', 'reds', 'rollsPerRed']);
  });
});

describe('Hiker Dice’s pop-up', () => {
  const popup = POPUPS.hikerDice!;
  const base = { ...defaultSettings(HIKER_DICE), tier: 1, hikers: IDS };

  it('has the game text’s words', () => {
    expect(text(popup.howToPlay(base))).toBe(
      'Roll the die for prizes: Energy, Appetite, Morale, a resource, an item, or ×2 on your next prize. Stop any time to keep what you’ve won. Roll a red face and you lose it all. Every 2 rolls, another face turns red. From the third hiker on, a purple face appears: roll it, and everyone loses everything.',
    );
    expect(
      popup
        .howToPlay(base)
        .filter((p) => p.red)
        .map((p) => p.text),
    ).toEqual(['Roll a red face and you lose it all.']);
    expect(popup.rules(base).map((r) => text(r.text))).toEqual([
      'Everyone who plays rolls at least once.',
      'The faces run from luckiest on the left to least lucky on the right.',
      'Winnings are handed out at the end.',
    ]);
    expect(popup.controls.map((c) => c.action)).toEqual(['ROLL', 'STOP']);
  });

  it('has the two bars, and Prepare adds a roll before each red', () => {
    expect(popup.bars(base).map((b) => [b.id, b.label, b.value])).toEqual([
      ['reds', 'RED FACES TO START', HD.redsToStart],
      ['rollsPerRed', 'ROLLS BEFORE ANOTHER RED', HD.rollsPerRed],
    ]);
    const cards = cardsFor(popup.options(base), base, IDS.length);
    expect(cards.map((c) => c.title)).toEqual(['LUCKY CHARM']);
    // The same cost as Whackoon’s SHINY BAIT: a trinket.
    expect(expand(cards[0]!.accepts).map((t) => t.id)).toEqual(['shell', 'bones', 'metal']);
    const slots = slotsFor(cards);
    const fills: Fills = {
      [slots[0]!.key]: { hiker: 'finn', thing: expand(cards[0]!.accepts)[0]!, effect: 'rolls' },
    };
    const after = applyPrepare(base, slots, fills);
    const per = popup.bars(after).find((b) => b.id === 'rollsPerRed')!;
    expect([per.base, per.value]).toEqual([HD.rollsPerRed, HD.rollsPerRed + HD.prepareRollsPerRed]);
    expect(text(popup.howToPlay(after))).toContain('Every 3 rolls, another face turns red.');
  });

  it('says OPPORTUNITY and what each hiker wins', () => {
    const challenge = testChallenge(HIKER_DICE, 1);
    const cards = cardsFor(popup.options(base), base, IDS.length);
    const html = renderToStaticMarkup(
      createElement(ChallengePopup, {
        challenge,
        info: HIKER_DICE,
        popup,
        base,
        settings: base,
        hikers: HIKERS,
        cards,
        slots: slotsFor(cards),
        fills: {},
        packs: Object.fromEntries(IDS.map((id) => [id, { resources: {}, items: [] }])),
        onFill: () => {},
        onEmpty: () => {},
        skip: false,
        testMode: true,
        onStart: () => {},
      }),
    );
    expect(html).toContain('OPPORTUNITY · TIER I');
    expect(html).toContain('WHAT YOU WIN');
    expect(html).toContain('LUCKY CHARM');
  });

  it('the Gallery’s sliders follow the two bars', () => {
    const s = pageSettings(HIKER_DICE, 1);
    const shown = sliders(HIKER_DICE, s);
    expect(shown.map((x) => [x.id, x.moves, x.min, x.max])).toEqual([
      ['reds', true, 1, HD.most.reds],
      ['rollsPerRed', true, 1, HD.most.rollsPerRed],
    ]);
  });
});

describe('Hiker Dice’s screen', () => {
  it('draws the six faces with Morale red, the die, and every hiker’s pot', () => {
    const Still = PREVIEWS.hikerDice!;
    const html = renderToStaticMarkup(
      createElement(Still, { settings: { tier: 2 }, hikers: HIKERS }),
    );
    expect(html).toContain('HIKER DICE');
    for (const word of ['ITEM', '×2', 'ENERGY', 'APPETITE', 'RESOURCE', 'BUST']) {
      expect(html).toContain(`>${word}</text>`);
    }
    expect(html).not.toContain('>MORALE</text>');
    expect(html).toContain('>ROLL</button>');
    // STOP only after the first roll.
    expect(html).not.toContain('>STOP</button>');
    for (const h of HIKERS) expect(html).toContain(`>${h.name}</span>`);
  });
});
