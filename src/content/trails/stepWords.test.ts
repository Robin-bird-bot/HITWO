/**
 * Step words that follow what the hiker has learned (58-hikers-unlocks-and-
 * crafters.md, section 11): a step's text, on, off and highlights may be built
 * from the hiker's learned levels, and every screen reads them through
 * `atLevel` (Level 1 for every step when no hiker is known).
 */
import { describe, expect, it } from 'vitest';
import { stepText } from './traits';
import {
  atLevel,
  fromLevel,
  LEVEL_ONE,
  levelsOf,
  lv,
  lvt,
  worded,
  type LevelOf,
  type TrailStep,
} from './trees';

/** A step below and an upgrade whose words read the step below's learned level. */
const xp = (l: number) => `${[1, 2, 3][l - 1]} XP`;
const below: TrailStep = {
  id: 'test-t1',
  tier: 1,
  name: 'Lesson',
  step: 'new',
  kind: 'passive',
  text: `Gain ${xp(1)}.`,
  levels: [lv(`Gain ${xp(2)}.`, xp(2)), lv(`Gain ${xp(3)}.`, xp(3))],
};
const upgrade: TrailStep = {
  id: 'test-t2',
  tier: 2,
  name: 'Lesson II',
  step: 'upgrade',
  kind: 'passive',
  upgrades: 'test-t1',
  text: fromLevel('test-t1', (l) => `Gain ${xp(l)}, and 1 Energy.`),
  changed: ['and 1 Energy'],
  levels: [
    lv(
      fromLevel('test-t1', (l) => `Gain ${xp(l)}, and 2 Energy.`),
      () => '2 Energy',
    ),
  ],
};
const at =
  (levels: Record<string, number>): LevelOf =>
  (id) =>
    levels[id] ?? 1;

describe('words that follow the learned levels (58, section 11)', () => {
  it('a string step reads as it always has', () => {
    expect(atLevel(below, 1)).toEqual({ text: 'Gain 1 XP.' });
    expect(atLevel(below, 3)).toEqual({ text: 'Gain 3 XP.', changed: ['3 XP'] });
    expect(atLevel(below, 3, at({ 'test-t1': 1 }))).toEqual(atLevel(below, 3));
  });

  it('an upgrade’s words read the step below at the hiker’s level, Level 1 with no hiker', () => {
    expect(atLevel(upgrade, 1).text).toBe('Gain 1 XP, and 1 Energy.');
    expect(atLevel(upgrade, 1, LEVEL_ONE).text).toBe('Gain 1 XP, and 1 Energy.');
    expect(atLevel(upgrade, 1, at({ 'test-t1': 3 })).text).toBe('Gain 3 XP, and 1 Energy.');
    expect(atLevel(upgrade, 2, at({ 'test-t1': 2 }))).toEqual({
      text: 'Gain 2 XP, and 2 Energy.',
      changed: ['2 Energy'],
    });
  });

  it('a hiker’s levels: a step not learned counts as Level 1', () => {
    const h = { trails: { learned: ['test-t1'], levels: { 'test-t1': 3 } } };
    expect(levelsOf(h)('test-t1')).toBe(3);
    expect(levelsOf(h)('test-t2')).toBe(1);
    expect(levelsOf({ trails: { learned: ['test-t1'] } })('test-t1')).toBe(1);
    expect(levelsOf()('test-t1')).toBe(1);
    expect(atLevel(upgrade, 1, levelsOf(h)).text).toBe('Gain 3 XP, and 1 Energy.');
  });

  it('a toggle’s on and off can be built from levels too', () => {
    const toggle: TrailStep = {
      id: 'test-t3',
      tier: 3,
      name: 'Switch',
      step: 'new',
      kind: 'toggle',
      on: fromLevel('test-t1', (l) => `Gain ${xp(l)}.`),
      off: 'Nothing.',
      levels: [lvt((lvOf) => `Gain ${xp(lvOf('test-t1'))} twice.`, 'Lose 1 Energy.', 'twice')],
    };
    expect(stepText(atLevel(toggle, 1, at({ 'test-t1': 2 })))).toBe('On: Gain 2 XP. Off: Nothing.');
    expect(atLevel(toggle, 2, at({ 'test-t1': 3 }))).toEqual({
      on: 'Gain 3 XP twice.',
      off: 'Lose 1 Energy.',
      changed: ['twice'],
    });
  });

  it('a screen’s step: the words resolved, a level without highlights keeps the step’s', () => {
    const step = worded(upgrade, 1, at({ 'test-t1': 2 }));
    expect(step.text).toBe('Gain 2 XP, and 1 Energy.');
    expect(step.changed).toEqual(['and 1 Energy']);
    expect(step.name).toBe('Lesson II');
    const plain: TrailStep = { ...upgrade, levels: [lv(upgrade.levels![0]!.text!)] };
    expect(worded(plain, 2).changed).toEqual(['and 1 Energy']);
  });
});
