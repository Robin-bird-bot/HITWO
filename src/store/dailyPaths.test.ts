/**
 * The Daily Challenge's paths (76-daily-paths-geocache-and-gallery.md,
 * section 1; tests in 1.6): every theme has a kind, every Set theme's
 * hikers have its class's tree (Ellie on Garbage Day is Wyatt's one
 * exception), a Pick stays for the day, Random rolls by day and try, and
 * debug's ?day= picks the day.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { DAILY_THEMES, DAILY_THEME_BY_ID, type DailyTheme } from '../content/dailies';
import { TREES_BY_HIKER } from '../content/trails/trees';
import { emptyPassList, makePass, dailyPicks, withDailyPath, type TrailPass } from './passes';
import {
  addDays,
  chosenPath,
  dailyFor,
  dailyState,
  hikersOf,
  pathKind,
  pathsFor,
  rollPaths,
  themeOf,
} from './daily';
import { dayKeyOf, isDayKey, setDayOverride, todayKey } from './dailyDay';

const DAY = '2026-12-21';
const NOBODY = { unlocked: [] as string[] };
const DEV = { unlocked: [] as string[], dev: true };
const theme = (id: string): DailyTheme => DAILY_THEME_BY_ID.get(id)!;
const days = (n: number) => Array.from({ length: n }, (_, i) => addDays(DAY, i));
const SAMPLE = BALANCE.daily.paths.sampleDays;
const clsOf = (treeId: string | undefined) =>
  [...TREES_BY_HIKER.values()].flatMap((h) => h.trees).find((t) => t.id === treeId)?.cls;

let r = 0;
const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
function freshPass(): TrailPass {
  const out = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'finn' },
    { now: '2026-12-21T12:00:00.000Z', rand },
  );
  if (!out.ok) throw new Error(out.error);
  return out.pass;
}

afterEach(() => setDayOverride(null));

describe('the kinds (1.1)', () => {
  it('every theme has a path, of the kind Wyatt listed', () => {
    const byKind = (k: string) =>
      DAILY_THEMES.filter((t) => pathKind(t.path) === k)
        .map((t) => t.id)
        .sort();
    expect(DAILY_THEMES.every((t) => t.path)).toBe(true);
    expect(byKind('set')).toEqual(
      [
        'lotsOfLeaders',
        'scavengersAssemble',
        'masterChef',
        'commando',
        'garbageDay',
        'paperThin',
        'lastHike',
        'speedRun',
        'moneyTalks',
        'stormChasers',
        'dodgeDay',
        'brainGames',
      ].sort(),
    );
    expect(byKind('pick')).toEqual(
      ['familyReunion', 'plushParty', 'greenHorns', 'mixedBag', 'dogsOut'].sort(),
    );
    expect(byKind('random')).toEqual(['sneakPeek', 'topTier', 'catastrophe'].sort());
    expect(byKind('surprise')).toEqual(['wildCard']);
  });

  it('Dodge Day is Challenger and Brain Games Academic: the class their reason names', () => {
    expect(theme('dodgeDay').path).toEqual({ set: 'challenger' });
    expect(theme('brainGames').path).toEqual({ set: 'academic' });
  });
});

describe('Set themes (1.1)', () => {
  it(`every hiker has a tree of the class, on ${SAMPLE} days (two known exceptions)`, () => {
    const missing: string[] = [];
    for (const t of DAILY_THEMES) {
      const path = t.path;
      if (typeof path !== 'object') continue;
      for (const day of days(SAMPLE)) {
        for (const pass of [NOBODY, DEV]) {
          const ids = hikersOf(t, day, pass).ids.filter((id) => TREES_BY_HIKER.has(id));
          const off = ids.filter((id) => clsOf(chosenPath(t, id)) !== path.set);
          // Wyatt's: Ellie leads Garbage Day on her Chef path.
          const known = off.filter((id) => !(t.id === 'garbageDay' && id === 'ellie'));
          // Money Talks: Mom and Graduate Mom can't hike together, so only 3 Moneymakers
          // fit and the 4th spot is filled by someone without that path (asked in the PR).
          if (t.id === 'moneyTalks') {
            expect(known.length, day).toBeLessThanOrEqual(1);
            expect(ids.length - known.length, day).toBe(3);
            continue;
          }
          missing.push(...known.map((id) => `${t.id}/${id}`));
        }
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });

  it('Garbage Day: Ellie, the lead, starts on her first path (Chef)', () => {
    const ellie = TREES_BY_HIKER.get('ellie')!.trees;
    expect(ellie.some((t) => t.cls === 'crafter')).toBe(false);
    expect(chosenPath(theme('garbageDay'), 'ellie')).toBe(ellie[0]!.id);
    expect(ellie[0]!.cls).toBe('chef');
  });

  it('START puts each hiker on the set path, and the try keeps them', () => {
    const daily = dailyFor(DAY, NOBODY);
    expect(daily.theme.id).toBe('commando');
    const paths = pathsFor(daily, {}, 1);
    for (const id of daily.hikers.ids) expect(clsOf(paths[id])).toBe('hardy');
    expect(dailyState(daily, 1, paths).paths).toEqual(paths);
    // Without paths, the try's state has none (an old try reads as before).
    expect('paths' in dailyState(daily, 1)).toBe(false);
  });
});

describe('Pick themes (1.4)', () => {
  const reunion = dailyFor('2026-12-22', NOBODY);

  it('2026-12-22 is Family Reunion, a Pick', () => {
    expect(reunion.theme.id).toBe('familyReunion');
  });

  it('a pick is kept across tries the same day, and cleared the next day', () => {
    const id = reunion.hikers.ids.find((h) => (TREES_BY_HIKER.get(h)?.trees.length ?? 0) > 1)!;
    const second = TREES_BY_HIKER.get(id)!.trees[1]!.id;
    const pass = withDailyPath(freshPass(), '2026-12-22', id, second);
    expect(dailyPicks(pass, '2026-12-22')).toEqual({ [id]: second });
    expect(pathsFor(reunion, dailyPicks(pass, '2026-12-22'), 1)[id]).toBe(second);
    expect(pathsFor(reunion, dailyPicks(pass, '2026-12-22'), 2)[id]).toBe(second);
    // The next day: none, and a pick then starts fresh.
    expect(dailyPicks(pass, '2026-12-23')).toEqual({});
    const next = withDailyPath(pass, '2026-12-23', 'finn', 'x');
    expect(next.daily?.paths).toEqual({ day: '2026-12-23', picks: { finn: 'x' } });
  });

  it('no pick, or one that isn’t the hiker’s: the first path', () => {
    for (const id of reunion.hikers.ids) {
      const first = TREES_BY_HIKER.get(id)?.trees[0]?.id;
      expect(chosenPath(reunion.theme, id, {})).toBe(first);
      expect(chosenPath(reunion.theme, id, { [id]: 'not-a-tree' })).toBe(first);
    }
  });

  it('a Set or Random theme never reads the picks', () => {
    const commando = dailyFor(DAY, NOBODY);
    const id = commando.hikers.ids[0]!;
    const other = TREES_BY_HIKER.get(id)!.trees.find((t) => t.cls !== 'hardy');
    if (other) expect(pathsFor(commando, { [id]: other.id }, 1)[id]).not.toBe(other.id);
  });
});

describe('Random themes (1.1)', () => {
  it('the same day and try roll the same paths; some day’s tries differ', () => {
    const ids = ['coco', 'muffin', 'ben', 'pepper'];
    expect(rollPaths(DAY, ids, 1)).toEqual(rollPaths(DAY, ids, 1));
    const differ = days(SAMPLE).some(
      (d) => JSON.stringify(rollPaths(d, ids, 1)) !== JSON.stringify(rollPaths(d, ids, 2)),
    );
    expect(differ).toBe(true);
    for (const id of ids) {
      expect(TREES_BY_HIKER.get(id)!.trees.map((t) => t.id)).toContain(rollPaths(DAY, ids, 3)[id]);
    }
  });

  it('START rolls for a Random theme (2027-01-15 is Sneak Peek)', () => {
    const peek = dailyFor('2027-01-15', NOBODY);
    expect(peek.theme.id).toBe('sneakPeek');
    expect(pathsFor(peek, {}, 2)).toEqual(rollPaths('2027-01-15', peek.hikers.ids, 2));
  });

  it('2027-01-11 is Wild Card, a Surprise: everyone on their first path', () => {
    const wild = dailyFor('2027-01-11', NOBODY);
    expect(wild.theme.id).toBe('wildCard');
    for (const [id, tree] of Object.entries(pathsFor(wild, {}, 1)))
      expect(tree).toBe(TREES_BY_HIKER.get(id)!.trees[0]!.id);
  });
});

describe('debug’s ?day= (1.5)', () => {
  it('sets today for the Daily; a day that doesn’t read is ignored', () => {
    const now = new Date(2026, 11, 21, 9);
    expect(todayKey(now)).toBe(dayKeyOf(now));
    setDayOverride('2027-01-15');
    expect(todayKey(now)).toBe('2027-01-15');
    expect(themeOf(todayKey(now)).id).toBe('sneakPeek');
    setDayOverride('2027-02-30');
    expect(todayKey(now)).toBe(dayKeyOf(now));
    setDayOverride('tomorrow');
    expect(todayKey(now)).toBe(dayKeyOf(now));
    expect(isDayKey('2026-12-21')).toBe(true);
    expect(isDayKey('2026-1-2')).toBe(false);
  });
});
