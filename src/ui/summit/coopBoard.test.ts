/**
 * Pass and play's board (72-pass-and-play.md, section 8; 72-game-text.md,
 * "The score"): THE PARTY and a column per player, each row's cells, the line
 * under the board, the safe board, and CO-OP WITH in Past Hikes. A
 * single-player board has none of it.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import words from '../../../docs/design/91-92-game-text.md?raw';
import { coopColumns, hikerColumns, type CoopColumn } from '../../engine/coopScore';
import { hikeScore } from '../../engine/score';
import { fixtureGame } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import { pastHikeOf, readPastHikes } from '../../store/pastHikes';
import { emptyPassList, makePass } from '../../store/passes';
import {
  BOARD_NOTES,
  coopCell,
  hikerHead,
  shareWords,
  SIDE_WORDS,
  columnHead,
  coopWithLine,
} from '../coop/coopWords';
import { PastHikesWindow } from '../gallery/PastHikesWindow';
import { SafeBoard } from './SafeBoard';
import { summitViewOf, summitViewOfHike, type CoopSides } from './summitParty';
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
    // XP, or the team's on a hike from before XP was counted by hiker (92, section 3).
    expect(coopCell(col({ xp: 240 }), 'level')).toEqual({ main: '240', small: 'XP' });
    expect(coopCell(col({}), 'level')).toEqual({ main: 'team' });
    expect(coopCell(col({}), 'days')).toEqual({ main: 'team' });
    expect(coopCell(col({}), 'injuries')).toEqual({ main: '1', small: 'of 3 hikers' });
    expect(coopCell(col({ hikers: 1 }), 'injuries')).toEqual({ main: '1', small: 'of 1' });
    expect(coopCell(col({}), 'abandoned')).toEqual({ main: '0' });
    expect(coopWithLine('Mom')).toBe('CO-OP WITH MOM');
  });
});

describe('91-92-game-text: spec 92’s words', () => {
  const has = (s: string) => expect(words, s).toContain(s);

  it('the switch, the lines under the board, a hiker’s head and a share', () => {
    has(`\`${SIDE_WORDS.player}\` · \`${SIDE_WORDS.hiker}\``);
    has(`| Under the board, BY PLAYER (DM Sans) | ${BOARD_NOTES.player} |`);
    has(`| Under the board, BY HIKER (DM Sans) | ${BOARD_NOTES.hiker} |`);
    expect(hikerHead({ name: 'Gdog' })).toBe('GDOG');
    expect(shareWords(63)).toBe('63%');
    // A hiker's injuries need no "of 1".
    expect(coopCell({ ...col({}), hikerId: 'ash' }, 'injuries')).toEqual({ main: '1' });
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
    expect(out).toContain(BOARD_NOTES.player);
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
        coop: { players: coopColumns(state)! },
      }),
    );
    expect(out).toContain('ANA · 3 HIKERS');
    expect(out.match(/data-cell=""/g)).toHaveLength(14);
    expect(out).toContain(BOARD_NOTES.player);
  });

  /** The safe board, as text and marks. */
  const safe = (coop: CoopSides, state = coopSummit()) =>
    renderToStaticMarkup(
      createElement(SafeBoard, {
        card: hikeScore(state),
        abandoned: false,
        title: 'SUMMIT REACHED',
        difficulty: 'MEDIUM',
        onTitle: noop,
        coop,
      }),
    );

  it('92: a share under each number, and everyone’s under the party’s', () => {
    const state = coopSummit();
    state.party = { xp: 500, level: 5, points: 0 };
    const by = state.score!.byHiker!;
    for (const [id, xp] of [
      ['ash', 130],
      ['birch', 110],
      ['dot', 260],
    ] as const)
      by[id]!.xp = xp;
    const out = safe({ players: coopColumns(state)!, hikers: hikerColumns(state)! }, state);
    // Four rows with shares (challenges, caps, crafted, level), two players.
    expect(out.match(/data-share=""/g)).toHaveLength(8);
    expect(out.match(/data-stack=""/g)).toHaveLength(4);
    expect(out).toContain('240<small> XP</small>');
    expect(out).toContain('>48%<');
    expect(out).toContain('>52%<');
    // 5 caps no hiker earned: a piece of their own.
    expect(out.match(/data-shared=""/g)).toHaveLength(1);
    expect(out).toContain('aria-pressed="true">BY PLAYER<');
    expect(out).toContain('aria-pressed="false">BY HIKER<');
  });

  it('92: a Past Hike from before has no switch, and Party level is the team’s', () => {
    const players = coopColumns(coopSummit())!;
    for (const c of players) delete c.xp;
    const out = safe({ players });
    expect(out).not.toContain('BY HIKER');
    expect(out.match(/data-team="true"/g)).toHaveLength(4);
    expect(out.match(/data-share=""/g)).toHaveLength(6);
  });

  it('92: a Past Hike keeps both sides, and reads them back', () => {
    const state = coopSummit();
    const hike = pastHikeOf(state, '2026-12-25T10:00:00.000Z');
    const [back] = readPastHikes(JSON.parse(JSON.stringify([hike])));
    expect(back?.coop).toEqual(coopColumns(state));
    expect(back?.coopHikers).toEqual(hikerColumns(state));
    expect(summitViewOfHike(back!).coop).toEqual(summitViewOf(state).coop);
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
    expect(out).not.toContain(BOARD_NOTES.player);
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
