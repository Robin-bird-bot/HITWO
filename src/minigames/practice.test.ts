/** Practice before a minigame (94-practice-postcards-and-version.md, sections 2.4 and 2.7). */
import { describe, expect, it } from 'vitest';
import { DIFFICULTY, practicesOf } from '../config/difficulty';
import { createGame } from '../engine/newGame';
import { deserialize, SAVE_VERSION, serialize } from '../engine/save';
import { customReset } from '../engine/custom';
import { STARTING_PARTY } from '../content/characters';
import { dailyDials } from '../store/daily';
import { CUSTOM_RULES } from '../content/customRules';
import {
  beginPractice,
  canRestart,
  closePractice,
  endPractice,
  lineUpPractice,
  NO_PRACTICE,
  openPractice,
  practiceSeed,
  practicesLeft,
  restartPractice,
  type PracticeState,
} from './practice';

describe('practiceSeed', () => {
  it('is never the run’s seed, nor another practice’s', () => {
    for (const run of [0, 1, 7, 12345, 2 ** 31 - 1, 2 ** 32 - 1, 987654321]) {
      const seeds = Array.from({ length: 200 }, (_, k) => practiceSeed(run, k + 1));
      expect(seeds).not.toContain(run);
      expect(new Set(seeds).size).toBe(200);
      expect(seeds.every((s) => Number.isInteger(s) && s >= 0 && s < 2 ** 32)).toBe(true);
    }
  });

  it('is the same every time for the same practice', () => {
    expect(practiceSeed(42, 3)).toBe(practiceSeed(42, 3));
    expect(practiceSeed(42, 3)).not.toBe(practiceSeed(43, 3));
  });

  it('stays clear of the run’s seed even where the mix would land on it', () => {
    // Every run seed up to a few thousand, its first ten practices.
    for (let run = 0; run < 3000; run++)
      for (let n = 1; n <= 10; n++) expect(practiceSeed(run, n)).not.toBe(run);
  });
});

/** One practice all the way: open, Line up, its game, its end. */
const played = (s: PracticeState, limit: number | null) =>
  endPractice(beginPractice(lineUpPractice(openPractice(s, limit), ['finn', 'mom'], [])));

describe('a challenge’s practices', () => {
  it('Easy never runs out', () => {
    let s = NO_PRACTICE;
    for (let i = 0; i < 40; i++) s = closePractice(played(s, null));
    expect(s.used).toBe(40);
    expect(practicesLeft(null, s)).toBeNull();
    expect(openPractice(s, null).on?.n).toBe(41);
  });

  it('Medium’s 4th and Hard’s 2nd are refused', () => {
    for (const [limit, uses] of [
      [DIFFICULTY.medium.practices, 3],
      [DIFFICULTY.hard.practices, 1],
    ] as const) {
      let s = NO_PRACTICE;
      for (let i = 0; i < uses; i++) {
        expect(practicesLeft(limit, s)).toBe(uses - i);
        s = closePractice(played(s, limit));
      }
      expect(practicesLeft(limit, s)).toBe(0);
      expect(openPractice(s, limit)).toBe(s);
    }
  });

  it('Black Diamond has none', () => {
    expect(openPractice(NO_PRACTICE, DIFFICULTY.blackDiamond.practices)).toBe(NO_PRACTICE);
  });

  it('is used once its game starts: a RESTART or EXIT before that gives it back', () => {
    const open = openPractice(NO_PRACTICE, 1);
    expect(open.used).toBe(0);
    // RESTART in Line up, or in the count-in: still this one, with a new layout.
    const again = restartPractice(open, 1);
    expect(again).toMatchObject({ used: 0, on: { n: 2, began: false } });
    expect(closePractice(again).used).toBe(0);
    // Started: used, once.
    const began = beginPractice(beginPractice(again));
    expect(began.used).toBe(1);
    // None left: RESTART and PRACTICE AGAIN are dark.
    expect(canRestart(began, 1)).toBe(false);
    expect(restartPractice(began, 1)).toBe(began);
    expect(canRestart(began, 2)).toBe(true);
  });

  it('RESTART and PRACTICE AGAIN keep the Line up; a new one from the pop-up asks again', () => {
    const lined = lineUpPractice(openPractice(NO_PRACTICE, 3), ['mom', 'finn'], ['wyatt']);
    const again = restartPractice(endPractice(beginPractice(lined)), 3);
    expect(again.on).toEqual({
      n: 2,
      order: ['mom', 'finn'],
      sitting: ['wyatt'],
      began: false,
      over: false,
    });
    expect(openPractice(closePractice(again), 3).on).toMatchObject({ n: 3, order: null });
  });

  it('only one is on at a time, and nothing happens with none on', () => {
    const open = openPractice(NO_PRACTICE, 3);
    expect(openPractice(open, 3)).toBe(open);
    for (const f of [beginPractice, endPractice, closePractice])
      expect(f(NO_PRACTICE)).toBe(NO_PRACTICE);
    expect(canRestart(NO_PRACTICE, null)).toBe(false);
  });
});

describe('how many a level has', () => {
  it('Easy no limit, Medium 3, Hard 1, Black Diamond none (Wyatt, Dec 25)', () => {
    expect(practicesOf({ difficulty: 'easy' })).toBeNull();
    expect(practicesOf({ difficulty: 'medium' })).toBe(3);
    expect(practicesOf({ difficulty: 'hard' })).toBe(1);
    expect(practicesOf({ difficulty: 'blackDiamond' })).toBe(0);
  });

  it('a Custom hike reads its dial', () => {
    const rule = CUSTOM_RULES.find((r) => r.id === 'practice')!;
    expect(rule.choices.map((c) => c.label)).toEqual(['No limit', '3', '1', 'None']);
    expect(rule.index(customReset())).toBe(1);
    const each = rule.choices.map((_, i) => practicesOf({ custom: rule.pick(customReset(), i) }));
    expect(each).toEqual([null, 3, 1, 0]);
  });

  it('a Daily has Medium’s, whatever its level', () => {
    for (const level of ['easy', 'medium', 'hard', 'veryHard'] as const)
      expect(dailyDials(level).practices).toBe(3);
  });

  it('a Custom hike or a daily from before it has Medium’s; a save of now keeps its own', () => {
    const made = createGame({ seed: 3, hikers: STARTING_PARTY, custom: customReset() });
    const read = (version: number, change: (dials: Record<string, unknown>) => void) => {
      const v = JSON.parse(serialize(made)) as Record<string, unknown>;
      v.saveVersion = version;
      change((v.custom as { dials: Record<string, unknown> }).dials);
      const got = deserialize(JSON.stringify(v));
      if (!got.ok) throw new Error('no save');
      return practicesOf(got.state);
    };
    expect(read(77, (d) => delete d.practices)).toBe(3);
    expect(read(SAVE_VERSION, (d) => (d.practices = 0))).toBe(0);
    expect(read(SAVE_VERSION, (d) => (d.practices = null))).toBeNull();
  });
});
