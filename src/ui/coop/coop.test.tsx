/**
 * Pass and play's words, setup and trail screens (72-pass-and-play.md,
 * sections 2–5 and 9): the chip, END and its check, the labels and counts,
 * START HIKE's rule, the colors, the unlocks, the order screen's moves, and
 * the handoff, chip and order screen as rendered.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { validateAction } from '../../engine/applyAction';
import type { CoopOrder, PlayerIndex } from '../../engine/coop';
import { fixtureGame, fixtureHiker, run } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import {
  coopStart,
  eachHasHiker,
  firstColors,
  START_OWNERS,
  takenBy,
  unlockedOnEither,
  withPlayers,
} from './coopSetup';
import {
  actedCount,
  doneLabel,
  endTurnCheck,
  handoffTitle,
  panelHeader,
  theirHikerLabel,
  turnChip,
} from './coopWords';
import { HandoffScreen } from './HandoffScreen';
import { OrderScreen } from './OrderScreen';
import { moveIn, startOrder } from './orderMoves';
import { TurnChip } from './TurnChip';

/** ash, birch, cedar (Ana's) and dot (Bo's) by default. */
const coop = (order: CoopOrder, owners: PlayerIndex[] = [0, 0, 0, 1]): GameState =>
  fixtureGame({ coop: { order, owners } });
const sit = (hikerId: string) => ({ type: 'sitByFire', hikerId }) as const;
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

describe('the words on the trail (section 3.3)', () => {
  it('the chip names the player, or in Chosen the hiker who’s up', () => {
    expect(turnChip(coop('normal'))).toBe('ANA’S TURN');
    const chosen = run(coop('chosen'), {
      type: 'setDayOrder',
      order: ['dot', 'ash', 'birch', 'cedar'],
    });
    expect(turnChip(chosen)).toBe('DOT’S TURN');
    expect(turnChip(fixtureGame())).toBe('');
  });

  it('END says DONE · the next turn’s, and nothing on the last turn', () => {
    const s = coop('normal');
    expect(doneLabel(s)).toBe('DONE · BO’S TURN');
    const last = run(s, { type: 'endTurn' });
    expect(doneLabel(last)).toBeUndefined();
    const chosen = run(coop('chosen'), {
      type: 'setDayOrder',
      order: ['ash', 'dot', 'birch', 'cedar'],
    });
    expect(doneLabel(chosen)).toBe('DONE · DOT’S TURN');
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

  it('only Chosen and single player say {HIKER}’S TURN in the panel', () => {
    expect(panelHeader(fixtureGame(), 'Mitchell')).toBe('MITCHELL’S TURN');
    expect(panelHeader(coop('normal'), 'Mitchell')).toBe('MITCHELL');
    expect(panelHeader(coop('serpentine'), 'Mitchell')).toBe('MITCHELL');
    expect(panelHeader(coop('chosen'), 'Mitchell')).toBe('MITCHELL’S TURN');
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

  it('a hiker unlocked on either pass counts', () => {
    const p = (unlocked: string[]) => ({ record: { unlocked } });
    expect(unlockedOnEither(p(['pepper']), p(['goldie', 'pepper'])).sort()).toEqual([
      'goldie',
      'pepper',
    ]);
    expect(unlockedOnEither(p(['pepper']), null)).toEqual(['pepper']);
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

describe('Chosen’s order screen (section 5)', () => {
  it('starts from yesterday’s order, without the hikers who are out', () => {
    let s = run(coop('chosen'), { type: 'setDayOrder', order: ['dot', 'cedar', 'ash', 'birch'] });
    expect(startOrder(s)).toEqual(['dot', 'cedar', 'ash', 'birch']);
    s = structuredClone(s);
    s.hikers.find((h) => h.id === 'cedar')!.status = 'passedOut';
    expect(startOrder(s)).toEqual(['dot', 'ash', 'birch']);
  });

  it('◂ and ▸ move a hiker one place; the ends stay', () => {
    const o = ['a', 'b', 'c', 'd'];
    expect(moveIn(o, 'c', -1)).toEqual(['a', 'c', 'b', 'd']);
    expect(moveIn(o, 'c', 1)).toEqual(['a', 'b', 'd', 'c']);
    expect(moveIn(o, 'a', -1)).toEqual(o);
    expect(moveIn(o, 'd', 1)).toEqual(o);
  });

  it('START DAY’s order is one the engine takes', () => {
    const s = coop('chosen');
    expect(validateAction(s, { type: 'setDayOrder', order: startOrder(s) })).toBeNull();
  });
});

describe('the trail’s screens, rendered (sections 3–5)', () => {
  it('the handoff: whose turn, CONTINUE, and nothing else in Normal', () => {
    const out = html(
      createElement(HandoffScreen, { name: 'Mom', colorId: 'blue', onContinue: () => undefined }),
    );
    expect(out).toContain('PASS THE DEVICE');
    expect(out).toContain('MOM’S TURN');
    expect(out).toContain('CONTINUE');
    expect(out).not.toContain('data-handoff-hiker');
  });

  it('the handoff in Chosen shows the hiker who’s up', () => {
    const out = html(
      createElement(HandoffScreen, {
        name: 'Mom',
        colorId: 'blue',
        hiker: { id: 'catie', name: 'Catie' },
        onContinue: () => undefined,
      }),
    );
    expect(out).toContain('MOM’S TURN');
    expect(out).toContain('data-handoff-hiker="catie"');
    expect(out).toContain('CATIE');
  });

  it('the turn chip, and none in single player', () => {
    expect(html(createElement(TurnChip, { state: coop('normal') }))).toContain('ANA’S TURN');
    expect(html(createElement(TurnChip, { state: fixtureGame() }))).toBe('');
  });

  it('the order screen: a card per hiker in order, and START DAY', () => {
    const s = coop('chosen', [0, 1, 0, 1]);
    const out = html(createElement(OrderScreen, { state: s, onStart: () => undefined }));
    expect(out).toContain('DAY 1 · WHO GOES WHEN?');
    expect(out).toContain('The order holds all day: morning, afternoon and night.');
    expect([...out.matchAll(/data-order-card="([a-z]+)"/g)].map((m) => m[1])).toEqual(
      startOrder(s),
    );
    expect(out).toContain('START DAY');
  });
});
