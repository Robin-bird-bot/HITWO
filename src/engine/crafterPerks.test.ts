import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { levelCount, STEPS } from '../content/trails/trees';
import { deserialize, serialize } from './save';
import { trailGame } from './test/fixtures';

const CRAFTER_STEPS = ['ellie-chef-t1', 'gdog-chef-t1', 'gdog-tailor-t1', 'wink-architect-t1'];

describe('the crafter perks, back to Wyatt’s trees (36-phase-12b.md, section 17)', () => {
  it('have no chance to craft for no Energy, and no levels', () => {
    expect('freeCraft' in BALANCE.trails).toBe(false);
    for (const id of CRAFTER_STEPS) {
      const step = STEPS.get(id)?.step;
      expect(step, id).toBeTruthy();
      expect(levelCount(step!)).toBe(1);
    }
    // Family Cookbook, Clothing Catalogue and Floor Plans give their recipes when learned.
    for (const id of ['gdog-chef-t1', 'gdog-tailor-t1', 'wink-architect-t1']) {
      expect(STEPS.get(id)?.step.kind).toBe('grant');
    }
  });

  it('give back the points a save spent on their levels 2 to 4', () => {
    const s = trailGame(['ellie', 'gdog']);
    const old = JSON.parse(serialize(s));
    old.saveVersion = 26;
    old.party = { xp: 100, level: 3, points: 1 };
    const ellie = old.hikers.find((h: { id: string }) => h.id === 'ellie');
    const gdog = old.hikers.find((h: { id: string }) => h.id === 'gdog');
    ellie.trails = { ...ellie.trails, levels: { 'ellie-chef-t1': 3, 'ellie-chef-t3': 2 } };
    gdog.trails = { ...gdog.trails, levels: { 'gdog-tailor-t1': 4 } };
    const back = deserialize(JSON.stringify(old));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    // Levels 2–3 of one and 2–4 of the other: 2 + 3 points back.
    expect(back.state.party?.points).toBe(1 + 5 * BALANCE.trails.cost.level);
    const levels = (id: string) => back.state.hikers.find((h) => h.id === id)?.trails?.levels;
    expect(levels('ellie')).toEqual({ 'ellie-chef-t3': 2 });
    expect(levels('gdog')).toEqual({});
  });
});
