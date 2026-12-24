/**
 * Pass and play's board (72-pass-and-play.md, section 8; 72-game-text.md,
 * "The score"): THE PARTY and a column per player, each row's cells, the line
 * under the board, the safe board, and CO-OP WITH in Past Hikes. A
 * single-player board has none of it.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { coopColumns, type CoopColumn } from '../../engine/coopScore';
import { hikeScore } from '../../engine/score';
import { fixtureGame } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import { pastHikeOf } from '../../store/pastHikes';
import { emptyPassList, makePass } from '../../store/passes';
import { BOARD_NOTE, coopCell, columnHead, coopWithLine } from '../coop/coopWords';
import { PastHikesWindow } from '../gallery/PastHikesWindow';
import { SafeBoard } from './SafeBoard';
import { summitViewOf } from './summitParty';
import { SummitScreen } from './SummitScreen';

const noop = () => {};

/** A 3 + 1 hike at the summit, with some counts. */
function coopSummit(): GameState {
  const s = fixtureGame({ coop: { order: 'normal', owners: [0, 0, 0, 1] } });
  s.summit = true;
  s.score!.byHiker = {
    ash: { attempts: 20, passes: 18, capsGained: 30, crafted: 5, injuries: 1 },
    birch: { attempts: 16, passes: 13, capsGained: 38, crafted: 4, injuries: 0 },
    dot: { attempts: 12, passes: 10, capsGained: 23, crafted: 5, injuries: 1 },
  };
  s.score!.sharedCaps = 5;
  return s;
}

const col = (over: Partial<CoopColumn>): CoopColumn => ({
  player: 0,
  name: 'Wyatt',
  colorId: 'orange',
  hikers: 3,
  passes: 31,
  attempts: 36,
  caps: 68,
  shared: 5,
  crafted: 9,
  injuries: 1,
  abandoned: 0,
  ...over,
});

describe('72-game-text: the score’s words', () => {
  it('the heads, the cells and the marks', () => {
    expect(columnHead(col({}))).toBe('WYATT · 3 HIKERS');
    expect(columnHead(col({ name: 'Mom', hikers: 1 }))).toBe('MOM · 1 HIKER');
    // Online with 3 or 4 players, only the name fits.
    expect(columnHead(col({}), 3)).toBe('WYATT');
    expect(coopCell(col({}), 'challenges')).toEqual({ main: '31', small: '/36' });
    expect(coopCell(col({}), 'caps')).toEqual({ main: '68', small: '+5 shared' });
    expect(coopCell(col({ shared: 0 }), 'caps')).toEqual({ main: '68' });
    expect(coopCell(col({}), 'crafted')).toEqual({ main: '9' });
    expect(coopCell(col({}), 'level')).toEqual({ main: 'team' });
    expect(coopCell(col({}), 'days')).toEqual({ main: 'team' });
    expect(coopCell(col({}), 'injuries')).toEqual({ main: '1', small: 'of 3 hikers' });
    expect(coopCell(col({ hikers: 1 }), 'injuries')).toEqual({ main: '1', small: 'of 1' });
    expect(coopCell(col({}), 'abandoned')).toEqual({ main: '0' });
    expect(BOARD_NOTE).toBe('Each player’s column counts their own hikers.');
    expect(coopWithLine('Mom')).toBe('CO-OP WITH MOM');
  });
});

describe('72 section 8: the board', () => {
  it('the summit board: THE PARTY, a chip per player, their cells in each row, the note', () => {
    const state = coopSummit();
    const out = renderToStaticMarkup(
      createElement(SummitScreen, {
        view: summitViewOf(state),
        card: hikeScore(state),
        abandoned: false,
        onTitle: noop,
      }),
    );
    expect(out).toContain('data-coop="2"');
    expect(out).toContain('THE PARTY');
    expect(out).toContain('ANA · 3 HIKERS');
    expect(out).toContain('BO · 1 HIKER');
    // 7 rows × 2 players.
    expect(out.match(/data-cell=""/g)).toHaveLength(14);
    expect(out).toContain('31<small> /36</small>');
    expect(out).toContain('10<small> /12</small>');
    expect(out).toContain('68<small> +5 shared</small>');
    expect(out).toContain('1<small> of 3 hikers</small>');
    expect(out).toContain('1<small> of 1</small>');
    expect(out).toContain(BOARD_NOTE);
  });

  it('the safe board shows them too', () => {
    const state = coopSummit();
    const out = renderToStaticMarkup(
      createElement(SafeBoard, {
        card: hikeScore(state),
        abandoned: false,
        title: 'SUMMIT REACHED',
        difficulty: 'MEDIUM',
        onTitle: noop,
        coop: coopColumns(state)!,
      }),
    );
    expect(out).toContain('ANA · 3 HIKERS');
    expect(out.match(/data-cell=""/g)).toHaveLength(14);
    expect(out).toContain(BOARD_NOTE);
  });

  it('a single-player board is as before', () => {
    const state = { ...fixtureGame(), summit: true as const };
    const out = renderToStaticMarkup(
      createElement(SummitScreen, {
        view: summitViewOf(state),
        card: hikeScore(state),
        abandoned: false,
        onTitle: noop,
      }),
    );
    expect(out).not.toContain('data-coop');
    expect(out).not.toContain('THE PARTY');
    expect(out).not.toContain('data-cell');
    expect(out).not.toContain(BOARD_NOTE);
  });

  it('Past Hikes: CO-OP WITH under a co-op hike, nothing under a solo one', () => {
    const made = makePass(
      emptyPassList(),
      { name: 'Wyatt', color: 'orange', favorite: 'finn' },
      { now: '2026-12-20T10:00:00.000Z', rand: () => 0.3 },
    );
    if (!made.ok) throw new Error(made.error);
    const coopHike = { ...pastHikeOf(coopSummit(), '2026-12-20T10:00:00.000Z'), coopWith: 'Mom' };
    const solo = { ...pastHikeOf({ ...fixtureGame(), summit: true }, 'x'), seed: 99 };
    const pass = {
      ...made.pass,
      record: { ...made.pass.record, pastHikes: [coopHike, solo] },
    };
    const html = renderToStaticMarkup(
      createElement(PastHikesWindow, { pass, passes: [pass], onBack: noop, onClose: noop }),
    );
    expect(html).toContain('CO-OP WITH MOM');
    expect(html.match(/data-past-coop/g)).toHaveLength(1);
  });
});
