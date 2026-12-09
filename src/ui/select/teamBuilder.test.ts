/**
 * The Team Builder (49-tutorial-gallery-and-rewards.md, section 4): picking a
 * team from a lineup, the window's lineups, and the pass keeping the custom
 * ones.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { baseOf, ROSTER } from '../../content/roster';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import { CLASS_IDS, type ClassId } from '../../engine/types';
import { createPassStore } from '../../store/passStore';
import { memoryStorage } from '../../store/test/memoryStorage';
import { normalizePass, readTeamBuilds, setTeamBuilds } from '../../store/passes';
import { HikerSelect } from './HikerSelect';
import { members } from './selection';
import {
  aClass,
  dropClass,
  editBuilder,
  EMPTY_BUILDS,
  noneFit,
  openBuilder,
  pathOf,
  pickTeam,
  premadeLineups,
  ringRow,
  setSpot,
  yoursOf,
  type Lineup,
} from './teamBuilder';
import { TeamBuilderWindow } from './TeamBuilderWindow';
import { inkOn, INK } from './teamColors';

const NOW = '2026-12-05T18:00:00.000Z';
const STARTERS = BALANCE.keys.openFromStart;
const starter = (id: string) => STARTERS.includes(id);
const everyone = (id: string) => ROSTER.some((h) => h.id === id && !h.wip);

/** A seeded 0–1 random, so each run of a test is the same. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const classesOf = (id: string) => TREES_BY_HIKER.get(id)?.trees.map((t) => t.cls) ?? [];

describe('picking a team (section 4.3)', () => {
  it('the six starters fill every pre-made lineup, each on their spot’s class path', () => {
    for (const lineup of BALANCE.teamBuilder.premade) {
      for (let seed = 1; seed <= 40; seed++) {
        const { party, starts, missing } = pickTeam(lineup, starter, seeded(seed));
        expect(missing).toEqual([]);
        expect(members(party)).toHaveLength(4);
        party.forEach((id, spot) => {
          expect(STARTERS).toContain(id);
          const tree = TREES_BY_HIKER.get(id!)!.trees.find((t) => t.id === starts[id!]);
          expect(tree?.cls).toBe(lineup[spot]);
        });
      }
    }
  });

  it('solves it as a matching: Leader goes to Finn when only Wink is a Smith', () => {
    // The first six starters: Finn and Wink are their only Leaders.
    const six = (id: string) =>
      ['mom', 'wyatt', 'finn', 'ellie', 'gdog', 'grandpaWink'].includes(id);
    for (let seed = 1; seed <= 60; seed++) {
      const { party, missing } = pickTeam(['leader', 'smith', null, null], six, seeded(seed));
      expect(missing).toEqual([]);
      expect(party[0]).toBe('finn');
      expect(party[1]).toBe('grandpaWink');
    }
  });

  it('a blank spot takes any open hiker, with a start of theirs', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const { party, starts } = pickTeam([null, null, null, null], starter, seeded(seed));
      expect(members(party)).toHaveLength(4);
      for (const id of members(party)) {
        seen.add(id);
        expect(STARTERS).toContain(id);
        expect(TREES_BY_HIKER.get(id)!.trees.map((t) => t.id)).toContain(starts[id]);
      }
    }
    // All four blank is like RANDOM: every starter turns up.
    expect([...seen].sort()).toEqual([...STARTERS].sort());
  });

  it('a spot nobody can fill stays empty and says so', () => {
    // Dec 9 (58, section 8): Grandpa Wink is an Architect now, so Academic is the
    // one class no starter has.
    const pick = pickTeam(['academic', 'leader', null, 'smith'], starter, seeded(3));
    expect(pick.party[0]).toBeNull();
    expect(pick.missing).toEqual([{ spot: 0, cls: 'academic' }]);
    expect(classesOf(pick.party[1]!)).toContain('leader');
    expect(pick.party[3]).toBe('grandpaWink');
    expect(pick.party[2]).not.toBeNull();
    expect(noneFit('academic')).toBe('No open hiker is an Academic yet.');
    expect(noneFit('architect')).toBe('No open hiker is an Architect yet.');
    expect(noneFit('smith')).toBe('No open hiker is a Smith yet.');
    // Two Smiths and only one open: the second stays empty.
    const two = pickTeam(['smith', 'smith', null, null], starter, seeded(5));
    expect(two.missing).toEqual([{ spot: 1, cls: 'smith' }]);
  });

  it('only open hikers: a Locked Academic joins once a key opens them', () => {
    expect(pickTeam(['academic', null, null, null], starter, seeded(1)).missing).toHaveLength(1);
    const withMadeline = (id: string) => starter(id) || id === 'madeline';
    const pick = pickTeam(['academic', null, null, null], withMadeline, seeded(1));
    expect(pick.party[0]).toBe('madeline');
    expect(pick.starts.madeline).toBe(pathOf('madeline', 'academic'));
  });

  it('no cloning: never a hiker with their variant', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { party } = pickTeam(['scavenger', 'scavenger', null, null], everyone, seeded(seed));
      const bases = members(party).map(baseOf);
      expect(new Set(bases).size).toBe(bases.length);
    }
  });

  it('a hiker with two paths of a class starts on the first', () => {
    const twice = ROSTER.find((h) => {
      const c = classesOf(h.id);
      return !h.wip && new Set(c).size < c.length;
    })!;
    const cls = classesOf(twice.id).find((c, i, all) => all.indexOf(c) !== i)!;
    const first = TREES_BY_HIKER.get(twice.id)!.trees.find((t) => t.cls === cls)!.id;
    const pick = pickTeam([cls, null, null, null], (id) => id === twice.id, seeded(2));
    expect(pick.party[0]).toBe(twice.id);
    expect(pick.starts[twice.id]).toBe(first);
  });
});

describe('the window’s lineups (section 4.2)', () => {
  it('clicking a lineup rings it and the big spots copy it', () => {
    let s = openBuilder(EMPTY_BUILDS);
    expect(yoursOf(s)).toEqual([null, null, null, null]);
    s = ringRow(s, 'premade:2');
    expect(yoursOf(s)).toEqual(BALANCE.teamBuilder.premade[2]);
  });

  it('a class dragged onto a spot fills it; from a spot it moves; off a spot it empties', () => {
    let s = openBuilder(EMPTY_BUILDS);
    s = dropClass(s, 'chef', undefined, 'custom:0:1');
    expect(s.custom[0]).toEqual([null, 'chef', null, null]);
    s = dropClass(s, 'chef', 'custom:0:1', 'custom:2:3');
    expect(s.custom[0]).toEqual([null, null, null, null]);
    expect(s.custom[2]).toEqual([null, null, null, 'chef']);
    s = dropClass(s, 'chef', 'custom:2:3', null);
    expect(s.custom[2]).toEqual([null, null, null, null]);
    // The × does the same.
    s = editBuilder(s, [['premade:0:0', null]]);
    expect(s.premade[0]![0]).toBeNull();
  });

  it('changing the big spots changes this pick only: the ring comes off', () => {
    let s = ringRow(openBuilder(EMPTY_BUILDS), 'premade:0');
    s = dropClass(s, 'smith', undefined, 'yours:1');
    expect(s.ringed).toBeNull();
    expect(yoursOf(s)).toEqual(['leader', 'smith', 'crafter', 'packer']);
    expect(s.premade[0]).toEqual(BALANCE.teamBuilder.premade[0]);
  });

  it('a ringed lineup that changes changes the big spots with it', () => {
    let s = ringRow(openBuilder(EMPTY_BUILDS), 'custom:1');
    s = dropClass(s, 'scout', undefined, 'custom:1:0');
    expect(yoursOf(s)).toEqual(['scout', null, null, null]);
  });

  it('pre-made lineups go back when the window opens again; custom ones are kept', () => {
    let s = openBuilder(EMPTY_BUILDS);
    s = dropClass(s, 'hardy', undefined, 'premade:1:0');
    s = dropClass(s, 'hardy', undefined, 'custom:3:2');
    expect(s.premade[1]![0]).toBe('hardy');
    const again = openBuilder(s.custom);
    expect(again.premade).toEqual(premadeLineups());
    expect(again.premade[1]![0]).toBe('scout');
    expect(again.custom[3]).toEqual([null, null, 'hardy', null]);
    // The balance file's lineups were never touched.
    expect(BALANCE.teamBuilder.premade[1]![0]).toBe('scout');
  });

  it('setSpot leaves the lineup alone when nothing changes', () => {
    const line: Lineup = ['leader', null, null, null];
    expect(setSpot(line, 0, 'leader')).toBe(line);
    expect(setSpot(line, 7, 'chef')).toBe(line);
  });

  it('the window shows YOUR TEAM, the lineups and all 20 classes, in the game text', () => {
    const html = renderToStaticMarkup(
      createElement(TeamBuilderWindow, {
        builds: [['chef', null, null, null], ...EMPTY_BUILDS.slice(1)],
        onSaveBuilds: () => undefined,
        onPick: () => undefined,
        onClose: () => undefined,
      }),
    );
    for (const text of [
      'Team Builder',
      'YOUR TEAM',
      'ANY CLASS',
      'PICK MY TEAM',
      'PRE-MADE',
      'CUSTOM',
      'DRAG A CLASS ONTO A LINEUP',
      'Balanced',
      'Explorers',
      'Campers',
      'Thrill-seekers',
      'Custom 1',
      'Custom 4',
    ])
      expect(html).toContain(text);
    expect(html.match(/data-team-class=/g)).toHaveLength(CLASS_IDS.length);
    expect(html.match(/data-team-row=/g)).toHaveLength(8);
    expect(html.match(/ANY CLASS/g)).toHaveLength(4);
    expect(html).toContain('data-team-spot="custom:0:0"');
  });

  it('Hiker Select has TEAM BUILDER beside RANDOM and KEYS', () => {
    const html = renderToStaticMarkup(
      createElement(HikerSelect, { onStart: () => undefined, onBack: () => undefined }),
    );
    expect(html).toMatch(/RANDOM<\/button><button[^>]*data-team-builder[^>]*>TEAM BUILDER</);
  });

  it('class names read on their colors', () => {
    expect(aClass('academic')).toBe('an Academic');
    expect(inkOn('#F0AB35')).toBe(INK);
    expect(inkOn('#4A5FA8')).toBe('#ffffff');
  });
});

describe('the pass keeps the custom lineups (section 4.2)', () => {
  it('reads leniently: always 4 × 4, unknown classes blank', () => {
    expect(readTeamBuilds(undefined)).toEqual(EMPTY_BUILDS);
    expect(readTeamBuilds('junk')).toEqual(EMPTY_BUILDS);
    const odd = readTeamBuilds([['chef', 'wizard', 3], null, ['scout']]);
    expect(odd[0]).toEqual(['chef', null, null, null]);
    expect(odd[1]).toEqual([null, null, null, null]);
    expect(odd[2]).toEqual(['scout', null, null, null]);
    expect(odd).toHaveLength(4);
  });

  it('a pass from before the Team Builder has four empty lineups', () => {
    const old = normalizePass({ id: 'p_abcdefghij', name: 'Old', record: { hikes: 2 } });
    expect(old?.record.teamBuilds).toEqual(EMPTY_BUILDS);
  });

  it('saves through the pass store and comes back', () => {
    const storage = memoryStorage();
    const store = createPassStore({ storage, now: () => NOW, rand: () => 0.5 });
    const made = store.make({ name: 'Claude', color: 'blue', favorite: 'finn' });
    if (!made.ok) throw new Error('pass');
    const pass = made.pass;
    const builds: ClassId[][] = [['chef', 'smith', 'scout', 'leader']];
    store.setTeamBuilds(pass.id, builds);
    const again = createPassStore({ storage, now: () => NOW, rand: () => 0.5 });
    const kept = again.getSnapshot().list.passes.find((p) => p.id === pass.id)!;
    expect(kept.record.teamBuilds[0]).toEqual(['chef', 'smith', 'scout', 'leader']);
    expect(kept.record.teamBuilds[1]).toEqual([null, null, null, null]);
    expect(setTeamBuilds(kept, EMPTY_BUILDS).record.teamBuilds).toEqual(EMPTY_BUILDS);
  });
});
