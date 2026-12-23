/**
 * Skill Trails and party points (Phase 10.7, 09-hikers.md "The system").
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { atLevel, HIKER_TREES, STEPS } from '../content/trails/trees';
import { TRAITS } from '../content/traits';
import { validateAction } from './applyAction';
import { deserialize, serialize } from './save';
import { givePoints, hiker, run, toNight, trailGame } from './test/fixtures';
import { heldTraits, learnReason, stepCost, toggleOn } from './trails';
import type { Action } from './types';

const B = BALANCE.trails;
const learn = (hikerId: string, stepId: string): Action => ({ type: 'learnStep', hikerId, stepId });

describe('the trees', () => {
  it('Phase 12g’s 17 hikers have 3 trees of 3 steps; every step is a trait', () => {
    const old = HIKER_TREES.slice(0, 17);
    expect(old.flatMap((h) => h.trees.flatMap((t) => t.steps))).toHaveLength(153);
    // Every step once, a shared path's included (Nose for Trouble).
    const ids = new Set(
      HIKER_TREES.flatMap((h) => h.trees.flatMap((t) => t.steps.map((x) => x.id))),
    );
    expect(STEPS.size).toBe(ids.size);
    for (const { step } of STEPS.values()) {
      expect(TRAITS[step.id]?.name, step.id).toBe(step.name);
      // An upgrade replaces a step in its own tree, below it.
      if (step.upgrades) {
        const up = STEPS.get(step.upgrades);
        expect(up?.tree, step.id).toBe(STEPS.get(step.id)?.tree);
        expect(up!.step.tier, step.id).toBeLessThan(step.tier);
      }
      // Every changed part is in the text, so it can be shown in yellow (Level 1's words, 58 §11).
      const words = atLevel(step, 1);
      const text = `${words.text ?? ''} ${words.on ?? ''} ${words.off ?? ''}`;
      for (const part of words.changed ?? []) expect(text, step.id).toContain(part);
      // No [brackets] or code words in player text.
      expect(text, step.id).not.toMatch(/[[\]]/);
    }
  });

  it('tree names: the class plus Path, every one (39-phase-12c.md, #19)', () => {
    const finn = HIKER_TREES.find((h) => h.hikerId === 'finn')!;
    expect(finn.trees.map((t) => t.name)).toEqual([
      'Leader Path',
      'Follower Path',
      'Scavenger Path',
    ]);
    const ellie = HIKER_TREES.find((h) => h.hikerId === 'ellie')!;
    expect(ellie.trees.map((t) => t.name)).toEqual([
      'Chef Path',
      'Scavenger Path',
      'Entertainer Path',
    ]);
  });
});

describe('starting a run', () => {
  it('each hiker starts with the Tier 1 trait picked, free, and their morale type', () => {
    const s = trailGame([['finn', 'finn-scavenger'], 'ellie']);
    expect(hiker(s, 'finn').trails).toEqual({ learned: ['finn-scavenger-t1'] });
    expect(hiker(s, 'finn').slots).toEqual([{ type: 'trail', traitId: 'finn-scavenger-t1' }]);
    expect(hiker(s, 'finn').moraleType).toBe('extrovert');
    // No pick: the first tree.
    expect(hiker(s, 'ellie').trails?.learned).toEqual(['ellie-chef-t1']);
    expect(hiker(s, 'ellie').moraleType).toBe('foody');
    expect(s.party).toEqual({ xp: 0, level: 0, points: 0 });
  });
});

describe('costs and unlocks', () => {
  it('Tier 2 costs 2, Tier 3 costs 3, opening another tree costs 2; a step can set its own', () => {
    expect([B.cost.tier2, B.cost.tier3, B.cost.openTree]).toEqual([2, 3, 2]);
    const step = (id: string) => STEPS.get(id)!.step;
    expect(stepCost(step('finn-leader-t2'))).toBe(B.cost.tier2);
    expect(stepCost(step('finn-leader-t3'))).toBe(B.cost.tier3);
    expect(stepCost(step('finn-follower-t1'))).toBe(B.cost.openTree);
    expect(stepCost({ ...step('finn-leader-t2'), cost: 5 })).toBe(5);
  });

  it('a step needs the one below it, the party level, the points, and night or a station', () => {
    let s = trailGame(['finn']);
    const finn = () => hiker(s, 'finn');
    expect(learnReason(s, finn(), 'finn-leader-t3')).toBe('Learn Leash Puller II first.');
    expect(learnReason(s, finn(), 'finn-leader-t2')).toBe(`Needs party level ${B.unlockLevel[2]}.`);
    givePoints(s, B.unlockLevel[2], 1);
    expect(learnReason(s, finn(), 'finn-leader-t2')).toBe('Needs 2 points.');
    givePoints(s, B.unlockLevel[2], 4);
    // By day the window plans, but Learn waits.
    expect(learnReason(s, finn(), 'finn-leader-t2')).toBe('Learn at night or at a ranger station.');
    expect(learnReason(s, finn(), 'finn-leader-t2', { anyTime: true })).toBeUndefined();
    s = toNight(s);
    expect(validateAction(s, learn('finn', 'finn-leader-t2'))).toBeNull();
    s = run(s, learn('finn', 'finn-leader-t2'));
    expect(s.party?.points).toBe(4 - B.cost.tier2);
    // Leash Puller II has levels now: pressed again, it raises one.
    expect(learnReason(s, finn(), 'finn-leader-t2')).toBeUndefined();
    // Tier 3 needs party level 4.
    expect(learnReason(s, finn(), 'finn-leader-t3')).toBe(`Needs party level ${B.unlockLevel[3]}.`);
    // Another tree's Tier 1: any level, 2 points.
    expect(validateAction(s, learn('finn', 'finn-follower-t1'))).toBeNull();
  });

  it('a hiker can only learn their own steps', () => {
    const s = givePoints(toNight(trailGame(['finn', 'ellie'])), 9, 9);
    expect(validateAction(s, learn('finn', 'ellie-chef-t2'))).toBe('Finn can’t learn that.');
  });
});

describe('upgrades and toggles', () => {
  it('an upgrade replaces the trait it upgrades: one badge', () => {
    let s = givePoints(toNight(trailGame(['ellie'])), 4, 9);
    s = run(
      s,
      learn('ellie', 'ellie-entertainer-t1'),
      learn('ellie', 'ellie-entertainer-t2'),
      learn('ellie', 'ellie-entertainer-t3'),
    );
    // Singer II took Singer's place; Loud stays.
    expect(heldTraits(hiker(s, 'ellie'))).toEqual([
      'ellie-chef-t1',
      'ellie-entertainer-t3',
      'ellie-entertainer-t2',
    ]);
    expect(hiker(s, 'ellie').slots.map((x) => x.traitId)).toEqual(heldTraits(hiker(s, 'ellie')));
  });

  it('a toggle starts on, switches for free on the hiker’s turn, and stays switched when upgraded', () => {
    let s = trailGame(['finn']);
    expect(toggleOn(hiker(s, 'finn'), 'finn-leader-t1')).toBe(true);
    s = run(s, { type: 'toggleTrait', hikerId: 'finn', traitId: 'finn-leader-t1' });
    expect(toggleOn(hiker(s, 'finn'), 'finn-leader-t1')).toBe(false);
    expect(hiker(s, 'finn').acted).toBe(false);
    s = givePoints(toNight(s), 2, B.cost.tier2);
    s = run(s, learn('finn', 'finn-leader-t2'));
    expect(toggleOn(hiker(s, 'finn'), 'finn-leader-t2')).toBe(false);
    s = run(s, { type: 'toggleTrait', hikerId: 'finn', traitId: 'finn-leader-t2' });
    expect(toggleOn(hiker(s, 'finn'), 'finn-leader-t2')).toBe(true);
    // Only a toggle the hiker holds.
    expect(
      validateAction(s, { type: 'toggleTrait', hikerId: 'finn', traitId: 'finn-follower-t1' }),
    ).toBe('Finn doesn’t have that switch.');
  });
});

describe('saves', () => {
  it('trails, toggles and the party bar survive a reload', () => {
    let s = trailGame(['finn', 'mom']);
    s = run(s, { type: 'toggleTrait', hikerId: 'finn', traitId: 'finn-leader-t1' });
    givePoints(s, 3, 2);
    const loaded = deserialize(serialize(s));
    expect(loaded.ok && loaded.state).toEqual(s);
  });

  it('a v20 save: the 6 keep their first tree’s Tier 1, and the party level comes from all XP', () => {
    const s = trailGame(['finn', 'mom']);
    const old = JSON.parse(serialize(s));
    old.saveVersion = 20;
    delete old.party;
    for (const h of old.hikers) {
      delete h.trails;
      delete h.moraleType;
      h.slots = [{ type: 'T', traitId: 'leader' }];
      h.classes = ['leader'];
      h.pendingLevels = 1;
    }
    old.hikers[0].xp = 30;
    old.hikers[1].xp = 25;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const [finn, mom] = loaded.state.hikers;
    expect(finn).toMatchObject({
      trails: { learned: ['finn-leader-t1'] },
      slots: [{ type: 'trail', traitId: 'finn-leader-t1' }],
      moraleType: 'extrovert',
      classes: ['leader', 'follower', 'scavenger'],
    });
    expect(finn?.pendingLevels).toBeUndefined();
    expect(mom?.trails?.learned).toEqual(['mom-support-t1']);
    expect(loaded.state.party).toEqual({
      xp: 55,
      level: 2,
      // Then a level gave 1 point; it owes no rolls.
      points: 2,
      // Phase 12: the camp recap starts where the bar is.
      recap: { xp: 55, level: 2, eventId: loaded.state.nextEventId },
    });
  });

  it('a v20 save with a holiday hiker: her first trail, in place of her old traits (85, section 8)', () => {
    const s = trailGame(['finn']);
    const old = JSON.parse(serialize(s));
    old.saveVersion = 20;
    // Lelf had no Skill Trails until Dec 22.
    old.hikers.push({
      ...old.hikers[0],
      id: 'lelf',
      name: 'Lelf',
      characterId: 'lelf',
      slots: [{ type: 'T', traitId: 'alphaDog' }],
    });
    for (const h of old.hikers) delete h.trails;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const lelf = loaded.state.hikers[1];
    expect(lelf?.trails?.learned).toHaveLength(1);
    expect(lelf?.slots).toEqual([{ type: 'trail', traitId: lelf?.trails?.learned[0] }]);
  });
});
