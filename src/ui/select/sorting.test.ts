import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { CLASS_COLORS } from '../../content/classes';
import { ROSTER, ROSTER_BY_ID } from '../../content/roster';
import { makeWip } from '../../content/wipHiker.testkit';
import { DESIGNED_HIKERS, TREES_BY_HIKER } from '../../content/trails/trees';
import type { StorageLike } from '../../store/autosave';
import { SHOW_DIFFICULTY } from '../debug/debugFlags';
import { cardFor, DESIGNED } from '../hikers/cardData';
import { HikerSelect } from './HikerSelect';
import {
  categoryCount,
  HIDDEN_GROUPS,
  hiddenFor,
  HIKER_GROUP,
  HIKER_ORDER,
  listHikers,
  ONE_CARD_PER_PATH,
  pickCount,
  toggleHidden,
  type HikerGroup,
  type ListOptions,
} from './sorting';

const list = (o: Partial<ListOptions> = {}) =>
  listHikers(ROSTER, { order: 'unlock', group: 'class', perPath: false, ...o });
const ids = (g: HikerGroup | undefined) => g?.cards.map((c) => c.hiker.id) ?? [];
const group = (o: Partial<ListOptions>, key: string) => list(o).groups.find((g) => g.key === key);
const DESIGNED_ORDER = [
  'wyatt',
  'mom',
  'ellie',
  'finn',
  'gdog',
  'grandpaWink',
  'cody',
  'grandpaSherman',
  'pearl',
  'scarlet',
  'duke',
  'brutus',
  'hershal',
  'sinjon',
  'erin',
  'anni',
  'catie',
  // Dec 5 (48-hikers-games-and-gallery.md, section 4), in the spec's order, then Muffin (Dec 6),
  // the Dec 7 hikers and the Dec 9 hikers (58).
  ...DESIGNED.slice(17),
];
const OPEN = DESIGNED_ORDER.length;

describe('the bar (42-phase-12e.md, section 18)', () => {
  it('counts who can be picked and who’s locked', () => {
    expect(ROSTER).toHaveLength(OPEN);
    expect(pickCount(ROSTER)).toBe(`${OPEN} to pick from`);
    const undo = makeWip('lelf');
    expect(pickCount(ROSTER)).toBe(`${OPEN - 1} to pick from, 1 locked`);
    undo();
  });

  it('the collector’s number counts the designed hikers: Duke No. 11, Catie No. 17, the holiday hikers last', () => {
    const of = OPEN;
    expect(cardFor('duke')?.collector).toEqual({ no: 11, of });
    expect(cardFor('brutus')?.collector).toEqual({ no: 12, of });
    expect(cardFor('hershal')?.collector).toEqual({ no: 13, of });
    expect(cardFor('catie')?.collector).toEqual({ no: 17, of });
    expect(cardFor('kai')?.collector).toEqual({ no: 18, of });
    expect(cardFor('coco')?.collector).toEqual({ no: 27, of });
    // Dec 6 (52-gallery-dodge-biome-games-and-muffin.md, section 8).
    expect(cardFor('muffin')?.collector).toEqual({ no: 28, of });
    // Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, section 26).
    expect(cardFor('pepper')?.collector).toEqual({ no: 32, of });
    expect(cardFor('goldie')?.collector).toEqual({ no: 33, of });
    // Dec 9 (58-hikers-unlocks-and-crafters.md, sections 1 to 4), in its order.
    expect(cardFor('nathan')?.collector).toEqual({ no: 34, of });
    expect(cardFor('preparedWink')?.collector).toEqual({ no: 37, of });
    // Dec 21, part 2 (77, sections 1 and 2), after them in the spec's order.
    expect(cardFor('showqueenGdog')?.collector).toEqual({ no: 38, of });
    expect(cardFor('modernArtErin')?.collector).toEqual({ no: 39, of });
    // Dec 22 (85, section 1).
    expect(cardFor('grammyClause')?.collector).toEqual({ no: 40, of });
    expect(cardFor('grinch')?.collector).toEqual({ no: of, of });
    expect(of).toBe(43);
  });
});

describe('ORDER', () => {
  const none = (order: ListOptions['order']) => ids(list({ group: 'none', order }).groups[0]);

  it('Unlock order: the collector’s number, then the locked hikers in roster order', () => {
    const all = none('unlock');
    expect(all.slice(0, OPEN)).toEqual(DESIGNED_ORDER);
    const locked = ROSTER.filter((h) => h.wip).map((h) => h.id);
    expect(all.slice(OPEN)).toEqual(locked);
  });

  it('A to Z, Difficulty and Species, with the locked hikers after the rest', () => {
    const az = none('az');
    const names = az.slice(0, OPEN).map((id) => ROSTER_BY_ID.get(id)?.name ?? '');
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')));
    const diff = none('difficulty')
      .slice(0, OPEN)
      .map((id) => ROSTER_BY_ID.get(id)?.difficulty ?? 0);
    expect(diff).toEqual([...diff].sort((a, b) => a - b));
    const species = none('species')
      .slice(0, OPEN)
      .map((id) => ROSTER_BY_ID.get(id)?.family);
    const rank = ['human', 'dog', 'cat', 'plush'];
    expect(species).toEqual([...species].sort((a, b) => rank.indexOf(a!) - rank.indexOf(b!)));
    for (const order of ['az', 'difficulty', 'species'] as const) {
      const all = none(order);
      expect(all.slice(OPEN).every((id) => ROSTER_BY_ID.get(id)?.wip)).toBe(true);
    }
  });
});

describe('GROUP BY', () => {
  it('None: one group with every hiker and no strip', () => {
    const { groups, categories } = list({ group: 'none' });
    expect(groups).toHaveLength(1);
    expect(groups[0]?.category).toBeUndefined();
    expect(ids(groups[0])).toHaveLength(ROSTER.length);
    expect(categories).toEqual([]);
  });

  it('Class with Difficulty: each class’s hikers from easiest to hardest, locked ones last', () => {
    for (const g of list({ order: 'difficulty' }).groups) {
      const open = g.cards.filter((c) => !c.hiker.wip).map((c) => c.hiker.difficulty);
      expect(open).toEqual([...open].sort((a, b) => a - b));
      const firstLocked = g.cards.findIndex((c) => c.hiker.wip);
      if (firstLocked >= 0) expect(g.cards.slice(firstLocked).every((c) => c.hiker.wip)).toBe(true);
    }
  });

  it('Class, one card per hiker: a hiker under each class they have a path in, that path outlined', () => {
    const mom = ['controller', 'moneymaker', 'packer'].map((cls) =>
      group({}, cls)?.cards.find((c) => c.hiker.id === 'mom'),
    );
    expect(mom.map((c) => c?.outline)).toEqual(['mom-support', 'mom-merchant', 'mom-packer']);
    expect(mom.every((c) => !c?.start)).toBe(true);
    // In the class's color, with its glyph.
    expect(group({}, 'leader')?.category).toMatchObject({
      name: 'Leader',
      color: CLASS_COLORS.leader,
      glyph: { kind: 'class', cls: 'leader' },
    });
  });

  it('Morale type: Extrovert to Stinky, then Not set yet for a WIP hiker', () => {
    const undo = makeWip('lelf');
    const { categories } = list({ group: 'morale' });
    expect(categories.map((c) => c.name)).toEqual([
      'Extrovert',
      'Introvert',
      'Ambivert',
      'Foody',
      'Energetic',
      'Wanderlust',
      'Homebody',
      'Stinky',
      'Not set yet',
    ]);
    expect(ids(group({ group: 'morale' }, 'ambivert'))).toContain('duke');
    expect(ids(group({ group: 'morale' }, 'homebody'))).toContain('brutus');
    const notSet = group({ group: 'morale' }, 'none');
    expect(notSet?.cards.every((c) => c.hiker.wip)).toBe(true);
    expect(notSet?.cards.map((c) => c.hiker.id)).toEqual(['lelf']);
    undo();
    expect(list({ group: 'morale' }).categories.map((c) => c.name)).not.toContain('Not set yet');
    expect(ids(group({ group: 'morale' }, 'stinky'))).toEqual(['grinch']);
  });

  it('Species: Humans, Dogs, Cats, Plush; Difficulty in four bands; Family shows Mom twice', () => {
    expect(list({ group: 'species' }).categories.map((c) => c.name)).toEqual([
      'Humans',
      'Dogs',
      'Cats',
      'Plush',
    ]);
    expect(list({ group: 'difficulty' }).categories.map((c) => c.name)).toEqual([
      'Easy',
      'Medium',
      'Hard',
      'Expert',
    ]);
    const family = list({ group: 'family' }).groups;
    expect(family.filter((g) => ids(g).includes('mom')).map((g) => g.key)).toEqual([
      'elmers',
      'brooks',
    ]);
  });

  it('each chip counts its hikers and its locked ones', () => {
    const undo = makeWip('redolf');
    const leader = list().categories.find((c) => c.key === 'leader');
    undo();
    expect(leader && categoryCount(leader)).toMatch(/^\d+ hikers? · \d+ locked$/);
    expect(categoryCount({ hikers: 1, locked: 0 })).toBe('1 hiker');
    expect(categoryCount({ hikers: 0, locked: 3 })).toBe('3 locked');
  });
});

describe('one card per path', () => {
  it('checked: each designed hiker once per path, picking that start; locked hikers once', () => {
    const all = list({ group: 'none', perPath: true }).groups[0]?.cards ?? [];
    expect(all.filter((c) => c.hiker.id === 'duke').map((c) => c.start)).toEqual([
      'duke-naturalist',
      'duke-scout',
      'duke-packer',
    ]);
    const paths = DESIGNED_HIKERS.reduce(
      (n, id) => n + (TREES_BY_HIKER.get(id)?.trees.length ?? 0),
      0,
    );
    expect(all.filter((c) => !c.hiker.wip)).toHaveLength(paths);
    expect(all.filter((c) => c.hiker.id === 'coco').map((c) => c.start)).toEqual([
      'coco-hardy',
      'coco-support',
    ]);
    expect(all.filter((c) => c.hiker.id === 'bossGracie')).toHaveLength(2);
    expect(all.filter((c) => c.hiker.wip).every((c) => !c.start)).toBe(true);
    expect(new Set(all.map((c) => c.key)).size).toBe(all.length);
  });

  it('checked, in a class group: only the matching path’s card', () => {
    const packer = group({ perPath: true }, 'packer');
    const mom = packer?.cards.filter((c) => c.hiker.id === 'mom') ?? [];
    expect(mom.map((c) => c.start)).toEqual(['mom-packer']);
    expect(mom[0]?.outline).toBeUndefined();
  });
});

describe('hiding groups', () => {
  it('a hidden group’s cards are left out; its chip stays', () => {
    const { groups, categories } = list({ hidden: new Set(['leader']) });
    expect(groups.map((g) => g.key)).not.toContain('leader');
    expect(categories.map((c) => c.key)).toContain('leader');
  });

  it('remembered for each GROUP BY, and unreadable JSON hides nothing', () => {
    let stored = toggleHidden('{}', 'class', 'leader');
    stored = toggleHidden(stored, 'morale', 'foody');
    expect([...hiddenFor(stored, 'class')]).toEqual(['leader']);
    expect([...hiddenFor(stored, 'morale')]).toEqual(['foody']);
    expect([...hiddenFor(stored, 'species')]).toEqual([]);
    stored = toggleHidden(stored, 'class', 'leader');
    expect([...hiddenFor(stored, 'class')]).toEqual([]);
    expect(toggleHidden(stored, 'class', 'scout', true)).toContain('scout');
    expect([...hiddenFor('{broken', 'class')]).toEqual([]);
    expect([...hiddenFor('{"class": [1, "leader"]}', 'class')]).toEqual(['leader']);
  });
});

describe('remembered on this device', () => {
  const store = (value: string | null): StorageLike => ({
    getItem: () => value,
    setItem: () => {},
    removeItem: () => {},
  });
  const broken: StorageLike = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => {},
  };

  it('ORDER, GROUP BY and the checkbox read what’s stored, and fall back to Unlock order, Class and off', () => {
    expect(HIKER_ORDER.read(store('az'))).toBe('az');
    expect(HIKER_ORDER.read(store('sideways'))).toBe('unlock');
    expect(HIKER_GROUP.read(store('morale'))).toBe('morale');
    expect(HIKER_GROUP.read(store(null))).toBe('class');
    expect(HIKER_GROUP.read(broken)).toBe('class');
    expect(ONE_CARD_PER_PATH.read(store('on'))).toBe('on');
    expect(ONE_CARD_PER_PATH.read(undefined)).toBe('off');
    expect(HIDDEN_GROUPS.read(store(null))).toBe('{}');
    expect(() => HIKER_GROUP.write(broken, 'family')).not.toThrow();
  });
});

describe('the screen', () => {
  // Dev mode: every hiker with Skill Trails is open, so only WIP hikers are locked.
  const screen = () =>
    renderToStaticMarkup(
      createElement(HikerSelect, {
        keys: { unlocked: [], dev: true, wallet: null, onUnlock: () => {} },
        onStart: () => {},
        onBack: () => {},
      }),
    );

  afterEach(() => {
    SHOW_DIFFICULTY.set('off');
    HIKER_GROUP.set('class');
    ONE_CARD_PER_PATH.set('off');
    HIDDEN_GROUPS.set('{}');
  });

  it('has the bar’s count, the two drop-downs, the checkbox and the strip’s line', () => {
    const html = screen();
    expect(html).toContain(`${OPEN} to pick from`);
    expect(html).toContain('UNLOCK ORDER');
    expect(html).toContain('ONE CARD PER PATH');
    expect(html).toContain('SHOW LOCKED');
    expect(html).toContain(
      'Click a category to go to its row. Press × to hide a row, + to bring it back.',
    );
    expect(html).not.toContain('BY STARTING TRAIT');
  });

  it('no strip when GROUP BY is None', () => {
    HIKER_GROUP.set('none');
    expect(screen()).not.toContain('Click a category to go to its row.');
  });

  it('a hidden group shows its chip struck through, and none of its cards', () => {
    HIDDEN_GROUPS.set(toggleHidden('{}', 'class', 'leader'));
    const html = screen();
    expect(html).toMatch(/data-hidden="true"[^>]*>|aria-pressed="false"/);
    expect(html).not.toContain('id="group-leader"');
  });

  it('the hidden difficulty never shows with the debug toggle off', () => {
    HIKER_GROUP.set('difficulty');
    const html = screen();
    expect(html).toContain('EASY');
    expect(html).not.toContain('data-difficulty');
  });

  it('the debug toggle shows each card’s rating in its corner', () => {
    HIKER_GROUP.set('none');
    SHOW_DIFFICULTY.set('on');
    const html = screen();
    expect(html.match(/data-difficulty="\d+"/g)).toHaveLength(ROSTER.length);
    expect(html).toContain('data-difficulty="9"');
  });
});
