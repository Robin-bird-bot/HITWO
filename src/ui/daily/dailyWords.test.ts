/**
 * The Daily Challenge window's words (74-stamps-daily-and-pass-and-play.md,
 * section 4.10; 74-game-text.md, "The Daily Challenge" and "Menu"), and the
 * summit's bonus row.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DAILY_THEME_BY_ID } from '../../content/dailies';
import { CUSTOM_GAME_TILES } from '../../store/customKept';
import {
  biomesOf,
  daySeed,
  gamesOf,
  hikersOf,
  ownRules,
  rulesOf,
  type Daily,
} from '../../store/daily';
import { bonusOf } from '../../store/dailyDay';
import type { TrailPass } from '../../store/passes';
import type { GameState, LoadResult } from '../../engine';
import { dailyBonusWords } from '../summit/capsWords';
import { DailyWindow } from './DailyWindow';
import {
  bestRows,
  bonusParts,
  countdownWords,
  dailyContinueLine,
  dailyKicker,
  dailyModeState,
  dailyTryOf,
  footerWords,
  olderTryWords,
  posterName,
  ruleBoxes,
  themeLine,
} from './dailyWords';

const DAY = '2026-12-20';

/** A theme's daily on DAY (whatever today's theme is). */
function dailyOf(themeId: string): Daily {
  const theme = DAILY_THEME_BY_ID.get(themeId)!;
  const biomes = biomesOf(DAY);
  const rules = rulesOf(theme, DAY);
  return {
    dayKey: DAY,
    theme,
    biomes,
    hikers: hikersOf(theme, DAY, { unlocked: [] }),
    games: gamesOf(theme, DAY, biomes),
    rules,
    own: ownRules(theme),
    bonus: bonusOf(rules),
    seed: daySeed(DAY),
  };
}

/** A pass with just what the window reads. */
const passOf = (id: string, name: string, daily?: TrailPass['daily']): TrailPass =>
  ({ id, name, color: 'blue', ...(daily ? { daily } : {}) }) as TrailPass;

describe('the window’s words (74-game-text.md)', () => {
  it('the kicker and an older try', () => {
    expect(dailyKicker(DAY)).toBe('DAILY CHALLENGE · SUN · DEC 20');
    expect(olderTryWords('2026-12-19')).toBe('FROM SAT · DEC 19 · NO REWARD');
  });

  it('the countdown to midnight, each minute', () => {
    expect(countdownWords(new Date(2026, 11, 20, 17, 48))).toBe('NEW IN 6 H 12 M');
    expect(countdownWords(new Date(2026, 11, 20, 23, 48))).toBe('NEW IN 12 M');
    expect(countdownWords(new Date(2026, 11, 20, 23, 59, 30))).toBe('NEW IN 1 M');
  });

  it('the footer', () => {
    expect(footerWords(1)).toBe('YOUR TRY IS SAVED IN THE DAILY SLOT · TRIES TODAY: 1');
  });

  it('the theme’s line names Family Reunion’s family', () => {
    const d = dailyOf('familyReunion');
    expect(themeLine(d.theme, d)).toMatch(/^Four from one family: the [A-Z][a-z]+\.$/);
    const dodge = dailyOf('dodgeDay');
    expect(themeLine(dodge.theme, dodge)).toBe(
      'Every challenge is a Dodge, any creature. The Challengers take it on.',
    );
  });

  it('the rules boxes: the daily’s own words, and Custom’s for twists and helpers', () => {
    expect(ruleBoxes(dailyOf('dodgeDay'))).toEqual([
      { name: 'One Game: Dodge', line: 'Every challenge is a Dodge.' },
    ]);
    expect(ruleBoxes(dailyOf('moneyTalks'))).toEqual([
      { name: 'Cap Toll', line: 'Hold 20 caps to leave biome 1, and 40 to leave biome 2.' },
    ]);
    const plush = ruleBoxes(dailyOf('plushParty'));
    expect(plush[0]).toEqual({ name: 'Small Party', line: 'Only 2 hikers.' });
    expect(plush[1]?.name).toBe('Extra Heart');
    expect(ruleBoxes(dailyOf('wildCard'))[0]?.name).toBe('Random Mode');
    expect(ruleBoxes(dailyOf('mixedBag')).every((b) => b.name && b.line)).toBe(true);
  });

  it('a poster’s short name: a Dodge creature’s own', () => {
    const bees = CUSTOM_GAME_TILES.find((t) => t.key === 'bee-attack')!;
    expect(posterName(bees)).toBe('BEES');
    const other = CUSTOM_GAME_TILES.find((t) => t.game !== 'dodge')!;
    expect(posterName(other)).not.toMatch(/!$/);
  });

  it('a poster’s short name: the opportunity Raccoon Shuffle says so (77, section 7)', () => {
    const shell = CUSTOM_GAME_TILES.find((t) => t.key === 'roccos-shell-game')!;
    expect(posterName(shell)).toBe('RACCOON SHUFFLE (OPPORTUNITY)');
    const challenge = CUSTOM_GAME_TILES.find(
      (t) => t.game === 'raccoonShuffle' && t.kind !== 'opportunity',
    )!;
    expect(posterName(challenge)).toBe('RACCOON SHUFFLE');
    expect(posterName(CUSTOM_GAME_TILES.find((t) => t.key === 'citro-tub')!)).toBe('CITRO TUB');
  });

  it('the bonus', () => {
    expect(bonusParts({ gold: 30, prism: 2 })).toEqual({ gold: '+30', prism: '+2' });
    expect(bonusParts({ gold: 20, prism: 0 })).toEqual({ gold: '+20', prism: null });
  });
});

describe('BEST TODAY ON THIS DEVICE (4.8)', () => {
  it('best grade first, then fewer days, then TRIED, then NOT YET', () => {
    const rows = bestRows(
      [
        passOf('a', 'Ann'),
        passOf('m', 'Mom', { best: { day: DAY, grade: 'B', average: 80, days: 9 } }),
        passOf('t', 'Tia', { tried: DAY }),
        passOf('w', 'Wyatt', { best: { day: DAY, grade: 'A', average: 92, days: 13 } }),
        passOf('z', 'Zed', { best: { day: DAY, grade: 'A', average: 92, days: 11 } }),
        // Yesterday's best is gone today.
        passOf('y', 'Yan', { best: { day: '2026-12-19', grade: 'A', average: 99, days: 5 } }),
      ],
      DAY,
    );
    expect(rows.map((r) => `${r.name} ${r.words}`)).toEqual([
      'Zed A, DAY 11',
      'Wyatt A, DAY 13',
      'Mom B, DAY 9',
      'Tia TRIED',
      'Ann NOT YET',
      'Yan NOT YET',
    ]);
    expect(rows[0]!.color).toMatch(/^#/);
  });
});

describe('How Do You Hike? and the menu’s Continue (4.6, 4.10)', () => {
  const state = (dayKey: string, over = false) =>
    ({
      day: 4,
      summit: over,
      hikers: [{ status: 'active' }],
      daily: { dayKey, themeId: 'dodgeDay', level: 'hard', rules: [], trial: [], tryNo: 1 },
    }) as unknown as GameState;
  const read = (s: GameState): LoadResult => ({ ok: true, state: s });

  it('the daily slot’s unfinished try: today’s or an earlier day’s', () => {
    expect(dailyTryOf({ ok: false, reason: 'empty' }, DAY)).toBeNull();
    expect(dailyTryOf(read(state(DAY)), DAY)).toMatchObject({ dayKey: DAY, older: false });
    expect(dailyTryOf(read(state('2026-12-19')), DAY)?.older).toBe(true);
  });

  it('PLAY TODAY, CONTINUE with a try, DONE TODAY ✓ once paid', () => {
    const open = dailyTryOf(read(state(DAY)), DAY);
    expect(dailyModeState(passOf('w', 'Wyatt'), DAY, null)).toBe('play');
    expect(dailyModeState(passOf('w', 'Wyatt'), DAY, open)).toBe('continue');
    expect(dailyModeState(passOf('w', 'Wyatt', { paidDay: DAY }), DAY, null)).toBe('done');
    expect(dailyModeState(passOf('w', 'Wyatt', { paidDay: '2026-12-19' }), DAY, null)).toBe('play');
  });

  it('Continue’s line: DAILY · DODGE DAY', () => {
    expect(dailyContinueLine(dailyTryOf(read(state(DAY)), DAY)!)).toBe('DAILY · DODGE DAY');
  });
});

describe('the summit’s bonus row (74-game-text.md, "The summit window")', () => {
  it('already paid, or an older day', () => {
    expect(dailyBonusWords('paid')).toBe('DAILY BONUS · ALREADY PAID TODAY');
    expect(dailyBonusWords('old')).toBe('DAILY BONUS · NOT TODAY’S');
  });
});

describe('the window (4.10)', () => {
  const render = (over: Partial<Parameters<typeof DailyWindow>[0]> = {}) =>
    renderToStaticMarkup(
      createElement(DailyWindow, {
        passName: 'Wyatt',
        daily: dailyOf('dodgeDay'),
        open: null,
        tries: 0,
        paid: false,
        bests: [{ passId: 'w', name: 'Wyatt', words: 'NOT YET', color: '#2F6FA8' }],
        picks: {},
        onPick: () => undefined,
        onStart: () => undefined,
        onContinue: () => undefined,
        onBack: () => undefined,
        onClose: () => undefined,
        ...over,
      }),
    );

  it('shows the day, the level, the sections, the reward and Start', () => {
    const html = render();
    expect(html).toContain('DAILY CHALLENGE · SUN · DEC 20');
    expect(html).toContain('Dodge Day');
    expect(html).toContain('>HARD<');
    for (const s of ['THE BIOMES', 'THE HIKERS', 'THE RULES', 'TODAY&#x27;S GAMES'])
      expect(html).toContain(s);
    expect(html).toContain('BIOME 1');
    expect(html).toContain('One Game: Dodge');
    expect(html).toContain('AND MORE');
    expect(html).toContain('FIRST SUMMIT TODAY');
    expect(html).toContain('+30');
    expect(html).toContain('BEST TODAY ON THIS DEVICE');
    expect(html).toContain('YOUR TRY IS SAVED IN THE DAILY SLOT · TRIES TODAY: 0');
    expect(html).toContain('data-daily-go="start"');
    expect(html).not.toContain('Start over');
  });

  it('marks trial hikers, and New Faces shows ? cards', () => {
    expect(render()).toContain('TRIAL');
    const wild = render({ daily: dailyOf('wildCard') });
    expect(wild).toContain('NEW EACH TRY');
    expect(wild).toContain('ANY GAME');
    expect(render({ daily: dailyOf('familyReunion') })).toContain('No extra rules today.');
    expect(render({ daily: dailyOf('mixedBag') })).not.toContain('No extra rules today.');
  });

  it('PAID TODAY ✓ once paid, and Continue with Start over beside it', () => {
    const open = { state: {} as GameState, dayKey: DAY, older: false };
    const html = render({ paid: true, open, tries: 2 });
    expect(html).toContain('PAID TODAY ✓');
    expect(html).toContain('Come back tomorrow for a new one.');
    expect(html).toContain('data-daily-go="continue"');
    expect(html).toContain('Start over');
    expect(html).toContain('TRIES TODAY: 2');
    const older = render({ open: { ...open, dayKey: '2026-12-19', older: true } });
    expect(older).toContain('FROM SAT · DEC 19 · NO REWARD');
  });
});
