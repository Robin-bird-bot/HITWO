/**
 * A daily on the pass (74-stamps-daily-and-pass-and-play.md, sections 4.6
 * to 4.9; tests in 4.11): the daily slot and its tries, the bonus once a
 * day on top of Medium's caps, nothing for an earlier day's try, the best
 * today and TRIED, trial hikers kept on loan, and stamps as Medium.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { STARTING_PARTY } from '../content/characters';
import { createGame, type GameState } from '../engine';
import { CUSTOM_MEDIUM } from '../engine/custom';
import { stampsFor } from './stamps';
import { capsEarned, earnInputOf } from './goldenCaps';
import { dailyFor, dailyState } from './daily';
import { bonusOf } from './dailyDay';
import {
  deletePass,
  emptyPassList,
  makePass,
  recordEnd,
  recordStart,
  slotKey,
  writeSlotText,
  type TrailPass,
} from './passes';
import { pastHikeOf } from './pastHikes';

const TODAY = '2026-12-20';
const NOW = '2026-12-20T12:00:00.000Z';
const LATER = '2026-12-20T12:30:00.000Z';
const TOMORROW = '2026-12-21T12:00:00.000Z';
let r = 0;
const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;

function freshPass(name = 'Wyatt'): TrailPass {
  const out = makePass(
    emptyPassList(),
    { name, color: 'blue', favorite: 'finn' },
    { now: NOW, rand },
  );
  if (!out.ok) throw new Error(out.error);
  return out.pass;
}

/** Today's daily as App starts it (dev unlock: the starting party hikes), try `tryNo`. */
function dailyHike(tryNo = 1, day = TODAY, trial: string[] = []): GameState {
  const daily = dailyFor(day, { unlocked: [], dev: true }, tryNo);
  return createGame({
    seed: daily.seed,
    hikers: STARTING_PARTY,
    custom: daily.rules,
    daily: { ...dailyState(daily, tryNo), trial },
  });
}

/** A try started and ended in the daily slot, at the summit or not. */
function finish(pass: TrailPass, game: GameState, summit: boolean, now = NOW): TrailPass {
  const started = recordStart(pass, 'daily', game, now);
  const ended = structuredClone(game);
  if (summit) ended.summit = true;
  else for (const h of ended.hikers) h.status = 'abandoned';
  return recordEnd(started, 'daily', ended, now);
}

const usual = (game: GameState, summit = true) => {
  const ended = structuredClone(game);
  if (summit) ended.summit = true;
  return capsEarned(earnInputOf(ended, pastHikeOf(ended, NOW)));
};

describe('the daily slot (4.6)', () => {
  it('has its own key, apart from the 3 hike slots, and goes with the pass', () => {
    expect(slotKey('p1', 'daily')).toBe('hike-in-the-woods/slot/p1/daily');
    expect(slotKey('p1', 0)).not.toBe(slotKey('p1', 'daily'));
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    const pass = freshPass();
    writeSlotText(storage, pass.id, 'daily', 'x');
    expect(store.has(slotKey(pass.id, 'daily'))).toBe(true);
    deletePass(storage, { ...emptyPassList(), passes: [pass] }, pass.id);
    expect(store.has(slotKey(pass.id, 'daily'))).toBe(false);
  });

  it('a start is the pass’s last hike, in daily mode, and counts today’s tries', () => {
    const game = dailyHike();
    const once = recordStart(freshPass(), 'daily', game, NOW);
    expect(once.lastSlot).toBe('daily');
    expect(once.daily?.slot?.mode).toBe('daily');
    expect(once.daily?.tries).toEqual({ day: TODAY, n: 1 });
    const twice = recordStart(once, 'daily', dailyHike(2), LATER);
    expect(twice.daily?.tries).toEqual({ day: TODAY, n: 2 });
    // A new day's daily starts the count again.
    expect(recordStart(twice, 'daily', dailyHike(1, '2026-12-21'), TOMORROW).daily?.tries).toEqual({
      day: '2026-12-21',
      n: 1,
    });
    // A try counts under its own day (76, section 1.5: debug's ?day=), whatever the clock says.
    const debugDay = recordStart(freshPass(), 'daily', dailyHike(1, '2027-01-15'), NOW);
    expect(debugDay.daily?.tries).toEqual({ day: '2027-01-15', n: 1 });
    // The 3 slots are left alone.
    expect(twice.slots).toEqual(freshPass().slots);
  });
});

describe('the reward (4.7)', () => {
  it('the first summit today pays Medium’s caps and the bonus on top', () => {
    const game = dailyHike();
    const pass = freshPass();
    const after = finish(pass, game, true);
    const bonus = bonusOf(game.custom!);
    const paid = usual(game);
    expect(after.caps.gold).toBe(pass.caps.gold + paid.gold + bonus.gold);
    expect(after.caps.prism).toBe(pass.caps.prism + paid.prism + bonus.prism);
    expect(after.daily?.paidDay).toBe(TODAY);
    const past = after.record.pastHikes[0]!;
    expect(past.daily).toEqual({ dayKey: TODAY, themeId: game.daily!.themeId, bonus });
    // The bonus isn't in the usual caps the strip shows.
    expect(past.earned?.gold).toBe(paid.gold);
  });

  it('pays Medium’s usual caps, not Custom’s half caps', () => {
    const game = dailyHike();
    const ended = structuredClone(game);
    ended.summit = true;
    const input = earnInputOf(ended, pastHikeOf(ended, NOW));
    expect(input.level).toBe('medium');
    expect(input).not.toHaveProperty('custom');
    const asCustom = structuredClone(ended);
    delete asCustom.daily;
    expect(capsEarned(input).gold).toBeGreaterThan(
      capsEarned(earnInputOf(asCustom, pastHikeOf(asCustom, NOW))).gold,
    );
  });

  it('a later summit the same day pays only the usual caps: ALREADY PAID TODAY', () => {
    const one = finish(freshPass(), dailyHike(1), true);
    const game = dailyHike(2);
    const two = finish(one, game, true, LATER);
    expect(two.caps.gold).toBe(one.caps.gold + usual(game).gold);
    expect(two.record.pastHikes[0]!.daily?.bonus).toBe('paid');
  });

  it('an earlier day’s try pays no bonus: NOT TODAY’S', () => {
    const game = dailyHike();
    const pass = freshPass();
    const after = finish(pass, game, true, TOMORROW);
    expect(after.caps.gold).toBe(pass.caps.gold + usual(game).gold);
    expect(after.daily?.paidDay).toBeUndefined();
    expect(after.daily?.best).toBeUndefined();
    expect(after.record.pastHikes[0]!.daily?.bonus).toBe('old');
  });

  it('each level’s bonus', () => {
    expect(BALANCE.daily.bonus).toEqual({
      easy: { gold: 10, prism: 0 },
      medium: { gold: 20, prism: 0 },
      hard: { gold: 30, prism: 2 },
      veryHard: { gold: 40, prism: 5 },
    });
    expect(bonusOf(CUSTOM_MEDIUM)).toEqual(BALANCE.daily.bonus.medium);
  });
});

describe('best today (4.8)', () => {
  it('a summit is the best today: its grade and days; a later, better one takes its place', () => {
    const one = finish(freshPass(), dailyHike(1), true);
    expect(one.daily?.best).toMatchObject({ day: TODAY, days: 1 });
    const best = one.daily!.best!;
    const slower = dailyHike(2);
    slower.day = 9;
    const two = finish(one, slower, true, LATER);
    expect(two.daily?.best).toEqual(best);
  });

  it('a try without a summit marks the day TRIED, with no best', () => {
    const after = finish(freshPass(), dailyHike(1), false);
    expect(after.daily?.tried).toBe(TODAY);
    expect(after.daily?.best).toBeUndefined();
    expect(after.daily?.paidDay).toBeUndefined();
  });

  it('Past Hikes keeps the day’s latest try (the same trail)', () => {
    const one = finish(freshPass(), dailyHike(1), false);
    const two = finish(one, dailyHike(2), true, LATER);
    const days = two.record.pastHikes.filter((h) => h.daily?.dayKey === TODAY);
    expect(days).toHaveLength(1);
    expect(days[0]!.summit).toBe(true);
  });
});

describe('records (4.6, 4.9)', () => {
  it('trial hikers hike on loan: their best tier isn’t kept', () => {
    const trialId = STARTING_PARTY[0]!.id;
    const after = finish(freshPass(), dailyHike(1, TODAY, [trialId]), true);
    expect(after.record.bestTier[trialId]).toBeUndefined();
    const other = STARTING_PARTY[1]!.id;
    expect(after.record.bestTier[other]).toBeDefined();
  });

  it('not Medium’s best score or summits', () => {
    const pass = freshPass();
    const after = finish(pass, dailyHike(), true);
    expect(after.record.summitsBy).toEqual(pass.record.summitsBy);
    expect(after.record.bestBy).toEqual(pass.record.bestBy);
  });

  it('counts for stamps as a Medium hike, and keeps them on its Past Hike', () => {
    const game = dailyHike();
    game.summit = true;
    expect(stampsFor(game)).not.toBeNull();
    const asCustom = structuredClone(game);
    delete asCustom.daily;
    expect(stampsFor(asCustom)).toBeNull();
    const after = finish(freshPass(), dailyHike(), true);
    expect(after.record.pastHikes[0]!.stamps).toBeTruthy();
  });
});
