/**
 * Dec 5 (48-hikers-games-and-gallery.md, section 4): Madeline, Ben and Coco.
 * Each step at each level, with chances forced to 0 or 1 where they roll.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../../engine/applyAction';
import { addCondition } from '../../engine/conditions';
import { moveAllCost } from '../../engine/costs';
import { freePrepareSlots, guardNight } from '../../engine/effects';
import { craftSetup, craftTier } from '../../engine/items/craft';
import { outcomeDoes, runNightEvent } from '../../engine/night/nightEvents';
import { scavengeSetup } from '../../engine/scavenge/setup';
import { END, hiker, place, run, toNight, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { Action, GameState } from '../../engine/types';
import { NIGHT_OUTCOMES } from '../nightEvents';
import { ROSTER_BY_ID } from '../roster';
import { atLevel, HIKER_TREES, levelCount, levelsOf, stepLevelOf, STEPS } from './trees';

const T = BALANCE.trails;
const M = T.madeline;
const BEN = T.ben;
const C = T.coco;
const NEW = ['madeline', 'ben', 'coco'] as const;

/** Learns each step once (a second time raises its level). */
function learn(s: GameState, hikerId: string, ...stepIds: string[]): GameState {
  for (const id of stepIds) learnStep(s, hiker(s, hikerId), id);
  return s;
}

/** Raises a learned step to this level. */
function toLevel(s: GameState, hikerId: string, stepId: string, level: number): GameState {
  while (stepLevelOf(hiker(s, hikerId), stepId) < level) learnStep(s, hiker(s, hikerId), stepId);
  return s;
}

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
const has = (s: GameState, id: string, condition: string) =>
  hiker(s, id).conditions.some((c) => c.id === condition);
const stat = (s: GameState, id: string, k: 'energy' | 'appetite' | 'morale') =>
  hiker(s, id).stats[k];

describe('Madeline, Ben and Coco, playable', () => {
  it('their paths, classes, morale types, no old slots', () => {
    const want = { madeline: 3, ben: 3, coco: 2 };
    for (const id of NEW) {
      const trees = HIKER_TREES.find((h) => h.hikerId === id)!;
      expect(trees.trees, id).toHaveLength(want[id]);
      const r = ROSTER_BY_ID.get(id)!;
      expect(r.wip, id).toBeFalsy();
      expect(r.slots, id).toEqual([]);
      expect(r.classes).toEqual(trees.trees.map((t) => t.cls));
    }
    expect(ROSTER_BY_ID.get('madeline')!.classes).toEqual(['support', 'academic', 'follower']);
    expect(ROSTER_BY_ID.get('ben')!.classes).toEqual(['challenger', 'hardy', 'smith']);
    expect(ROSTER_BY_ID.get('coco')!.classes).toEqual(['hardy', 'support']);
    // Ben's Challenger and Hardy paths and both of Coco's have a Tier 4.
    const tiers = (id: string) =>
      HIKER_TREES.find((h) => h.hikerId === id)!.trees.map((t) => t.steps.length);
    expect(tiers('madeline')).toEqual([3, 3, 3]);
    expect(tiers('ben')).toEqual([4, 4, 3]);
    expect(tiers('coco')).toEqual([4, 4]);
  });

  it('the step ids are the Game Text doc’s', () => {
    const ids = NEW.flatMap((id) =>
      HIKER_TREES.find((h) => h.hikerId === id)!.trees.flatMap((t) => t.steps.map((s) => s.id)),
    );
    expect(ids).toEqual([
      ...['support', 'academic', 'follower'].flatMap((p) =>
        [1, 2, 3].map((t) => `madeline-${p}-t${t}`),
      ),
      ...[1, 2, 3, 4].map((t) => `ben-challenger-t${t}`),
      ...[1, 2, 3, 4].map((t) => `ben-hardy-t${t}`),
      ...[1, 2, 3].map((t) => `ben-smith-t${t}`),
      ...[1, 2, 3, 4].map((t) => `coco-hardy-t${t}`),
      ...[1, 2, 3, 4].map((t) => `coco-support-t${t}`),
    ]);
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

  it('Ben’s Smith Path is Wink’s word for word', () => {
    const words = (hikerId: string) =>
      HIKER_TREES.find((h) => h.hikerId === hikerId)!
        .trees.find((t) => t.cls === 'smith')!
        .steps.map((s) => [s.name, atLevel(s, 1).text]);
    expect(words('ben')).toEqual(
      words('grandpaWink').map(([n, t]) => [n, t?.replaceAll('Wink', 'Ben')]),
    );
  });
});

describe('Madeline', () => {
  /** Madeline, Gdog and Mom on L, with the given steps. */
  function office(start: string, steps: string[] = []): GameState {
    const s = trailGame([['madeline', start], 'gdog', 'mom']);
    learn(s, 'madeline', ...steps);
    for (const id of ['madeline', 'gdog', 'mom']) place(s, id, 'L', { morale: 5, energy: 8 });
    return s;
  }

  it('Therapist: once a day, 3 / 2 / 2 Morale for everyone on her tile to gain 1 / 1 / 2', () => {
    for (let l = 1; l <= 3; l++) {
      const s = toLevel(office('madeline-support'), 'madeline', 'madeline-support-t1', l);
      const after = run(s, use('madeline', 'therapy'));
      const cost = M.therapist.morale[l - 1]!;
      const gain = M.therapist.gain[l - 1]!;
      expect(stat(after, 'gdog', 'morale'), `level ${l}`).toBe(5 + gain);
      expect(stat(after, 'madeline', 'morale'), `level ${l}`).toBe(5 - cost + gain);
      expect(hiker(after, 'madeline').acted).toBe(false);
      expect(validateAction(after, use('madeline', 'therapy'))).toMatch(/used up today/);
    }
    const poor = office('madeline-support');
    place(poor, 'madeline', 'L', { morale: 2 });
    expect(validateAction(poor, use('madeline', 'therapy'))).toMatch(/Needs 3 Morale/);
  });

  it('Therapist II: 35 / 50 / 75 / 100% chance every bad condition on her tile loses one of its unit', () => {
    expect(M.therapistII.chance).toEqual([0.35, 0.5, 0.75, 1]);
    const sick = (chance: number) => {
      let after: GameState | undefined;
      withNumbers(M.therapistII.chance, [chance, chance, chance, chance], () => {
        const s = office('madeline-support', ['madeline-support-t2']);
        addCondition(s, hiker(s, 'gdog'), 'bleeding', 3, 'phases', 'test');
        addCondition(s, hiker(s, 'mom'), 'wet', 2, 'days', 'test');
        addCondition(s, hiker(s, 'mom'), 'lucky', 2, 'days', 'test');
        after = run(s, use('madeline', 'therapy'));
      });
      const left = (id: string, c: string) =>
        hiker(after!, id).conditions.find((x) => x.id === c)?.remaining;
      return [left('gdog', 'bleeding'), left('mom', 'wet'), left('mom', 'lucky')];
    };
    expect(sick(1)).toEqual([2, 1, 2]);
    expect(sick(0)).toEqual([3, 2, 2]);
  });

  it('Therapist III: every 2 phases, then Happy too', () => {
    const s = office('madeline-support', ['madeline-support-t2', 'madeline-support-t3']);
    let after = run(s, use('madeline', 'therapy'));
    expect(has(after, 'gdog', 'happy')).toBe(false);
    after = run(after, END);
    place(after, 'madeline', 'L', { morale: 8 });
    expect(validateAction(after, use('madeline', 'therapy'))).toMatch(/ready again next phase/);
    after = run(after, END);
    expect(after.phase).toBe('night');
    after = run(after, use('madeline', 'therapy'));
    expect(after.log.filter((e) => e.kind === 'ability')).toHaveLength(2);

    const happy = toLevel(
      office('madeline-support', ['madeline-support-t2', 'madeline-support-t3']),
      'madeline',
      'madeline-support-t3',
      2,
    );
    const done = run(happy, use('madeline', 'therapy'));
    for (const id of ['madeline', 'gdog', 'mom']) expect(has(done, id, 'happy'), id).toBe(true);
  });

  it('Psychologist: 3 Energy and her action, 2 / 3 / 4 XP for each hiker on her tile', () => {
    for (let l = 1; l <= 3; l++) {
      const s = toLevel(office('madeline-academic'), 'madeline', 'madeline-academic-t1', l);
      const xp = (st: GameState) => ['madeline', 'gdog', 'mom'].map((id) => hiker(st, id).xp);
      const before = xp(s);
      const after = run(s, use('madeline', 'psychologist'));
      expect(xp(after).map((x, i) => x - before[i]!)).toEqual(
        Array(3).fill(M.psychologist.xp[l - 1]),
      );
      expect(stat(after, 'madeline', 'energy')).toBe(8 - M.psychologist.energy);
      expect(hiker(after, 'madeline').acted).toBe(true);
      expect(validateAction(after, use('madeline', 'psychologist'))).toBeTruthy();
    }
  });

  it('Psychologist II: 2, then 1 Energy; then it doesn’t use her action', () => {
    const s = office('madeline-academic', ['madeline-academic-t2']);
    for (let l = 1; l <= 3; l++) {
      const st = toLevel(structuredClone(s), 'madeline', 'madeline-academic-t2', l);
      const after = run(st, use('madeline', 'psychologist'));
      expect(stat(after, 'madeline', 'energy'), `level ${l}`).toBe(
        8 - M.psychologistII.energy[l - 1]!,
      );
      expect(hiker(after, 'madeline').acted, `level ${l}`).toBe(l < M.psychologistII.freeFrom);
    }
    // Her action spent, the lower levels can't be used; the last one can.
    const busy = toLevel(structuredClone(s), 'madeline', 'madeline-academic-t2', 2);
    hiker(busy, 'madeline').acted = true;
    expect(validateAction(busy, use('madeline', 'psychologist'))).toMatch(/already acted/);
    toLevel(busy, 'madeline', 'madeline-academic-t2', 3);
    expect(validateAction(busy, use('madeline', 'psychologist'))).toBeFalsy();
  });

  it('Psychologist II’s words follow Psychologist’s learned level (58, section 11)', () => {
    const two = STEPS.get('madeline-academic-t2')!.step;
    const s = office('madeline-academic', ['madeline-academic-t2']);
    const words = (st: GameState, level = 1) =>
      atLevel(two, level, levelsOf(hiker(st, 'madeline'))).text;
    // Psychologist at Level 1: Level 1's XP.
    expect(words(s)).toBe(
      `Once a day, for ${M.psychologistII.energy[0]} Energy and her turn, ${M.psychologist.xp[0]} XP for each hiker on her tile.`,
    );
    // At Level 3: Level 3's, at every level of Psychologist II.
    toLevel(s, 'madeline', 'madeline-academic-t1', 3);
    expect(words(s)).toContain(`, ${M.psychologist.xp[2]} XP for each hiker`);
    expect(words(s, 3)).toBe(
      `Once a day, for ${M.psychologistII.energy[2]} Energy, ${M.psychologist.xp[2]} XP for each hiker on her tile. It doesn’t use her turn.`,
    );
    // With no hiker known, the step below reads at Level 1.
    expect(atLevel(two, 1).text).toContain(`, ${M.psychologist.xp[0]} XP for each hiker`);
    // And the game gives what the words say.
    const xp = (st: GameState) => hiker(st, 'gdog').xp;
    const before = xp(s);
    expect(xp(run(s, use('madeline', 'psychologist'))) - before).toBe(M.psychologist.xp[2]);
  });

  it('Psychologist III: everyone on her tile Inspired for 1 phase, 2 phases, then a day', () => {
    const want = [
      [1, 'phases'],
      [2, 'phases'],
      [1, 'days'],
    ];
    for (let l = 1; l <= 3; l++) {
      const s = office('madeline-academic', ['madeline-academic-t2', 'madeline-academic-t3']);
      toLevel(s, 'madeline', 'madeline-academic-t3', l);
      const after = run(s, use('madeline', 'psychologist'));
      const c = hiker(after, 'gdog').conditions.find((x) => x.id === 'inspired');
      expect([c?.remaining, c?.unit], `level ${l}`).toEqual(want[l - 1]);
    }
  });

  /** Gdog leads Madeline and others from T to L. */
  function trip(steps: string[] = []): GameState {
    const s = trailGame([['gdog', 'gdog-chef'], ['madeline', 'madeline-follower'], 'mom', 'finn']);
    learn(s, 'madeline', ...steps);
    for (const id of ['gdog', 'madeline', 'mom', 'finn']) place(s, id, 'T', { appetite: 8 });
    return s;
  }
  const all3 = (to: string): Action => ({
    type: 'moveAll',
    hikerId: 'gdog',
    toTileId: to,
    bring: ['madeline', 'mom', 'finn'],
  });
  const leaderAppetite = (s: GameState, bring: string[]) =>
    moveAllCost(s, 'gdog', 'L', bring)!.find((c) => c.hikerId === 'gdog')!.cost.appetite;

  it('Family Trip: with 3 others the mover pays 1 less; level 2: with 2 or more', () => {
    const plain = trailGame([['gdog', 'gdog-chef'], 'mom', 'finn', 'ellie']);
    const base3 = leaderAppetite(plain, ['mom', 'finn', 'ellie']);
    const base2 = leaderAppetite(plain, ['mom', 'finn']);
    const s = trip();
    expect(leaderAppetite(s, ['madeline', 'mom', 'finn'])).toBe(base3 - M.familyTrip.discount);
    expect(leaderAppetite(s, ['madeline', 'mom'])).toBe(base2);
    toLevel(s, 'madeline', 'madeline-follower-t1', 2);
    expect(leaderAppetite(s, ['madeline', 'mom'])).toBe(base2 - M.familyTrip.discount);
    // Paid as shown.
    const after = run(s, {
      type: 'moveAll',
      hikerId: 'gdog',
      toTileId: 'L',
      bring: ['madeline', 'mom'],
    });
    expect(stat(after, 'gdog', 'appetite')).toBe(8 - (base2 - M.familyTrip.discount));
  });

  it('Family Trip II: the others brought gain 1 Appetite, with a 25%, then 50% chance of 1 more', () => {
    expect(M.familyTripII.more).toEqual([0, 0.25, 0.5]);
    const go = (steps: string[], more: number, level: number) => {
      let after: GameState | undefined;
      withNumbers(M.familyTripII.more, [0, more, more], () => {
        const s = trip(steps);
        if (steps.length) toLevel(s, 'madeline', 'madeline-follower-t2', level);
        after = run(s, all3('L'));
      });
      return after!;
    };
    const base = go([], 0, 1);
    const gained = (s: GameState, id: string) =>
      stat(s, id, 'appetite') - stat(base, id, 'appetite');
    const t2 = ['madeline-follower-t2'];
    expect(gained(go(t2, 1, 1), 'mom')).toBe(M.familyTripII.appetite);
    expect(gained(go(t2, 1, 2), 'mom')).toBe(M.familyTripII.appetite + 1);
    expect(gained(go(t2, 0, 3), 'finn')).toBe(M.familyTripII.appetite);
    // The leader and Madeline herself gain nothing from it.
    const g = go(t2, 1, 3);
    expect([gained(g, 'gdog'), gained(g, 'madeline')]).toEqual([0, 0]);
  });

  it('Family Trip III: once a day, then once a phase, that Move All leaves the leader their action', () => {
    const s = trip(['madeline-follower-t2', 'madeline-follower-t3']);
    // Topped up before each move, so Hungry never stops the group.
    const go = (st: GameState, to: string) => {
      for (const id of ['gdog', 'madeline', 'mom', 'finn']) {
        place(st, id, hiker(st, id).tileId, { appetite: 8 });
      }
      return run(st, all3(to));
    };
    let after = go(s, 'L');
    expect(hiker(after, 'gdog').acted).toBe(false);
    // Brought along, the others used their actions; back again next phase, once a day.
    after = run(after, END);
    after = go(after, 'T');
    expect(hiker(after, 'gdog').acted).toBe(true);
    const twice = toLevel(
      trip(['madeline-follower-t2', 'madeline-follower-t3']),
      'madeline',
      'madeline-follower-t3',
      2,
    );
    let b = go(twice, 'L');
    b = go(run(b, END), 'T');
    expect(hiker(b, 'gdog').acted).toBe(false);
  });
});

describe('Ben', () => {
  /** Ben, Gdog and Mom on L (from T), with a minigame challenge open there at this tier. */
  function challenged(steps: string[], tier: number): GameState {
    const s = trailGame([['ben', 'ben-challenger'], 'gdog', 'mom'], { challenges: true });
    learn(s, 'ben', ...steps);
    for (const id of ['ben', 'gdog', 'mom']) {
      place(s, id, 'L', { energy: 9 });
      hiker(s, id).cameFrom = 'T';
      hiker(s, id).acted = true;
    }
    return run(s, open(tier));
  }
  const open = (tier: number): Action => ({
    type: 'debug',
    op: { kind: 'openChallenge', cardId: 'bee-attack', tileId: 'L', tier },
  });
  const pass = (...ids: string[]): Action => ({
    type: 'resolveMinigameChallenge',
    outcome: { passed: ids, order: ['ben', 'gdog', 'mom'] },
    spent: [],
  });

  it('Dare Devil: after beating Tier III or higher, 50 / 75 / 100% Motivated for a day, once a day', () => {
    expect(BEN.dareDevil.chance).toEqual([0.5, 0.75, 1]);
    withNumbers(BEN.dareDevil.chance, [1, 1, 1], () => {
      const won = run(challenged([], 3), pass('ben'));
      expect(hiker(won, 'ben').conditions.find((c) => c.id === 'motivated')?.unit).toBe('days');
      expect(has(run(challenged([], 2), pass('ben')), 'ben', 'motivated')).toBe(false);
      expect(has(run(challenged([], 3), pass('gdog')), 'ben', 'motivated')).toBe(false);
      // Once a day: a second Tier III pass that day does nothing.
      const again = won;
      again.hikers.forEach(
        (h) => (h.conditions = h.conditions.filter((c) => c.id !== 'motivated')),
      );
      const second = run(again, open(3), pass('ben'));
      expect(has(second, 'ben', 'motivated')).toBe(false);
    });
    withNumbers(BEN.dareDevil.chance, [0, 0, 0], () => {
      expect(has(run(challenged([], 3), pass('ben')), 'ben', 'motivated')).toBe(false);
    });
  });

  it('Dare Devil II: another turn for Ben; level 2, for everyone who passed with him', () => {
    const one = run(challenged(['ben-challenger-t2'], 3), pass('ben', 'gdog'));
    expect([hiker(one, 'ben').acted, hiker(one, 'gdog').acted]).toEqual([false, true]);
    const s = toLevel(challenged(['ben-challenger-t2'], 4), 'ben', 'ben-challenger-t2', 2);
    const two = run(s, pass('ben', 'gdog'));
    expect(['ben', 'gdog', 'mom'].map((id) => hiker(two, id).acted)).toEqual([false, false, true]);
    // Not below Tier III.
    const low = run(challenged(['ben-challenger-t2'], 2), pass('ben'));
    expect(hiker(low, 'ben').acted).toBe(true);
  });

  it('Dare Devil III: a free Prepare slot at Tier III or higher', () => {
    const steps = ['ben-challenger-t2', 'ben-challenger-t3'];
    const at = (tier: number) => {
      const s = challenged(steps, tier);
      return freePrepareSlots(s, [hiker(s, 'ben')])?.count ?? 0;
    };
    expect([at(2), at(3), at(5)]).toEqual([
      0,
      BEN.dareDevilIII.freeSlots,
      BEN.dareDevilIII.freeSlots,
    ]);
  });

  it('Dare Devil IV: once a phase, then twice a phase', () => {
    const steps = ['ben-challenger-t2', 'ben-challenger-t3', 'ben-challenger-t4'];
    const turns = (level: number) => {
      let s = toLevel(challenged(steps, 3), 'ben', 'ben-challenger-t4', level);
      let n = 0;
      for (let k = 0; k < 3; k++) {
        hiker(s, 'ben').acted = true;
        s = run(s, ...(k ? [open(3)] : []), pass('ben'));
        if (!hiker(s, 'ben').acted) n++;
      }
      return n;
    };
    expect([turns(1), turns(2)]).toEqual([1, 2]);
  });

  /**
   * Ben with others on R as a new phase starts: Morale gained or lost, next to
   * the same phase with Ben on his Challenger Path (no Brat). Morale types act too.
   */
  function crowd(others: number, steps: string[] = [], level = 1, step = 'ben-hardy-t1') {
    const make = (start: string) => {
      const s = trailGame([['ben', start], 'gdog', 'mom', 'finn']);
      if (start === 'ben-hardy') {
        learn(s, 'ben', ...steps);
        toLevel(s, 'ben', step, level);
      }
      for (const id of ['ben', 'gdog', 'mom', 'finn']) place(s, id, 'R', { morale: 5 });
      for (const id of ['gdog', 'mom', 'finn'].slice(others)) place(s, id, 'L');
      return run(s, END);
    };
    const brat = make('ben-hardy');
    const plain = make('ben-challenger');
    const d = (id: string) => stat(brat, id, 'morale') - stat(plain, id, 'morale');
    return { ben: d('ben'), gdog: d('gdog') };
  }

  it('Brat: each phase on a tile with 3 others, their Morale −2 / −2 / −1 / −1 and his +1 / +2 / +2 / +3', () => {
    for (let l = 1; l <= 4; l++) {
      expect(crowd(3, [], l), `level ${l}`).toEqual({
        ben: BEN.brat.gain[l - 1],
        gdog: -BEN.brat.loss[l - 1]!,
      });
    }
    expect(crowd(2)).toEqual({ ben: 0, gdog: 0 });
  });

  it('Brat II: with 2 others, then with 1', () => {
    const steps = ['ben-hardy-t2', 'ben-hardy-t3', 'ben-hardy-t4'];
    const top = { ben: BEN.brat.gain[0], gdog: -BEN.brat.loss[0]! };
    expect(crowd(2, steps, 1, 'ben-hardy-t4')).toEqual(top);
    expect(crowd(1, steps, 1, 'ben-hardy-t4')).toEqual({ ben: 0, gdog: 0 });
    expect(crowd(1, steps, 2, 'ben-hardy-t4')).toEqual(top);
  });

  it('Willpower: once a phase, Morale for Energy and Appetite at its five levels; not his action', () => {
    const W = BEN.willpower;
    for (let l = 1; l <= 5; l++) {
      const s = learn(trailGame([['ben', 'ben-hardy']]), 'ben', 'ben-hardy-t2');
      toLevel(s, 'ben', 'ben-hardy-t2', l);
      place(s, 'ben', 'L', { morale: 8, energy: 3, appetite: 3 });
      const after = run(s, use('ben', 'willpower'));
      expect(
        [
          stat(after, 'ben', 'morale'),
          stat(after, 'ben', 'energy'),
          stat(after, 'ben', 'appetite'),
        ],
        `level ${l}`,
      ).toEqual([8 - W.morale[l - 1]!, 3 + W.energy[l - 1]!, 3 + W.appetite[l - 1]!]);
      expect(hiker(after, 'ben').acted).toBe(false);
      expect(validateAction(after, use('ben', 'willpower'))).toMatch(/used up this phase/);
    }
  });

  it('Willpower II: +1, +1, +2, +2 Luck at 10 Morale; Motivated after it from level 2; his tile at 4', () => {
    const at = (level: number, morale: number) => {
      const s = learn(
        trailGame([['ben', 'ben-hardy'], 'gdog']),
        'ben',
        'ben-hardy-t2',
        'ben-hardy-t3',
      );
      toLevel(s, 'ben', 'ben-hardy-t3', level);
      place(s, 'ben', 'L', { morale });
      place(s, 'gdog', 'L');
      return s;
    };
    const plain = learn(trailGame([['ben', 'ben-hardy'], 'gdog']), 'ben', 'ben-hardy-t2');
    place(plain, 'ben', 'L', { morale: 10 });
    const base = scavengeSetup(plain, hiker(plain, 'ben')).luck;
    for (let l = 1; l <= 4; l++) {
      const s = at(l, 10);
      expect(scavengeSetup(s, hiker(s, 'ben')).luck - base, `level ${l}`).toBe(
        BEN.willpowerII.luck[l - 1],
      );
      expect(craftSetup(s, hiker(s, 'ben'), 'tool').luck).toBeGreaterThan(
        craftSetup(plain, hiker(plain, 'ben'), 'tool').luck,
      );
      const used = run(s, use('ben', 'willpower'));
      expect([has(used, 'ben', 'motivated'), has(used, 'gdog', 'motivated')], `level ${l}`).toEqual(
        [l >= 2, l >= 4],
      );
    }
    const low = at(1, 9);
    place(plain, 'ben', 'L', { morale: 9 });
    expect(scavengeSetup(low, hiker(low, 'ben')).luck).toBe(
      scavengeSetup(plain, hiker(plain, 'ben')).luck,
    );
  });

  it('the Smith Path: Tier II, III and IV tools', () => {
    const s = trailGame([['ben', 'ben-smith']]);
    expect(craftTier(s, hiker(s, 'ben'), 'tool')).toBe(2);
    learn(s, 'ben', 'ben-smith-t2');
    expect(craftTier(s, hiker(s, 'ben'), 'tool')).toBe(3);
    learn(s, 'ben', 'ben-smith-t3');
    expect(craftTier(s, hiker(s, 'ben'), 'tool')).toBe(4);
    expect(craftTier(s, hiker(s, 'ben'), 'food')).toBeLessThan(2);
  });
});

describe('Coco', () => {
  /** Coco starting on a path, with Gdog beside her, on L. */
  function cat(start: string, steps: string[] = []): GameState {
    const s = trailGame([['coco', start], 'gdog']);
    learn(s, 'coco', ...steps);
    for (const id of ['coco', 'gdog']) place(s, id, 'L', { energy: 6 });
    return s;
  }
  const luck = (s: GameState) => scavengeSetup(s, hiker(s, 'coco')).luck;

  it('Nocturnal: +1, then +2 Luck, only at night', () => {
    const plainDay = cat('coco-support');
    const day = cat('coco-hardy');
    expect(luck(day)).toBe(luck(plainDay));
    const plainNight = toNight(cat('coco-support'));
    for (let l = 1; l <= 2; l++) {
      const night = toNight(toLevel(cat('coco-hardy'), 'coco', 'coco-hardy-t1', l));
      expect(luck(night) - luck(plainNight), `level ${l}`).toBe(C.nocturnal.luck[l - 1]);
      expect(craftSetup(night, hiker(night, 'coco'), 'tool').luck).toBeGreaterThan(
        craftSetup(plainNight, hiker(plainNight, 'coco'), 'tool').luck,
      );
    }
  });

  it('Nocturnal II: a 25 / 50 / 75 / 100% chance a night without sleep costs her no Energy', () => {
    expect(C.nocturnalII.chance).toEqual([0.25, 0.5, 0.75, 1]);
    const night = (chance: number) => {
      let after: GameState | undefined;
      withNumbers(C.nocturnalII.chance, [chance, chance, chance, chance], () => {
        after = run(toNight(cat('coco-hardy', ['coco-hardy-t2'])), END);
      });
      return after!;
    };
    const free = night(1);
    const paid = night(0);
    expect(stat(free, 'coco', 'energy') - stat(paid, 'coco', 'energy')).toBe(
      BALANCE.night.noSleepEnergy,
    );
    expect(stat(free, 'gdog', 'energy')).toBe(stat(paid, 'gdog', 'energy'));
    expect(free.log.some((e) => e.kind === 'trait' && e.trait === 'Nocturnal II')).toBe(true);
  });

  it('Nocturnal III: Motivated when the night begins', () => {
    const s = cat('coco-hardy', ['coco-hardy-t2', 'coco-hardy-t3']);
    expect(has(s, 'coco', 'motivated')).toBe(false);
    const night = toNight(s);
    expect(has(night, 'coco', 'motivated')).toBe(true);
    expect(has(night, 'gdog', 'motivated')).toBe(false);
  });

  it('Nocturnal IV: another turn at night, once', () => {
    const s = toNight(cat('coco-hardy', ['coco-hardy-t2', 'coco-hardy-t3', 'coco-hardy-t4']));
    hiker(s, 'coco').conditions = hiker(s, 'coco').conditions.filter((c) => c.id !== 'motivated');
    place(s, 'coco', 'L', { energy: 9 }); // Not Fatigued, so she can keep watch.
    let after = run(s, { type: 'keepWatch', hikerId: 'coco' });
    expect(hiker(after, 'coco').acted).toBe(false);
    after = run(after, { type: 'sleep', hikerId: 'coco' });
    expect(hiker(after, 'coco').acted).toBe(true);
    // Not in the day.
    const day = cat('coco-hardy', ['coco-hardy-t2', 'coco-hardy-t3', 'coco-hardy-t4']);
    expect(hiker(run(day, { type: 'tend', hikerId: 'coco' }), 'coco').acted).toBe(true);
  });

  it('what each night outcome does that a guard can stop', () => {
    const does = (tier: 1 | 2 | 3, id: string) =>
      outcomeDoes(NIGHT_OUTCOMES[tier].find((o) => o.id === id)!).sort();
    expect(does(1, 'stealResources')).toEqual(['resources']);
    expect(does(1, 'swapResources')).toEqual(['resources']);
    expect(does(2, 'stealItem')).toEqual(['items']);
    expect(does(2, 'injury')).toEqual(['injuries']);
    expect(does(1, 'condition')).toEqual(['conditions']);
    expect(does(1, 'stealCaps')).toEqual([]);
    expect(does(1, 'wearOne')).toEqual([]);
  });

  it('Mouser: resources, then items; II: injuries, then conditions; III: the tiles next to her', () => {
    const guards = (s: GameState, target: string) =>
      (['resources', 'items', 'injuries', 'conditions'] as const).filter(
        (g) => !!guardNight(structuredClone(s), hiker(s, target), [g]),
      );
    const one = cat('coco-support');
    expect(guards(one, 'gdog')).toEqual(['resources']);
    expect(guards(one, 'coco')).toEqual(['resources']);
    expect(guards(toLevel(one, 'coco', 'coco-support-t1', 2), 'gdog')).toEqual([
      'resources',
      'items',
    ]);
    const two = toLevel(cat('coco-support', ['coco-support-t2']), 'coco', 'coco-support-t1', 2);
    expect(guards(two, 'gdog')).toEqual(['resources', 'items', 'injuries']);
    toLevel(two, 'coco', 'coco-support-t2', 2);
    expect(guards(two, 'gdog')).toEqual(['resources', 'items', 'injuries', 'conditions']);
    // Next door: only from Mouser III.
    place(two, 'gdog', 'M');
    expect(guards(two, 'gdog')).toEqual([]);
    learn(two, 'coco', 'coco-support-t3');
    expect(guards(two, 'gdog')).toHaveLength(4);
    place(two, 'gdog', 'C');
    expect(guards(two, 'gdog')).toHaveLength(4);
    place(two, 'gdog', 'R');
    expect(guards(two, 'gdog')).toEqual([]);
  });

  it('Mouser IV: Coco gains 1 Energy; then the hiker it saved too; then 2 each', () => {
    const want = [
      [1, 0],
      [1, 1],
      [2, 2],
    ];
    for (let l = 1; l <= 3; l++) {
      const s = cat('coco-support', ['coco-support-t2', 'coco-support-t3', 'coco-support-t4']);
      toLevel(s, 'coco', 'coco-support-t4', l);
      guardNight(s, hiker(s, 'gdog'), ['resources']);
      expect([stat(s, 'coco', 'energy') - 6, stat(s, 'gdog', 'energy') - 6], `level ${l}`).toEqual(
        want[l - 1],
      );
    }
  });

  it('a guarded night event: the hiker isn’t hit, and the Trail Log says who kept it away', () => {
    let stopped = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = trailGame([['coco', 'coco-support'], 'gdog'], { seed, nightEvents: true });
      learn(s, 'coco', 'coco-support-t2');
      toLevel(s, 'coco', 'coco-support-t1', 2);
      toLevel(s, 'coco', 'coco-support-t2', 2);
      for (const id of ['coco', 'gdog']) place(s, id, 'L');
      hiker(s, 'gdog').inventory.resources = { wood: 3 };
      s.debugNight = { tier: 1, hit: 'gdog' };
      runNightEvent(s);
      const night = s.log.findLast((e) => e.kind === 'nightEvent');
      const kept = s.log.some(
        (e) => e.kind === 'trait' && e.trait === 'Mouser II' && e.text.includes('Gdog'),
      );
      if (night?.kind === 'nightEvent' && kept) {
        stopped++;
        expect(night.hits.some((h) => h.hikerId === 'gdog')).toBe(false);
        expect(hiker(s, 'gdog').inventory.resources.wood).toBe(3);
      }
    }
    expect(stopped).toBeGreaterThan(0);
  });
});
