/**
 * Energized as stacks (48-hikers-games-and-gallery.md, section 3): each
 * stack pays 1 Energy of a cost before the hiker's own Energy; it no longer
 * gives +1 Energy; getting it again adds stacks; it ends when they're used.
 */
import { describe, expect, it } from 'vitest';
import { payCost } from './actions/common';
import { tendCost } from './actions/tend';
import { addCondition, payEnergy, spendableEnergy, stackEnergy } from './conditions';
import { effectContext } from './effects';
import { SAVE_VERSION, deserialize, serialize } from './save';
import { changeStat } from './stats';
import { fixtureGame, hiker, place, run } from './test/fixtures';
import type { GameState } from './types';

const ash = (s: GameState) => hiker(s, 'ash');
const energized = (s: GameState) => ash(s).conditions.find((c) => c.id === 'energized');

describe('Energized stacks', () => {
  it('gives no Energy of its own, and stacks add up', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { energy: 6 });
    addCondition(s, ash(s), 'energized', 1, 'days', 'test', { stacks: 2 });
    expect(ash(s).stats.energy).toBe(6);
    expect(stackEnergy(ash(s))).toBe(2);
    addCondition(s, ash(s), 'energized', 1, 'phases', 'test');
    expect(stackEnergy(ash(s))).toBe(3);
    // It keeps the longer time.
    expect(energized(s)).toMatchObject({ remaining: 1, unit: 'days' });
    expect(spendableEnergy(ash(s))).toBe(9);
  });

  it('pays a cost first, one Energy a stack, then Energy; used up, it ends', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { energy: 6 });
    addCondition(s, ash(s), 'energized', 1, 'days', 'test', { stacks: 2 });
    payCost(s, ash(s), { appetite: 0, energy: 1, morale: 0 }, 'Scavenge');
    expect(ash(s).stats.energy).toBe(6);
    expect(stackEnergy(ash(s))).toBe(1);
    // A 3-Energy cost: the last stack, then 2 Energy.
    payCost(s, ash(s), { appetite: 0, energy: 3, morale: 0 }, 'Craft');
    expect(ash(s).stats.energy).toBe(4);
    expect(energized(s)).toBeUndefined();
    expect(s.log.some((e) => e.kind === 'trait' && e.trait === 'Energized')).toBe(true);
  });

  it('pays for a real action (Tend)', () => {
    const s = fixtureGame({ seed: 9 });
    place(s, 'ash', 'L', { energy: 6 });
    const cost = tendCost(s, ash(s));
    addCondition(s, ash(s), 'energized', 1, 'days', 'test', { stacks: cost });
    const after = run(s, { type: 'tend', hikerId: 'ash' });
    expect(hiker(after, 'ash').stats.energy).toBe(6);
    expect(hiker(after, 'ash').conditions.some((c) => c.id === 'energized')).toBe(false);
  });

  it('pays trail abilities too (the effect context)', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { energy: 4 });
    addCondition(s, ash(s), 'energized', 1, 'days', 'test', { stacks: 2 });
    const ctx = effectContext(s, ash(s));
    expect(ctx.spendable(ash(s))).toBe(6);
    ctx.payEnergy(ash(s), 3, 'Singer');
    expect(ash(s).stats.energy).toBe(3);
    expect(energized(s)).toBeUndefined();
  });

  it('a loss (a punishment, a drain) leaves the stacks alone', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { energy: 6 });
    addCondition(s, ash(s), 'energized', 1, 'days', 'test', { stacks: 2 });
    changeStat(s, ash(s), 'energy', -2, 'Bee Attack');
    expect(ash(s).stats.energy).toBe(4);
    expect(stackEnergy(ash(s))).toBe(2);
  });

  it('nothing to pay, nothing used', () => {
    const s = fixtureGame();
    addCondition(s, ash(s), 'energized', 1, 'days', 'test');
    payEnergy(s, ash(s), 0, 'Move');
    expect(stackEnergy(ash(s))).toBe(1);
  });
});

describe('the Energized migration (save v39 → v40)', () => {
  it('takes back the old +1 (never below 0) and leaves a stack', () => {
    const s = fixtureGame();
    place(s, 'ash', 'T', { energy: 7 });
    place(s, 'birch', 'T', { energy: 0 });
    ash(s).conditions.push({ id: 'energized', remaining: 1, unit: 'days', applied: { energy: 1 } });
    hiker(s, 'birch').conditions.push({
      id: 'energized',
      remaining: 2,
      unit: 'phases',
      applied: { energy: 1 },
    });
    const loaded = deserialize(JSON.stringify({ ...JSON.parse(serialize(s)), saveVersion: 39 }));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
    const a = hiker(loaded.state, 'ash');
    expect(a.stats.energy).toBe(6);
    expect(a.conditions.find((c) => c.id === 'energized')).toEqual({
      id: 'energized',
      remaining: 1,
      unit: 'days',
      stacks: 1,
    });
    expect(hiker(loaded.state, 'birch').stats.energy).toBe(0);
  });
});
