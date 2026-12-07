/**
 * Dec 6 (52-gallery-dodge-biome-games-and-muffin.md, sections 8, 9 and 12),
 * on screen: Muffin's steps in Skill Trails and on his card, and Nose for
 * Trouble's words naming Nosework Ellie on hers and in her badges.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { hiker, place, toNight, trailGame, givePoints } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import { cardFor, stepReadout } from '../hikers/cardData';
import { traitBadges } from '../traits/badges';
import { levelCards, previewView, trailsView } from './trailsView';

describe('Muffin in Skill Trails', () => {
  it('the Paths window before a hike: Scavenger and Hardy, 4 steps each, Tier I open', () => {
    const view = previewView('muffin');
    expect(view.map((t) => t.tree.name)).toEqual(['Scavenger Path', 'Hardy Path']);
    expect(view.map((t) => t.steps.map((s) => s.step.name))).toEqual([
      [
        'Early Cat Gets the Bird',
        'Early Cat Gets the Bird II',
        'Early Cat Gets the Bird III',
        'Early Cat Gets the Bird IV',
      ],
      ['Food Finished', 'Catsumer', 'Restless', 'Restless II'],
    ]);
    for (const t of view) {
      expect(t.steps.map((s) => s.state)).toEqual(['open', 'notYet', 'notYet', 'notYet']);
    }
    // Each level written out, as the sidebar lists them.
    const restless = view[1]!.steps[2]!;
    expect(levelCards(restless, true).map((c) => c.words.text)).toEqual([
      'Night events can’t happen to Muffin while his Energy is full.',
      'Night events can’t happen to Muffin while his Energy is at 9 or more.',
      'Night events can’t happen to Muffin while his Energy is at 8 or more.',
      'Night events can’t happen to Muffin while his Energy is at 7 or more.',
    ]);
    // His steps have no art yet: the class glyph.
    expect(view.flatMap((t) => t.steps.map((s) => s.look.glyph))).toEqual([
      ...Array(4).fill('scavenger'),
      ...Array(4).fill('hardy'),
    ]);
    // Catsumer is a switch.
    expect(view[1]!.steps[1]!.look.shape).toBe('square');
  });

  it('on a hike: learned, open and not yet; Catsumer’s badge is a switch, on', () => {
    let s = givePoints(trailGame([['muffin', 'muffin-hardy']]), 6, 20);
    s = toNight(s);
    givePoints(s, 6, 20);
    const view = trailsView(s, hiker(s, 'muffin'));
    expect(view[1]!.steps.map((x) => x.state)).toEqual(['learned', 'open', 'notYet', 'notYet']);
    learnStep(s, hiker(s, 'muffin'), 'muffin-hardy-t2');
    const badge = traitBadges(s, hiker(s, 'muffin')).find((b) => b.traitId === 'muffin-hardy-t2');
    expect(badge?.toggle?.on).toBe(true);
    expect(badge?.text).toBe(
      'On: Appetite Muffin would gain is Energy instead. Off: Muffin gains Appetite as usual.',
    );
  });

  it('his card: 2 paths, their badges and his trees', () => {
    const c = cardFor('muffin')!;
    expect(c.locked).toBe(false);
    expect(c.roles.map((r) => r.name)).toEqual(['SCAVENGER', 'HARDY']);
    expect(c.badges.map((b) => b.name)).toEqual(['Early Cat Gets the Bird', 'Food Finished']);
    expect(c.badges[0]?.text).toBe('+1 Luck in the Morning.');
    expect(c.trees?.map((t) => t.steps.length)).toEqual([4, 4]);
    expect(c.morale?.id).toBe('energetic');
    expect(c.bag).toBe('');
    expect(stepReadout('muffin', 'muffin-scavenger-t4')?.levels[0]?.words.text).toContain(
      'Muffin gets another turn in the Morning.',
    );
  });
});

describe('Nose for Trouble’s words on Nosework Ellie (52, section 9)', () => {
  it('her card and its badge name her; Duke’s name him', () => {
    const ellie = cardFor('noseworkEllie')!;
    const nose = ellie.badges.find((b) => b.traitId === 'duke-scout-t1')!;
    expect(nose.text).toContain('each tile next to Ellie');
    expect(nose.text).not.toContain('Duke');
    expect(stepReadout('noseworkEllie', 'duke-scout-t2')?.levels[0]?.words.text).toContain(
      'tiles from Ellie',
    );
    const duke = cardFor('duke')!.badges.find((b) => b.traitId === 'duke-scout-t1')!;
    expect(duke.text).toContain('each tile next to Duke');
  });

  it('her Paths window and her badge on a hike, at a raised level too', () => {
    const view = previewView('noseworkEllie');
    const path = view.find((t) => t.tree.id === 'duke-scout')!;
    expect(path.steps[0]!.step.text).toContain('next to Ellie');
    const s = trailGame([['noseworkEllie', 'duke-scout']]);
    place(s, 'noseworkEllie', 'L');
    const badge = () =>
      traitBadges(s, hiker(s, 'noseworkEllie')).find((b) => b.traitId === 'duke-scout-t1')!;
    expect(badge().text).toContain('each tile next to Ellie');
    learnStep(s, hiker(s, 'noseworkEllie'), 'duke-scout-t1');
    expect(badge().text).toContain('each tile next to Ellie');
    const level2 = Math.round(BALANCE.trails.noseForTrouble.chance[1]! * 100);
    expect(badge().text).toContain(`a ${level2}% chance`);
  });
});
