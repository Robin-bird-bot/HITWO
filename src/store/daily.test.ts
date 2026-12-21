/**
 * The Daily Challenge's day (74-stamps-daily-and-pass-and-play.md, sections
 * 4.1 to 4.7; tests in 4.11): the same day picks the same daily on every
 * pass, no theme comes back within its window, never the Nightmare Lands,
 * every theme fills its party, Sneak Peek is each pass's own, and every
 * theme's hardness lands in its level's band.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { DIFFICULTY } from '../config/difficulty';
import { lockOf } from '../content/hikerLocks';
import { DAILY_THEME_BY_ID, type DailyTheme } from '../content/dailies';
import { ROSTER_BY_ID } from '../content/roster';
import { NIGHTMARE_LANDS } from '../engine/custom';
import { OFFERED_ITEMS } from '../content/items';
import { CUSTOM_GAME_TILES } from './customKept';
import {
  KEPT_THEMES,
  biomesOf,
  dailyDials,
  dailyFor,
  dailyState,
  daySeed,
  gamesOf,
  hikersOf,
  noRepeatDays,
  rulesOf,
  themeOf,
} from './daily';
import { addDays, bandOfHardness, bonusOf, dailyBand, dayKeyOf, daysBetween } from './dailyDay';

const D = BALANCE.daily;
const DAY = '2026-12-20';
const NOBODY = { unlocked: [] as string[] };
const theme = (id: string): DailyTheme => DAILY_THEME_BY_ID.get(id)!;
/** Days from DAY on. */
const days = (n: number) => Array.from({ length: n }, (_, i) => addDays(DAY, i));

describe('the day (4.1)', () => {
  it('is the local date, and its seed is the same for every try and every pass', () => {
    expect(dayKeyOf(new Date(2026, 11, 20, 23, 59))).toBe('2026-12-20');
    expect(dayKeyOf(new Date(2026, 11, 21, 0, 1))).toBe('2026-12-21');
    expect(daySeed(DAY)).toBe(daySeed(DAY));
    expect(daySeed(DAY)).not.toBe(daySeed(addDays(DAY, 1)));
    expect(daysBetween('2026-12-19', '2026-12-20')).toBe(1);
    // Across a month and a year.
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('picks the same theme, biomes, hikers, games and rules each time', () => {
    for (const day of days(10)) {
      const a = dailyFor(day, NOBODY);
      const b = dailyFor(day, NOBODY);
      expect(b).toEqual(a);
      expect(a.seed).toBe(daySeed(day));
    }
  });
});

describe('the themes (4.2)', () => {
  it('never repeats a theme within its window', () => {
    const window = noRepeatDays();
    expect(window).toBe(Math.min(D.noRepeatDays, KEPT_THEMES.length - 1));
    const picked = days(30).map((d) => themeOf(d).id);
    picked.forEach((id, i) => {
      expect(picked.slice(Math.max(0, i - window), i)).not.toContain(id);
    });
    // The days vary: more than a handful of themes in a month.
    expect(new Set(picked).size).toBeGreaterThan(10);
  });

  it('gives the same day the same theme from any starting point', () => {
    const later = addDays(DAY, 40);
    const first = themeOf(later).id;
    expect(themeOf(later).id).toBe(first);
  });

  it('only picks kept themes', () => {
    const kept = new Set(KEPT_THEMES.map((t) => t.id));
    for (const day of days(60)) expect(kept.has(themeOf(day).id)).toBe(true);
  });
});

describe('the biomes (4.1)', () => {
  it('two different biomes, never the Nightmare Lands', () => {
    for (const day of days(200)) {
      const [a, b] = biomesOf(day);
      expect(a).not.toBe(b);
      expect([a, b]).not.toContain(NIGHTMARE_LANDS);
    }
  });
});

describe('the hikers (4.3)', () => {
  it('every theme fills its party with hikers who can join', () => {
    for (const t of KEPT_THEMES) {
      for (const day of days(5)) {
        const h = hikersOf(t, day, NOBODY);
        expect(new Set(h.ids).size, t.id).toBe(h.ids.length);
        for (const id of h.ids) expect(ROSTER_BY_ID.get(id)?.wip, `${t.id} ${id}`).toBeFalsy();
        const rule = t.hikers;
        if ('ids' in rule) {
          expect(h.ids.length, t.id).toBe(rule.ids.length);
        } else if ('mixed' in rule) {
          expect(h.ids.length, t.id).toBe(rule.mixed.length);
        } else if (!('all' in rule)) {
          expect(h.ids.length, t.id).toBe(rule.n);
        } else {
          expect(h.ids.length, t.id).toBeGreaterThanOrEqual(2);
        }
        // Every hiker has a word under their portrait.
        for (const id of h.ids) expect(h.reasons[id], `${t.id} ${id}`).toBeTruthy();
      }
    }
  });

  it('a class theme picks hikers of that class (by any of their classes)', () => {
    const h = hikersOf(theme('lotsOfLeaders'), DAY, NOBODY);
    for (const id of h.ids) expect(ROSTER_BY_ID.get(id)?.classes).toContain('leader');
  });

  it('Mixed Bag is a human, a dog, a cat and a plush', () => {
    const h = hikersOf(theme('mixedBag'), DAY, NOBODY);
    expect(h.ids.map((id) => ROSTER_BY_ID.get(id)?.family)).toEqual([
      'human',
      'dog',
      'cat',
      'plush',
    ]);
  });

  it('Family Reunion is four of one household, and names it', () => {
    for (const day of days(6)) {
      const h = hikersOf(theme('familyReunion'), day, NOBODY);
      expect(h.household).toBeTruthy();
      expect(h.ids).toHaveLength(4);
    }
  });

  it('hikers the pass hasn’t unlocked hike as trials; the dev unlock has none', () => {
    const t = theme('dodgeDay');
    const h = hikersOf(t, DAY, NOBODY);
    expect(h.trial).toEqual(h.ids.filter((id) => lockOf(id, [], false) !== 'open'));
    expect(hikersOf(t, DAY, { unlocked: [], dev: true }).trial).toEqual([]);
    expect(hikersOf(t, DAY, { unlocked: [...h.ids] }).trial).toEqual([]);
  });

  it('Sneak Peek is each pass’s own: hikers it hasn’t unlocked', () => {
    const t = theme('sneakPeek');
    const a = hikersOf(t, DAY, NOBODY);
    expect(a.ids).toHaveLength(4);
    expect(a.trial).toEqual(a.ids);
    // A pass that has those four gets four others.
    const b = hikersOf(t, DAY, { unlocked: [...a.ids] });
    expect(b.ids).toHaveLength(4);
    for (const id of b.ids) expect(a.ids).not.toContain(id);
  });

  it('New Faces picks new hikers each try, the same for the same try', () => {
    const t = theme('wildCard');
    const tries = [1, 2, 3, 4].map((n) => hikersOf(t, DAY, NOBODY, n).ids.join());
    expect(new Set(tries).size).toBeGreaterThan(1);
    expect(hikersOf(t, DAY, NOBODY, 2).ids).toEqual(hikersOf(t, DAY, NOBODY, 2).ids);
    // Another theme's hikers don't change with the try.
    const d = theme('dodgeDay');
    expect(hikersOf(d, DAY, NOBODY, 3).ids).toEqual(hikersOf(d, DAY, NOBODY, 1).ids);
  });
});

describe('the games (4.4)', () => {
  const keys = new Set(CUSTOM_GAME_TILES.map((t) => t.key));

  it('switches off only real game tiles', () => {
    for (const t of KEPT_THEMES) {
      const g = gamesOf(t, DAY, biomesOf(DAY));
      for (const k of g.off) expect(keys.has(k), `${t.id} ${k}`).toBe(true);
    }
  });

  it('Any switches nothing off', () => {
    const g = gamesOf(theme('wildCard'), DAY, biomesOf(DAY));
    expect(g).toEqual({ off: [], shown: [], any: true });
  });

  it('One Game keeps every Dodge challenge and switches off every other challenge', () => {
    const g = gamesOf(theme('dodgeDay'), DAY, biomesOf(DAY));
    expect(g.one).toBe('dodge');
    const challenges = CUSTOM_GAME_TILES.filter((t) => t.kind === 'challenge');
    for (const tile of challenges) {
      expect(g.off.includes(tile.key), tile.key).toBe(tile.game !== 'dodge');
    }
    expect(g.shown.length).toBe(3);
    for (const tile of g.shown) expect(tile.game).toBe('dodge');
  });

  it('a set keeps only its games', () => {
    const t = theme('scavengersAssemble');
    const g = gamesOf(t, DAY, biomesOf(DAY));
    const only = 'only' in t.games ? t.games.only : [];
    for (const tile of CUSTOM_GAME_TILES) {
      if (g.off.includes(tile.key)) expect(only).not.toContain(tile.game);
    }
    expect(g.shown.map((s) => s.game).sort()).toEqual(
      [...new Set(g.shown.map((s) => s.game))].sort(),
    );
  });

  it('the mix is [12] challenge games', () => {
    for (const day of days(5)) {
      const g = gamesOf(theme('commando'), day, biomesOf(day));
      const kept = new Set(
        CUSTOM_GAME_TILES.filter((t) => t.kind === 'challenge' && !g.off.includes(t.key)).map(
          (t) => t.game,
        ),
      );
      expect(kept.size).toBe(D.mixGames);
      expect(g.shown).toHaveLength(D.mixGames);
    }
  });
});

describe('the rules and the level (4.5, 4.6, 4.7)', () => {
  it('every theme’s hardness lands in its level’s band, every day', () => {
    for (const t of KEPT_THEMES) {
      for (const day of days(4)) {
        expect(dailyBand(rulesOf(t, day)), t.id).toBe(t.level);
      }
    }
  });

  it('the bands', () => {
    expect(bandOfHardness(0)).toBe('easy');
    expect(bandOfHardness(D.bands.medium)).toBe('medium');
    expect(bandOfHardness(D.bands.hard)).toBe('hard');
    expect(bandOfHardness(D.bands.veryHard)).toBe('veryHard');
  });

  it('the bonus is read from the band', () => {
    for (const t of KEPT_THEMES) {
      const rules = rulesOf(t, DAY);
      expect(bonusOf(rules)).toEqual(D.bonus[t.level]);
    }
    expect(D.bonus.hard).toEqual({ gold: 30, prism: 2 });
  });

  it('two biomes at Medium’s rows, and the level’s dials', () => {
    const r = rulesOf(theme('commando'), DAY);
    expect(r.biomes).toEqual(biomesOf(DAY));
    expect(r.dials).toEqual(dailyDials('hard'));
  });

  it('Very Hard is Hard with challenges a tier up and one injury fewer', () => {
    const hard = dailyDials('hard');
    const very = dailyDials('veryHard');
    expect(very.challengeTierOffset).toBe(hard.challengeTierOffset + D.veryHard.tierOffset);
    expect(very.injuryLimit).toBe(Math.max(1, hard.injuryLimit + D.veryHard.injuryLimit));
    expect(DIFFICULTY.hard.injuryLimit).toBe(hard.injuryLimit);
  });

  it('No Shelters switches every shelter off', () => {
    const r = rulesOf(theme('commando'), DAY);
    const shelters = OFFERED_ITEMS.filter((d) => d.type === 'shelter').map((d) => d.id);
    expect(shelters.length).toBeGreaterThan(0);
    for (const id of shelters) expect(r.itemsOff).toContain(id);
  });

  it('Steep Start’s tiers, Money Talks’ opportunities, and the theme’s twists and helpers', () => {
    expect(rulesOf(theme('topTier'), DAY).dials.fixedTiers).toEqual([3, 4, 5]);
    expect(rulesOf(theme('moneyTalks'), DAY).dials.opportunitiesPerSection).toBe(
      D.opportunitiesPerSection,
    );
    expect(rulesOf(theme('wildCard'), DAY).twists).toMatchObject({ randomMode: 1 });
    expect(rulesOf(theme('plushParty'), DAY).helpers).toContain('extraHeart');
  });

  it('the hike’s daily state carries the day, the theme, its rules and the trials', () => {
    const d = dailyFor(DAY, NOBODY);
    const s = dailyState(d, 3);
    expect(s).toMatchObject({ dayKey: DAY, themeId: d.theme.id, level: d.theme.level, tryNo: 3 });
    expect(s.trial).toEqual(d.hikers.trial);
    expect(dailyState(dailyFor(DAY, NOBODY), 1).rules).toEqual(d.own);
  });
});
