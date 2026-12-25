/**
 * The Dec 4 fixes (47-opportunities-and-new-challenges.md, sections 1 and 2;
 * section 12's tests): the end screen's real changes, the shortfall penalty
 * on a played card, Fly Swatter's bites, and the Fall.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CONDITIONS } from '../../content/conditions';
import { changesBetween, hikerChanges, type Change } from '../changes';
import { addCondition } from '../conditions';
import { makeItem } from '../items/make';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { Action, GameState } from '../types';
import type { MinigameOutcome } from './minigame';

/** Ash and Birch on L (they came from T), with a minigame challenge open there. */
function opened(cardId: string, tier?: number, x?: number, seed = 3): GameState {
  const s = fixtureGame({ seed, challenges: true });
  place(s, 'ash', 'L');
  place(s, 'birch', 'L');
  hiker(s, 'ash').cameFrom = 'T';
  hiker(s, 'birch').cameFrom = 'T';
  hiker(s, 'ash').inventory.resources = { fish: 2, wood: 1 };
  hiker(s, 'birch').inventory.resources = { salt: 1 };
  const out = run(s, {
    type: 'debug',
    op: { kind: 'openChallenge', cardId, tileId: 'L', ...(tier ? { tier } : {}) },
  });
  if (x !== undefined) out.challenge!.rolls.x.x = x;
  return out;
}

const finish = (outcome: MinigameOutcome): Action => ({
  type: 'resolveMinigameChallenge',
  outcome,
  spent: [],
});

/** Resolves and returns the after-state with each hiker's changes. */
function resolved(s: GameState, outcome: MinigameOutcome) {
  const after = run(s, finish(outcome));
  return { after, changes: changesBetween(s, after, ['ash', 'birch']) };
}

const keys = (cs: readonly Change[]) => cs.map((c) => c.key);
const FALLS = BALANCE.challenges.fall.conditions as readonly string[];

describe('47 section 1.1: the end screen shows what really happened', () => {
  it('a failed hiker whose punishment is “lose 3 Energy” shows −3 ENERGY, not the game’s −1', () => {
    const s = opened('bee-attack', 1, 3);
    const { changes } = resolved(s, {
      passed: ['ash'],
      pays: { birch: { energy: 1 } },
    });
    expect(changes.birch).toEqual([
      { kind: 'stat', key: 's:energy', text: 'ENERGY', count: -3, gain: false },
    ]);
    // The hiker who passed shows their XP, and nothing lost.
    expect(changes.ash).toEqual([
      expect.objectContaining({ kind: 'xp', count: BALANCE.challenges.passXpPerTier }),
    ]);
  });

  it('going back, Bleeding and a Fall: every change shows, and nothing else', () => {
    const s = opened('falling-rocks', 2);
    const { after, changes } = resolved(s, { passed: ['ash'] });
    const birch = changes.birch!;
    expect(birch[0]).toMatchObject({ kind: 'move', text: 'BACK ONE TILE' });
    const bleeding = birch.find((c) => c.key === 'c:bleeding');
    const y = hiker(after, 'birch').conditions.find((c) => c.id === 'bleeding')!.remaining;
    expect(bleeding?.text).toBe(`BLEEDING ${y} PHASES`);
    // The Fall at Tier II: 2 phases of one of the five.
    const fall = birch.find((c) => c.kind === 'condition' && c.key !== 'c:bleeding')!;
    expect(FALLS).toContain(fall.key.slice(2));
    expect(fall.text).toMatch(/ 2 PHASES$/);
    expect(birch.map((c) => c.kind)).toEqual(['move', 'condition', 'condition']);
    expect(keys(birch)).toContain('c:bleeding');
    expect(birch.some((c) => c.kind === 'stat' || c.kind === 'injury')).toBe(false);
  });

  it('an injury, and lost resources with the shortfall penalty marked', () => {
    expect(resolved(opened('bobcat-attack', 2), { passed: ['ash'] }).changes.birch).toEqual([
      expect.objectContaining({ kind: 'injury', text: 'INJURY' }),
    ]);
    // Eagle Attack!: lose 2 random resources; Birch has 1, so the Tier I penalty too.
    const { changes } = resolved(opened('eagle-attack', 1, 2), { passed: ['ash'] });
    expect(changes.birch).toEqual([
      expect.objectContaining({ key: 's:energy', count: -4 }),
      expect.objectContaining({ key: 'r:salt', count: -1 }),
      expect.objectContaining({ kind: 'shortfall', text: 'NOT ENOUGH RESOURCES: −4 ENERGY' }),
    ]);
  });

  it('Burning stacks, conditions with their length, items and uses, and no room', () => {
    const s = fixtureGame({ seed: 1 });
    const before = structuredClone(hiker(s, 'ash'));
    const ash = hiker(s, 'ash');
    addCondition(s, ash, 'burning', 2, 'phases', 'Test');
    addCondition(s, ash, 'clumsy', 1, 'days', 'Test');
    ash.inventory.resources.wood = (ash.inventory.resources.wood ?? 0) + 2;
    ash.inventory.bag.push(makeItem(s, 'pelmeni', { quality: 3 }));
    const cs = hikerChanges(before, ash, [
      {
        id: 999,
        day: 1,
        phase: 'morning',
        kind: 'gained',
        hikerId: 'ash',
        resources: [],
        items: [],
        noRoom: 2,
        cause: 'X',
      },
    ]);
    const burning = CONDITIONS.burning!.name.toUpperCase();
    expect(cs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ text: `+2 ${burning}` }),
        expect.objectContaining({ text: 'CLUMSY 1 DAY' }),
        expect.objectContaining({ key: 'r:wood', count: 2, gain: true }),
        expect.objectContaining({ kind: 'item', text: 'PELMENI', count: 1 }),
        expect.objectContaining({ text: 'NO ROOM: 2 LOST' }),
      ]),
    );
  });

  it('Fluff Armor’s waived hiker reads FLUFF ARMOR: NOTHING LOST', () => {
    const s = fixtureGame({ seed: 1 });
    const ash = hiker(s, 'ash');
    const cs = hikerChanges(ash, ash, [
      {
        id: 999,
        day: 1,
        phase: 'morning',
        kind: 'challenge',
        cardId: 'x',
        tileId: ash.tileId,
        party: false,
        results: [{ hikerId: 'ash', passed: false, waived: true }],
      },
    ]);
    expect(cs).toEqual([expect.objectContaining({ text: 'FLUFF ARMOR: NOTHING LOST' })]);
  });
});

describe('47 section 1.3: Fly Swatter costs a bite for every fly that got through', () => {
  /** Fly Swatter at Tier I, Birch with one food of 2 bites. */
  function flySwatter(bites: number | null) {
    const s = opened('fly-swatter', 1, 2);
    hiker(s, 'ash').inventory.bag = [];
    if (bites === null) hiker(s, 'birch').inventory.bag = [];
    else {
      const food = makeItem(s, 'pelmeni', { quality: 3 });
      food.bitesLeft = bites;
      hiker(s, 'birch').inventory.bag = [food];
    }
    return s;
  }

  it('each landed fly takes a bite; the last bite finishes the food', () => {
    const s = flySwatter(2);
    const one = run(s, finish({ passed: ['ash', 'birch'], pays: { birch: { flies: 1 } } }));
    expect(hiker(one, 'birch').inventory.bag[0]?.bitesLeft).toBe(1);
    expect(hiker(one, 'birch').stats.energy).toBe(hiker(s, 'birch').stats.energy);
    const two = run(s, finish({ passed: ['ash', 'birch'], pays: { birch: { flies: 2 } } }));
    expect(hiker(two, 'birch').inventory.bag).toEqual([]);
  });

  it('failing at the fly limit costs the bites and the Energy, not the game’s default too', () => {
    const s = flySwatter(5);
    const energy = hiker(s, 'birch').stats.energy;
    const after = run(s, finish({ passed: ['ash'], pays: { birch: { flies: 3, energy: 1 } } }));
    expect(hiker(after, 'birch').inventory.bag[0]?.bitesLeft).toBe(2);
    expect(hiker(after, 'birch').stats.energy).toBe(energy - 2);
  });

  it('no food left is a shortfall: the tier penalty, once', () => {
    const s = flySwatter(null);
    const energy = hiker(s, 'birch').stats.energy;
    const after = run(s, finish({ passed: ['ash', 'birch'], pays: { birch: { flies: 3 } } }));
    expect(after.log.filter((e) => e.kind === 'shortfall')).toEqual([
      expect.objectContaining({ hikerId: 'birch', what: 'food', penalty: '−4 Energy' }),
    ]);
    expect(hiker(after, 'birch').stats.energy).toBe(Math.max(0, energy - 4));
  });
});

describe('47 section 2: the Fall', () => {
  it('a random one of the five, for the tier’s length', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const after = run(opened('rock-climb', 2, undefined, seed), finish({ passed: ['ash'] }));
      const fall = hiker(after, 'birch').conditions.filter((c) => FALLS.includes(c.id));
      expect(fall).toHaveLength(1);
      expect(fall[0]).toMatchObject({ remaining: 2, unit: 'phases' });
      seen.add(fall[0]!.id);
    }
    expect([...seen].sort()).toEqual([...FALLS].sort());
    const L = BALANCE.challenges.fall.length;
    expect([L[1], L[2], L[3], L[4], L[5]]).toEqual([
      [1, 'phases'],
      [2, 'phases'],
      [1, 'days'],
      [2, 'days'],
      [3, 'days'],
    ]);
  });

  it('a Fall they already have is refreshed, not doubled', () => {
    // Tier II: from Tier III its injury clears them first (95, section 2).
    const s = opened('falling-rocks', 2);
    for (const id of FALLS) addCondition(s, hiker(s, 'birch'), id, 1, 'phases', 'Test');
    const after = run(s, finish({ passed: ['ash'] }));
    const falls = hiker(after, 'birch').conditions.filter((c) => FALLS.includes(c.id));
    expect(falls).toHaveLength(5);
    expect(falls.map((c) => c.remaining).sort()).toEqual([1, 1, 1, 1, 2]);
  });

  it('who gets it: Rock Climb’s and Falling Rocks’ failed hikers; Sketchy Bridge’s breaker only', () => {
    for (const id of ['rock-climb', 'falling-rocks']) {
      const after = run(opened(id, 2), finish({ passed: ['ash'] }));
      const has = (h: string) => hiker(after, h).conditions.some((c) => FALLS.includes(c.id));
      expect([has('ash'), has('birch')]).toEqual([false, true]);
    }
    // Sketchy Bridge: Birch broke it (the game's hurt); Ash was behind.
    const s = opened('sketchy-bridge', 1);
    const after = run(s, finish({ passed: [], pays: { birch: { conditions: ['bleeding'] } } }));
    const has = (h: string) => hiker(after, h).conditions.some((c) => FALLS.includes(c.id));
    expect([has('ash'), has('birch')]).toEqual([false, true]);
  });
});
