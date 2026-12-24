/**
 * Dec 22, part 4 (85-holiday-hikers-skill-trails.md): Grammy Clause's, Lelf's,
 * Redolph's and the Grinch's Skill Trails, each step and level, their words,
 * and older saves. Presents themselves are in
 * src/engine/items/presents.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../../engine/applyAction';
import { moveAllCost, moveCost } from '../../engine/costs';
import {
  farMoveAll,
  fireHook,
  giveTag,
  guardNight,
  moraleLuckOf,
  presentOpening,
  presentRecipesFor,
} from '../../engine/effects';
import { bagSlots, resourceLimit } from '../../engine/inventory';
import { fullCounters, makeItem } from '../../engine/items/make';
import { makePresent } from '../../engine/items/presents';
import { moraleNow } from '../../engine/morale';
import { offTrailTargets } from '../../engine/offTrail';
import { seedRng } from '../../engine/rng';
import { deserialize, SAVE_VERSION, serialize } from '../../engine/save';
import { dealCards } from '../../engine/scavenge/deal';
import { scavengeSetup } from '../../engine/scavenge/setup';
import { END, hiker, nextMorning, place, run, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { Action, GameState, ItemInstance, PresentInside, TileId } from '../../engine/types';
import { CHALLENGES } from '../challenges';
import { treeName } from '../classes';
import { CONDITIONS } from '../conditions';
import { lockOf } from '../hikerLocks';
import { ITEMS } from '../items';
import { ADVENT_CHOCOLATE } from '../items/adventChocolate';
import { insideOf, PRESENT_ID } from '../items/presents';
import { ROSTER_BY_ID, voiceOf } from '../roster';
import { atLevel, HIKER_TREES, levelCount, stepLevelOf, STEPS } from './trees';
import { DEC22 as S } from './treesDec22';

const R = BALANCE.trails.redolf;
const L = BALANCE.trails.lelf;
const FOUR = ['grammyClause', 'lelf', 'redolf', 'grinch'] as const;

/** A step to this level, with the steps below it on its path learned once. */
function learn(s: GameState, id: string, stepId: string, level = 1): GameState {
  const h = hiker(s, id);
  const path = HIKER_TREES.find((t) => t.hikerId === id)!.trees.find((t) =>
    t.steps.some((x) => x.id === stepId),
  )!;
  for (const step of path.steps) {
    const want = step.id === stepId ? level : 1;
    while (stepLevelOf(h, step.id) < want) learnStep(s, h, step.id);
    if (step.id === stepId) break;
  }
  return s;
}

/** Runs `fn` with a BALANCE list set to these numbers, then puts them back. */
function withNumbers(list: readonly number[], value: number, fn: () => void) {
  const arr = list as number[];
  const before = [...arr];
  arr.fill(value);
  try {
    fn();
  } finally {
    before.forEach((v, i) => (arr[i] = v));
  }
}

function give(s: GameState, id: string, inside: Partial<PresentInside> = {}): string {
  const p = makePresent(s, { color: 'red', tier: 1, quality: 3, ...inside });
  hiker(s, id).inventory.bag.push(p);
  return p.uid;
}

const openFor = (s: GameState, id: string, inside: Partial<PresentInside> = {}): GameState => {
  const itemUid = give(s, id, inside);
  return run(s, { type: 'openPresent', hikerId: id, itemUid });
};

const bag = (s: GameState, id: string) => hiker(s, id).inventory.bag;
const morale = (s: GameState, id: string) => hiker(s, id).stats.morale;
const game = (path: string, others: string[] = ['mom', 'wyatt', 'finn'], seed = 3) => {
  const id = path.split('-')[0]!;
  const s = trailGame([[id, path], ...others], { seed });
  for (const h of s.hikers) place(s, h.id, 'T', { energy: 7, appetite: 7, morale: 5 });
  return s;
};

describe('the roster (1)', () => {
  it('the four are playable: no slots, their classes, Morale types and path names', () => {
    const of = FOUR.map((id) => {
      const r = ROSTER_BY_ID.get(id)!;
      const t = HIKER_TREES.find((h) => h.hikerId === id)!;
      expect(r.wip, id).toBeFalsy();
      expect(r.slots, id).toEqual([]);
      expect(lockOf(id, [], false)).toBe('locked');
      expect(t.trees.every((x) => x.steps.length === 4)).toBe(true);
      expect([...new Set(t.trees.map((x) => x.cls))]).toEqual(r.classes);
      return [r.name, t.moraleType, r.classes, t.trees.map((x) => x.name ?? treeName(x.cls))];
    });
    expect(of).toEqual([
      [
        'Grammy Clause',
        'ambivert',
        ['crafter', 'jack'],
        ['Red Present Path', 'Yellow Present Path', 'Jack Path'],
      ],
      [
        'Lelf',
        'ambivert',
        ['support', 'scavenger', 'chef'],
        ['Support Path', 'Scavenger Path', 'Chef Path'],
      ],
      [
        'Redolph',
        'foody',
        ['leader', 'scout', 'packer'],
        ['Leader Path', 'Scout Path', 'Packer Path'],
      ],
      ['Grinch', 'stinky', ['hardy'], ['Feaster Path', 'Slop Lover Path', 'Grouch Path']],
    ]);
  });

  it('each has a voice', () => {
    for (const id of FOUR)
      expect(voiceOf({ characterId: id, family: ROSTER_BY_ID.get(id)!.family }), id).toBeTruthy();
  });

  it('every step’s words at every level, with no brackets', () => {
    const rows: string[] = [];
    for (const id of FOUR) {
      for (const t of HIKER_TREES.find((h) => h.hikerId === id)!.trees) {
        for (const step of t.steps) {
          for (let l = 1; l <= levelCount(step); l++) {
            const w = atLevel(step, l);
            const text = w.text ?? `ON: ${w.on} OFF: ${w.off}`;
            expect(text, `${step.id} ${l}`).not.toMatch(/[[\]{}]|undefined/);
            for (const c of w.changed ?? []) expect(text, `${step.id} ${l}`).toContain(c);
            rows.push(`${step.name} ${l}: ${text} [${(w.changed ?? []).join(' | ')}]`);
          }
        }
      }
    }
    expect(rows).toMatchSnapshot();
  });
});

describe('Grammy Clause (3)', () => {
  const recipes = (s: GameState) => presentRecipesFor(s, hiker(s, 'grammyClause'));

  it('Red Present IV: 1, then 2 rows of another type, on every tier', () => {
    const s = game('grammyClause-red');
    expect(recipes(s).map((r) => r.kept)).toEqual([undefined]);
    learn(s, 'grammyClause', S.redIV, 1);
    expect(recipes(s).map((r) => r.kept)).toEqual([{ rows: 1 }, { rows: 1 }, { rows: 1 }]);
    learn(s, 'grammyClause', S.redIV, 2);
    expect(recipes(s).map((r) => r.kept?.rows)).toEqual([2, 2, 2]);
  });

  it('Yellow Present: a tier higher at 0, 25, 25, 50% for 10, 10, 8, 8 Morale', () => {
    const at = [1, 2, 3, 4].map((l) => {
      const s = learn(game('grammyClause-yellow'), 'grammyClause', S.yellow, l);
      return recipes(s)[0]!.kept?.higher;
    });
    expect(at).toEqual([
      undefined,
      { chance: 0.25, morale: 10 },
      { chance: 0.25, morale: 8 },
      { chance: 0.5, morale: 8 },
    ]);
  });

  it('Yellow Present II and III: 1 more item each at 10, then 8 Morale; IV: a grid', () => {
    const s = learn(game('grammyClause-yellow'), 'grammyClause', S.yellowIII);
    expect(recipes(s)[0]!.kept).toEqual({ extras: [10, 10] });
    learn(s, 'grammyClause', S.yellowII, 2);
    learn(s, 'grammyClause', S.yellowIII, 2);
    expect(recipes(s)[2]!.kept).toEqual({ extras: [8, 8] });
    learn(s, 'grammyClause', S.yellowIV);
    expect(recipes(s)[0]!.kept?.grid).toBe('one');
    learn(s, 'grammyClause', S.yellowIV, 2);
    expect(recipes(s)[0]!.kept?.grid).toBe('rows');
  });

  it('Purple Present IV: a good condition for 1 phase, 2 phases, 1 day', () => {
    const at = [1, 2, 3].map((l) => {
      const s = learn(game('grammyClause-jack'), 'grammyClause', S.purpleIV, l);
      return recipes(s)[0]!.kept?.good;
    });
    expect(at).toEqual([
      { n: 1, unit: 'phases' },
      { n: 2, unit: 'phases' },
      { n: 1, unit: 'days' },
    ]);
  });
});

describe('Lelf: Present Peeker (4.1)', () => {
  const peek = (stepId: string, level: number) =>
    learn(game('lelf-support'), 'lelf', stepId, level);

  it('1 Energy, then 0; 0, 0, 1, 2, 2 Morale; and 1 for her tile at Level 5', () => {
    const at = [1, 2, 3, 4, 5].map((l) => {
      const s = peek(S.peeker, l);
      place(s, 'wyatt', 'L');
      const after = openFor(s, 'lelf');
      return [
        7 - hiker(after, 'lelf').stats.energy,
        morale(after, 'lelf') - 5,
        morale(after, 'mom') - 5,
        morale(after, 'wyatt') - 5,
      ];
    });
    expect(at).toEqual([
      [1, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 1, 0, 0],
      [0, 2, 0, 0],
      [0, 2, 1, 0],
    ]);
  });

  it('II: 5, 10, 15 XP; III: 1, 2, 3 more flips; IV: 1 more card from a Red or Purple one', () => {
    const xp = [1, 2, 3].map((l) => {
      const s = peek(S.peekerII, l);
      return openFor(s, 'lelf').party!.xp - s.party!.xp;
    });
    expect(xp).toEqual([5, 10, 15]);
    const flips = [1, 2, 3].map((l) => openFor(peek(S.peekerIII, l), 'lelf').crafting!.flips);
    expect(flips).toEqual([4, 5, 6]);
    const keeps = (['red', 'purple', 'green'] as const).map(
      (color) => openFor(peek(S.peekerIV, 1), 'lelf', { color }).crafting!.present!.keeps,
    );
    expect(keeps).toEqual([2, 2, 1]);
  });

  it('only for hers: anyone else opens one as usual', () => {
    const after = openFor(peek(S.peekerIV, 1), 'mom');
    expect(7 - hiker(after, 'mom').stats.energy).toBe(2);
    expect([after.crafting!.flips, after.crafting!.present!.keeps]).toEqual([3, 1]);
  });
});

describe('Lelf: Little Labourer and Wittle Workshop (4.2, 4.3)', () => {
  const work = (stepId: string, level: number) => {
    const s = learn(game('lelf-scavenger'), 'lelf', stepId, level);
    place(s, 'lelf', 'L');
    return s;
  };
  const setup = (s: GameState) => scavengeSetup(s, hiker(s, 'lelf'));

  it('Choice cards ×2, then ×3, and Picks of the Wild at Level 3, only with a Present', () => {
    expect(setup(work(S.labourer, 3)).typeWeight?.choice ?? 1).toBe(1);
    const at = [1, 2, 3].map((l) => {
      const s = work(S.labourer, l);
      give(s, 'lelf');
      const x = setup(s);
      return [x.typeWeight?.choice, x.typeWeight?.choiceX2, !!x.choiceWild];
    });
    expect(at).toEqual([
      [2, 2, false],
      [3, 3, false],
      [3, 3, true],
    ]);
  });

  /** Every Choice card in a few deals. */
  const choices = (s: GameState) => {
    const input = { ...setup(s), count: 12 };
    return Array.from({ length: 60 }, (_, i) => dealCards(seedRng(i + 1), input))
      .flat()
      .filter((c) => c.type === 'choice' || c.type === 'pickOfTheWild');
  };

  it('Level 3’s Choice cards pick from every resource', () => {
    const s = work(S.labourer, 3);
    give(s, 'lelf');
    const cards = choices(s);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((c) => c.type === 'pickOfTheWild' && c.pick?.from === 'all')).toBe(true);
  });

  it('II, switched off: what she picks comes ×2, or ×3 at 25, 50, 75% from Level 2', () => {
    const s = work(S.labourerII, 1);
    give(s, 'lelf');
    expect(setup(s).pickTimes).toBeUndefined();
    const off = run(s, { type: 'toggleTrait', hikerId: 'lelf', traitId: S.labourerII });
    expect(setup(off).pickTimes).toEqual({ times: 2, more: 0 });
    expect(setup(off).typeWeight?.choice ?? 1).toBe(1);
    const once = choices(off);
    expect(once.length).toBeGreaterThan(0);
    expect(new Set(once.map((c) => c.pick?.each))).toEqual(new Set([2]));
    learn(off, 'lelf', S.labourerII, 4);
    expect(setup(off).pickTimes).toEqual({ times: 2, more: 0.75 });
    expect(new Set(choices(off).map((c) => c.pick?.each))).toEqual(new Set([2, 3]));
    // Without a Present it does nothing.
    bag(off, 'lelf').length = 0;
    expect(setup(off).pickTimes).toBeUndefined();
  });

  it('Wittle Workshop: the Green recipe, 2, 1, 1, 0 Quality less and 0, 0, 1, 1 resources fewer', () => {
    const at = [1, 2, 3, 4].map((l) => {
      const s = work(S.workshop, l);
      const [r, ...rest] = presentRecipesFor(s, hiker(s, 'lelf'));
      expect(rest).toEqual([]);
      return [r!.color, r!.drop, r!.cost.kind === 'green' && r!.cost.less];
    });
    expect(at).toEqual([
      ['green', 2, 0],
      ['green', 1, 0],
      ['green', 1, 1],
      ['green', 0, 1],
    ]);
  });

  it('III: 1, then 2 random resources on opening a Present', () => {
    const got = [1, 2].map((l) => {
      const after = openFor(work(S.labourerIII, l), 'lelf');
      return Object.values(hiker(after, 'lelf').inventory.resources).reduce<number>(
        (n, x) => n + (x ?? 0),
        0,
      );
    });
    expect(got).toEqual([1, 2]);
  });
});

describe('Lelf: Advent Calendar (4.4, 4.5)', () => {
  const chef = (stepId: string, level: number, seed = 3) =>
    learn(game('lelf-chef', ['mom', 'wyatt'], seed), 'lelf', stepId, level);
  const chocolates = (s: GameState, id: string) =>
    bag(s, id).filter((i) => i.itemId === ADVENT_CHOCOLATE);
  /** Chocolates of many mornings, without a hike's nights. */
  const many = (s: GameState, n = 150): ItemInstance[] =>
    Array.from({ length: n }, () => {
      bag(s, 'lelf').length = 0;
      fireHook(s, hiker(s, 'lelf'), 'onStartOfDay');
      return chocolates(s, 'lelf')[0]!;
    });

  it('one in Lelf’s bag each morning', () => {
    const s = nextMorning(chef(S.advent, 1));
    expect(chocolates(s, 'lelf')).toHaveLength(1);
    expect(chocolates(s, 'mom')).toHaveLength(0);
  });

  it('every Quality as likely, whatever the Luck', () => {
    const s = chef(S.advent, 1);
    hiker(s, 'lelf').stats.morale = 10;
    const all = many(s, 500);
    for (const q of [1, 2, 3, 4, 5]) {
      const n = all.filter((c) => (c.quality ?? 3) === q).length;
      expect(n, `Quality ${q}`).toBeGreaterThan(65);
      expect(n, `Quality ${q}`).toBeLessThan(140);
    }
    expect(new Set(all.map((c) => c.colorway)).size).toBe(6);
  });

  it('Appetite 0, 1, 1, 0, 1 by Quality; bad conditions at 1 and 2, none at 3, good at 4 and 5', () => {
    const rows = [1, 2, 3, 4].map((level) => {
      const all = many(chef(S.advent, level));
      return [1, 2, 3, 4, 5].map((q) => {
        const these = all.filter((c) => (c.quality ?? 3) === q).map((c) => c.chocolate!);
        const kinds = new Set(
          these.map((c) => (c.condition ? CONDITIONS[c.condition]!.kind : 'none')),
        );
        expect([...kinds], `Quality ${q}`).toEqual([
          q <= 2 ? 'negative' : q === 3 ? 'none' : 'positive',
        ]);
        expect(these.every((c) => c.n === 1 && c.unit === 'phases' && c.bites === 1)).toBe(true);
        const appetite = [...new Set(these.map((c) => c.appetite))];
        expect(appetite).toHaveLength(1);
        return appetite[0];
      });
    });
    expect(rows).toEqual([
      [0, 1, 1, 0, 1],
      [1, 1, 1, 0, 1],
      [2, 2, 1, 0, 1],
      [2, 2, 1, 0, 2],
    ]);
  });

  it('II: 2 bites, and conditions for 1 phase, 2 phases, 1 day', () => {
    const at = [1, 2, 3].map((l) => {
      const c = many(chef(S.adventII, l), 1)[0]!;
      expect(c.bitesLeft).toBe(2);
      return [c.chocolate!.bites, c.chocolate!.n, c.chocolate!.unit];
    });
    expect(at).toEqual([
      [2, 1, 'phases'],
      [2, 2, 'phases'],
      [2, 1, 'days'],
    ]);
  });

  /** A bad chocolate in this hiker's bag, then eaten. */
  const eatBad = (s: GameState, id: string) => {
    const c: ItemInstance = {
      ...makeItem(s, ADVENT_CHOCOLATE, { quality: 1 }),
      bitesLeft: 1,
      chocolate: { appetite: 2, condition: 'bored', n: 1, unit: 'days', bites: 1 },
    };
    bag(s, id).push(c);
    const after = run(s, { type: 'eat', hikerId: id, itemUid: c.uid });
    expect(hiker(after, id).stats.appetite).toBe(9);
    expect(bag(after, id)).not.toContain(c);
    return hiker(after, id).conditions.some((x) => x.id === 'bored');
  };

  it('III: no bad conditions for Lelf, then her tile, then the party', () => {
    const near = (id: string, level: number) => {
      const s = chef(S.adventIII, level);
      place(s, 'wyatt', 'L');
      return eatBad(s, id);
    };
    expect(eatBad(chef(S.adventII, 1), 'lelf')).toBe(true);
    const ids = ['lelf', 'mom', 'wyatt'];
    expect([1, 2, 3].map((l) => ids.map((id) => near(id, l)))).toEqual([
      [false, true, true],
      [false, false, true],
      [false, false, false],
    ]);
  });

  it('IV: one for each hiker on her tile, then in the party', () => {
    const at = [1, 2].map((l) => {
      const s = chef(S.adventIV, l);
      place(s, 'wyatt', 'L');
      fireHook(s, hiker(s, 'lelf'), 'onStartOfDay');
      return ['lelf', 'mom', 'wyatt'].map((id) => chocolates(s, id).length);
    });
    expect(at).toEqual([
      [1, 1, 0],
      [1, 1, 1],
    ]);
  });
});

describe('Redolph: Sleigh Puller (5.1)', () => {
  const pull = (stepId: string, level: number) =>
    learn(game('redolf-leader'), 'redolf', stepId, level);
  const all = ['mom', 'wyatt', 'finn'];
  const appetite = (s: GameState, to: TileId, bring: string[]) =>
    moveAllCost(s, 'redolf', to, bring)![0]!.cost.appetite;
  const moveAll = (toTileId: TileId, extra: object = {}): Action => ({
    type: 'moveAll',
    hikerId: 'redolf',
    toTileId,
    bring: all,
    ...extra,
  });

  it('1, then 2 Appetite less, only with 3 others', () => {
    const plain = trailGame(['redolf', ...all]);
    plain.hikers[0]!.slots = [];
    for (const [level, less] of [
      [1, 1],
      [2, 2],
    ] as const) {
      const s = pull(S.sleigh, level);
      // A steep line, so there's enough to take off.
      expect(appetite(plain, 'M', all) - appetite(s, 'M', all)).toBe(less);
      expect(appetite(s, 'M', ['mom', 'wyatt'])).toBe(appetite(plain, 'M', ['mom', 'wyatt']));
    }
  });

  it('II: moves all beside him with no line, as a plain line', () => {
    const at = (stepId: string) => {
      const s = pull(stepId, 1);
      for (const id of ['redolf', ...all]) place(s, id, 'L');
      return s;
    };
    expect(offTrailTargets(at(S.sleigh), hiker(at(S.sleigh), 'redolf'), 'moveAll')).toEqual([]);
    const s = at(S.sleighII);
    expect(offTrailTargets(s, hiker(s, 'redolf'), 'moveAll')).toEqual(['R']);
    // Only as a group: he still can't on his own.
    expect(offTrailTargets(s, hiker(s, 'redolf'), 'move')).toEqual([]);
    expect(appetite(s, 'R', all)).toBe(appetite(s, 'T', all));
    const after = run(s, moveAll('R'));
    expect(after.hikers.every((h) => h.tileId === 'R')).toBe(true);
  });

  it('III: after a Move All he can move again on his own; free at Level 2; 2 tiles at 3', () => {
    const before = pull(S.sleighII, 1);
    const move = (toTileId: TileId): Action => ({ type: 'move', hikerId: 'redolf', toTileId });
    expect(validateAction(run(before, moveAll('L')), move('M'))).toMatch(/already acted/);

    const one = run(pull(S.sleighIII, 1), moveAll('L'));
    expect(moveCost(one, 'redolf', 'M')!.appetite).toBeGreaterThan(0);
    const again = run(one, move('M'));
    expect(hiker(again, 'redolf').tileId).toBe('M');
    expect(hiker(again, 'mom').tileId).toBe('L');
    expect(validateAction(again, move('L'))).toMatch(/already acted/);

    const two = run(pull(S.sleighIII, 2), moveAll('L'));
    expect(moveCost(two, 'redolf', 'M')!.appetite).toBe(0);
    expect(moveCost(two, 'redolf', 'R')).toBeUndefined();

    const three = run(pull(S.sleighIII, 3), moveAll('L'));
    expect(moveCost(three, 'redolf', 'R')!.appetite).toBe(0);
    expect(hiker(run(three, move('R')), 'redolf').tileId).toBe('R');
  });

  it('IV: a Move All of exactly 2 tiles, once a biome, then once a day', () => {
    const no = pull(S.sleighIII, 1);
    expect(farMoveAll(no, hiker(no, 'redolf'))).toBeUndefined();
    const s = pull(S.sleighIV, 1);
    for (const id of ['redolf', ...all]) place(s, id, 'L');
    // L and R are both on T, M and C: 2 lines apart.
    expect(validateAction(s, moveAll('M', { ride: true }))).toBe('Pick a tile 2 tiles away.');
    const after = run(s, moveAll('R', { ride: true }));
    expect(after.hikers.every((h) => h.tileId === 'R')).toBe(true);
    const rested = (x: GameState) => {
      const next = nextMorning(x);
      for (const h of next.hikers) Object.assign(h.stats, { energy: 9, appetite: 9, morale: 9 });
      return next;
    };
    expect(validateAction(rested(after), moveAll('L', { ride: true }))).toBe(
      'Redolph already took a sleigh ride this biome.',
    );
    learn(s, 'redolf', S.sleighIV, 2);
    const daily = run(s, moveAll('R', { ride: true }));
    expect(farMoveAll(daily, hiker(daily, 'redolf'))!.left).toBe(false);
    expect(validateAction(rested(daily), moveAll('L', { ride: true }))).toBeNull();
  });
});

describe('Redolph: Red Nose (5.2)', () => {
  const card = CHALLENGES.find((c) => !!c.minigame && c.nodes === 'any' && c.tier === 1)!;
  /**
   * Redolph on L (joined to X), beside R, a row below X and Y, and Z in the row
   * beyond. Each holds a hidden challenge and a hidden node.
   */
  const nosy = (stepId: string, level: number, seed = 3) => {
    const s = learn(
      trailGame([['redolf', 'redolf-scout'], 'mom'], { challenges: true, seed }),
      'redolf',
      stepId,
      level,
    );
    const { tiles, lines } = s.section;
    const spot = (id: TileId, row: number, col: number) => {
      tiles[id] = {
        id,
        row,
        col,
        kind: 'normal',
        special: null,
        nodes: [{ type: 'river', revealed: false }],
        revealedCard: { cardId: card.id, tier: 1, scale: 1, hidden: true },
      };
    };
    spot('R', 1, 2);
    spot('X', 2, 0);
    spot('Y', 2, 2);
    spot('Z', 3, 1);
    lines.push({ id: 'L-X', a: 'L', b: 'X', kind: 'normal' });
    tiles.M!.visited = true;
    tiles.T!.visited = true;
    tiles.L!.visited = true;
    for (const h of s.hikers) place(s, h.id, 'L', { energy: 8 });
    return s;
  };
  const marked = (s: GameState) =>
    ['R', 'X', 'Y', 'Z'].filter((id) => s.section.tiles[id]!.challengeSensed);
  const shown = (s: GameState) =>
    ['R', 'X', 'Y', 'Z'].filter((id) => {
      const c = s.section.tiles[id]!.revealedCard;
      return c && !c.hidden;
    });

  it('its chances: 45, 55, 65, 75, 100%, and II’s 25, 45, 65, 85%', () => {
    expect(R.noseChance).toEqual([0.45, 0.55, 0.65, 0.75, 1]);
    expect(R.noseIIChance).toEqual([0.25, 0.45, 0.65, 0.85]);
  });

  it('reaches the joined tiles ahead, that row, beside him, then the row beyond', () => {
    withNumbers(R.noseChance, 1, () => {
      const at = [1, 2, 3, 4, 5].map((l) => marked(run(nosy(S.redNose, l), END)));
      expect(at).toEqual([
        ['X'],
        ['X', 'Y'],
        ['R', 'X', 'Y'],
        ['R', 'X', 'Y', 'Z'],
        ['R', 'X', 'Y', 'Z'],
      ]);
    });
  });

  it('shows a challenge as a red ! and 1 node, never which one it is', () => {
    withNumbers(R.noseChance, 1, () => {
      const s = run(nosy(S.redNose, 1), END);
      expect(s.section.tiles.X!.challengeSensed).toBe(true);
      expect(s.section.tiles.X!.nodes[0]!.revealed).toBe(true);
      expect(shown(s)).toEqual([]);
    });
  });

  it('a tile with no challenge gets a clear mark, which doesn’t make moving there cheaper', () => {
    withNumbers(R.noseChance, 1, () => {
      const s = nosy(S.redNose, 1);
      delete s.section.tiles.X!.revealedCard;
      s.section.tiles.X!.quiet = true;
      const { X } = run(s, END).section.tiles;
      expect(X!.challengeSensed).toBeUndefined();
      // Not `nose`, which Nose for Trouble III reads.
      expect(X!.scan).toEqual({ has: false, sensed: true });
    });
  });

  it('at 0% nothing shows', () => {
    withNumbers(R.noseChance, 0, () => {
      expect(marked(run(nosy(S.redNose, 5), END))).toEqual([]);
    });
  });

  it('II: a red ! from before may show its challenge the next phase', () => {
    withNumbers(R.noseChance, 1, () =>
      withNumbers(R.noseIIChance, 1, () => {
        const first = run(nosy(S.redNoseII, 1), END);
        expect([marked(first), shown(first)]).toEqual([['X'], []]);
        expect(shown(run(first, END))).toEqual(['X']);
      }),
    );
  });

  it('III: II reaches the row ahead, beside him, then the row beyond', () => {
    withNumbers(R.noseChance, 0, () =>
      withNumbers(R.noseIIChance, 1, () => {
        const at = [1, 2, 3].map((l) => {
          const s = nosy(S.redNoseIII, l);
          for (const id of ['R', 'X', 'Y', 'Z']) s.section.tiles[id]!.challengeSensed = true;
          return shown(run(s, END));
        });
        expect(at).toEqual([
          ['X', 'Y'],
          ['R', 'X', 'Y'],
          ['R', 'X', 'Y', 'Z'],
        ]);
      }),
    );
  });

  it('IV: a new red ! shows its challenge at once', () => {
    withNumbers(R.noseChance, 1, () => {
      const s = run(nosy(S.redNoseIV, 1), END);
      expect(shown(s)).toEqual(['X']);
      expect(s.section.tiles.X!.nodes.every((n) => n.revealed)).toBe(true);
    });
  });
});

describe('Redolph: Express Delivery and Stuffed Stocking (5.3)', () => {
  const carry = (stepId: string, level = 1) => {
    const s = learn(game('redolf-packer', ['mom']), 'redolf', stepId, level);
    for (const id of ['redolf', 'mom']) {
      give(s, id);
      bag(s, id).push(makeItem(s, 'coffee'));
      hiker(s, id).inventory.resources = { wood: 2 };
    }
    return s;
  };
  /** Whether a Present, an item and a resource can go, with the giver this far away. */
  const can = (s: GameState, fromId: string, toId: string, momAt: TileId) => {
    place(s, 'mom', momAt);
    const [present, coffee] = bag(s, fromId);
    const acts: Action[] = [
      { type: 'give', fromId, toId, itemUid: present!.uid },
      { type: 'give', fromId, toId, itemUid: coffee!.uid },
      { type: 'give', fromId, toId, resource: 'wood' },
    ];
    return acts.map((a) => validateAction(s, a) === null);
  };

  it('from 1 tile away: Presents, then items, then resources', () => {
    const at = [1, 2, 3].map((l) => can(carry(S.express, l), 'mom', 'redolf', 'L'));
    expect(at).toEqual([
      [true, false, false],
      [true, true, false],
      [true, true, true],
    ]);
    expect(can(carry(S.express, 3), 'mom', 'redolf', 'C')).toEqual([false, false, false]);
    expect(can(carry(S.express, 3), 'redolf', 'mom', 'L')).toEqual([false, false, false]);
  });

  it('II: from him as well; III: 2 tiles, 3 tiles, then anywhere', () => {
    const at = [1, 2, 3].map((l) => can(carry(S.expressII, l), 'redolf', 'mom', 'L'));
    expect(at).toEqual([
      [true, false, false],
      [true, true, false],
      [true, true, true],
    ]);
    expect(can(carry(S.expressII, 3), 'redolf', 'mom', 'C')).toEqual([false, false, false]);
    const far = carry(S.expressIII, 1);
    expect(can(far, 'redolf', 'mom', 'C')).toEqual([true, false, false]);
    expect(can(far, 'mom', 'redolf', 'C')).toEqual([true, false, false]);
    expect(R.expressReach).toEqual([2, 3, Infinity]);
    expect(giveTag(far, hiker(far, 'mom'), hiker(far, 'redolf'), 'present')).toBe('EXPRESS');
    expect(giveTag(far, hiker(far, 'mom'), hiker(far, 'redolf'), 'resource')).toBeUndefined();
  });

  it('Stuffed Stocking: 1, 1, 2, 2 more items and 0, 2, 2, 5 more resources', () => {
    const plain = carry(S.express);
    const [items, resources] = [
      bagSlots(plain, hiker(plain, 'redolf')).total,
      resourceLimit(plain, hiker(plain, 'redolf')),
    ];
    const at = [1, 2, 3, 4].map((l) => {
      const s = carry(S.stocking, l);
      const h = hiker(s, 'redolf');
      return [bagSlots(s, h).total - items, resourceLimit(s, h) - resources];
    });
    expect(at).toEqual([
      [1, 0],
      [1, 2],
      [2, 2],
      [2, 5],
    ]);
  });
});

describe('the Grinch: always (6.1, 6.2)', () => {
  it('keeps her items, but gives Black Presents and resources, until Unshriveled Heart', () => {
    const s = game('grinch-slop');
    const red = give(s, 'grinch');
    const black = give(s, 'grinch', { color: 'black' });
    hiker(s, 'grinch').inventory.resources = { wood: 1 };
    const to = (extra: object): Action =>
      ({ type: 'give', fromId: 'grinch', toId: 'mom', ...extra }) as Action;
    expect(validateAction(s, to({ itemUid: red }))).toBe(
      'Grinch won’t give items away (Two Sizes Too Small).',
    );
    expect(validateAction(s, to({ itemUid: black }))).toBeNull();
    expect(validateAction(s, to({ resource: 'wood' }))).toBeNull();
    learn(s, 'grinch', S.heart);
    expect(validateAction(s, to({ itemUid: red }))).toBeNull();
  });

  it('others’ crafts on her tile use her resources', () => {
    const s = trailGame([['grammyClause', 'grammyClause-red'], 'grinch']);
    for (const h of s.hikers) place(s, h.id, 'T', { energy: 8 });
    hiker(s, 'grinch').inventory.resources = { wood: 5 };
    const after = run(s, { type: 'wrapPresent', hikerId: 'grammyClause', color: 'red', tier: 1 });
    expect(hiker(after, 'grinch').inventory.resources.wood ?? 0).toBe(0);
  });

  it('can’t open a Black Present', () => {
    const s = game('grinch-feaster');
    const itemUid = give(s, 'grinch', { color: 'black' });
    const act: Action = { type: 'openPresent', hikerId: 'grinch', itemUid };
    expect(validateAction(s, act)).toBe('Grinch can’t open a Black Present.');
  });

  it('Stinky: +1 with company, which loses 1 each; −1 alone', () => {
    const s = game('grinch-feaster', ['mom', 'wyatt']);
    for (const h of s.hikers) if (h.id !== 'grinch') delete h.moraleType;
    place(s, 'wyatt', 'L');
    const after = run(s, END);
    expect(['grinch', 'mom', 'wyatt'].map((id) => morale(after, id) - 5)).toEqual([1, -1, 0]);
    place(s, 'mom', 'L');
    expect(moraleNow(s, hiker(s, 'grinch'))).toBe(-1);
    expect(morale(run(s, END), 'grinch')).toBe(4);
  });
});

describe('the Grinch: Feaster (6.3)', () => {
  const feast = (stepId: string, level = 1) =>
    learn(game('grinch-feaster'), 'grinch', stepId, level);

  it('eats a Present, black ones too, for 2 Appetite, and 1 Energy at Level 2', () => {
    const at = [1, 2].map((l) => {
      const s = feast(S.feaster, l);
      const choice = give(s, 'grinch', { color: 'black', tier: 3 });
      const after = run(s, { type: 'useAbility', hikerId: 'grinch', abilityId: 'feaster', choice });
      const h = hiker(after, 'grinch');
      expect(h.inventory.bag).toEqual([]);
      expect(h.acted).toBe(false);
      return [h.stats.appetite - 7, h.stats.energy - 7];
    });
    expect(at).toEqual([
      [2, 0],
      [2, 1],
    ]);
    const s = feast(S.feaster);
    expect(
      validateAction(s, { type: 'useAbility', hikerId: 'grinch', abilityId: 'feaster' }),
    ).toBeTruthy();
  });

  /** What a bite gives her over what it gives without Feaster II, by the food's Quality. */
  const more = (stepId: string, level: number, quality: 1 | 2 | 3 | 4) => {
    const bite = (s: GameState) => {
      const food = makeItem(s, 'trailMix', { quality });
      place(s, 'grinch', 'T', { appetite: 1, energy: 5 });
      bag(s, 'grinch').push(food);
      const after = run(s, { type: 'eat', hikerId: 'grinch', itemUid: food.uid });
      return hiker(after, 'grinch').stats;
    };
    const [a, b] = [bite(feast(stepId, level)), bite(feast(S.feaster))];
    return [a.appetite - b.appetite, a.energy - b.energy];
  };

  it('II: 1, 1, 2 Appetite and 0, 1, 1 Energy more from Quality 1 food', () => {
    expect([1, 2, 3].map((l) => more(S.feasterII, l, 1))).toEqual([
      [1, 0],
      [1, 1],
      [2, 1],
    ]);
    expect(more(S.feasterII, 3, 2)).toEqual([0, 0]);
  });

  it('III: from Quality 2 food too, then 3', () => {
    expect(more(S.feasterIII, 1, 2)[0]).toBe(1);
    expect(more(S.feasterIII, 1, 3)[0]).toBe(0);
    expect(more(S.feasterIII, 2, 3)[0]).toBe(1);
    expect(more(S.feasterIII, 2, 4)[0]).toBe(0);
  });

  it('IV: the food is 1 Quality better after each bite, and a bite may be kept', () => {
    const F = BALANCE.trails.grinch.feasterIV;
    expect(F.keepBite).toEqual([0, 0.15, 0.25, 0.35]);
    const eat = (level: number) => {
      const s = feast(S.feasterIV, level);
      const food = makeItem(s, 'trailMix', { quality: 1 });
      const full = fullCounters(ITEMS.trailMix!, 1).bitesLeft!;
      expect(full).toBeGreaterThan(1);
      bag(s, 'grinch').push(food);
      const after = run(s, { type: 'eat', hikerId: 'grinch', itemUid: food.uid });
      const left = bag(after, 'grinch')[0]!;
      return [left.quality, full - left.bitesLeft!];
    };
    expect(eat(1)).toEqual([2, 1]);
    withNumbers(F.keepBite, 1, () => expect(eat(2)).toEqual([2, 0]));
  });
});

describe('the Grinch: Slop Lover, Black Present (6.4)', () => {
  const slop = (stepId: string, level = 1) => learn(game('grinch-slop'), 'grinch', stepId, level);

  it('opens a Quality 1 Present as if it were 3, 4, 5', () => {
    const at = [1, 2, 3].map((l) => {
      const after = openFor(slop(S.slop, l), 'grinch', { quality: 1 });
      return after.crafting!.present!.quality;
    });
    expect(at).toEqual([3, 4, 5]);
    expect(openFor(slop(S.slop, 3), 'grinch', { quality: 2 }).crafting!.present!.quality).toBe(2);
    // The Present itself doesn't change: anyone else opens it at 1.
    expect(openFor(slop(S.slop, 3), 'mom', { quality: 1 }).crafting!.present!.quality).toBe(1);
  });

  it('II: 1, 2, 3 Morale from opening a Quality 1 one', () => {
    const at = [1, 2, 3].map(
      (l) => morale(openFor(slop(S.slopII, l), 'grinch', { quality: 1 }), 'grinch') - 5,
    );
    expect(at).toEqual([1, 2, 3]);
    expect(morale(openFor(slop(S.slopII, 3), 'grinch', { quality: 2 }), 'grinch')).toBe(5);
  });

  it('Black Present: one above Quality 1 leaves a Black one of its tier, at Quality 1, 2, 3', () => {
    const at = [1, 2, 3].map((l) => {
      const after = openFor(slop(S.black, l), 'grinch', { tier: 2, quality: 4 });
      const [black, ...rest] = bag(after, 'grinch').filter((i) => i.itemId === PRESENT_ID);
      expect(rest).toEqual([]);
      return insideOf(black);
    });
    expect(at).toEqual([1, 2, 3].map((quality) => ({ color: 'black', tier: 2, quality })));
    expect(bag(openFor(slop(S.black), 'grinch', { quality: 1 }), 'grinch')).toEqual([]);
    // She still can't open one, even after Unshriveled Heart.
    const s = slop(S.heart);
    expect(presentOpening(s, hiker(s, 'grinch'), { color: 'black', tier: 1, quality: 1 })).toEqual(
      expect.objectContaining({ blocked: 'Grinch can’t open a Black Present.' }),
    );
  });
});

describe('the Grinch: Grouch, Rotten, Pheromones (6.5)', () => {
  const grouch = (stepId: string, level = 1) =>
    learn(game('grinch-grouch'), 'grinch', stepId, level);
  /** The Morale values, 0 to 10, a night event can't reach her at. */
  const safeAt = (s: GameState) =>
    Array.from({ length: 11 }, (_, m) => m).filter((m) => {
      hiker(s, 'grinch').stats.morale = m;
      return !!guardNight(s, hiker(s, 'grinch'), ['conditions']);
    });

  it('Grouch: safe from night events at 10, 9, 8 Morale or more; II: at 0, 1, 2 or less too', () => {
    expect([1, 2, 3].map((l) => safeAt(grouch(S.grouch, l)))).toEqual([[10], [9, 10], [8, 9, 10]]);
    expect([1, 2, 3].map((l) => safeAt(grouch(S.grouchII, l)))).toEqual([
      [0, 10],
      [0, 1, 10],
      [0, 1, 2, 10],
    ]);
    const s = grouch(S.grouch, 3);
    hiker(s, 'grinch').stats.morale = 10;
    expect(guardNight(s, hiker(s, 'mom'), ['conditions'])).toBeUndefined();
  });

  it('Rotten: Luck is highest at 0 Morale and lowest at 10', () => {
    const luck = (level: number) => {
      const s = grouch(S.rotten, level);
      return [0, 5, 10].map((m) => {
        hiker(s, 'grinch').stats.morale = m;
        return moraleLuckOf(s, hiker(s, 'grinch'));
      });
    };
    expect([1, 2, 3, 4].map(luck)).toEqual([
      [2, 0, -2],
      [3, 0.5, -2],
      [3, 1, -1],
      [3, 1, 0],
    ]);
  });

  it('Pheromones, off to start; on, she gains nothing, and they lose nothing, then gain', () => {
    const sw: Action = { type: 'toggleTrait', hikerId: 'grinch', traitId: S.pheromones };
    const at = [1, 2, 3, 4].map((l) => {
      const s = grouch(S.pheromones, l);
      for (const h of s.hikers) if (h.id !== 'grinch') delete h.moraleType;
      const after = run(s, sw, END);
      return [
        morale(after, 'grinch') - 5,
        morale(after, 'mom') - 5,
        hiker(after, 'mom').stats.energy - 7,
      ];
    });
    expect(at).toEqual([
      [0, 0, 0],
      [0, 1, 0],
      [0, 2, 0],
      [0, 2, 1],
    ]);
    const s = grouch(S.pheromones, 4);
    for (const h of s.hikers) if (h.id !== 'grinch') delete h.moraleType;
    const off = run(s, END);
    expect([morale(off, 'grinch'), morale(off, 'mom')]).toEqual([6, 4]);
  });
});

describe('saves (8)', () => {
  /** This state as a save from before Dec 22. */
  const older = (s: GameState, change: (raw: Record<string, unknown>) => void): GameState => {
    const raw = JSON.parse(serialize(s)) as Record<string, unknown>;
    raw.saveVersion = 73;
    change(raw);
    const back = deserialize(JSON.stringify(raw));
    if (!back.ok) throw new Error('Didn’t load');
    return back.state;
  };
  interface RawHiker {
    id: string;
    trails?: unknown;
    slots: unknown[];
    classes?: string[];
    inventory: { bag: Record<string, unknown>[] };
  }

  it('an old Present loads as a Red one of its tier at Quality 3', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(74);
    const s = older(trailGame(['mom', 'finn']), (raw) => {
      const [mom] = raw.hikers as RawHiker[];
      mom!.inventory.bag.push(
        { uid: 'a', itemId: 'present', colorway: 4, grade: 'plain', wrappedBy: 'grammyClause' },
        { uid: 'b', itemId: 'present', colorway: 1, grade: 'tier2plus' },
        { uid: 'c', itemId: 'present', grade: 'tier3' },
      );
    });
    expect(bag(s, 'mom')).toEqual(
      [1, 2, 3].map((tier, i) => ({
        uid: 'abc'[i],
        itemId: 'present',
        present: { color: 'red', tier, quality: 3 },
      })),
    );
    // And it opens.
    place(s, 'mom', 'T', { energy: 9 });
    const after = run(s, { type: 'openPresent', hikerId: 'mom', itemUid: 'b' });
    expect(after.crafting!.present).toMatchObject({ color: 'red', tier: 2, quality: 3 });
  });

  it('one waiting for a Choosy pick goes back in its bag, unopened', () => {
    const s = older(trailGame(['mom', 'finn']), (raw) => {
      raw.presentPick = { hikerId: 'finn', grade: 'tier3', options: ['coffee', 'trailMix'] };
      raw.lastPresentDay = 1;
    });
    expect(bag(s, 'finn')).toHaveLength(1);
    expect(insideOf(bag(s, 'finn')[0])).toEqual({ color: 'red', tier: 3, quality: 3 });
    expect(s).not.toHaveProperty('presentPick');
    expect(s).not.toHaveProperty('lastPresentDay');
  });

  it('a holiday hiker from before starts their first path', () => {
    const s = older(trailGame(['grinch', 'mom']), (raw) => {
      const [grinch] = raw.hikers as RawHiker[];
      delete grinch!.trails;
      grinch!.classes = ['jack'];
      grinch!.slots = [{ type: 'U', traitId: 'wreckTheHalls' }];
    });
    const h = hiker(s, 'grinch');
    expect(stepLevelOf(h, S.feaster)).toBe(1);
    expect(h.classes).toEqual(['hardy']);
    expect(h.moraleType).toBe('stinky');
    expect(h.slots.map((x) => x.traitId)).not.toContain('wreckTheHalls');
  });

  it('a hike with all four, Presents and chocolates in it survives a save', () => {
    let s = trailGame([...FOUR], { seed: 9 });
    give(s, 'grinch', { color: 'yellow', quality: 5, kept: { extras: [8] } });
    learn(s, 'lelf', S.adventII, 3);
    s = nextMorning(s);
    const back = deserialize(serialize(s));
    expect(back.ok && back.state).toEqual(s);
  });
});

it('every step here is on a hiker’s tree, at the levels its numbers have', () => {
  for (const id of Object.values(S)) expect(STEPS.get(id), id).toBeDefined();
  expect(levelCount(STEPS.get(S.peeker)!.step)).toBe(L.peeker.energy.length);
  expect(levelCount(STEPS.get(S.redNose)!.step)).toBe(R.noseChance.length);
});
