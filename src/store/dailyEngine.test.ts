/**
 * A daily in the engine (74-stamps-daily-and-pass-and-play.md, sections 4.5
 * and 4.6; tests in 4.11): a Custom hike underneath with the daily's own
 * rules read by id: No Shelters, Stuck at Level 1, Cap Toll, One Game and
 * Stormy. A save without a daily loads as before.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { STARTING_PARTY } from '../content/characters';
import { DAILY_THEME_BY_ID } from '../content/dailies';
import {
  biomesOf,
  dailyFor,
  dailyState,
  daySeed,
  gamesOf,
  hikersOf,
  ownRules,
  rulesOf,
  type Daily,
} from './daily';
import { bonusOf } from './dailyDay';
import { tileEntryReason } from '../engine/actions/common';
import { validateCraft } from '../engine/actions/craft';
import { poolCards } from '../engine/challenges/pool';
import { capToll, dailyRule, NO_SHELTERS, tollButton, tollLine, tollShort } from '../engine/daily';
import { createGame } from '../engine/newGame';
import { deserialize, serialize } from '../engine/save';
import { freshWeather, fillForecast } from '../engine/weather';
import { addPartyXp } from '../engine/xp';
import type { GameState } from '../engine/types';

const DAY = '2026-12-20';

/** A daily game for this theme (whatever today's is), as App starts one: its rules and its state. */
function dailyGame(themeId: string, seed = 11): GameState {
  const theme = DAILY_THEME_BY_ID.get(themeId)!;
  const biomes = biomesOf(DAY);
  const rules = rulesOf(theme, DAY);
  const daily: Daily = {
    dayKey: DAY,
    theme,
    biomes,
    hikers: hikersOf(theme, DAY, { unlocked: [], dev: true }),
    games: gamesOf(theme, DAY, biomes),
    rules,
    own: ownRules(theme),
    bonus: bonusOf(rules),
    seed: daySeed(DAY),
  };
  return createGame({ seed, hikers: STARTING_PARTY, custom: rules, daily: dailyState(daily, 1) });
}

describe('the daily state (4.6)', () => {
  it('rides on the hike, and its rules are read by id', () => {
    const s = dailyGame('commando');
    expect(s.daily?.dayKey).toBe(DAY);
    expect(dailyRule(s, 'noShelters')).toBe(true);
    expect(dailyRule(s, 'capToll')).toBe(false);
    // A Custom hike underneath.
    expect(s.custom).toBeTruthy();
  });

  it('isn’t in pass and play', () => {
    const daily = dailyFor(DAY, { unlocked: [], dev: true });
    const s = createGame({
      seed: 3,
      hikers: STARTING_PARTY.slice(0, 2),
      daily: dailyState(daily, 1),
      coop: {
        players: [
          { passId: 'a', name: 'A', colorId: 'orange' },
          { passId: 'b', name: 'B', colorId: 'blue' },
        ],
        order: 'normal',
      },
    });
    expect(s.daily).toBeUndefined();
  });
});

describe('No Shelters (4.5)', () => {
  it('refuses to craft a shelter, and lets other things be crafted', () => {
    const s = dailyGame('commando');
    const hikerId = s.hikers[0]!.id;
    expect(validateCraft(s, { type: 'craft', hikerId, itemType: 'shelter' })).toBe(NO_SHELTERS);
    expect(validateCraft(s, { type: 'craft', hikerId, itemType: 'food' })).not.toBe(NO_SHELTERS);
  });

  it('only on a No Shelters day', () => {
    const s = dailyGame('paperThin');
    const hikerId = s.hikers[0]!.id;
    expect(validateCraft(s, { type: 'craft', hikerId, itemType: 'shelter' })).not.toBe(NO_SHELTERS);
  });
});

describe('Stuck at Level 1 (4.5)', () => {
  it('the party gains XP but never levels up', () => {
    const s = dailyGame('greenHorns');
    const start = s.party?.level ?? 0;
    addPartyXp(s, 100_000);
    expect(s.party?.xp).toBeGreaterThanOrEqual(100_000);
    expect(s.party?.level).toBe(start);
  });

  it('another day levels as usual', () => {
    const s = dailyGame('paperThin');
    const start = s.party?.level ?? 0;
    addPartyXp(s, 100_000);
    expect(s.party!.level).toBeGreaterThan(start);
  });
});

describe('Cap Toll (4.5, Wyatt: hold the caps)', () => {
  it('needs [20] caps held to step onto biome 1’s checkpoint, [40] for biome 2’s', () => {
    expect(capToll(1)).toBe(BALANCE.daily.capToll);
    expect(capToll(2)).toBe(BALANCE.daily.capToll * 2);
  });

  it('blocks the checkpoint while short, and lets the party on once it holds the caps', () => {
    const s = dailyGame('moneyTalks');
    const cp = s.section.checkpointId;
    s.caps = 5;
    expect(tollShort(s, cp)).toEqual({ toll: 20, short: 15 });
    expect(tileEntryReason(s, cp)).toBe(tollLine(20, 5));
    expect(tollLine(40, 31)).toBe('The toll is 40 caps. You have 31.');
    expect(tollButton(9)).toBe('NEED 9 MORE CAPS');
    s.caps = 20;
    expect(tollShort(s, cp)).toBeUndefined();
    expect(tileEntryReason(s, cp)).not.toBe(tollLine(20, 20));
    // Held, not paid: nothing is taken.
    expect(s.caps).toBe(20);
  });

  it('the second biome’s checkpoint needs [40]', () => {
    const s = dailyGame('moneyTalks');
    s.sectionIndex = 1;
    s.caps = 31;
    expect(tollShort(s, s.section.checkpointId)).toEqual({ toll: 40, short: 9 });
  });

  it('other tiles and other days have no toll', () => {
    const s = dailyGame('moneyTalks');
    s.caps = 0;
    const other = Object.values(s.section.tiles).find((t) => t.id !== s.section.checkpointId)!;
    expect(tollShort(s, other.id)).toBeUndefined();
    const plain = dailyGame('paperThin');
    plain.caps = 0;
    expect(tollShort(plain, plain.section.checkpointId)).toBeUndefined();
  });
});

describe('One Game (4.4, 4.5)', () => {
  it('every minigame challenge on the trail is a Dodge', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = dailyGame('dodgeDay', seed);
      expect(s.daily?.oneGame).toBe('dodge');
      const games = poolCards(s).flatMap((c) => (c.minigame ? [c.minigame.game] : []));
      expect(games.length).toBeGreaterThan(0);
      for (const g of games) expect(g).toBe('dodge');
    }
  });
});

describe('Stormy (4.5)', () => {
  it('never a clear day, from the first day on', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const w = freshWeather(seed, 1, 'meadow', 'stormy');
      expect(w.today).not.toBe('clear');
      for (let day = 0; day < 30; day++) {
        const next = w.ahead.shift()!;
        expect(next).not.toBe('clear');
        fillForecast(w, 'meadow', 'stormy');
      }
    }
  });

  it('a Stormy daily starts in bad weather', () => {
    const s = dailyGame('stormChasers');
    expect(dailyRule(s, 'stormy')).toBe(true);
    expect(s.weather.today).not.toBe('clear');
    expect(s.weather.ahead).not.toContain('clear');
  });
});

describe('saves (4.6)', () => {
  it('a daily round-trips', () => {
    const s = dailyGame('dodgeDay');
    const back = deserialize(serialize(s));
    expect(back.ok && back.state.daily).toEqual(s.daily);
  });

  it('a save without a daily loads as before', () => {
    const s = createGame({ seed: 5, hikers: STARTING_PARTY });
    expect(s.daily).toBeUndefined();
    const back = deserialize(serialize(s));
    expect(back.ok).toBe(true);
    expect(back.ok && back.state.daily).toBeUndefined();
  });
});
