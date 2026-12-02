import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { CLASS_COLORS } from '../../content/classes';
import { ROSTER, type RosterHiker } from '../../content/roster';
import { CLASS_IDS } from '../../engine/types';
import type { StorageLike } from '../../store/autosave';
import { SHOW_DIFFICULTY } from '../debug/debugFlags';
import { HikerSelect } from './HikerSelect';
import {
  cardKey,
  HIKER_SORT,
  SKILL_TRAILS_COLOR,
  sortHikers,
  traitCount,
  type HikerGroup,
} from './sorting';

const ids = (g: HikerGroup | undefined) => g?.hikers.map((h) => h.id) ?? [];
const ribbons = (groups: HikerGroup[]) =>
  groups.map((g) => [g.ribbon?.label, g.ribbon?.color, g.ribbon?.count]);

describe('DEFAULT', () => {
  const groups = sortHikers(ROSTER, 'default');

  it('one group with no ribbon', () => {
    expect(groups).toHaveLength(1);
    expect(groups[0]?.ribbon).toBeUndefined();
  });

  it('the 12 hikers who can join, then the other starters, then everyone else by name', () => {
    const list = ids(groups[0]);
    expect(list.slice(0, 12)).toEqual([
      'wyatt',
      'mom',
      'ellie',
      'finn',
      'gdog',
      'grandpaWink',
      'cody',
      'grandpaSherman',
      'pearl',
      'brutus',
      'duke',
      'scarlet',
    ]);
    const rest = groups[0]?.hikers.slice(12).map((h) => h.name) ?? [];
    expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b, 'en')));
    expect(rest.slice(0, 3)).toEqual(['Agility Finn', 'Anni', 'Ben']);
    expect(list).toHaveLength(ROSTER.length);
  });
});

describe('FAMILY', () => {
  const groups = sortHikers(ROSTER, 'family');
  const group = (label: string) => groups.find((g) => g.ribbon?.label === label);

  it('six ribbons in order, in their colors (HOLIDAY between LEICHTY and OTHER)', () => {
    expect(ribbons(groups)).toEqual([
      ['ELMERS', '#B5543A', '10 HIKERS'],
      ['BROOKS', '#3D7EA6', '7 HIKERS'],
      ['SHERMAN', '#D08A2E', '7 HIKERS'],
      ['LEICHTY', '#4E8F5A', '4 HIKERS'],
      ['HOLIDAY', '#A8233A', '4 HIKERS'],
      ['OTHER', '#6B6F78', '13 HIKERS'],
    ]);
  });

  it('each family in the table’s order: the real family only, no variants', () => {
    expect(ids(group('ELMERS'))).toEqual([
      'wyatt',
      'mom',
      'ellie',
      'finn',
      'cody',
      'duke',
      'scarlet',
      'brutus',
      'hershal',
      'sinjon',
    ]);
    expect(ids(group('BROOKS'))).toEqual([
      'mom',
      'gdog',
      'grandpaWink',
      'pepper',
      'melissa',
      'muffin',
      'coco',
    ]);
    expect(ids(group('SHERMAN'))).toEqual([
      'grandpaSherman',
      'pearl',
      'kai',
      'catie',
      'mitchell',
      'nathan',
      'madeline',
    ]);
    expect(ids(group('LEICHTY'))).toEqual(['erin', 'jackson', 'anni', 'bossGracie']);
  });

  it('the holiday hikers have their own group, in order', () => {
    expect(ids(group('HOLIDAY'))).toEqual(['grammyClause', 'lelf', 'grinch', 'redolf']);
  });

  it('Other is everyone else by name, every other variant included (Wywee too)', () => {
    expect(ids(group('OTHER'))).toEqual([
      'agilityFinn',
      'ben',
      'ellieDevourer',
      'followerFinn',
      'goldie',
      'graduateMom',
      'leah',
      'loki',
      'mindy',
      'noseworkEllie',
      'preparedWink',
      'showqueenGdog',
      'wywee',
    ]);
    const variants = ROSTER.filter((h) => h.variantOf && !h.households.includes('holiday'));
    expect(variants.every((h) => ids(group('OTHER')).includes(h.id))).toBe(true);
  });

  it('Mom shows in both Elmers and Brooks; everyone else once', () => {
    const seen = new Map<string, number>();
    for (const g of groups) for (const h of g.hikers) seen.set(h.id, (seen.get(h.id) ?? 0) + 1);
    expect(seen.size).toBe(ROSTER.length);
    expect([...seen].filter(([, n]) => n > 1).map(([id]) => id)).toEqual(['mom']);
  });

  it('the VARIANTS filter: Other’s variants and the holiday hikers', () => {
    const variants = sortHikers(ROSTER, 'family', 'variant');
    expect(variants.map((g) => g.ribbon?.label)).toEqual(['HOLIDAY', 'OTHER']);
    expect(ids(variants[0])).toEqual(['grammyClause', 'lelf', 'grinch', 'redolf']);
    expect(ids(variants[1])).toContain('wywee');
    expect(variants.flatMap((g) => g.hikers)).toHaveLength(12);
  });
});

describe('CLASS', () => {
  const groups = sortHikers(ROSTER, 'class');

  it('by main class, in class order, in the class’s color; unlocked first, then by name', () => {
    const order = groups.map((g) => g.key);
    expect(order).toEqual(CLASS_IDS.filter((c) => order.includes(c)));
    for (const g of groups) {
      expect(g.ribbon?.color).toBe(CLASS_COLORS[g.key as keyof typeof CLASS_COLORS]);
      expect(g.hikers.every((h) => h.classes?.[0] === g.key)).toBe(true);
      const open = g.hikers.filter((h) => !h.locked);
      expect(g.hikers.slice(0, open.length)).toEqual(open);
      const names = (list: RosterHiker[]) => list.map((h) => h.name);
      expect(names(open)).toEqual([...names(open)].sort((a, b) => a.localeCompare(b, 'en')));
    }
    expect(groups[0]?.ribbon?.label).toBe('LEADER');
    // Ellie is Chef, Scavenger and Entertainer: only her first tree's class counts.
    expect(ids(groups.find((g) => g.key === 'chef'))).toContain('ellie');
    expect(ids(groups.find((g) => g.key === 'entertainer'))).not.toContain('ellie');
  });
});

describe('locked hikers', () => {
  it('go to the end of each group', () => {
    for (const sort of ['default', 'family', 'class', 'traits', 'difficulty'] as const) {
      for (const g of sortHikers(ROSTER, sort)) {
        const firstLocked = g.hikers.findIndex((h) => h.locked);
        if (firstLocked < 0) continue;
        expect(
          g.hikers.slice(firstLocked).every((h) => h.locked),
          `${sort} ${g.key}`,
        ).toBe(true);
      }
    }
  });
});

describe('BY STARTING TRAIT', () => {
  it('each designed hiker 3 times, once per tree, each with that class alone; no locked hikers', () => {
    const groups = sortHikers(ROSTER, 'default', 'start');
    const cards = groups.flatMap((g) => g.hikers);
    expect(cards).toHaveLength(36);
    expect(cards.every((h) => !h.locked)).toBe(true);
    const finn = cards.filter((h) => h.id === 'finn');
    expect(finn.map((h) => [h.start, h.classes])).toEqual([
      ['finn-leader', ['leader']],
      ['finn-follower', ['follower']],
      ['finn-scavenger', ['scavenger']],
    ]);
    expect(new Set(cards.map(cardKey)).size).toBe(36);
  });

  it('sorted by class, each card sits under its tree’s class', () => {
    const groups = sortHikers(ROSTER, 'class', 'start');
    expect(ids(groups.find((g) => g.key === 'scavenger')).sort()).toEqual([
      'brutus',
      'ellie',
      'finn',
      'pearl',
    ]);
  });
});

describe('TRAITS', () => {
  it('the hikers with Skill Trails first, then 3 TRAITS and 4 TRAITS; open slots don’t count', () => {
    const groups = sortHikers(ROSTER, 'traits');
    expect(groups.map((g) => [g.ribbon?.label, g.ribbon?.color])).toEqual([
      ['SKILL TRAILS', SKILL_TRAILS_COLOR],
      ['3 TRAITS', '#5C7FA3'],
      ['4 TRAITS', '#3F5C82'],
    ]);
    expect(groups[0]?.hikers).toHaveLength(12);
    // An open slot doesn't count.
    const hershal = ROSTER.find((h) => h.id === 'hershal') as RosterHiker;
    const open: RosterHiker = {
      ...hershal,
      slots: [...hershal.slots, { type: 'T/U', traitId: null }],
    };
    expect(traitCount(open)).toBe(3);
  });

  it('any other count gets the dark ribbon', () => {
    // Hershal is still on trait slots (Duke has trees since Phase 12e).
    const hershal = ROSTER.find((h) => h.id === 'hershal') as RosterHiker;
    const two: RosterHiker = { ...hershal, id: 'two', slots: hershal.slots.slice(0, 2) };
    const groups = sortHikers([hershal, two], 'traits');
    expect(groups.map((g) => [g.ribbon?.label, g.ribbon?.color, g.ribbon?.count])).toEqual([
      ['2 TRAITS', '#2E4766', '1 HIKER'],
      ['3 TRAITS', '#5C7FA3', '1 HIKER'],
    ]);
  });
});

describe('DIFFICULTY', () => {
  const groups = sortHikers(ROSTER, 'difficulty');

  it('EASY 1–3, MEDIUM 4–5, HARD 6–7, EXPERT 8–10', () => {
    expect(groups.map((g) => [g.ribbon?.label, g.ribbon?.color])).toEqual([
      ['EASY', '#4E9A5F'],
      ['MEDIUM', '#C9A227'],
      ['HARD', '#D9642E'],
      ['EXPERT', '#B23A48'],
    ]);
    const bands: [number, number][] = [
      [1, 3],
      [4, 5],
      [6, 7],
      [8, 10],
    ];
    groups.forEach((g, i) => {
      const [lo, hi] = bands[i] ?? [0, 0];
      expect(g.hikers.every((h) => h.difficulty >= lo && h.difficulty <= hi)).toBe(true);
    });
    expect(groups.reduce((n, g) => n + g.hikers.length, 0)).toBe(ROSTER.length);
  });

  it('inside a band, by rating, then by name', () => {
    // Unlocked first (Finn, Brutus, Mom, Scarlet), then the locked ones by rating and name.
    expect(ids(groups[0]).slice(0, 6)).toEqual([
      'finn',
      'brutus',
      'mom',
      'scarlet',
      'anni',
      'sinjon',
    ]);
    expect(ids(groups[3])).toEqual(['bossGracie', 'pepper']);
  });
});

describe('filters and sorts combine', () => {
  it('DOGS sorted by class: only dogs, no empty groups', () => {
    const groups = sortHikers(ROSTER, 'class', 'dog');
    expect(groups.length).toBeGreaterThan(0);
    for (const g of groups) {
      expect(g.hikers.length).toBeGreaterThan(0);
      expect(g.hikers.every((h) => h.family === 'dog')).toBe(true);
    }
  });
});

describe('the sort is remembered on this device', () => {
  const store = (value: string | null): StorageLike => ({
    getItem: () => value,
    setItem: () => {},
    removeItem: () => {},
  });

  it('reads a stored sort, and falls back to DEFAULT', () => {
    expect(HIKER_SORT.read(store('family'))).toBe('family');
    expect(HIKER_SORT.read(store('sideways'))).toBe('default');
    expect(HIKER_SORT.read(store(null))).toBe('default');
    expect(HIKER_SORT.read(undefined)).toBe('default');
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {},
    };
    expect(HIKER_SORT.read(broken)).toBe('default');
    expect(() => HIKER_SORT.write(broken, 'class')).not.toThrow();
  });
});

describe('hidden difficulty', () => {
  const screen = () =>
    renderToStaticMarkup(createElement(HikerSelect, { onStart: () => {}, onBack: () => {} }));

  afterEach(() => {
    SHOW_DIFFICULTY.set('off');
    HIKER_SORT.set('default');
  });

  it('never shows with the debug toggle off, even sorted by difficulty', () => {
    HIKER_SORT.set('difficulty');
    const html = screen();
    expect(html).toContain('EASY');
    expect(html).not.toContain('data-difficulty');
  });

  it('the debug toggle shows each card’s rating in its corner', () => {
    SHOW_DIFFICULTY.set('on');
    const html = screen();
    expect(html.match(/data-difficulty="\d+"/g)).toHaveLength(ROSTER.length);
    expect(html).toContain('data-difficulty="9"');
  });
});
