import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CLASS_COLORS } from '../../content/classes';
import { ROSTER } from '../../content/roster';
import { addWipHiker, NEW_HIKER } from '../../content/wipHiker.testkit';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import { CLASS_IDS } from '../../engine/types';
import {
  bagWords,
  cardFor,
  DESIGNED,
  hikerCardData,
  stepReadout,
  type HikerCardData,
} from './cardData';
import { HikerCard } from './HikerCard';

const card = (id: string): HikerCardData => {
  const c = cardFor(id);
  if (!c) throw new Error(`no card for ${id}`);
  return c;
};

describe('class colors', () => {
  it('every class has the color from 09-hikers.md', () => {
    expect(CLASS_COLORS).toEqual({
      leader: '#DC3B44',
      follower: '#E8806A',
      scout: '#3E8FC9',
      trekker: '#B0473A',
      scavenger: '#93A33A',
      crafter: '#3A7752',
      chef: '#6E8F2E',
      smith: '#A0703A',
      tailor: '#2C7C86',
      architect: '#6E7A3E',
      packer: '#8A6A3E',
      naturalist: '#4E9A7A',
      moneymaker: '#1FA39A',
      support: '#F0AB35',
      controller: '#4A5FA8',
      entertainer: '#D675EF',
      academic: '#8E5BB5',
      hardy: '#E27A2B',
      challenger: '#B23A48',
      jack: '#5F7487',
    });
    expect(Object.keys(CLASS_COLORS).sort()).toEqual([...CLASS_IDS].sort());
  });
});

describe('the front', () => {
  it('Finn: name, title, his 3 trees’ classes, and the 3 traits he can start with', () => {
    const finn = card('finn');
    expect(finn.name).toBe('Finn');
    expect(finn.title).toBe('"THE FOLLOWER"');
    expect(finn.roles.map((r) => [r.name, r.color])).toEqual([
      ['LEADER', '#DC3B44'],
      ['FOLLOWER', '#E8806A'],
      ['SCAVENGER', '#93A33A'],
    ]);
    expect(finn.mainColor).toBe('#DC3B44');
    expect(finn.family).toBe('dog');
    expect(finn.locked).toBe(false);
    // A toggle is a square, the rest diamonds, each in its class color.
    expect(finn.badges.map((b) => [b.name, b.shape, b.color])).toEqual([
      ['Leash Puller', 'square', '#DC3B44'],
      ['Whatcha Up To?', 'diamond', '#E8806A'],
      ['Copydog', 'diamond', '#93A33A'],
    ]);
  });

  it('a usable trait is a circle', () => {
    expect(card('wyatt').badges.find((b) => b.name === 'Rule Changer')?.shape).toBe('circle');
    expect(card('ellie').badges.find((b) => b.name === 'Singer')?.shape).toBe('circle');
  });

  it('the back lists the 3 trees with their 3 traits each', () => {
    const ellie = card('ellie');
    expect(ellie.trees?.map((t) => t.name)).toEqual([
      'Chef Path',
      'Scavenger Path',
      'Entertainer Path',
    ]);
    expect(ellie.trees?.[2]?.steps.map((s) => [s.name, s.upgrade])).toEqual([
      ['Singer', false],
      ['Loud', false],
      ['Singer II', true],
    ]);
  });

  it('a locked hiker shows nothing but “Locked”', () => {
    addWipHiker();
    const locked = card(NEW_HIKER);
    expect(locked).toMatchObject({ name: 'Locked', locked: true, roles: [], badges: [], bag: '' });
    expect(locked.title).toBeUndefined();
  });

  it('the old cards (a hiker with slots and no Skill Trails; none since Dec 22): an open slot', () => {
    const old = hikerCardData({
      ...ROSTER.find((x) => x.id === 'lelf')!,
      id: 'someoneNew',
      slots: [
        { type: 'T', traitId: 'alphaDog' },
        { type: 'T/U', traitId: null },
      ],
    });
    expect(old.badges.find((b) => b.shape === 'empty')).toMatchObject({
      name: 'Open slot',
      kindWord: 'Trail or Utility slot',
    });
    expect(old.rows.at(-1)?.name).toBeTruthy();
  });

  it('titles use a plain apostrophe, for the pixel font', () => {
    expect(card('mom').title).toBe(`"DOESN'T LIKE PHOTOS"`);
  });
});

describe('the starting bag in words', () => {
  it('random blueprints and Presents; no items (29-core-loop.md, section 7)', () => {
    expect(card('finn').bag).toBe('');
    expect(card('ellie').bag).toBe('');
    expect(card('mom').bag).toBe('1 random Tier 1 blueprint');
    expect(card('gdog').bag).toBe('2 random Tier 1 food blueprints');
    expect(card('grammyClause').bag).toBe('2 Red Presents');
    expect(card('grinch').bag).toBe('1 Red Present');
    expect(bagWords({})).toBe('');
  });
});

describe('every hiker', () => {
  it('a designed hiker has 2 or 3 paths, each a class, a badge and a tree; everyone else is locked', () => {
    for (const h of ROSTER) {
      const c = card(h.id);
      if (h.wip) {
        expect(c.locked, h.id).toBe(true);
        continue;
      }
      const paths = TREES_BY_HIKER.get(h.id)?.trees.length ?? 0;
      expect([2, 3], h.id).toContain(paths);
      expect(c.roles, h.id).toHaveLength(paths);
      expect(c.badges, h.id).toHaveLength(paths);
      expect(c.trees, h.id).toHaveLength(paths);
      for (const t of c.trees ?? []) {
        for (const step of t.steps) expect(step.text, `${h.id} ${step.name}`).not.toMatch(/\[|\]/);
      }
    }
  });
});

describe('the card', () => {
  const html = (props: Parameters<typeof HikerCard>[0]) =>
    renderToStaticMarkup(createElement(HikerCard, props));

  it('the front, a Trail Post stamp (43-phase-12f.md, section 1): name, morale, title, paths, number', () => {
    const out = html({ hikerId: 'finn' });
    expect(out).toContain('HIKE IN THE WOODS');
    expect(out).toContain('FINN');
    // Morale is a holo pill with just its name; the rule is for screen readers and the tooltip.
    expect(out).toMatch(/<b>EXTROVERT<\/b>/);
    expect(out).toContain(
      'aria-label="Extrovert morale. +1: 3 or more hikers on the tile. −1: Alone."',
    );
    expect(out).toContain('“The Follower”');
    // A tab per path: the class in small capitals, then the Tier I step's name.
    expect(out).toContain('<b>Leader</b><span>Leash Puller</span>');
    expect(out).toContain('TRAIL POST · NO. 04');
    // The postmark: the household, OREGON and 2026.
    expect(out).toContain('ELMERS<br/>OREGON<br/>2026');
    expect(out).toContain('aria-pressed="false"');
    // PATHS shows only where a Paths window can open (the select screen).
    expect(out).not.toContain('PATHS');
  });

  it('the scene behind the portrait is picked by family; numbers count the designed hikers', () => {
    expect(card('finn').scene).toContain('239-forest-misty');
    expect(card('wyatt').scene).toContain('241-mountains-blue');
    // The first ten in roster order, then Duke No. 11 and Brutus No. 12 (42-phase-12e.md, section 18),
    // then Hershal, Sinjon, Erin, Anni and Catie, No. 13 to 17 (44-phase-12g.md, section 13),
    // then the Dec 5 hikers from No. 18 (48-hikers-games-and-gallery.md, section 4),
    // then Muffin (52-gallery-dodge-biome-games-and-muffin.md, section 8), then the Dec 7
    // hikers in 55-medium-fixes-caps-and-the-shop.md's order, Pepper and Goldie No. 32 and 33
    // (section 26), then the Dec 9 hikers in 58's order, Prepared Wink last (sections 1 to 4).
    const numbers = DESIGNED.map((id) => card(id).collector?.no);
    expect(numbers).toEqual(DESIGNED.map((_, i) => i + 1));
    const of = DESIGNED.length;
    expect(DESIGNED.every((id) => card(id).collector?.of === of)).toBe(true);
    expect(card('duke').collector).toEqual({ no: 11, of });
    expect(card('brutus').collector).toEqual({ no: 12, of });
    expect(card('hershal').collector).toEqual({ no: 13, of });
    expect(card('catie').collector).toEqual({ no: 17, of });
    expect(card('kai').collector).toEqual({ no: 18, of });
    expect(card('bossGracie').collector).toEqual({ no: 19, of });
    expect(card('loki').collector).toEqual({ no: 20, of });
    expect(card('coco').collector).toEqual({ no: 27, of });
    expect(card('muffin').collector).toEqual({ no: 28, of });
    expect(card('pepper').collector).toEqual({ no: 32, of });
    expect(card('goldie').collector).toEqual({ no: 33, of });
    expect(['nathan', 'mitchell', 'leah', 'preparedWink'].map((id) => card(id).collector)).toEqual(
      [34, 35, 36, 37].map((no) => ({ no, of })),
    );
    // Dec 21, part 2 (77, sections 1 and 2): No. 38 and 39.
    expect(['showqueenGdog', 'modernArtErin'].map((id) => card(id).collector)).toEqual(
      [38, 39].map((no) => ({ no, of })),
    );
    // Dec 22 (85, section 1): No. 40 to 43.
    expect(['grammyClause', 'lelf', 'redolf', 'grinch'].map((id) => card(id).collector)).toEqual(
      [40, 41, 42, 43].map((no) => ({ no, of })),
    );
    expect(of).toBe(43);
  });

  it('in a spot, the path rows pick the starting trait; the picked one is marked', () => {
    const out = html({
      hikerId: 'finn',
      noFlip: true,
      pick: { start: 'finn-follower', onPick: () => {} },
    });
    expect(out).toContain('role="radiogroup"');
    expect(out.match(/role="radio"/g)).toHaveLength(3);
    expect(out).toContain('aria-checked="true"');
    expect(out).not.toContain('aria-pressed');
  });

  it('the back (43-phase-12f.md, section 1; rows from 44-phase-12g.md, section 2): the header, the facts, the sheet, the reading panel', () => {
    const wyatt = html({ hikerId: 'wyatt', side: 'back' });
    expect(wyatt).toContain('WYATT · SHEET');
    expect(wyatt).toMatch(
      /<b>ENERGETIC<\/b><\/span>\+1: Energy 7 or more\. −1: Energy 3 or less\./,
    );
    expect(wyatt).toMatch(/background:#D9642E">HARD</);
    expect(wyatt).toContain('Elmers');
    // Nine pastel mini stamps, three to a path's row.
    expect(wyatt.match(/aria-label="[^"]*: read it"/g)).toHaveLength(9);
    expect(wyatt.match(/data-tree="/g)).toHaveLength(3);
    expect(wyatt).toMatch(/data-tree="wyatt-naturalist" style="--pc:#4E9A7A"/);
    // Nov 26 evening: Minigame Master tops the Daredevil Loop; Scout Trail replaced Smith Path.
    expect(wyatt).toContain('Minigame Master');
    expect(wyatt).toContain('Game Sight');
    // Each step's badge keeps its shape: diamond always on, circle usable, square a toggle.
    expect(wyatt).toMatch(/data-shape="diamond"[^>]*title="Rain Lover"/);
    expect(wyatt).toMatch(/data-shape="circle"[^>]*title="Rule Changer"/);
    expect(wyatt).toMatch(/data-shape="square"[^>]*title="Minigame Master"/);
    expect(wyatt).toContain('Hover or tap a stamp to read it.');
    // START is gone: the front shows the pick (44, section 2).
    const picked = html({
      hikerId: 'wyatt',
      noFlip: true,
      turn: 180,
      pick: { start: 'wyatt-scout', onPick: () => {} },
    });
    expect(picked).not.toContain('data-start');
    expect(html({ hikerId: 'gdog', side: 'back' })).toContain(
      'Starts with: 2 random Tier 1 food blueprints',
    );
  });

  it('the reading panel: the step’s name, path, tier, kind and every level, with what’s new marked', () => {
    const r = stepReadout('mom', 'mom-packer-t2');
    expect(r?.name).toBe('Travel Planner II');
    expect(r?.meta).toMatch(/^Packer Path · Tier II · Always on · \d levels?$/);
    expect(r?.levels.length).toBe(cardFor('mom')?.trees?.[2]?.steps[1]?.levels);
    expect(r?.levels.some((l) => (l.words.changed ?? []).length > 0)).toBe(true);
    // Tier I's first level is where the path starts: nothing is marked new.
    expect(stepReadout('mom', 'mom-packer-t1')?.levels[0]?.words.changed).toEqual([]);
    expect(stepReadout('wyatt', 'wyatt-daredevil-t1')?.meta).toContain('Use');
    expect(stepReadout('mom', 'nope')).toBeUndefined();
  });

  it('each front path row ends with its Tier I step’s badge, in its shape', () => {
    const out = html({ hikerId: 'wyatt', side: 'front' });
    expect(out).toMatch(/data-shape="diamond"[^>]*title="Rain Lover"/);
    expect(out).toMatch(/data-shape="circle"[^>]*title="Rule Changer"/);
  });

  it('a locked hiker can be lifted and turned: the back says their paths come later', () => {
    addWipHiker();
    const out = html({ hikerId: NEW_HIKER, turn: 180, onPress: () => {} });
    expect(out).toContain('Their paths come in a later update.');
    expect(out).toContain('role="button"');
  });

  it('the lifted card turns by degrees, either way; a click lifts instead of turning when asked', () => {
    expect(html({ hikerId: 'finn', turn: -180 })).toContain('rotateY(-180deg)');
    expect(html({ hikerId: 'finn', turn: 360 })).toContain('Showing the front.');
    const listCard = html({ hikerId: 'finn', onPress: () => {} });
    expect(listCard).toContain('Click to lift it up and read it.');
    expect(listCard).not.toContain('aria-pressed');
  });

  it('a WIP card: no button, no name, no back; its banner says WIP (49, section 3.2)', () => {
    addWipHiker();
    const out = html({ hikerId: NEW_HIKER });
    expect(out).toContain('>WIP<');
    expect(out).not.toContain('role="button"');
    expect(out).not.toContain('SOMEONE');
    expect(out).not.toContain('STARTING BAG');
  });

  it('starts turned over when asked, and draws nothing for an unknown hiker', () => {
    expect(html({ hikerId: 'finn', defaultFlipped: true })).toContain('aria-pressed="true"');
    expect(html({ hikerId: 'nobody' })).toBe('');
  });
});
