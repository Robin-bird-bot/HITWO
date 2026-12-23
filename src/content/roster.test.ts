import { describe, expect, it } from 'vitest';
import { createGame } from '../engine/newGame';
import { deserialize, serialize } from '../engine/save';
import { familyCanHave, fitsSlot } from '../engine/traits/slots';
import { ITEMS } from './items';
import { insideOf } from './items/presents';
import { PARTY_COLORS } from './partyColors';
import {
  blockedBy,
  canJoin,
  DEFAULT_PARTY,
  HOUSEHOLDS,
  ROSTER,
  ROSTER_BY_ID,
  type RosterHiker,
} from './roster';
import { TRAIT_LIST, TRAITS } from './traits';
import { makeWip } from './wipHiker.testkit';
import { DESIGNED_HIKERS } from './trails/trees';
import DOC from '../../docs/design/07-characters.md?raw';
import UPDATE from '../../docs/UPDATE-2026-11-20-phase-10b.md?raw';
import PHASE_12G from '../../docs/design/44-phase-12g.md?raw';

// ── Reading 07-characters.md ────────────────────────────────────────────────

const clean = (s: string) => s.replace(/\\/g, '').replace(/\*/g, '').replace(/[’']/g, "'").trim();
const byName = new Map(ROSTER.map((h) => [h.name.toLowerCase(), h]));
const hikerNamed = (name: string): RosterHiker => {
  const h = byName.get(clean(name).toLowerCase());
  if (!h) throw new Error(`No roster hiker named ${name}`);
  return h;
};
const CLASS_IDS: Record<string, string> = {
  tank: 'leader',
  leader: 'leader',
  hardy: 'hardy',
  scavenger: 'scavenger',
  crafter: 'crafter',
  scout: 'scout',
  support: 'support',
  jack: 'jack',
  entertainer: 'entertainer',
  moneymaker: 'moneymaker',
  merchant: 'moneymaker',
};
const classesFrom = (text: string) =>
  clean(text)
    .replace(/\.$/, '')
    .split(/ and |, /)
    .map((c) => CLASS_IDS[c.trim().toLowerCase()] ?? `?${c}`);
const slotsFrom = (text: string) =>
  clean(text)
    .split('.')[0]!
    .split(', ')
    .filter((s) => !s.startsWith('with '))
    .map((s) => (s === 'Tag Team' ? 'tag' : s));

/** A trait name as the doc writes it, as the id the roster uses. */
function traitIdFor(written: string): string {
  const name = clean(written)
    .replace(/\(.*?\)/g, '')
    .trim();
  if (name === 'Green Thumb') return 'thumb';
  const def = TRAIT_LIST.find((t) => t.name === name);
  if (!def) throw new Error(`No trait named ${written}`);
  return def.id;
}

/** The hiker sections: "### Name "Title"", their class, slots and trait table. */
function docHikers(): {
  name: string;
  title?: string;
  classes: string[];
  slots: string[];
  traits: (string | null)[];
}[] {
  const out = [];
  const sections = DOC.split(/\n### /).slice(1);
  for (const section of sections) {
    const head = section.split('\n')[0]!;
    // "- **Class:** …", or after "**Variant of:** …" on the holiday hikers' line.
    const cls = /\*\*Class:\*\* (.+)/.exec(section);
    const slotLine = /- \*\*Slots:\*\* (.+)/.exec(section);
    if (!cls || !slotLine) continue; // "Leveling up by class" and the like
    const [, name = '', title] =
      /^([^"]+?)\s*(?:"(.+)")?$/.exec(clean(head).replace(' (Duo)', '')) ?? [];
    const rows = section
      .split('\n')
      .filter((l) => /^\| (T|U|M|T\/U|T\/M|U\/M|W|Tag Team) \|/.test(l))
      .map((l) => l.split('|').map((c) => c.trim()))
      .map((cells) => (cells[2] === '(open)' ? null : traitIdFor(cells[2] ?? '')));
    out.push({
      name,
      ...(title ? { title } : {}),
      classes: classesFrom(cls[1] ?? ''),
      slots: slotsFrom(slotLine[1] ?? ''),
      traits: rows,
    });
  }
  return out;
}

/** The rows of the table under a heading (in 07-characters.md, or another doc). */
function tableAfter(heading: string, doc: string = DOC): string[][] {
  const at = doc.indexOf(heading);
  if (at < 0) throw new Error(`No ${heading}`);
  const rest = doc.slice(at).split('\n');
  const start = rest.findIndex((l) => l.startsWith('|'));
  const rows: string[][] = [];
  for (const line of rest.slice(start + 2)) {
    if (!line.startsWith('|')) break;
    rows.push(
      line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim()),
    );
  }
  return rows;
}

/** A row kept for history: its hiker is out of the game (79-variants-out-and-biome-pictures.md, section 1). */
const removed = ([name]: string[]) => /\(removed /.test(name ?? '');

const sameTrait = (a: string | null, b: string | null) => {
  if (a === b) return true;
  const da = a ? TRAITS[a] : undefined;
  const db = b ? TRAITS[b] : undefined;
  return !!da?.group && da.group === db?.group;
};

// ── The roster against the doc ──────────────────────────────────────────────

describe('the roster matches 07-characters.md', () => {
  it('has every character and variant: 43 hikers (the 4 holiday hikers and Modern Art Erin too), 10 starters', () => {
    expect(ROSTER).toHaveLength(43);
    expect(ROSTER.filter((h) => h.starter).map((h) => h.name)).toEqual([
      'Wyatt',
      'Mom',
      'Ellie',
      'Finn',
      'Gdog',
      'Grandpa Wink',
      'Cody',
      'Grandpa Sherman',
      'Pearl',
      'Brutus',
    ]);
    expect(new Set(ROSTER.map((h) => h.id)).size).toBe(43);
  });

  it('Follower Finn and Ellie the Devourer are gone: Finn and Ellie have one variant each (79, section 1)', () => {
    for (const id of ['followerFinn', 'ellieDevourer'])
      expect(ROSTER_BY_ID.has(id), id).toBe(false);
    const variantsOf = (base: string) =>
      ROSTER.filter((h) => h.variantOf === base && !h.households.includes('holiday')).map(
        (h) => h.id,
      );
    expect(variantsOf('finn')).toEqual(['agilityFinn']);
    expect(variantsOf('ellie')).toEqual(['noseworkEllie']);
  });

  it('each hiker with a section: classes, slots and traits in order', () => {
    const hikers = docHikers();
    // The holiday hikers' tables went with their old traits (85, section 1.1).
    expect(hikers.length).toBe(29);
    for (const d of hikers) {
      const h = hikerNamed(d.name);
      // Phase 10.7: the 6 designed hikers have Skill Trails instead (09-hikers.md wins).
      if (!h.wip) {
        expect(h.slots, d.name).toEqual([]);
        continue;
      }
      expect(h.classes, d.name).toEqual(d.classes);
      expect(
        h.slots.map((s) => s.type),
        d.name,
      ).toEqual(d.slots);
      const mine = h.slots.map((s) => s.traitId);
      expect(mine.length, d.name).toBe(d.traits.length);
      mine.forEach((id, i) =>
        expect(sameTrait(id, d.traits[i] ?? null), `${d.name} slot ${i + 1}`).toBe(true),
      );
    }
  });

  it('the cats and the variants, from their tables', () => {
    for (const [cell, cls, slotText, traitText] of tableAfter('## Cats')) {
      const h = hikerNamed((cell ?? '').split(' "')[0] ?? '');
      // Dec 5 (48, section 4): cats with Skill Trails have no slots, and classes from their paths.
      if (DESIGNED_HIKERS.includes(h.id)) {
        expect(h.slots, h.name).toEqual([]);
        continue;
      }
      expect(h.classes).toEqual(classesFrom(cls ?? ''));
      expect(h.slots.map((s) => s.type)).toEqual(slotsFrom(slotText ?? ''));
      expect(h.slots.map((s) => s.traitId)).toEqual((traitText ?? '').split(', ').map(traitIdFor));
    }
    const variants = tableAfter('## Variants');
    expect(variants.filter(removed).map(([name]) => name)).toEqual([
      'Follower Finn (removed Dec 21, spec 79)',
      'Ellie the Devourer (removed Dec 21, spec 79)',
    ]);
    for (const [name, base, cls, slotText, traitText] of variants.filter((r) => !removed(r))) {
      const h = hikerNamed(name ?? '');
      expect(h.variantOf, name).toBeDefined();
      if (base === 'Wyatt') expect(h.variantOf).toBe('wyatt');
      // Dec 5 (48, section 4): variants with Skill Trails have no slots (their trees' classes).
      if (DESIGNED_HIKERS.includes(h.id)) {
        expect(h.slots, name).toEqual([]);
        continue;
      }
      expect(h.classes, name).toEqual(classesFrom(cls ?? ''));
      expect(
        h.slots.map((s) => s.type),
        name,
      ).toEqual(slotsFrom(slotText ?? ''));
      const want = (traitText ?? '').split(', ').map(traitIdFor);
      h.slots.forEach((s, i) =>
        expect(sameTrait(s.traitId, want[i] ?? null), `${name} ${i}`).toBe(true),
      );
    }
  });

  it('titles: the 10b update’s table, and the doc headings where they have one', () => {
    // The update's table: | Hiker | Title | Hiker | Title |
    const rows = UPDATE.split('\n').filter((l) => /^\| [A-Z].* \| .* \| .* \| .* \|$/.test(l));
    const pairs = rows
      .map((l) =>
        l
          .split('|')
          .slice(1, -1)
          .map((c) => c.trim()),
      )
      .flatMap(([a, b, c, d]) => [
        [a, b],
        [c, d],
      ])
      .filter(([name]) => name && name !== 'Hiker');
    expect(pairs.length).toBe(30);
    // Renamed since (48-game-text.md, "Renamed"; Goldie: 55-medium-fixes-caps-and-the-shop.md, section 26).
    const RENAMED: Readonly<Record<string, string>> = {
      Jackson: 'The Nature Knower',
      Goldie: 'The Golden',
    };
    for (const [name, title] of pairs) {
      const want = RENAMED[name ?? ''] ?? clean(title ?? '').replace(/'/g, '’');
      expect(hikerNamed(name ?? '').title, name).toBe(want);
    }
    for (const d of docHikers()) {
      if (d.title && !RENAMED[d.name]) {
        expect(clean(hikerNamed(d.name).title ?? '').toLowerCase(), d.name).toBe(
          clean(d.title).toLowerCase(),
        );
      }
    }
    // Ben, Mindy and the variants have none yet; the holiday hikers have theirs.
    const holiday = (x: RosterHiker) => x.households.includes('holiday');
    for (const h of ROSTER.filter(
      (x) => (x.variantOf && !holiday(x)) || x.id === 'ben' || x.id === 'mindy',
    )) {
      expect(h.title, h.name).toBeUndefined();
    }
    expect(ROSTER.filter(holiday).map((h) => h.title)).toEqual([
      'The Festive',
      'The Little Helper',
      'The Grumpy',
      'The Rednose Retriever',
    ]);
  });

  it('starting bags: no items, only blueprints and Presents (29-core-loop.md, section 7)', () => {
    const listed = new Set<string>();
    for (const [name, text] of tableAfter('## Starting bags')) {
      const h = hikerNamed(name ?? '');
      listed.add(h.id);
      // 52 wins for Muffin (52-gallery-dodge-biome-games-and-muffin.md, section 8): no kit, like Coco.
      if (h.id === 'muffin') {
        expect(h.startingBag, name).toEqual({});
        continue;
      }
      let blueprints: { count: number; type?: string } | undefined;
      let presents = 0;
      const parts = (text ?? '')
        .replace(/\(.*?\)/g, '')
        .split(/, and |, | and /)
        .map((p) => p.trim())
        .filter(Boolean);
      for (const part of parts) {
        const bp = /^(\d+) random Tier 1 (?:(\w+) )?blueprints?$/.exec(part);
        if (bp) {
          blueprints = { count: Number(bp[1]), ...(bp[2] ? { type: bp[2] } : {}) };
          continue;
        }
        // "2 Red Presents", "1 Red Present" (the holiday hikers).
        const gift = /^(\d+) Red Presents?$/.exec(part);
        expect(gift, `${name}: ${part}`).not.toBeNull();
        presents = Number(gift?.[1] ?? 0);
      }
      expect(h.startingBag.presents?.length ?? 0, name).toBe(presents);
      if (blueprints) {
        expect(h.startingBag.blueprints, name).toEqual({ ...blueprints, tier: 1 });
      } else {
        expect(h.startingBag.blueprints, name).toBeUndefined();
      }
    }
    // Anyone not in the table starts with nothing.
    for (const h of ROSTER) {
      if (!listed.has(h.id)) expect(h.startingBag, h.name).toEqual({});
    }
  });

  it('hidden difficulty for everyone (re-rated from the trees in 44-phase-12g.md, section 13)', () => {
    const rows = tableAfter('## Difficulty (hidden)').filter((r) => !removed(r));
    expect(rows).toHaveLength(42);
    // 44 wins where they disagree: "Now" for the 17 hikers with trees.
    const rerated = new Map(
      tableAfter('### Difficulty, re-rated from the trees', PHASE_12G).map(([name, , now]) => [
        name ?? '',
        Number((now ?? '').replace(/[[\]]/g, '')),
      ]),
    );
    expect(rerated.size).toBe(17);
    for (const [name, rating] of rows) {
      const want = rerated.get(name ?? '') ?? Number(rating);
      expect(hikerNamed(name ?? '').difficulty, name).toBe(want);
    }
  });

  it('households: the Family sort’s table; variants are Other unless given Holiday', () => {
    for (const [family, , members] of tableAfter('## Sorting the hiker selection screen')) {
      const group = HOUSEHOLDS.find((g) => g.name === family);
      expect(group, family).toBeDefined();
      if (members?.startsWith('Everyone else')) continue;
      expect(group!.members.map((id) => ROSTER_BY_ID.get(id)?.name)).toEqual(
        (members ?? '').split(', '),
      );
    }
    expect(ROSTER_BY_ID.get('mom')?.households).toEqual(['elmers', 'brooks']);
    expect(HOUSEHOLDS.map((g) => g.name)).toEqual([
      'Elmers',
      'Brooks',
      'Sherman',
      'Leichty',
      'Holiday',
      'Other',
    ]);
    for (const h of ROSTER.filter((x) => x.variantOf)) {
      const holiday = ['grammyClause', 'lelf', 'grinch', 'redolf'].includes(h.id);
      expect(h.households, h.id).toEqual([holiday ? 'holiday' : 'other']);
    }
    for (const id of ['ben', 'mindy', 'leah', 'loki', 'goldie']) {
      expect(ROSTER_BY_ID.get(id)?.households, id).toEqual(['other']);
    }
  });
});

describe('the roster’s rules', () => {
  it('Mitchell: Skill Trails in place of his slots (58, section 2)', () => {
    const m = ROSTER_BY_ID.get('mitchell')!;
    expect(m.slots).toEqual([]);
  });

  it('every trait fits its slot, suits the family, and belongs to them if it’s special', () => {
    for (const h of ROSTER) {
      for (const s of h.slots) {
        if (!s.traitId) continue;
        const def = TRAITS[s.traitId];
        expect(def, `${h.name}: ${s.traitId}`).toBeDefined();
        expect(fitsSlot(s.type, def!), `${h.name}: ${def!.name} in ${s.type}`).toBe(true);
        expect(familyCanHave(def!, h.family), `${h.name}: ${def!.name}`).toBe(true);
        if (def!.kind === 'special' || def!.kind === 'unique') {
          expect(def!.owners, `${h.name}: ${def!.name}`).toContain(h.characterId);
        }
        if (def!.setting) expect(s.setting?.x, `${h.name}: ${def!.name}`).toBeDefined();
      }
    }
  });

  it('every special and unique trait’s owners are real hikers (Catie, not Katie)', () => {
    for (const def of TRAIT_LIST) {
      for (const owner of def.owners ?? []) {
        expect(ROSTER_BY_ID.has(owner), `${def.name}: ${owner}`).toBe(true);
      }
    }
  });

  it('every portrait named is in portraits.json', async () => {
    const json = (await import('../../public/assets/portraits/portraits.json')).default as Record<
      string,
      { faceY: number }
    >;
    for (const h of ROSTER.filter((x) => x.portrait)) {
      expect(json[`${h.portrait}.png`], h.name).toBeDefined();
    }
    // Ben and Mindy got theirs on Dec 6 (50-gallery-mode-fixes-and-new-looks.md, section 11).
    expect(ROSTER.filter((h) => !h.portrait).map((h) => h.id)).toEqual([]);
  });

  it('no cloning: a variant can’t join with its base hiker or another variant', () => {
    expect(canJoin(['finn'], 'agilityFinn')).toBe(false);
    expect(blockedBy(['agilityFinn'], 'finn')).toBe('agilityFinn');
    expect(blockedBy(['wywee'], 'wyatt')).toBe('wywee');
    expect(canJoin(['finn'], 'ellie')).toBe(true);
    expect(canJoin(['finn'], 'finn')).toBe(false);
    expect(blockedBy(['mom'], 'graduateMom')).toBe('mom');
  });

  it('no cloning: each holiday hiker with their base hiker, and Wywee with Wyatt', () => {
    for (const [variant, base] of [
      ['grammyClause', 'gdog'],
      ['lelf', 'leah'],
      ['grinch', 'ellie'],
      ['redolf', 'cody'],
      ['wywee', 'wyatt'],
    ] as const) {
      expect(ROSTER_BY_ID.get(variant)?.variantOf, variant).toBe(base);
      expect(blockedBy([base], variant), variant).toBe(base);
      expect(blockedBy([variant], base), variant).toBe(variant);
    }
    // Two variants of the same hiker can't join together either.
    expect(blockedBy(['grammyClause'], 'showqueenGdog')).toBe('grammyClause');
    expect(blockedBy(['grinch'], 'noseworkEllie')).toBe('grinch');
    expect(blockedBy(['grinch'], 'cody')).toBeUndefined();
  });

  it('only the hikers with Skill Trails can join; everyone else is locked (Phase 12g, Dec 5)', () => {
    const open = ROSTER.filter((h) => !h.wip).map((h) => h.id);
    expect(open.sort()).toEqual([...DESIGNED_HIKERS].sort());
    // Phase 12g's 17 are among them.
    expect(open).toEqual(
      expect.arrayContaining([
        'anni',
        'catie',
        'erin',
        'hershal',
        'sinjon',
        'brutus',
        'cody',
        'duke',
        'ellie',
        'finn',
        'gdog',
        'grandpaSherman',
        'grandpaWink',
        'mom',
        'pearl',
        'scarlet',
        'wyatt',
      ]),
    );
    // Muffin since Dec 6 (52, section 8), Mitchell since Dec 9 (58), Lelf since Dec 22 (85): everyone.
    expect(canJoin([], 'muffin')).toBe(true);
    expect(canJoin([], 'mitchell')).toBe(true);
    expect(canJoin([], 'lelf')).toBe(true);
    expect(open).toHaveLength(ROSTER.length);
    // One without them can't.
    const undo = makeWip('lelf');
    expect(canJoin([], 'lelf')).toBe(false);
    undo();
    expect(canJoin([], 'duke')).toBe(true);
    expect(canJoin([], 'finn')).toBe(true);
    expect(canJoin(['finn'], 'finn')).toBe(false);
    expect(DEFAULT_PARTY.every((h) => !h.wip)).toBe(true);
  });

  it('the renames: Prepared Wink and Showqueen Gdog, with the trait names kept', () => {
    expect(ROSTER_BY_ID.get('preparedWink')?.name).toBe('Prepared Wink');
    expect(ROSTER_BY_ID.get('showqueenGdog')?.name).toBe('Showqueen Gdog');
    expect(TRAITS.showGirl?.name).toBe('Show Girl');
    expect(TRAITS.showGirl?.owners).toEqual(['showqueenGdog']);
    const old = [['Showgirl', 'Gdog'].join(' '), ['Planner', 'Wink'].join(' ')];
    const oldIds = ['showgirl' + 'Gdog', 'planner' + 'Wink'];
    // Everywhere in the code and the docs, but the save upgrade (which renames them) and
    // the dated update notes (a record of what was sent).
    const files = {
      ...import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', eager: true, import: 'default' }),
      ...import.meta.glob(['/docs/design/*.md', '/docs/*.md', '!/docs/UPDATE-*.md', '/CLAUDE.md'], {
        query: '?raw',
        eager: true,
        import: 'default',
      }),
    } as Record<string, string>;
    for (const [path, text] of Object.entries(files)) {
      if (path.endsWith('/engine/save.ts')) continue;
      for (const word of [...old, ...oldIds])
        expect(text.includes(word), `${path}: ${word}`).toBe(false);
    }
  });
});

describe('starting a run with real hikers', () => {
  const pick = (...ids: string[]) => ids.map((id) => ROSTER_BY_ID.get(id)!);

  it('hands out the starting bags: no items, blueprints are learned', () => {
    const s = createGame({
      seed: 3,
      hikers: pick('mom', 'gdog', 'preparedWink', 'noseworkEllie'),
      startingResources: false,
    });
    const [mom, gdog, wink, nosework] = s.hikers;
    expect(mom!.inventory.bag).toEqual([]);
    expect(mom!.blueprints).toHaveLength(1);
    expect(ITEMS[mom!.blueprints![0]!]?.tier).toBe(1);
    // 2 from her bag (Family Cookbook is gone in Phase 12c).
    expect(gdog!.blueprints).toHaveLength(2);
    expect(
      gdog!.blueprints!.every((id) => ITEMS[id]?.type === 'food' && ITEMS[id]?.tier === 1),
    ).toBe(true);
    // The old signature kits are gone (29-core-loop.md, section 7).
    expect(wink!.inventory.bag).toEqual([]);
    expect(nosework!.inventory.bag).toEqual([]);
  });

  it('holiday hikers start with their Red Presents: Grammy 2, the Grinch 1 (85, section 1)', () => {
    const s = createGame({
      seed: 5,
      hikers: pick('grammyClause', 'lelf', 'grinch', 'redolf'),
      startingResources: false,
    });
    const [grammy, lelf, grinch, redolf] = s.hikers;
    const presents = (h: typeof grammy) =>
      h!.inventory.bag.map((i) => [
        i.itemId,
        insideOf(i).color,
        insideOf(i).tier,
        insideOf(i).quality,
      ]);
    expect(presents(grammy)).toEqual([
      ['present', 'red', 1, 3],
      ['present', 'red', 1, 3],
    ]);
    // Quality 1, for Slop Lover.
    expect(presents(grinch)).toEqual([['present', 'red', 1, 1]]);
    expect(lelf!.inventory.bag).toEqual([]);
    expect(lelf!.blueprints ?? []).toEqual([]);
    expect(redolf!.inventory.bag).toEqual([]);
  });

  it('the 4 random starting resources stay', () => {
    const s = createGame({ seed: 3, hikers: pick('wyatt') });
    const resources = Object.values(s.hikers[0]!.inventory.resources);
    expect(resources.reduce<number>((n, x) => n + (x ?? 0), 0)).toBe(4);
  });

  it('party colors follow the spot: orange, blue, yellow, purple', () => {
    const s = createGame({ seed: 3, hikers: pick('finn', 'mom', 'cody', 'wyatt') });
    expect(s.hikers.map((h) => h.color)).toEqual(PARTY_COLORS);
  });

  it('special traits work for their owners: Catie’s Artist', () => {
    const s = createGame({ seed: 3, hikers: pick('catie') });
    expect(s.hikers[0]!.characterId).toBe('catie');
  });

  it('the default party is the first four starters', () => {
    expect(DEFAULT_PARTY.map((h) => h.id)).toEqual(['wyatt', 'mom', 'ellie', 'finn']);
  });

  it('a v16 save’s hikers get their colors', () => {
    const s = createGame({ seed: 3, hikers: pick('finn', 'mom') });
    const old = JSON.parse(serialize(s));
    old.saveVersion = 16;
    for (const h of old.hikers) delete h.color;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok && loaded.state.hikers.map((h) => h.color)).toEqual(PARTY_COLORS.slice(0, 2));
  });

  it('a v17 save with the old names loads as Prepared Wink and Showqueen Gdog', () => {
    const s = createGame({ seed: 3, hikers: pick('preparedWink', 'showqueenGdog', 'finn') });
    // Written the way a v17 save had them: the old ids and names, everywhere.
    const old = JSON.parse(
      serialize(s)
        .replaceAll('"preparedWink"', '"planner' + 'Wink"')
        .replaceAll('"showqueenGdog"', '"showgirl' + 'Gdog"')
        .replaceAll('"Prepared Wink"', '"Planner' + ' Wink"')
        .replaceAll('"Showqueen Gdog"', '"Showgirl' + ' Gdog"'),
    );
    old.saveVersion = 17;
    old.counters.passed = { ['planner' + 'Wink']: 2 };
    old.hikers[2].inventory.bag.push({ uid: 'old-present', itemId: 'present', stuffed: true });
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const [wink, gdog, finn] = loaded.state.hikers;
    expect([wink?.id, wink?.characterId, wink?.name]).toEqual([
      'preparedWink',
      'preparedWink',
      'Prepared Wink',
    ]);
    expect([gdog?.id, gdog?.name]).toEqual(['showqueenGdog', 'Showqueen Gdog']);
    expect(loaded.state.counters.passed).toEqual({ preparedWink: 2 });
    // The first holiday zip's stuffed Present was a Tier 2+ one: a Red Tier II now (85, section 2.4).
    expect(finn?.inventory.bag.at(-1)).toMatchObject({
      itemId: 'present',
      present: { color: 'red', tier: 2 },
    });
    expect(insideOf(finn!.inventory.bag.at(-1)!).quality).toBe(3);
    expect(finn?.inventory.bag.at(-1)).not.toHaveProperty('grade');
    expect(finn?.inventory.bag.at(-1)).not.toHaveProperty('stuffed');
  });
});
