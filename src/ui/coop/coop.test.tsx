/**
 * Pass and play's words, setup and trail screens (72-pass-and-play.md,
 * sections 2–5 and 9): the chip, END and its check, the labels and counts,
 * START HIKE's rule, the colors, the unlocks, and the handoff, chip and turns
 * window as rendered (Chosen gone: 74, section 1.1).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { CoopOrder, PlayerIndex } from '../../engine/coop';
import { fixtureGame, fixtureHiker, run } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import {
  coopStart,
  eachHasHiker,
  firstColors,
  START_OWNERS,
  coopUnlocks,
  handOver,
  notUnlockedWords,
  refusalOf,
  spotFitsOf,
  takenBy,
  withPlayers,
  type HasHiker,
} from './coopSetup';
import {
  actedCount,
  andList,
  bringAsk,
  doneLabel,
  endTurnCheck,
  handoffTitle,
  panelHeader,
  theirHikerLabel,
  turnChip,
} from './coopWords';
import { HandoffScreen } from './HandoffScreen';
import { TurnChip } from './TurnChip';
import { CoopTurnsWindow } from '../menu/CoopTurnsWindow';

/** ash, birch, cedar (Ana's) and dot (Bo's) by default. */
const coop = (order: CoopOrder, owners: PlayerIndex[] = [0, 0, 0, 1]): GameState =>
  fixtureGame({ coop: { order, owners } });
const sit = (hikerId: string) => ({ type: 'sitByFire', hikerId }) as const;
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

describe('the words on the trail (section 3.3)', () => {
  it('the chip names the player whose turn it is', () => {
    expect(turnChip(coop('normal'))).toBe('ANA’S TURN');
    expect(turnChip(run(coop('serpentine'), { type: 'endTurn' }))).toBe('BO’S TURN');
    expect(turnChip(fixtureGame())).toBe('');
  });

  it('END says DONE · the next turn’s, and nothing on the last turn', () => {
    const s = coop('normal');
    expect(doneLabel(s)).toBe('DONE · BO’S TURN');
    const last = run(s, { type: 'endTurn' });
    expect(doneLabel(last)).toBeUndefined();
    expect(doneLabel(fixtureGame())).toBeUndefined();
  });

  it('the END check names who hasn’t acted', () => {
    expect(endTurnCheck(['Mitchell'])).toEqual({
      title: 'End your turn?',
      message: 'Mitchell hasn’t acted yet. End your turn anyway?',
      keep: 'KEEP PLAYING',
      end: 'END MY TURN',
    });
    expect(endTurnCheck(['Mitchell', 'Leah', 'Loki']).message).toBe(
      'Mitchell, Leah and Loki haven’t acted yet. End your turn anyway?',
    );
  });

  it('the other player’s hiker is marked with their name', () => {
    const s = coop('normal');
    expect(theirHikerLabel(s, { id: 'dot' })).toBe('BO’S HIKER');
    expect(theirHikerLabel(s, { id: 'ash' })).toBe('ANA’S HIKER');
    expect(theirHikerLabel(fixtureGame(), { id: 'dot' })).toBe('');
  });

  it('only single player says {HIKER}’S TURN in the panel', () => {
    expect(panelHeader(fixtureGame(), 'Mitchell')).toBe('MITCHELL’S TURN');
    expect(panelHeader(coop('normal'), 'Mitchell')).toBe('MITCHELL');
    expect(panelHeader(coop('serpentine'), 'Mitchell')).toBe('MITCHELL');
  });

  it('the acted count is the current player’s hikers', () => {
    let s = coop('normal');
    expect(actedCount(s)).toEqual({ acted: 0, of: 3 });
    s = run(s, sit('ash'));
    expect(actedCount(s)).toEqual({ acted: 1, of: 3 });
    s = run(s, { type: 'endTurn' });
    expect(actedCount(s)).toEqual({ acted: 0, of: 1 });
    // Single player: the party, as today.
    const solo = run(fixtureGame(), sit('ash'));
    expect(actedCount(solo)).toEqual({ acted: 1, of: 4 });
  });

  it('the handoff’s line', () => {
    expect(handoffTitle(coop('normal'), 1)).toBe('BO’S TURN');
  });
});

describe('74 section 1.2: Move all’s question to the other player', () => {
  it('two hikers', () => {
    expect(
      bringAsk({
        player: 'Mom',
        mover: 'Wyatt',
        hikers: ['Gdog', 'Catie'],
        tile: 'Opportunity',
        phase: 'morning',
      }),
    ).toEqual({
      title: 'Mom, can Gdog and Catie come?',
      chip: 'MOM’S HIKERS',
      message:
        'Wyatt is moving the group to the Opportunity. They’d go too, and use their action this Morning.',
      line: 'No: the group goes without them.',
      no: 'No, they stay',
      yes: 'Yes, bring them',
      dontMove: 'Don’t move',
    });
  });

  it('one hiker, and the Summit keeps its own “the”', () => {
    expect(
      bringAsk({
        player: 'Mom',
        mover: 'Wyatt',
        hikers: ['Gdog'],
        tile: 'the Summit',
        phase: 'night',
      }),
    ).toEqual({
      title: 'Mom, can Gdog come?',
      chip: 'MOM’S HIKER',
      message:
        'Wyatt is moving the group to the Summit. Gdog would go too, and use their action this Night.',
      line: 'No: the group goes without Gdog.',
      no: 'No, Gdog stays',
      yes: 'Yes, bring Gdog',
      dontMove: 'Don’t move',
    });
  });

  it('three names', () => {
    expect(andList(['Gdog', 'Catie', 'Loki'])).toBe('Gdog, Catie and Loki');
  });
});

describe('Hiker Select (section 2)', () => {
  it('starts with spots 1–2 for player 1 and 3–4 for player 2', () => {
    expect(START_OWNERS).toEqual([0, 0, 1, 1]);
  });

  it('START HIKE needs a hiker for each player', () => {
    expect(eachHasHiker(['a', 'b', 'c', 'd'], [0, 0, 0, 1])).toBe(true);
    expect(eachHasHiker(['a', 'b', 'c', null], [0, 0, 0, 1])).toBe(false);
    expect(eachHasHiker(['a', 'b', 'c', 'd'], [0, 0, 0, 0])).toBe(false);
    expect(eachHasHiker([null, null, 'c', null], [0, 0, 1, 1])).toBe(false);
  });

  it('no two players share a color', () => {
    const pass = (colors: string[]) =>
      ({ style: { hats: {}, plantFlags: true, colors } }) as unknown as Parameters<
        typeof firstColors
      >[0];
    expect(firstColors(pass(['orange', 'blue']), pass(['green', 'red']))).toEqual([
      'orange',
      'green',
    ]);
    // Player 2's first color is player 1's: they take their next.
    expect(firstColors(pass(['orange', 'blue']), pass(['orange', 'purple']))).toEqual([
      'orange',
      'purple',
    ]);
    expect(takenBy(['orange', 'blue'], 0, 'blue')).toBe(true);
    expect(takenBy(['orange', 'blue'], 0, 'orange')).toBe(false);
  });

  it('74 section 1.3: a card is open on either pass; each spot is its player’s own', () => {
    const p = (unlocked: string[]) => ({ record: { unlocked } });
    const u = coopUnlocks(p(['pepper']), p(['goldie', 'pepper']));
    expect([...u.either].sort()).toEqual(['goldie', 'pepper']);
    expect(u.each).toEqual([['pepper'], ['goldie', 'pepper']]);
    expect(coopUnlocks(p(['pepper']), null)).toEqual({
      either: ['pepper'],
      each: [['pepper'], []],
    });
  });

  // Wyatt (player 1) has Pepper; Mom (player 2) has Goldie; both have the starters.
  const HAS: HasHiker = (player, id) =>
    ['mitchell', 'leah', 'gdog', 'catie'].includes(id) ||
    (player === 0 ? id === 'pepper' : id === 'goldie');
  const OWNERS = [0, 0, 1, 1] as const;

  it('a spot refuses a hiker its player lacks, and a swap checks both hikers', () => {
    const fits = spotFitsOf(OWNERS, HAS);
    expect([0, 1, 2, 3].map((spot) => fits('pepper', spot))).toEqual([true, true, false, false]);
    expect([0, 1, 2, 3].map((spot) => fits('gdog', spot))).toEqual([true, true, true, true]);
    const party = ['pepper', null, 'goldie', null];
    expect(refusalOf(party, OWNERS, 'pepper', 3, HAS)).toEqual({ hiker: 'pepper', player: 1 });
    expect(refusalOf(party, OWNERS, 'pepper', 1, HAS)).toBeNull();
    // Gdog from spot 4 onto Pepper's spot would send Pepper to Mom's spot.
    expect(refusalOf(['pepper', null, null, 'gdog'], OWNERS, 'gdog', 0, HAS)).toEqual({
      hiker: 'pepper',
      player: 1,
    });
    expect(notUnlockedWords('Pepper', 'Mom')).toBe('Pepper isn’t unlocked on Mom’s pass.');
  });

  it('handing a spot over empties it when the new player doesn’t have its hiker', () => {
    const out = handOver(['pepper', 'gdog', null, null], OWNERS, 0, 1, HAS);
    expect(out).toEqual({ party: [null, 'gdog', null, null], owners: [1, 0, 1, 1], out: 'pepper' });
    const kept = handOver(['pepper', 'gdog', null, null], OWNERS, 1, 1, HAS);
    expect(kept).toEqual({
      party: ['pepper', 'gdog', null, null],
      owners: [0, 1, 1, 1],
      out: null,
    });
  });

  it('each hiker plays for their spot’s player, and the players wear their hikers’ color', () => {
    const hikers = withPlayers(
      [fixtureHiker('ash'), fixtureHiker('dot')].map((h, i) => ({
        ...h,
        colorId: i ? 'blue' : 'orange',
      })),
      ['ash', null, 'dot', null],
      [0, 0, 1, 1],
    );
    expect(hikers.map((h) => h.player)).toEqual([0, 1]);
    const style = { hats: {}, plantFlags: true, colors: ['orange', 'blue'] };
    const start = coopStart(
      { id: 'p1', name: 'Ana', style } as never,
      { p2: 'p2', order: 'serpentine' },
      hikers,
      { id: 'p2', name: 'Bo', style } as never,
    );
    expect(start.order).toBe('serpentine');
    expect(start.players.map((p) => [p.passId, p.name, p.colorId])).toEqual([
      ['p1', 'Ana', 'orange'],
      ['p2', 'Bo', 'blue'],
    ]);
  });
});

describe('the trail’s screens, rendered (sections 3–5)', () => {
  it('the handoff: whose turn, CONTINUE, and nothing else', () => {
    const out = html(
      createElement(HandoffScreen, { name: 'Mom', colorId: 'blue', onContinue: () => undefined }),
    );
    expect(out).toContain('PASS THE DEVICE');
    expect(out).toContain('MOM’S TURN');
    expect(out).toContain('CONTINUE');
    expect(out).not.toContain('data-handoff-hiker');
  });

  it('the turn chip, and none in single player', () => {
    expect(html(createElement(TurnChip, { state: coop('normal') }))).toContain('ANA’S TURN');
    expect(html(createElement(TurnChip, { state: fixtureGame() }))).toBe('');
  });

  it('74 section 1.1: How Do You Take Turns? has exactly two cards, NORMAL and SERPENTINE', () => {
    const out = html(
      createElement(CoopTurnsWindow, {
        players: [
          { name: 'Wyatt', colorId: 'orange' },
          { name: 'Mom', colorId: 'blue' },
        ],
        start: 'normal',
        onNext: () => undefined,
        onBack: () => undefined,
        onClose: () => undefined,
      }),
    );
    expect([...out.matchAll(/data-order="([a-z]+)"/g)].map((m) => m[1])).toEqual([
      'normal',
      'serpentine',
    ]);
    expect(out).not.toContain('CHOSEN');
    expect(out).toContain('Wyatt plays first, then Mom. The same every phase.');
    expect(out).toContain('Whoever went second goes first next phase.');
  });
});
