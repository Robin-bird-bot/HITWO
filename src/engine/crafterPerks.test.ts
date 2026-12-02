import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { levelCount, STEPS } from '../content/trails/trees';
import { deserialize, serialize } from './save';
import { trailGame } from './test/fixtures';

describe('the crafter perks, back to Wyatt’s trees (36-phase-12b.md, section 17)', () => {
  it('Phase 12c brings the free-Energy chance back on purpose, for Gdog only (Efficient Crafter)', () => {
    expect(STEPS.get('gdog-crafter-t1')?.step.name).toBe('Efficient Crafter');
    expect(levelCount(STEPS.get('gdog-crafter-t1')!.step)).toBe(4);
    // Phase 12e: her third Path is Tailor again, with new steps.
    expect(STEPS.get('gdog-tailor-t1')?.step.name).toBe('Artisan Seamstress');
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
    // Levels 2–3 of one and 2–4 of the other: 2 + 3 points back. (Phase 12c then resets
    // every Skill Trail, so no levels are left.)
    expect(back.state.party?.points).toBe(1 + 5 * BALANCE.trails.cost.level);
    const levels = (id: string) => back.state.hikers.find((h) => h.id === id)?.trails?.levels;
    expect(levels('ellie')).toBeUndefined();
    expect(levels('gdog')).toBeUndefined();
  });
});
