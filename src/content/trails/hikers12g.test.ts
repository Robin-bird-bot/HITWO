/**
 * Phase 12g (44-phase-12g.md, section 13; test 13): Hershal, Sinjon, Erin,
 * Anni and Catie. Each new step at each level, Happy and the new Inspired, XP
 * doubling counted once, and old saves' Inspired loading as Happy.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../../engine/applyAction';
import { addCondition } from '../../engine/conditions';
import {
  fireTileShelter,
  levelRollBonus,
  nightShield,
  toggleHeldOff,
  waivedFailures,
} from '../../engine/effects';
import { craftSetup, craftTier, dealCraft } from '../../engine/items/craft';
import { bagSlots } from '../../engine/inventory';
import { makeItem } from '../../engine/items/make';
import { deserialize, serialize } from '../../engine/save';
import { changeStat } from '../../engine/stats';
import { hiker, place, run, toNight, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { Action, GameState } from '../../engine/types';
import { gainXp } from '../../engine/xp';
import { ITEMS } from '../items';
import { ROSTER_BY_ID } from '../roster';
import { CHALLENGES } from '../challenges';
import { atLevel, HIKER_TREES, levelCount, stepLevelOf } from './trees';

const B = BALANCE.trails;
const NEW = ['hershal', 'sinjon', 'erin', 'anni', 'catie'] as const;

/** Learns each step once (a second time raises its level). */
function learn(s: GameState, hikerId: string, ...stepIds: string[]): GameState {
  for (const id of stepIds) learnStep(s, hiker(s, hikerId), id);
  return s;
}

/** Raises a learned step to this level (throws past its last level rather than looping). */
function toLevel(s: GameState, hikerId: string, stepId: string, level: number): GameState {
  while (stepLevelOf(hiker(s, hikerId), stepId) < level) {
    const before = stepLevelOf(hiker(s, hikerId), stepId);
    learnStep(s, hiker(s, hikerId), stepId);
    if (stepLevelOf(hiker(s, hikerId), stepId) === before)
      throw new Error(`${stepId} stops at ${before}`);
  }
  return s;
}

/** One of Hershal's Support steps. */
const supportStep = (id: string) =>
  HIKER_TREES.find((h) => h.hikerId === 'hershal')!
    .trees.flatMap((t) => t.steps)
    .find((x) => x.id === id)!;

/** Runs `fn` with some balance numbers set, then puts them back. */
function withNumbers(list: readonly number[], values: readonly number[], fn: () => void) {
  const arr = list as number[];
  const before = [...arr];
  values.forEach((v, i) => (arr[i] = v));
  try {
    fn();
  } finally {
    before.forEach((v, i) => (arr[i] = v));
  }
}

const use = (hikerId: string, abilityId: string, choice?: string): Action => ({
  type: 'useAbility',
  hikerId,
  abilityId,
  ...(choice ? { choice } : {}),
});
const sit = (hikerId: string): Action => ({ type: 'sitByFire', hikerId });
const has = (s: GameState, id: string, condition: string) =>
  hiker(s, id).conditions.some((c) => c.id === condition);
const xpFrom = (s: GameState, id: string, base: number) =>
  gainXp(s, hiker(s, id), base, 'challenge', 'test');

describe('the five, playable', () => {
  it('each has three trees, one starting path per tree, a morale type and the re-rated difficulty', () => {
    const want = { hershal: 3, sinjon: 3, erin: 4, anni: 5, catie: 4 };
    for (const id of NEW) {
      const trees = HIKER_TREES.find((h) => h.hikerId === id)!;
      expect(trees.trees, id).toHaveLength(3);
      const r = ROSTER_BY_ID.get(id)!;
      expect(r.wip, id).toBeFalsy();
      expect(r.slots, id).toEqual([]);
      // Anni has two Chef paths since Dec 21 (77, section 3): her classes list each once.
      expect(r.classes).toEqual([...new Set(trees.trees.map((t) => t.cls))]);
      expect(r.difficulty, id).toBe(want[id]);
    }
    expect(HIKER_TREES.find((h) => h.hikerId === 'hershal')?.moraleType).toBe('homebody');
    expect(HIKER_TREES.find((h) => h.hikerId === 'sinjon')?.moraleType).toBe('energetic');
    expect(HIKER_TREES.find((h) => h.hikerId === 'erin')?.moraleType).toBe('extrovert');
    expect(HIKER_TREES.find((h) => h.hikerId === 'anni')?.moraleType).toBe('wanderlust');
    expect(HIKER_TREES.find((h) => h.hikerId === 'catie')?.moraleType).toBe('foody');
  });

  it('every step’s text at every level (snapshot), with no brackets or “As …”', () => {
    const rows: string[] = [];
    for (const id of NEW) {
      for (const tree of HIKER_TREES.find((h) => h.hikerId === id)!.trees) {
        for (const step of tree.steps) {
          for (let l = 1; l <= levelCount(step); l++) {
            const w = atLevel(step, l);
            const words = [w.text, w.on, w.off].filter(Boolean).join(' / ');
            expect(words, `${step.id} ${l}`).not.toMatch(/[[\]]|^As /);
            for (const c of w.changed ?? []) expect(words, `${step.id} ${l}`).toContain(c);
            rows.push(`${step.name} ${l}: ${words}`);
          }
        }
      }
    }
    expect(rows).toMatchSnapshot();
  });

  it('Anni’s Chef Path is Gdog’s word for word; Erin and Catie share Artist', () => {
    const words = (hikerId: string, cls: string) =>
      HIKER_TREES.find((h) => h.hikerId === hikerId)!
        .trees.find((t) => t.cls === cls)!
        .steps.map((s) => [s.name, atLevel(s, 1).text]);
    expect(words('anni', 'chef')).toEqual(
      words('gdog', 'chef').map(([n, t]) => [n, t?.replaceAll('Gdog', 'Anni')]),
    );
    expect(words('catie', 'crafter')).toEqual(
      words('erin', 'crafter').map(([n, t]) => [n, t?.replaceAll('Erin', 'Catie')]),
    );
  });
});

describe('Hershal', () => {
  /** Hershal and Gdog on L, Mom next door on M and Wink two away on C... at night. */
  function night(level = 1): GameState {
    const s = trailGame([['hershal', 'hershal-watcher'], 'gdog', 'mom', 'grandpaWink']);
    toLevel(s, 'hershal', 'hershal-watcher-t1', level);
    place(s, 'hershal', 'L');
    place(s, 'gdog', 'L');
    place(s, 'mom', 'M');
    place(s, 'grandpaWink', 'R');
    return toNight(s);
  }

  it('Guard Dog: only at night, for 3 Appetite, the tile’s hikers 15/25/50/75% safer', () => {
    const day = trailGame([['hershal', 'hershal-watcher']]);
    expect(validateAction(day, use('hershal', 'guardDog'))).toMatch(/night/);
    B.guardDog.shield.forEach((share, i) => {
      let s = night(i + 1);
      const appetite = hiker(s, 'hershal').stats.appetite;
      expect(nightShield(s, hiker(s, 'gdog'))).toBe(0);
      s = run(s, use('hershal', 'guardDog'));
      expect(hiker(s, 'hershal').stats.appetite).toBe(appetite - B.guardDog.appetite);
      expect(nightShield(s, hiker(s, 'gdog'))).toBe(Math.round(share * 100));
      expect(nightShield(s, hiker(s, 'hershal'))).toBe(Math.round(share * 100));
      expect(nightShield(s, hiker(s, 'mom'))).toBe(0);
      // Once a night.
      expect(validateAction(s, use('hershal', 'guardDog'))).toMatch(/used up/);
    });
  });

  /** Guard Dog's shield at a level, as nightShield gives it. */
  const shieldAt = (level: number) => Math.round(B.guardDog.shield[level - 1]! * 100);

  it('Guard Dog II: 2, then 1 Appetite, then always on for nothing, at Guard Dog’s shield', () => {
    for (const [level, cost] of [
      [1, 2],
      [2, 1],
    ] as const) {
      let s = night();
      learn(s, 'hershal', 'hershal-watcher-t2');
      toLevel(s, 'hershal', 'hershal-watcher-t2', level);
      const appetite = hiker(s, 'hershal').stats.appetite;
      s = run(s, use('hershal', 'guardDog'));
      expect(hiker(s, 'hershal').stats.appetite).toBe(appetite - cost);
      expect(nightShield(s, hiker(s, 'gdog'))).toBe(shieldAt(1));
    }
    const s = night();
    learn(s, 'hershal', 'hershal-watcher-t2');
    toLevel(s, 'hershal', 'hershal-watcher-t2', 3);
    expect(nightShield(s, hiker(s, 'gdog'))).toBe(shieldAt(1));
    expect(validateAction(s, use('hershal', 'guardDog'))).toMatch(/always on/);
  });

  // 73-wise-and-the-night-reel.md, section 2: the shield Guard Dog has, not its last level's.
  it('Guard Dog II and III shield at the level Guard Dog was learned at, and raising it raises theirs', () => {
    B.guardDog.shield.forEach((_, i) => {
      const s = night(i + 1);
      learn(s, 'hershal', 'hershal-watcher-t2');
      toLevel(s, 'hershal', 'hershal-watcher-t2', 3);
      expect(nightShield(s, hiker(s, 'gdog'))).toBe(shieldAt(i + 1));
      learn(s, 'hershal', 'hershal-watcher-t3');
      expect(nightShield(s, hiker(s, 'mom'))).toBe(shieldAt(i + 1));
    });
  });

  it('Guard Dog III: the busiest tile next to him, then two, then the whole party', () => {
    const s = night();
    learn(s, 'hershal', 'hershal-watcher-t2', 'hershal-watcher-t3');
    // M (Mom) is next to L; R (Wink) isn't.
    expect(nightShield(s, hiker(s, 'mom'))).toBe(shieldAt(1));
    expect(nightShield(s, hiker(s, 'grandpaWink'))).toBe(0);
    toLevel(s, 'hershal', 'hershal-watcher-t3', 3);
    expect(nightShield(s, hiker(s, 'grandpaWink'))).toBe(shieldAt(1));
  });

  // Chatter went on Dec 9 (58, section 9): a Disco Harness is the second shield now.
  it('several shields multiply: Guard Dog 25% and a Disco Harness 50% leave 37.5% of the chance', () => {
    let s = trailGame([
      ['hershal', 'hershal-watcher'],
      ['erin', 'erin-support'],
    ]);
    toLevel(s, 'hershal', 'hershal-watcher-t1', 2);
    place(s, 'hershal', 'L');
    place(s, 'erin', 'L');
    hiker(s, 'erin').inventory.equipped.body = makeItem(s, 'discoHarness', { quality: 3 });
    s = run(toNight(s), use('hershal', 'guardDog'));
    expect(nightShield(s, hiker(s, 'erin'))).toBe(62.5);
  });

  // 77-new-hikers-citro-tub-and-sounds.md, section 5.1: no Level 4 since Dec 21.
  it('Wise: +1, +2, +3, and no Level 4; Inspired doubles it', () => {
    const s = trailGame([['hershal', 'hershal-support'], 'gdog']);
    expect(xpFrom(s, 'hershal', 2)).toBe(3);
    toLevel(s, 'hershal', 'hershal-support-t1', 2);
    expect(xpFrom(s, 'hershal', 2)).toBe(4);
    toLevel(s, 'hershal', 'hershal-support-t1', 3);
    expect(xpFrom(s, 'hershal', 2)).toBe(5);
    expect(levelCount(supportStep('hershal-support-t1'))).toBe(3);
    addCondition(s, hiker(s, 'hershal'), 'inspired', 1, 'phases', 'test');
    expect(xpFrom(s, 'hershal', 2)).toBe(10);
    // Gdog isn't covered by Wise.
    expect(xpFrom(s, 'gdog', 2)).toBe(2);
  });

  /** Hershal with Wise II (and Wise at a level), Gdog on his tile, Mom next door. */
  function wiseII(wise: number, level = 1): GameState {
    const s = trailGame([['hershal', 'hershal-support'], 'gdog', 'mom']);
    toLevel(s, 'hershal', 'hershal-support-t1', wise);
    learn(s, 'hershal', 'hershal-support-t2');
    toLevel(s, 'hershal', 'hershal-support-t2', level);
    place(s, 'hershal', 'L');
    place(s, 'gdog', 'L');
    place(s, 'mom', 'M');
    return s;
  }

  // 73-wise-and-the-night-reel.md, section 1: 2 XP gives 3, 4, then 5 (no doubling: 77, section 5.1).
  it('Wise II: what Wise gives at the level Hershal has it, never doubled', () => {
    for (const [wise, xp] of [
      [1, 3],
      [2, 4],
      [3, 5],
    ] as const) {
      const s = wiseII(wise);
      expect(xpFrom(s, 'hershal', 2), `Wise ${wise}`).toBe(xp);
      expect(xpFrom(s, 'gdog', 2), `Wise ${wise}`).toBe(xp);
      expect(xpFrom(s, 'mom', 2), `Wise ${wise}`).toBe(2);
    }
  });

  it('Wise II: Hershal and his tile at Level 1, then every hiker, Hershal once', () => {
    for (const [wise, xp] of [
      [1, 3],
      [3, 5],
    ] as const) {
      const s = wiseII(wise, 2);
      expect(xpFrom(s, 'mom', 2)).toBe(xp);
      expect(xpFrom(s, 'gdog', 2)).toBe(xp);
      expect(xpFrom(s, 'hershal', 2)).toBe(xp);
    }
  });

  it('Wise II: raising Wise after Wise II raises what it gives', () => {
    const s = toNight(wiseII(1));
    s.party = { xp: 0, level: 3, points: 10 };
    const raise: Action = { type: 'learnStep', hikerId: 'hershal', stepId: 'hershal-support-t1' };
    expect(validateAction(s, raise)).toBeNull();
    const raised = run(s, raise);
    expect(stepLevelOf(hiker(raised, 'hershal'), 'hershal-support-t1')).toBe(2);
    expect(xpFrom(raised, 'gdog', 2)).toBe(4);
  });

  it('Wise II’s words read Wise’s level, and say raising Wise raises it until its last level', () => {
    const step = HIKER_TREES.find((h) => h.hikerId === 'hershal')!
      .trees.flatMap((t) => t.steps)
      .find((x) => x.id === 'hershal-support-t2')!;
    const words = (wise: number, level: number) =>
      atLevel(step, level, (id) => (id === 'hershal-support-t1' ? wise : 1)).text;
    expect(words(1, 1)).toBe(
      'Each time Hershal or a hiker on his tile earns XP, they earn 1 more. Raising Wise raises this too.',
    );
    expect(words(2, 2)).toBe(
      'Each time any hiker earns XP, they earn 2 more. Raising Wise raises this too.',
    );
    // Wise's last level (3) says nothing about raising it, and nothing is doubled.
    expect(words(3, 1)).toBe(
      'Each time Hershal or a hiker on his tile earns XP, they earn 3 more.',
    );
    expect(atLevel(step, 1).changed).toEqual(['Hershal or a hiker on his tile']);
    expect(atLevel(step, 2).changed).toEqual(['any hiker']);
  });

  // 77, section 5.1: Wise III doubles XP after Wise's +N, and stacks with Inspired.
  it('Wise III: Hershal’s XP doubled, then a Dog’s on his tile, then any hiker’s there', () => {
    const s = trailGame([['hershal', 'hershal-support'], 'duke', 'gdog', 'mom']);
    learn(s, 'hershal', 'hershal-support-t3');
    place(s, 'hershal', 'L');
    place(s, 'duke', 'L');
    place(s, 'gdog', 'L');
    place(s, 'mom', 'M');
    // Hershal: (2 + Wise's 1) × 2. The level-up roll gets nothing from it now.
    expect(xpFrom(s, 'hershal', 2)).toBe(6);
    expect(levelRollBonus(s)).toBe(0);
    expect([xpFrom(s, 'duke', 2), xpFrom(s, 'gdog', 2)]).toEqual([2, 2]);
    toLevel(s, 'hershal', 'hershal-support-t3', 2);
    expect([xpFrom(s, 'duke', 2), xpFrom(s, 'gdog', 2)]).toEqual([4, 2]);
    toLevel(s, 'hershal', 'hershal-support-t3', 3);
    expect([xpFrom(s, 'duke', 2), xpFrom(s, 'gdog', 2), xpFrom(s, 'mom', 2)]).toEqual([4, 4, 2]);
    // ×2 and ×2 with Inspired.
    addCondition(s, hiker(s, 'hershal'), 'inspired', 1, 'phases', 'test');
    expect(xpFrom(s, 'hershal', 2)).toBe(12);
  });

  it('Wise III’s words', () => {
    const step = supportStep('hershal-support-t3');
    expect([1, 2, 3].map((l) => atLevel(step, l).text)).toEqual([
      'Each time Hershal earns XP, it’s doubled.',
      'Each time Hershal or a Dog on his tile earns XP, it’s doubled.',
      'Each time Hershal or a hiker on his tile earns XP, it’s doubled.',
    ]);
    expect([2, 3].map((l) => atLevel(step, l).changed)).toEqual([
      ['or a Dog on his tile'],
      ['a hiker on his tile'],
    ]);
  });

  /** Hershal, Duke (a Dog) and Mom (not one) on L; Hershal's Morale given. */
  function peace(morale: number): GameState {
    const s = trailGame([['hershal', 'hershal-entertainer'], 'duke', 'mom']);
    place(s, 'hershal', 'L', { morale });
    place(s, 'duke', 'L', { morale: 6 });
    place(s, 'mom', 'L', { morale: 6 });
    return s;
  }
  const loses = (s: GameState, id: string) => {
    const before = hiker(s, id).stats.morale;
    changeStat(s, hiker(s, id), 'morale', -2, 'test');
    return before - hiker(s, id).stats.morale;
  };

  it('Peacekeeper: at 10 Morale, a Dog’s Morale loss on his tile may not happen', () => {
    withNumbers(B.peacekeeper.chance, [1, 1, 1], () => {
      expect(loses(peace(10), 'duke')).toBe(0);
      expect(loses(peace(10), 'mom')).toBe(2);
      expect(loses(peace(9), 'duke')).toBe(2);
    });
    withNumbers(B.peacekeeper.chance, [0, 0, 0], () => {
      expect(loses(peace(10), 'duke')).toBe(2);
    });
  });

  const peaceII = (level: number, morale: number, peacekeeper = 1) =>
    toLevel(
      learn(
        toLevel(peace(morale), 'hershal', 'hershal-entertainer-t1', peacekeeper),
        'hershal',
        'hershal-entertainer-t2',
      ),
      'hershal',
      'hershal-entertainer-t2',
      level,
    );

  it('Peacekeeper II: from 8 Morale, then 5, then always, then for every hiker', () => {
    withNumbers(B.peacekeeper.chance, [1, 1, 1], () => {
      expect(loses(peaceII(1, 8), 'duke')).toBe(0);
      expect(loses(peaceII(1, 7), 'duke')).toBe(2);
      expect(loses(peaceII(2, 5), 'duke')).toBe(0);
      expect(loses(peaceII(2, 4), 'duke')).toBe(2);
      expect(loses(peaceII(3, 1), 'duke')).toBe(0);
      expect(loses(peaceII(3, 10), 'mom')).toBe(2);
      expect(loses(peaceII(4, 1), 'mom')).toBe(0);
    });
  });

  // 73, section 2: Peacekeeper's chance at the level Hershal has it, not its last (a sure block).
  it('Peacekeeper II blocks with Peacekeeper’s chance at its learned level', () => {
    withNumbers(B.peacekeeper.chance, [0, 1, 1], () => {
      expect(loses(peaceII(3, 1, 1), 'duke')).toBe(2);
      expect(loses(peaceII(3, 1, 2), 'duke')).toBe(0);
    });
  });

  it('Uplifting: at 10 Morale, each hiker on his tile may gain 1 Morale as a phase starts', () => {
    const after = (chance: number) => {
      let out = 0;
      withNumbers(B.uplifting.chance, [chance, chance], () => {
        const s = learn(peace(10), 'hershal', 'hershal-entertainer-t2', 'hershal-entertainer-t3');
        out = hiker(run(s, { type: 'endPhase' }), 'duke').stats.morale;
      });
      return out;
    };
    expect(after(1) - after(0)).toBe(1);
  });
});

describe('Sinjon', () => {
  /** Sinjon, Gdog and Mom on L (from T), with Bee Attack open there. */
  function challenged(level = 1): GameState {
    const s = trailGame([['sinjon', 'sinjon-hardy'], 'gdog', 'mom'], { challenges: true });
    toLevel(s, 'sinjon', 'sinjon-hardy-t1', level);
    for (const id of ['sinjon', 'gdog', 'mom']) {
      place(s, id, 'L', { energy: 9 });
      hiker(s, id).cameFrom = 'T';
    }
    return run(s, {
      type: 'debug',
      op: { kind: 'openChallenge', cardId: 'bee-attack', tileId: 'L' },
    });
  }
  const failAll: Action = {
    type: 'resolveMinigameChallenge',
    outcome: { passed: [], order: ['sinjon', 'gdog', 'mom'] },
    spent: [],
  };
  const energy = (s: GameState, id: string) => hiker(s, id).stats.energy;

  it('Fluff Armor: the first challenge he fails takes nothing from him; then it’s off', () => {
    const s = run(challenged(), failAll);
    expect(energy(s, 'sinjon')).toBe(9);
    expect(energy(s, 'gdog')).toBeLessThan(9);
    expect(hiker(s, 'sinjon').trails?.off).toContain('sinjon-hardy-t1');
    expect(
      validateAction(s, { type: 'toggleTrait', hikerId: 'sinjon', traitId: 'sinjon-hardy-t1' }),
    ).toMatch(/next biome/);
  });

  it('level 2 covers the hiker after him in the play order; 3 his tile; 4 the tiles next to it', () => {
    const two = run(challenged(2), failAll);
    expect([energy(two, 'gdog'), energy(two, 'mom') < 9]).toEqual([9, true]);
    const three = run(challenged(3), failAll);
    expect([energy(three, 'gdog'), energy(three, 'mom')]).toEqual([9, 9]);
    // Level 4, with Mom next door (the waiver is asked who's covered).
    const four = challenged(4);
    place(four, 'mom', 'M');
    const covered = waivedFailures(four, {
      failed: ['sinjon', 'gdog', 'mom'],
      order: ['sinjon', 'gdog', 'mom'],
      tileId: 'L',
    });
    expect([...covered].sort()).toEqual(['gdog', 'mom', 'sinjon']);
  });

  it('passing takes nothing anyway, and the armor stays on', () => {
    const s = run(challenged(), {
      type: 'resolveMinigameChallenge',
      outcome: { passed: ['sinjon'], order: ['sinjon', 'gdog', 'mom'] },
      spent: [],
    });
    expect(hiker(s, 'sinjon').trails?.off ?? []).not.toContain('sinjon-hardy-t1');
  });

  it('Fluff Armor II: back on after 3, then 2 days', () => {
    for (const [level, days] of [
      [1, 3],
      [2, 2],
    ] as const) {
      const s = learn(challenged(), 'sinjon', 'sinjon-hardy-t2');
      toLevel(s, 'sinjon', 'sinjon-hardy-t2', level);
      const used = run(s, failAll);
      const sinjon = hiker(used, 'sinjon');
      expect(toggleHeldOff(used, sinjon, 'sinjon-hardy-t1')).toMatch(`${days} days`);
      used.day += days - 1;
      expect(toggleHeldOff(used, sinjon, 'sinjon-hardy-t1')).toBeDefined();
      used.day += 1;
      expect(toggleHeldOff(used, sinjon, 'sinjon-hardy-t1')).toBeUndefined();
    }
  });

  it('Fluff Armor III: 2 Fur when it’s used, and then Motivated too', () => {
    const s = learn(challenged(), 'sinjon', 'sinjon-hardy-t2', 'sinjon-hardy-t3');
    const one = run(s, failAll);
    expect(hiker(one, 'sinjon').inventory.resources.fur).toBe(B.fluffArmorIII.fur);
    expect(has(one, 'sinjon', 'motivated')).toBe(false);
    const two = run(toLevel(s, 'sinjon', 'sinjon-hardy-t3', 2), failAll);
    expect(has(two, 'sinjon', 'motivated')).toBe(true);
  });

  /** Sinjon and Gdog on L, Mom on M; a shelter on L (and on M when asked). */
  function sheltered(onM = false): GameState {
    const s = trailGame([['sinjon', 'sinjon-naturalist'], 'gdog', 'mom']);
    place(s, 'sinjon', 'L');
    place(s, 'gdog', 'L');
    place(s, 'mom', 'M');
    s.section.tiles.L!.shelters = [{ uid: 'sh-1', itemId: 'tent', deploymentsLeft: 1 }];
    if (onM) s.section.tiles.M!.shelters = [{ uid: 'sh-2', itemId: 'tent', deploymentsLeft: 1 }];
    return s;
  }
  const luck = (s: GameState, id: string) => craftSetup(s, hiker(s, id), 'tool').luck;

  /** A hiker's Luck by the shelter, less their Luck with no shelters anywhere. */
  const byShelter = (s: GameState, id: string) => {
    const bare = structuredClone(s);
    for (const t of Object.values(bare.section.tiles)) delete t.shelters;
    return luck(s, id) - luck(bare, id);
  };

  it('Doghouse: +1, then +2 Luck by a shelter', () => {
    const s = sheltered();
    expect(byShelter(s, 'sinjon')).toBe(1);
    toLevel(s, 'sinjon', 'sinjon-naturalist-t1', 2);
    expect(byShelter(s, 'sinjon')).toBe(2);
    expect(byShelter(s, 'gdog')).toBe(0);
  });

  it('Doghouse II: his tile, then any tile with a shelter', () => {
    const s = learn(sheltered(true), 'sinjon', 'sinjon-naturalist-t2');
    expect(byShelter(s, 'gdog')).toBe(B.doghouse.luck[0]);
    expect(byShelter(s, 'mom')).toBe(0);
    toLevel(s, 'sinjon', 'sinjon-naturalist-t2', 2);
    expect(byShelter(s, 'mom')).toBe(B.doghouse.luck[0]);
  });

  // 73, section 2: Doghouse's Luck, and Doghouse II's reach, at the levels Sinjon has them.
  it('Doghouse II and III give Doghouse’s Luck at its learned level, and III keeps II’s reach', () => {
    const s = learn(sheltered(true), 'sinjon', 'sinjon-naturalist-t2');
    toLevel(s, 'sinjon', 'sinjon-naturalist-t1', 2);
    expect([byShelter(s, 'sinjon'), byShelter(s, 'gdog')]).toEqual([
      B.doghouse.luck[1],
      B.doghouse.luck[1],
    ]);
    const three = learn(sheltered(true), 'sinjon', 'sinjon-naturalist-t2', 'sinjon-naturalist-t3');
    expect(byShelter(three, 'gdog')).toBe(B.doghouse.luck[0]);
    expect(byShelter(three, 'mom')).toBe(0);
    toLevel(three, 'sinjon', 'sinjon-naturalist-t2', 2);
    expect(byShelter(three, 'mom')).toBe(B.doghouse.luck[0]);
  });

  it('Doghouse III: Motivated the first time a shelter goes up on his tile in a phase', () => {
    const s = learn(sheltered(), 'sinjon', 'sinjon-naturalist-t2', 'sinjon-naturalist-t3');
    fireTileShelter(s, 'L');
    expect(has(s, 'sinjon', 'motivated')).toBe(true);
    expect(has(s, 'gdog', 'motivated')).toBe(false);
  });

  /** Sinjon and Gdog asleep-ready on L at night, Energy 2. */
  function bedtime(stepIds: string[] = []): GameState {
    const s = learn(trailGame([['sinjon', 'sinjon-support'], 'gdog']), 'sinjon', ...stepIds);
    place(s, 'sinjon', 'L', { energy: 2 });
    place(s, 'gdog', 'L', { energy: 2 });
    return toNight(s);
  }
  const slept = (s: GameState, id: string) =>
    hiker(run(s, { type: 'sleep', hikerId: id }), id).stats.energy;

  it('Pillow: whoever sleeps on his tile may gain 1 Energy; II gives 2, then 3', () => {
    let gain = 0;
    withNumbers(B.pillow.chance, [1, 1, 1, 1], () => {
      gain = slept(bedtime(), 'gdog');
      expect(slept(bedtime(), 'sinjon')).toBe(gain);
      const two = bedtime(['sinjon-support-t2']);
      expect(slept(two, 'gdog') - gain).toBe(1);
      expect(slept(toLevel(two, 'sinjon', 'sinjon-support-t2', 2), 'gdog') - gain).toBe(2);
    });
    withNumbers(B.pillow.chance, [0, 0, 0, 0], () => {
      expect(gain - slept(bedtime(), 'gdog')).toBe(1);
    });
  });

  // 73, section 2: Pillow II rolls at Pillow's chance at its learned level, not its last.
  it('Pillow II rolls at the chance Pillow has at its learned level', () => {
    withNumbers(B.pillow.chance, [0, 1, 1, 1], () => {
      const two = bedtime(['sinjon-support-t2']);
      const base = slept(bedtime(), 'gdog');
      expect(slept(two, 'gdog')).toBe(base);
      toLevel(two, 'sinjon', 'sinjon-support-t1', 2);
      expect(slept(two, 'gdog') - base).toBe(B.pillowII.energy[0]);
    });
  });

  it('Pillow III: Energized, then Energized and Motivated, for a phase', () => {
    withNumbers(B.pillow.chance, [1, 1, 1, 1], () => {
      const s = bedtime(['sinjon-support-t2', 'sinjon-support-t3']);
      const one = run(s, { type: 'sleep', hikerId: 'gdog' });
      expect([has(one, 'gdog', 'energized'), has(one, 'gdog', 'motivated')]).toEqual([true, false]);
      const two = run(toLevel(s, 'sinjon', 'sinjon-support-t3', 2), {
        type: 'sleep',
        hikerId: 'gdog',
      });
      expect([has(two, 'gdog', 'energized'), has(two, 'gdog', 'motivated')]).toEqual([true, true]);
    });
  });
});

describe('Erin (and Catie’s Artist)', () => {
  it('the Architect Path: Tier II, III and IV shelters', () => {
    const s = trailGame([['erin', 'erin-architect']]);
    const base = craftTier(s, hiker(s, 'erin'), 'tool');
    expect(craftTier(s, hiker(s, 'erin'), 'shelter')).toBe(base + 1);
    learn(s, 'erin', 'erin-architect-t2');
    expect(craftTier(s, hiker(s, 'erin'), 'shelter')).toBe(base + 2);
  });

  it('Artist: 1, then 2 more flips; II: +1, then +2 Quality; III: a tier higher 20%, then 30%', () => {
    for (const who of ['erin', 'catie'] as const) {
      const s = trailGame([[who, `${who}-crafter`]]);
      const setup = () => craftSetup(s, hiker(s, who), 'tool');
      const flips = BALANCE.items.craft.deal.flips;
      expect(setup().flips).toBe(flips + 1);
      toLevel(s, who, `${who}-crafter-t1`, 2);
      expect(setup().flips).toBe(flips + 2);
      learn(s, who, `${who}-crafter-t2`);
      expect([setup().flips, setup().quality]).toEqual([flips + 2, 1]);
      toLevel(s, who, `${who}-crafter-t2`, 2);
      expect(setup().quality).toBe(2);
      learn(s, who, `${who}-crafter-t3`);
      expect([setup().quality, setup().higher]).toEqual([2, 0.2]);
      toLevel(s, who, `${who}-crafter-t3`, 2);
      expect(setup().higher).toBe(0.3);
    }
  });

  // 73, section 2: II and III read Artist's flips and Artist II's Quality at their learned levels.
  it('Artist II and III keep Artist’s flips and Artist II’s Quality at the levels she has them', () => {
    for (const who of ['erin', 'catie'] as const) {
      const s = learn(trailGame([[who, `${who}-crafter`]]), who, `${who}-crafter-t2`);
      const setup = () => craftSetup(s, hiker(s, who), 'tool');
      const flips = BALANCE.items.craft.deal.flips;
      expect([setup().flips, setup().quality]).toEqual([flips + B.artist.flips[0]!, 1]);
      learn(s, who, `${who}-crafter-t3`);
      expect([setup().flips, setup().quality]).toEqual([
        flips + B.artist.flips[0]!,
        B.artistII.quality[0],
      ]);
      toLevel(s, who, `${who}-crafter-t1`, 2);
      toLevel(s, who, `${who}-crafter-t2`, 2);
      expect([setup().flips, setup().quality]).toEqual([
        flips + B.artist.flips[1]!,
        B.artistII.quality[1],
      ]);
    }
  });

  it('Artist III: the deal has more cards a tier higher', () => {
    const higher = (stepIds: string[]) => {
      const s = learn(trailGame([['erin', 'erin-crafter']], { seed: 9 }), 'erin', ...stepIds);
      const tier = craftTier(s, hiker(s, 'erin'), 'tool');
      let n = 0;
      for (let i = 0; i < 20; i++) {
        const deal = dealCraft(s, 'tool', tier, craftSetup(s, hiker(s, 'erin'), 'tool'));
        n += deal.filter((c) => (ITEMS[c.itemId]?.tier ?? 0) > tier).length;
      }
      return n;
    };
    expect(higher(['erin-crafter-t2', 'erin-crafter-t3'])).toBeGreaterThan(higher([]));
  });

  // Chatter and Chatter II went on Dec 9 (58, section 9): Recycler's tests are in treeChanges.test.ts.

  // Since Dec 9 (58, section 9): any other hiker, on any tile.
  it('Instructor: for 4, 3, then 2 Morale, another hiker anywhere gets another action', () => {
    B.instructor.morale.forEach((cost, i) => {
      const s = learn(trailGame([['erin', 'erin-support'], 'gdog']), 'erin', 'erin-support-t2');
      learn(s, 'erin', 'erin-support-t3');
      toLevel(s, 'erin', 'erin-support-t3', i + 1);
      place(s, 'erin', 'L', { morale: 8 });
      place(s, 'gdog', 'M');
      let after = run(s, sit('gdog'));
      expect(hiker(after, 'gdog').acted).toBe(true);
      after = run(after, use('erin', 'instructor', 'gdog'));
      expect(hiker(after, 'gdog').acted).toBe(false);
      expect(hiker(after, 'erin').stats.morale).toBe(8 - cost);
      expect(validateAction(after, use('erin', 'instructor', 'gdog'))).toMatch(/used up/);
    });
  });
});

describe('Anni', () => {
  it('Wine Expert: food cards may turn into drinks at 25/50/75%', () => {
    const s = trailGame([['anni', 'anni-crafter']]);
    B.wineExpert.chance.forEach((chance, i) => {
      toLevel(s, 'anni', 'anni-crafter-t1', i + 1);
      expect(craftSetup(s, hiker(s, 'anni'), 'food').swap).toMatchObject({ from: 'food', chance });
    });
    expect(craftSetup(s, hiker(s, 'anni'), 'tool').swap).toBeUndefined();
  });

  it('a sure swap deals only drinks, each marked as turned', () => {
    withNumbers(B.wineExpert.chance, [1, 1, 1], () => {
      const s = trailGame([['anni', 'anni-crafter']], { seed: 4 });
      const deal = dealCraft(s, 'food', 1, craftSetup(s, hiker(s, 'anni'), 'food'));
      for (const c of deal) {
        if (!c.changed) expect(ITEMS[c.itemId]?.drink, c.itemId).toBe(true);
        else expect(ITEMS[c.itemId]?.drink, c.itemId).toBe(true);
      }
      expect(deal.some((c) => c.changed)).toBe(true);
    });
  });

  it('Wine Expert II: off, drinks turn into food; levels 2 and 3 give 1, then 2 more flips', () => {
    const s = learn(trailGame([['anni', 'anni-crafter']]), 'anni', 'anni-crafter-t2');
    const flips = BALANCE.items.craft.deal.flips;
    expect(craftSetup(s, hiker(s, 'anni'), 'food').flips).toBe(flips);
    const off = run(s, { type: 'toggleTrait', hikerId: 'anni', traitId: 'anni-crafter-t2' });
    expect(craftSetup(off, hiker(off, 'anni'), 'food').swap?.from).toBe('drink');
    toLevel(s, 'anni', 'anni-crafter-t2', 3);
    expect(craftSetup(s, hiker(s, 'anni'), 'food').flips).toBe(flips + 2);
  });

  it('Wine Expert III: a turned card gets +1 Quality; +1 Quality and a tier; +2 and a tier', () => {
    const s = learn(trailGame([['anni', 'anni-crafter']]), 'anni', 'anni-crafter-t2');
    learn(s, 'anni', 'anni-crafter-t3');
    const swap = () => craftSetup(s, hiker(s, 'anni'), 'food').swap;
    expect(swap()).toMatchObject({ quality: 1, tiers: 0 });
    toLevel(s, 'anni', 'anni-crafter-t3', 2);
    expect(swap()).toMatchObject({ quality: 1, tiers: 1 });
    toLevel(s, 'anni', 'anni-crafter-t3', 3);
    expect(swap()).toMatchObject({ quality: 2, tiers: 1 });
  });

  it('Traveller: for 4 Energy, Anni moves again this phase (Appetite as usual), once', () => {
    let s = trailGame([['anni', 'anni-trekker']]);
    place(s, 'anni', 'T', { energy: 9, appetite: 9 });
    s = run(s, { type: 'move', hikerId: 'anni', toTileId: 'L' });
    expect(validateAction(s, { type: 'move', hikerId: 'anni', toTileId: 'M' })).not.toBeNull();
    s = run(s, use('anni', 'traveller'));
    expect(hiker(s, 'anni').stats.energy).toBe(9 - B.traveller.energy[0]!);
    const appetite = hiker(s, 'anni').stats.appetite;
    s = run(s, { type: 'move', hikerId: 'anni', toTileId: 'M' });
    expect(hiker(s, 'anni').tileId).toBe('M');
    expect(hiker(s, 'anni').stats.appetite).toBeLessThan(appetite);
    expect(validateAction(s, use('anni', 'traveller'))).toMatch(/used up/);
  });

  /** Anni on T, a cost-card challenge face down on L. */
  function waiting(): GameState {
    const s = learn(trailGame([['anni', 'anni-trekker'], 'gdog']), 'anni', 'anni-trekker-t2');
    delete s.noChallenges;
    place(s, 'anni', 'T', { energy: 9, appetite: 9 });
    place(s, 'gdog', 'T');
    const card = CHALLENGES.find((c) => !c.minigame && c.tier === 1)!;
    s.section.tiles.L!.revealedCard = { cardId: card.id, tier: 1, scale: 1, hidden: true };
    return run(s, { type: 'move', hikerId: 'anni', toTileId: 'L' });
  }

  it('Traveller II: what’s on the tile she reaches waits while she can move on', () => {
    const s = waiting();
    expect(s.waiting).toEqual({ hikerId: 'anni', tileId: 'L' });
    expect(s.challenge).toBeUndefined();
    expect(s.section.tiles.L!.revealedCard?.hidden).toBeUndefined();
    // She moves on: it never happens to her, and stays shown on the tile.
    const on = run(s, use('anni', 'traveller'), {
      type: 'move',
      hikerId: 'anni',
      toTileId: 'M',
    });
    expect(on.waiting).toBeUndefined();
    // (M may draw its own card; L's never opened.)
    expect(on.challenge?.tileId).not.toBe('L');
    expect(on.section.tiles.L!.revealedCard).toBeDefined();
  });

  it('Traveller II: if she stays, it happens as the phase ends', () => {
    const s = run(waiting(), { type: 'endPhase' });
    expect(s.waiting).toBeUndefined();
    expect(s.challenge?.tileId).toBe('L');
    expect(s.log.some((e) => e.kind === 'challengeOpened')).toBe(true);
  });

  it('Plane Ticket: for 3, then 2 Energy, to any tile with another hiker; no Appetite; uses her action', () => {
    B.planeTicket.energy.forEach((cost, i) => {
      const s = learn(trailGame([['anni', 'anni-trekker'], 'gdog']), 'anni', 'anni-trekker-t2');
      learn(s, 'anni', 'anni-trekker-t3');
      toLevel(s, 'anni', 'anni-trekker-t3', i + 1);
      place(s, 'anni', 'T', { energy: 9, appetite: 9 });
      place(s, 'gdog', 'C');
      expect(validateAction(s, use('anni', 'planeTicket', 'M'))).toMatch(/Choose Gdog/);
      const after = run(s, use('anni', 'planeTicket', 'C'));
      expect(hiker(after, 'anni')).toMatchObject({ tileId: 'C', acted: true });
      expect(hiker(after, 'anni').stats).toMatchObject({ energy: 9 - cost, appetite: 9 });
    });
  });
});

describe('Catie', () => {
  /** Catie with a one-bite Pelmeni, Gdog on her tile. */
  function hungry(stepIds: string[] = [], level = 1): GameState {
    const s = learn(trailGame([['catie', 'catie-hardy'], 'gdog']), 'catie', ...stepIds);
    toLevel(s, 'catie', 'catie-hardy-t1', level);
    place(s, 'catie', 'L', { energy: 5, appetite: 5, morale: 5 });
    place(s, 'gdog', 'L', { appetite: 5 });
    const food = makeItem(s, 'pelmeni', { quality: 3 });
    food.bitesLeft = 1;
    hiker(s, 'catie').inventory.bag.push(food);
    return run(s, { type: 'eat', hikerId: 'catie', itemUid: food.uid });
  }
  const nuggets = (s: GameState, id = 'catie') =>
    hiker(s, id).inventory.bag.find((i) => i.itemId === 'pukedNuggets');

  it('Nugget Puker: the last bite leaves Puked Nuggets of 1, 2, then 3 bites', () => {
    B.nuggetPuker.bites.forEach((bites, i) => {
      const s = hungry([], i + 1);
      expect(nuggets(s)).toMatchObject({ bitesLeft: bites, madeBy: 'catie' });
    });
  });

  it('eating them makes no more; they can’t be given or dropped before III', () => {
    const s = hungry();
    const n = nuggets(s)!;
    const give: Action = { type: 'give', fromId: 'catie', toId: 'gdog', itemUid: n.uid };
    expect(validateAction(s, give)).not.toBeNull();
    expect(
      validateAction(s, { type: 'dropItem', hikerId: 'catie', itemUid: n.uid }),
    ).not.toBeNull();
    const ate = run(s, { type: 'eat', hikerId: 'catie', itemUid: n.uid });
    expect(nuggets(ate)).toBeUndefined();
  });

  it('a full bag: none, and the Trail Log says so', () => {
    const s = trailGame([['catie', 'catie-hardy']]);
    const bag = hiker(s, 'catie').inventory.bag;
    // The last bite frees a slot, so the bag is one over: a shelter waits in it.
    while (bag.length < bagSlots(s, hiker(s, 'catie')).total) {
      bag.push(makeItem(s, 'pelmeni', { quality: 3 }));
    }
    const food = bag[0]!;
    food.bitesLeft = 2;
    const after = run(s, { type: 'eat', hikerId: 'catie', itemUid: food.uid });
    // Not the last bite: nothing yet.
    expect(nuggets(after)).toBeUndefined();
    food.bitesLeft = 1;
    bag.push(makeItem(s, 'pelmeni', { quality: 3 }));
    const full = run(s, { type: 'eat', hikerId: 'catie', itemUid: food.uid });
    expect(nuggets(full)).toBeUndefined();
    expect(full.log.at(-1)).toBeDefined();
    expect(JSON.stringify(full.log.slice(-6))).toContain('bag is full');
  });

  it('Nugget Puker II: eating them gives 1 Morale, then 1 Energy too', () => {
    const one = hungry(['catie-hardy-t2']);
    const m = hiker(one, 'catie').stats.morale;
    const e = hiker(one, 'catie').stats.energy;
    const ate = run(one, { type: 'eat', hikerId: 'catie', itemUid: nuggets(one)!.uid });
    expect(hiker(ate, 'catie').stats.morale).toBe(m + 1);
    expect(hiker(ate, 'catie').stats.energy).toBe(e);
    const two = hungry(['catie-hardy-t2']);
    toLevel(two, 'catie', 'catie-hardy-t2', 2);
    const ate2 = run(two, { type: 'eat', hikerId: 'catie', itemUid: nuggets(two)!.uid });
    expect(hiker(ate2, 'catie').stats.energy).toBe(hiker(two, 'catie').stats.energy + 1);
  });

  it('Nugget Puker III: given away, they give Food Poisoning; then they don’t', () => {
    for (const level of [1, 2]) {
      let s = hungry(['catie-hardy-t2', 'catie-hardy-t3']);
      toLevel(s, 'catie', 'catie-hardy-t3', level);
      const n = nuggets(s)!;
      s = run(s, { type: 'give', fromId: 'catie', toId: 'gdog', itemUid: n.uid });
      s = run(s, { type: 'eat', hikerId: 'gdog', itemUid: n.uid });
      expect(has(s, 'gdog', 'foodPoisoning'), `level ${level}`).toBe(level === 1);
    }
  });

  /** Catie, Gdog and Mom on L; Wink on M. */
  function camp(stepIds: string[] = [], level = 1, step = 'catie-entertainer-t1'): GameState {
    const s = learn(
      trailGame([['catie', 'catie-entertainer'], 'gdog', 'mom', 'grandpaWink']),
      'catie',
      ...stepIds,
    );
    toLevel(s, 'catie', step, level);
    for (const id of ['catie', 'gdog', 'mom']) place(s, id, 'L');
    place(s, 'grandpaWink', 'M');
    return s;
  }
  const xp = (s: GameState, id: string) => hiker(s, id).xp ?? 0;

  it('Language Teacher: everyone sitting with her gets 1, 2, then 3 more XP', () => {
    B.languageTeacher.xp.forEach((more, i) => {
      const s = camp([], i + 1);
      const sat = run(s, sit('catie'), sit('gdog'));
      expect(xp(sat, 'gdog') - xp(s, 'gdog')).toBe(BALANCE.xp.fire + more);
      // Mom isn't sitting.
      expect(xp(sat, 'mom')).toBe(xp(s, 'mom'));
    });
  });

  it('Language Teacher II: sitting makes everyone on her tile Inspired for 1, 2, then 3 phases', () => {
    B.languageTeacherII.phases.forEach((phases, i) => {
      const s = run(camp(['catie-entertainer-t2'], i + 1, 'catie-entertainer-t2'), sit('catie'));
      for (const id of ['catie', 'gdog', 'mom']) {
        const c = hiker(s, id).conditions.find((x) => x.id === 'inspired');
        expect(c?.remaining, id).toBe(phases);
      }
      expect(has(s, 'grandpaWink', 'inspired')).toBe(false);
    });
  });

  it('Family Gathering: every active hiker by the fire on her tile: all Motivated', () => {
    let s = camp(['catie-entertainer-t2', 'catie-entertainer-t3']);
    s = run(s, sit('catie'), sit('gdog'), sit('mom'));
    expect(has(s, 'gdog', 'motivated')).toBe(false);
    place(s, 'grandpaWink', 'L');
    s = run(s, sit('grandpaWink'));
    for (const id of ['catie', 'gdog', 'mom', 'grandpaWink']) {
      expect(has(s, id, 'motivated'), id).toBe(true);
    }
  });
});

describe('Happy and the new Inspired', () => {
  it('Happy: every Morale gain is 1 larger; Inspired: every XP gain doubled', () => {
    const s = trailGame(['gdog', 'mom']);
    place(s, 'gdog', 'L', { morale: 5 });
    addCondition(s, hiker(s, 'gdog'), 'happy', 1, 'days', 'test');
    changeStat(s, hiker(s, 'gdog'), 'morale', 1, 'test');
    expect(hiker(s, 'gdog').stats.morale).toBe(7);
    addCondition(s, hiker(s, 'mom'), 'inspired', 1, 'phases', 'test');
    expect(xpFrom(s, 'mom', 3)).toBe(6);
    expect(xpFrom(s, 'gdog', 3)).toBe(3);
  });

  it('things that gave Inspired give Happy now', () => {
    for (const id of ['butteredNoodles', 'oldSpaghettiFactory']) {
      const s = trailGame(['gdog']);
      const food = makeItem(s, id, { quality: 3 });
      hiker(s, 'gdog').inventory.bag.push(food);
      const ate = run(s, { type: 'eat', hikerId: 'gdog', itemUid: food.uid });
      expect([has(ate, 'gdog', 'happy'), has(ate, 'gdog', 'inspired')], id).toEqual([true, false]);
    }
  });

  it('XP doubling counts once, and Wise III’s ×2 multiplies on top (77, section 5.1)', () => {
    const s = trailGame([['hershal', 'hershal-support'], 'gdog']);
    toLevel(s, 'hershal', 'hershal-support-t1', 3);
    addCondition(s, hiker(s, 'hershal'), 'inspired', 1, 'phases', 'test');
    expect(xpFrom(s, 'hershal', 1)).toBe((1 + 3) * 2);
    learn(s, 'hershal', 'hershal-support-t3');
    expect(xpFrom(s, 'hershal', 1)).toBe((1 + 3) * 2 * 2);
    addCondition(s, hiker(s, 'gdog'), 'inspired', 1, 'phases', 'test');
    expect(xpFrom(s, 'gdog', 1)).toBe(2);
  });

  it('an old save’s Inspired loads as Happy', () => {
    const s = trailGame(['gdog']);
    addCondition(s, hiker(s, 'gdog'), 'happy', 2, 'days', 'test');
    const old = JSON.parse(serialize(s)) as {
      saveVersion: number;
      hikers: { conditions: { id: string }[] }[];
    };
    old.saveVersion = 34;
    for (const c of old.hikers[0]!.conditions) if (c.id === 'happy') c.id = 'inspired';
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const ids = hiker(loaded.state, 'gdog').conditions.map((c) => c.id);
    expect(ids).toContain('happy');
    expect(ids).not.toContain('inspired');
  });
});
