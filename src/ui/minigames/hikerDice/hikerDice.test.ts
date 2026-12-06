/**
 * Hiker Dice's screens (49-tutorial-gallery-and-rewards.md, sections 5.4 and
 * 5.5): Line up's SIT OUT toggles, only for games that allow it; the
 * catalog entry; the pop-up with its words, bars and Prepare card, saying
 * OPPORTUNITY; the Gallery's sliders; and the still frame. The new look
 * (50-gallery-mode-fixes-and-new-looks.md, section 10): the face labels,
 * RISK n/6, the ROLL panel, the hiker's pot tray with ×2 NEXT, the buttons'
 * keys, and the wipe out in purple.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { testChallenge } from '../../../content/minigameChallenges';
import { HIKER_DICE, MINIGAME_BY_ID, defaultSettings } from '../../../minigames/catalog';
import { minigameHiker } from '../../../minigames/hikers';
import {
  FACES,
  freshDie,
  newHikerDice,
  roll,
  tick,
  type Face,
  type HikerDiceState,
} from '../../../minigames/hikerDice/logic';
import { WIPE_OUT_PURPLE } from '../../../minigames/palette';
import { POPUPS } from '../../../minigames/popups';
import { applyPrepare, cardsFor, slotsFor, expand, type Fills } from '../../../minigames/prepare';
import { isOpportunityGame } from '../../../minigames/types';
import { pageSettings, sliders } from '../../gallery/gallery';
import { ChallengePopup } from '../ChallengePopup';
import { LineUp } from '../LineUp';
import { PREVIEWS } from '../runners';
import { DieLine, FaceRow, FlyingPrizes, PotTray, RollPanel, Shockwave } from './HikerDiceArt';
import {
  faceLabel,
  nextRedIn,
  panelPips,
  PANEL,
  riskWord,
  rollNumber,
  rollsTowardRed,
  TRAY,
  traySlots,
  wonFaces,
} from './hikerDiceLook';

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

/** Draws a piece of the scene on its own. */
const svg = (el: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement('svg', null, el));

/** Rolls the die and lands it on this face. */
function land(s: HikerDiceState, face: Face): HikerDiceState {
  let out: HikerDiceState = { ...roll(s), face: FACES.indexOf(face) };
  for (let i = 0; i < 100 && out.phase === 'rolling'; i++) out = tick(out, 0.05);
  return out;
}
const dice = (tier: 1 | 2 | 3 | 4 | 5 = 3) => newHikerDice({ tier }, IDS, ['wood'], 5);

describe('Hiker Dice’s screen', () => {
  it('draws the faces with their labels (Morale red), the strip, RISK, ROLL and the first hiker’s pot', () => {
    const Still = PREVIEWS.hikerDice!;
    const html = renderToStaticMarkup(
      createElement(Still, { settings: { tier: 2 }, hikers: HIKERS }),
    );
    expect(html).toContain('HIKER DICE');
    const n = HD.amounts[2];
    for (const word of [
      'ITEM',
      'DOUBLE NEXT',
      `+${n} ENERGY`,
      `+${n} APPETITE`,
      `${n} RESOURCE`,
      'BUST',
      'LUCKIER',
      'RISKIER',
      'ROLL 1',
      `NEXT RED IN ${HD.rollsPerRed}`,
      'FINN&#x27;S POT',
    ]) {
      expect(html).toContain(`>${word}</text>`);
    }
    expect(html).not.toContain(`>+${n} MORALE</text>`);
    expect(html).toContain('RISK 1/6');
    // The backdrop and the die are crisp PNG layers; the hiker is the chunky pixel hiker in their color.
    expect(html).toContain('minigames/hiker-dice/bg.png');
    expect(html).toContain('minigames/hiker-dice/die-prize.png');
    expect(html).toContain('image-rendering:pixelated');
    expect(html).toContain(`fill="${HIKERS[0]!.color}"`);
    // ROLL shows its key; STOP only after the first roll.
    expect(html).toContain('<span>ROLL</span><span class=');
    expect(html).toContain('>SPACE</span>');
    expect(html).not.toContain('<span>STOP</span>');
    // The strip has every hiker.
    for (const h of HIKERS) expect(html).toContain(`>${h.name.toUpperCase()}</span>`);
    // Purple is only for a wipe out: none on the first hiker’s die.
    expect(html).not.toContain(WIPE_OUT_PURPLE.mid);
  });

  it('labels each face with what it gives at the tier', () => {
    expect(FACES.map((f) => faceLabel(f, 'prize', 1))).toEqual([
      'ITEM',
      'DOUBLE NEXT',
      `+${HD.amounts[1]} ENERGY`,
      `+${HD.amounts[1]} APPETITE`,
      '1 RESOURCE',
      `+${HD.amounts[1]} MORALE`,
    ]);
    expect(faceLabel('resource', 'prize', 3)).toBe(`${HD.amounts[3]} RESOURCES`);
    expect(faceLabel('morale', 'red', 3)).toBe('BUST');
    expect(faceLabel('energy', 'purple', 3)).toBe('WIPE OUT');
  });

  it('RISK counts the red and purple faces', () => {
    expect(riskWord({ faces: freshDie(1, false) })).toBe('RISK 1/6');
    expect(riskWord({ faces: freshDie(2, true) })).toBe('RISK 3/6');
  });

  it('the ROLL panel: the roll, and the pips toward the next red', () => {
    let s = dice();
    expect([rollNumber(s), rollsTowardRed(s), nextRedIn(s)]).toEqual([1, 0, HD.rollsPerRed]);
    s = land(s, 'item');
    expect([rollNumber(s), rollsTowardRed(s), nextRedIn(s)]).toEqual([1, 1, HD.rollsPerRed - 1]);
    expect(rollNumber(roll(s))).toBe(2);
    s = land(s, 'item');
    // A face just turned red: back to none lit.
    expect([rollNumber(s), rollsTowardRed(s), nextRedIn(s)]).toEqual([2, 0, HD.rollsPerRed]);
    const html = svg(createElement(RollPanel, { game: land(s, 'item') }));
    expect(html).toContain('>ROLL 3</text>');
    expect(html).toContain('>NEXT RED IN 1</text>');
    // One pip lit red, one empty.
    expect(html.split('#C8423A').length - 1).toBeGreaterThan(0);
  });

  it('the pips and the tray’s slots fit their panels', () => {
    for (let of = 1; of <= HD.most.rollsPerRed + HD.prepareRollsPerRed; of++) {
      const { xs, size } = panelPips(of);
      expect(xs).toHaveLength(of);
      expect(xs[0]!).toBeGreaterThanOrEqual(PANEL.x + 3);
      expect(xs[of - 1]! + size).toBeLessThanOrEqual(PANEL.x + PANEL.w - 3);
    }
    // The mock-up: three prizes 44 apart, then ×2 NEXT.
    expect(traySlots(3, true)).toEqual({ xs: [74, 118, 162], w: 38, badgeX: 208 });
    for (let n = 1; n <= 8; n++) {
      const { xs, w, badgeX } = traySlots(n, true);
      expect(xs[n - 1]! + w).toBeLessThan(badgeX);
      expect(badgeX + 40).toBeLessThanOrEqual(TRAY.x + TRAY.w - 6);
    }
  });

  it('a prize: +n ENERGY! over the die and in the hiker’s tray, and ×2 NEXT while a double waits', () => {
    let s = land(dice(3), 'energy');
    const n = HD.amounts[3];
    expect(svg(createElement(DieLine, { game: s, name: 'FINN' }))).toContain(
      `>+${n} ENERGY!</text>`,
    );
    let tray = svg(createElement(PotTray, { game: s, name: 'FINN' }));
    expect(tray).toContain('>FINN&#x27;S POT</text>');
    expect(tray).toContain(`>×${n}</text>`);
    expect(tray).not.toContain('>NEXT</text>');
    s = land(s, 'double');
    tray = svg(createElement(PotTray, { game: s, name: 'FINN' }));
    expect(tray).toContain('>NEXT</text>');
  });

  it('a bust: BUST! in red, and the tray says what was lost', () => {
    const s = land(land(dice(), 'energy'), 'morale');
    expect(s.phase).toBe('bust');
    const line = svg(createElement(DieLine, { game: s, name: 'FINN' }));
    expect(line).toContain('>BUST!</text>');
    expect(line).toContain('fill="#C8423A"');
    expect(svg(createElement(PotTray, { game: s, name: 'FINN' }))).toContain(
      '>FINN LOSES THEIR WINNINGS.</text>',
    );
  });

  it('a wipe out: WIPE OUT! in purple, a shockwave and everyone’s prizes flying off', () => {
    const before = land(land(dice(), 'energy'), 'item');
    expect(wonFaces(before)).toEqual(['item', 'energy']);
    const s = land({ ...before, faces: freshDie(1, true) }, 'resource');
    expect(s.phase).toBe('wipe');
    expect(wonFaces(s)).toEqual([]);
    const line = svg(createElement(DieLine, { game: s, name: 'MOM' }));
    expect(line).toContain('>WIPE OUT!</text>');
    expect(line).toContain(`fill="${WIPE_OUT_PURPLE.mid}"`);
    expect(svg(createElement(PotTray, { game: s, name: 'MOM' }))).toContain(
      '>EVERYONE LOSES THEIR WINNINGS</text>',
    );
    expect(svg(createElement(Shockwave, { k: 1 }))).toContain(WIPE_OUT_PURPLE.light);
    const flying = svg(createElement(FlyingPrizes, { faces: wonFaces(before), k: 1 }));
    expect(flying).toContain(WIPE_OUT_PURPLE.dark);
    // The purple face in the row.
    const row = svg(createElement(FaceRow, { faces: s.faces, lit: 4, tier: 3 }));
    expect(row).toContain('>WIPE OUT</text>');
    expect(row).toContain(`fill="${WIPE_OUT_PURPLE.mid}"`);
  });
});
