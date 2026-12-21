/**
 * The Art gallery's sections (76-daily-paths-geocache-and-gallery.md,
 * section 5; tests in 5.7): each section's count, traits by unlocked owners,
 * shared traits, the icon name fallback, and unseen tiles that shake.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ART_ITEMS, ART_RANGERS } from '../../content/artGallery';
import { BIOME_IDS } from '../../content/biomes';
import { readyHikerIds } from '../../content/hikerLocks';
import { nameIcon, stepIcon } from '../../content/trails/traits';
import { emptyPassList, makePass, unlockHiker, type TrailPass } from '../../store/passes';
import { traitIconUrl } from '../traits/traitIcons';
import { ArtBig } from './ArtBig';
import { ArtSectionView } from './ArtSections';
import {
  ART_HINTS,
  ART_SECTIONS,
  ART_TRAITS,
  biomeHikesWords,
  hikerHikesWords,
  pressOf,
  sectionCount,
  traitGroups,
  traitKindWords,
  traitLevels,
} from './artLists';
import { ArtTab } from './ArtTab';

function pass(more: Partial<TrailPass['record']> = {}): TrailPass {
  const made = makePass(
    emptyPassList(),
    { name: 'Wyatt', color: 'blue', favorite: 'gdog' },
    { now: '2026-12-21T15:00:00.000Z', rand: () => 0.4 },
  );
  if (!made.ok) throw new Error(made.error);
  return { ...made.pass, record: { ...made.pass.record, ...more } };
}

const traitNamed = (name: string) => ART_TRAITS.find((t) => t.name === name)!;
const seenTrait = (p: TrailPass, name: string) =>
  traitGroups(p, false)
    .flatMap((g) => g.rows)
    .find((r) => r.row.name === name)!.seen;
const noop = () => undefined;

describe('the section row', () => {
  it('POSTERS, HIKERS, ITEMS, RANGERS, TRAITS, BIOMES, with their icons', () => {
    expect(ART_SECTIONS.map((s) => [s.label, s.icon])).toEqual([
      ['POSTERS', 'flag'],
      ['HIKERS', 'user'],
      ['ITEMS', 'backpack'],
      ['RANGERS', 'tent'],
      ['TRAITS', 'sparkles'],
      ['BIOMES', 'sprout'],
    ]);
    const html = renderToStaticMarkup(
      createElement(ArtTab, { pass: pass(), dev: false, open: null, onOpen: noop }),
    );
    expect(html).toContain('data-art-sections');
    for (const s of ART_SECTIONS) expect(html).toContain(`data-section="${s.id}"`);
  });
});

describe('each section’s count (5.7)', () => {
  it('a new pass: its open hikers and their traits; no items, rangers or biomes', () => {
    const p = pass();
    expect(sectionCount('hikers', p, false)).toEqual({ seen: 10, total: 37 });
    expect(readyHikerIds()).toHaveLength(37);
    expect(sectionCount('items', p, false)).toEqual({ seen: 0, total: ART_ITEMS.length });
    expect(sectionCount('rangers', p, false)).toEqual({ seen: 0, total: 9 });
    expect(sectionCount('biomes', p, false)).toEqual({ seen: 0, total: BIOME_IDS.length });
    const traits = sectionCount('traits', p, false);
    expect(traits.total).toBe(ART_TRAITS.length);
    expect(traits.seen).toBeGreaterThan(0);
    expect(traits.seen).toBeLessThan(traits.total);
  });

  it('what the pass recorded, and DEV mode sees everything', () => {
    const p = pass({
      seenItems: ['binoculars', 'trailMix', 'notAnItem'],
      metRangers: ['roccoResale', 'trader'],
      biomes: ['meadow', 'alpine'],
    });
    expect(sectionCount('items', p, false).seen).toBe(2);
    // Rocco keeps two stations: one tile, met at either.
    expect(sectionCount('rangers', p, false).seen).toBe(2);
    expect(sectionCount('biomes', p, false).seen).toBe(2);
    for (const s of ['hikers', 'items', 'rangers', 'traits', 'biomes'] as const) {
      const c = sectionCount(s, pass(), true);
      expect(c.seen, s).toBe(c.total);
    }
  });

  it('the count line', () => {
    const html = renderToStaticMarkup(
      createElement(ArtSectionView, { section: 'rangers', pass: pass(), dev: false, onOpen: noop }),
    );
    expect(html).toContain('RANGERS MET 0 / 9');
  });

  it('ITEMS: the five types, no retired, switched-off or placeholder items', () => {
    expect(new Set(ART_ITEMS.map((d) => d.type))).toEqual(
      new Set(['tool', 'clothes', 'food', 'shelter', 'trinket']),
    );
    expect(ART_ITEMS.some((d) => d.retired || d.enabled === false || d.placeholder)).toBe(false);
  });

  it('RANGERS: the eight station rangers, then the Trader', () => {
    expect(ART_RANGERS.map((r) => r.name)).toEqual([
      'Finn',
      'Ellie',
      'Wink',
      'The Businessman',
      'Rocco',
      'Dr. Sckhunk',
      'Hoomhen Bean',
      'Bearry',
      'Traveling Trader',
    ]);
    expect(ART_RANGERS.find((r) => r.name === 'Rocco')!.metBy).toEqual([
      'roccoBoutique',
      'roccoResale',
    ]);
  });
});

describe('TRAITS (5.4)', () => {
  it('a trait shows only when a hiker with it is unlocked', () => {
    // Wise is only Hershal's, and Hershal is Locked on a new pass.
    expect(seenTrait(pass(), 'Wise')).toBe(false);
    expect(seenTrait(unlockHiker(pass(), 'hershal'), 'Wise')).toBe(true);
  });

  it('a shared trait is one tile with both owners', () => {
    expect(traitNamed('Singer').owners.map((o) => o.hikerId)).toEqual(['ellie', 'nathan']);
    expect(traitNamed('Nose for Trouble').owners.map((o) => o.hikerId)).toEqual([
      'duke',
      'noseworkEllie',
    ]);
    // Seen through Ellie, who's open from the start, though Nathan is Locked.
    expect(seenTrait(pass(), 'Singer')).toBe(true);
    // One tile per name: Wise and Wise III.
    expect(ART_TRAITS.filter((t) => t.name.startsWith('Wise'))).toHaveLength(1);
  });

  it('grouped by class, in class order', () => {
    const groups = traitGroups(pass(), false);
    expect(new Set(groups.map((g) => g.cls)).size).toBe(groups.length);
    expect(groups.flatMap((g) => g.rows.map((r) => r.row))).toEqual(ART_TRAITS);
  });

  it('EVERY LEVEL: only the first owner’s words', () => {
    const singer = traitNamed('Singer');
    expect(singer.steps.every((s) => s.id.startsWith('ellie-'))).toBe(true);
    expect(traitLevels(singer).every((r) => !r.text.includes('Nathan'))).toBe(true);
    // Wise and Wise III are both Hershal's: one tile, both steps.
    expect(traitNamed('Wise').steps.length).toBeGreaterThan(1);
  });

  it('EVERY LEVEL: each level of each step, an upgrade’s first row with its name', () => {
    const rows = traitLevels(traitNamed('Lead the Way'));
    expect(rows[0]).toMatchObject({ tier: 'TIER I', level: 1 });
    expect(rows[0]!.lead).toBeUndefined();
    expect(rows.some((r) => r.lead === 'Lead the Way II.')).toBe(true);
    expect(rows.every((r) => r.text.length > 0)).toBe(true);
  });

  it('its kind words', () => {
    const kinds = new Set(ART_TRAITS.map((t) => traitKindWords(t.steps[0]!)));
    expect(kinds).toContain('ALWAYS ON');
    expect(kinds).toContain('ON / OFF');
    expect([...kinds].some((k) => k.startsWith('USABLE'))).toBe(true);
  });
});

describe('the icon name fallback (5.4)', () => {
  it('finds alpha-dog for Cody’s Alpha Dog, and its upgrade uses it too', () => {
    expect(stepIcon('cody-leader-t1')).toBe('alpha-dog');
    expect(traitIconUrl('cody-leader-t1')).toMatch(/traits\/alpha-dog\.png$/);
  });

  it('drops II, III and IV, and knows the two spellings', () => {
    expect(nameIcon('Wise III')).toBe('wise');
    expect(nameIcon('Archeologist')).toBe('archaeologist');
    expect(nameIcon('Traveller II')).toBe('traveler');
  });

  it('the listed icons still win', () => {
    expect(stepIcon('mom-support-t1')).toBe('dog-mom');
  });
});

describe('tiles and big views', () => {
  it('an unseen tile shakes and doesn’t open: its hint, ui.error, ???', () => {
    expect(pressOf(false)).toBe('shake');
    expect(pressOf(true)).toBe('open');
    const html = renderToStaticMarkup(
      createElement(ArtSectionView, { section: 'biomes', pass: pass(), dev: false, onOpen: noop }),
    );
    expect(html).toContain(`title="${ART_HINTS.biomes}"`);
    expect(html).toContain('data-sound="ui.error"');
    expect(html).toContain('NOT REACHED');
    expect(html).not.toContain('data-art-big');
  });

  it('a hiker: households, name, title, paths and hikes on this pass', () => {
    const html = renderToStaticMarkup(
      createElement(ArtBig, {
        open: { section: 'hikers', key: 'grandpaWink' },
        pass: pass(),
        dev: false,
        onClose: noop,
      }),
    );
    expect(html).toContain('BROOKS');
    expect(html).toContain('Grandpa Wink');
    expect(html).toContain('PATHS');
    expect(html).toContain('Lead the Way, Just Around the Next Corner');
    expect(hikerHikesWords(pass(), 'grandpaWink')).toBe('ON THIS PASS: 0 HIKES · 0 SUMMITS');
  });

  it('a trait: its class, WHO HAS IT and EVERY LEVEL', () => {
    const html = renderToStaticMarkup(
      createElement(ArtBig, {
        open: { section: 'traits', key: traitNamed('Singer').key },
        pass: pass(),
        dev: false,
        onClose: noop,
      }),
    );
    expect(html).toContain('ENTERTAINER TRAIT');
    expect(html).toContain('WHO HAS IT');
    expect(html).toContain('EVERY LEVEL');
    // Nathan is Locked: a black face and ???.
    expect(html).toContain('???');
  });

  it('an item: TIER and type, and its recipe when it has one', () => {
    const withRecipe = ART_ITEMS.find((d) => d.recipe)!;
    const html = renderToStaticMarkup(
      createElement(ArtBig, {
        open: { section: 'items', key: withRecipe.id },
        pass: pass(),
        dev: false,
        onClose: noop,
      }),
    );
    expect(html).toMatch(/TIER [IV]+ [A-Z]+/);
    expect(html).toContain('data-art-recipe');
  });

  it('a ranger: each station, the pop-up and the greeting; the Trader', () => {
    const rocco = renderToStaticMarkup(
      createElement(ArtBig, {
        open: { section: 'rangers', key: 'roccoBoutique' },
        pass: pass(),
        dev: false,
        onClose: noop,
      }),
    );
    expect(rocco.match(/POP-UP: /g)).toHaveLength(2);
    const trader = renderToStaticMarkup(
      createElement(ArtBig, {
        open: { section: 'rangers', key: 'trader' },
        pass: pass(),
        dev: false,
        onClose: noop,
      }),
    );
    expect(trader).toContain('THE TRAVELING TRADER');
  });

  it('a biome: its line and the hikes that reached it', () => {
    expect(biomeHikesWords(pass(), 'meadow')).toBe('REACHED ON 0 HIKES');
    const html = renderToStaticMarkup(
      createElement(ArtBig, {
        open: { section: 'biomes', key: 'meadow' },
        pass: pass(),
        dev: false,
        onClose: noop,
      }),
    );
    expect(html).toContain('Easy walking out there.');
  });
});
