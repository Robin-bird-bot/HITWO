/**
 * Entertainer is for Morale (58-hikers-unlocks-and-crafters.md, section 10):
 * every Entertainer Path has a step that changes Morale, and Pearl's Pharaoh
 * (Luck) is a Support Path.
 *
 * How "changes Morale" is checked: a step's words, at every level, are what
 * the player is told it does (each hiker's own tests tie them to the effect).
 * A step changes Morale when its words, at some level, give or take Morale
 * ("gains 1 Morale", "gets +1 more Morale", "a 50% chance of 1 Morale") or
 * stop a loss ("Morale loss", "never lose Morale"). Morale only as a condition
 * ("while Hershal has 10 Morale", "8 or more Morale") or as a price ("for 4
 * Morale") doesn't count, so a Luck path with a Morale condition still fails.
 */
import { describe, expect, it } from 'vitest';
import { ROSTER_BY_ID } from '../roster';
import { atLevel, HIKER_TREES, levelCount, type Tree } from './trees';

/** Words that give, take or keep Morale (not a Morale condition or a Morale price). */
const MORALE_CHANGE =
  /\b(?:gains?|gets?|gives?|lose|loses|chance of)\s+(?:[+−-]?\d+\s+)?(?:more\s+)?Morale\b|[+−]\d+\s+(?:more\s+)?Morale\b|\bMorale\s+(?:loss|[+−]\d)/;

/** Every level of every step's words, read with no hiker known. */
const wordsOf = (tree: Tree): string[] =>
  tree.steps.flatMap((step) =>
    Array.from({ length: levelCount(step) }, (_, i) => {
      const w = atLevel(step, i + 1);
      return [w.text, w.on, w.off].filter(Boolean).join(' ');
    }),
  );

const changesMorale = (tree: Tree) => wordsOf(tree).some((w) => MORALE_CHANGE.test(w));

const ALL = HIKER_TREES.flatMap((h) => h.trees.map((tree) => ({ hikerId: h.hikerId, tree })));

describe('Entertainer is for Morale (58, section 10)', () => {
  it('every Entertainer Path has a step that changes Morale', () => {
    const entertainers = ALL.filter(({ tree }) => tree.cls === 'entertainer');
    expect(entertainers.length).toBeGreaterThan(0);
    for (const { hikerId, tree } of entertainers) {
      expect(changesMorale(tree), `${hikerId}: ${tree.id}`).toBe(true);
    }
  });

  it('the check tells Morale from Luck and from a Morale condition', () => {
    expect(MORALE_CHANGE.test('For 2 Energy, every hiker on Ellie’s tile gains 1 Morale.')).toBe(
      true,
    );
    expect(MORALE_CHANGE.test('Dogs on Hershal’s tile never lose Morale.')).toBe(true);
    expect(MORALE_CHANGE.test('everyone sitting there gets +1 more Morale.')).toBe(true);
    expect(MORALE_CHANGE.test('each Morale loss of a Dog on his tile')).toBe(true);
    expect(MORALE_CHANGE.test('+1 Luck while Hershal has 10 Morale.')).toBe(false);
    expect(MORALE_CHANGE.test('While Hershal has 8 or more Morale, +1 Luck.')).toBe(false);
    expect(MORALE_CHANGE.test('Once a day, for 4 Morale, another hiker gets another action.')).toBe(
      false,
    );
  });

  it('Pharaoh (Luck) is Pearl’s Support Path, and her classes say so', () => {
    const pearl = HIKER_TREES.find((h) => h.hikerId === 'pearl')!;
    const pharaoh = pearl.trees.find((t) => t.steps[0]?.name === 'Pharaoh')!;
    expect(pharaoh.cls).toBe('support');
    expect(pharaoh.name).toBe('Support Path');
    // Its step ids stay, so a hike in progress keeps what Pearl learned (58, section 23).
    expect(pharaoh.id).toBe('pearl-entertainer');
    expect(changesMorale(pharaoh)).toBe(false);
    expect(ROSTER_BY_ID.get('pearl')?.classes).toEqual(['trekker', 'scavenger', 'support']);
    expect(pearl.trees.map((t) => t.cls)).toEqual(['trekker', 'scavenger', 'support']);
  });

  it('Showqueen Gdog has Skill Trails now, her Entertainer path for Morale (77, section 1)', () => {
    const showqueen = ROSTER_BY_ID.get('showqueenGdog');
    expect(showqueen?.classes).toEqual(['academic', 'chef', 'entertainer']);
    expect(showqueen?.slots).toEqual([]);
    const trees = HIKER_TREES.find((h) => h.hikerId === 'showqueenGdog');
    const entertainer = trees?.trees.find((t) => t.cls === 'entertainer');
    expect(entertainer?.steps.map((s) => s.name)).toEqual([
      'Table Dancer',
      'Table Dancer II',
      'Lady Yummy Luck',
      'Lady Yummy Luck II',
    ]);
  });
});
