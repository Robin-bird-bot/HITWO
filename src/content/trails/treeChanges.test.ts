/**
 * Dec 9 (58-hikers-unlocks-and-crafters.md, sections 5 to 9, 23 and 25): the
 * changed trees of Wywee (a third tree, Scout), Madeline (Therapist), Wyatt
 * (Game Sight; its effects are in steps.test.ts), Grandpa Wink (Architect in
 * place of Packer) and Erin (Recycler and Instructor). Each step's words at
 * Level 1 and at its top, read with the levels learned below it; their
 * effects; and an older hike's save.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../../engine/applyAction';
import { addCondition } from '../../engine/conditions';
import { moveAllCost, moveCost } from '../../engine/costs';
import { craftSetup, ownCraftTier } from '../../engine/items/craft';
import { makeItem } from '../../engine/items/make';
import { seedRng } from '../../engine/rng';
import { deserialize, SAVE_VERSION, serialize } from '../../engine/save';
import { END, hiker, place, run, trailGame } from '../../engine/test/fixtures';
import { learnStep, pointsSpentOn } from '../../engine/trails';
import type { Action, GameState, ResourceId, Tile } from '../../engine/types';
import { CARDS, CHALLENGES } from '../challenges';
import { ROSTER_BY_ID } from '../roster';
import TREES_DEC7 from './treesDec7.ts?raw';
import TREES_DEC5C from './treesDec5c.ts?raw';
import TREES from './trees.ts?raw';
import { atLevel, levelCount, STEPS, type LevelOf } from './trees';

const T = BALANCE.trails;
const WY = T.wywee;
const M = T.madeline;
const C = T.cost;
/** What a level cost when these older saves paid for it (80, section 3). */
const PAID = 1;

/** Learns each step once (a second time raises its level). */
function learn(s: GameState, hikerId: string, ...stepIds: string[]): GameState {
  for (const id of stepIds) learnStep(s, hiker(s, hikerId), id);
  return s;
}
/** Sets a learned step's level. */
function toLevel(s: GameState, hikerId: string, stepId: string, level: number): GameState {
  const h = hiker(s, hikerId);
  h.trails!.levels = { ...h.trails!.levels, [stepId]: level };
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
/** A step's words at a level, with the steps below it at these levels (Level 1 when not given). */
function words(stepId: string, level: number, below: Record<string, number> = {}): string {
  const step = STEPS.get(stepId)!.step;
  const lv: LevelOf = (id) => below[id] ?? 1;
  const w = atLevel(step, level, lv);
  for (const c of w.changed ?? []) {
    expect([w.text, w.on, w.off].join(' '), `${stepId} ${level}`).toContain(c);
  }
  return [w.text, w.on, w.off].filter(Boolean).join(' / ');
}
const use = (hikerId: string, abilityId: string, choice?: string): Action => ({
  type: 'useAbility',
  hikerId,
  abilityId,
  ...(choice ? { choice } : {}),
});
const has = (s: GameState, id: string, condition: string) =>
  hiker(s, id).conditions.some((c) => c.id === condition);

describe('the words (58-game-text.md, "Changed trees"), read with what is learned', () => {
  it('Wywee: Hike and Seek, Seeker and their upgrades', () => {
    const slip = 'Moving from a tile with other hikers to one with none costs Wywee no Appetite';
    const come = 'Hikers moving onto a tile where Wywee is alone pay no Appetite';
    expect(levelCount(STEPS.get('wywee-scout-t1')!.step)).toBe(3);
    expect(words('wywee-scout-t1', 1)).toBe(`${slip}.`);
    expect(words('wywee-scout-t1', 3)).toBe(`${slip}, and he gains 1 Energy and 1 Appetite.`);
    // Hike and Seek II reads Hike and Seek at the level he has it.
    expect(words('wywee-scout-t2', 1)).toBe(`${slip}. ${come}.`);
    expect(words('wywee-scout-t2', 2, { 'wywee-scout-t1': 3 })).toBe(
      `${slip}, and he gains 1 Energy and 1 Appetite. ${come}, even if others are there too.`,
    );
    const seek = 'Wywee learns whether a connected tile has a challenge';
    expect(words('wywee-scout-t3', 1)).toBe(`Once a day, ${seek}. It doesn’t use his turn.`);
    expect(words('wywee-scout-t3', 3)).toBe(
      `Once a phase, ${seek}, and its Tier. It doesn’t use his turn.`,
    );
    expect(words('wywee-scout-t4', 1)).toBe(
      `Once a day, ${seek}. It doesn’t use his turn. It checks every connected tile at once.`,
    );
    expect(words('wywee-scout-t4', 2, { 'wywee-scout-t3': 3 })).toBe(
      `Once a phase, ${seek}, and its Tier. It doesn’t use his turn. It checks every connected tile at once, and reveals the challenges.`,
    );
  });

  it('Madeline: Therapist, its chance raised by Therapist II, then shorter conditions', () => {
    const therapy = (p: number) =>
      `Each phase, every hiker on Madeline’s tile has a ${p}% chance not to lose Morale to their Morale type.`;
    const also = 'At the same chance, each also gains 1 Morale';
    const shorter = 'At the same chance, each bad condition on them (not Bleeding) is';
    expect(words('madeline-support-t1', 1)).toBe(therapy(15));
    expect(words('madeline-support-t1', 4)).toBe(therapy(45));
    // Level 1 of II keeps Therapist's own chance, at the level she has it.
    expect(words('madeline-support-t2', 1)).toBe(`${therapy(15)} ${also}.`);
    expect(words('madeline-support-t2', 1, { 'madeline-support-t1': 3 })).toBe(
      `${therapy(35)} ${also}.`,
    );
    expect(words('madeline-support-t2', 2)).toBe(`${therapy(55)} ${also}.`);
    expect(words('madeline-support-t2', 4)).toBe(`${therapy(65)} ${also}, and they’re Inspired.`);
    expect(words('madeline-support-t3', 1)).toBe(
      `${therapy(15)} ${also}. ${shorter} 1 phase shorter.`,
    );
    expect(
      words('madeline-support-t3', 2, { 'madeline-support-t1': 4, 'madeline-support-t2': 4 }),
    ).toBe(`${therapy(65)} ${also}, and they’re Inspired. ${shorter} 2 phases shorter.`);
  });

  it('Wyatt: Game Sight, II and III', () => {
    const sight = (chance: string, where: string) =>
      `Each phase, ${chance} each minigame challenge ${where} is revealed.`;
    expect(levelCount(STEPS.get('wyatt-scout-t1')!.step)).toBe(2);
    expect(words('wyatt-scout-t1', 1)).toBe(sight('a 25% chance', 'next to Wyatt'));
    expect(words('wyatt-scout-t1', 2)).toBe(sight('a 50% chance', 'next to Wyatt'));
    expect(words('wyatt-scout-t2', 1)).toBe(sight('a 25% chance', 'up to 2 tiles from Wyatt'));
    expect(words('wyatt-scout-t2', 2, { 'wyatt-scout-t1': 2 })).toBe(
      sight('a 50% chance', 'up to 3 tiles from Wyatt'),
    );
    expect(words('wyatt-scout-t3', 1)).toBe(sight('a 75% chance', 'up to 2 tiles from Wyatt'));
    expect(words('wyatt-scout-t3', 2, { 'wyatt-scout-t2': 2 })).toBe(
      'Each phase, every minigame challenge up to 3 tiles from Wyatt is revealed.',
    );
  });

  it('Grandpa Wink: the Architect Path, as Erin has it', () => {
    expect(words('wink-architect-t1', 1)).toBe(
      'Wink can craft Tier II shelters at Quality 2 or less.',
    );
    expect(words('wink-architect-t1', 3)).toBe('Wink can craft Tier II shelters at any Quality.');
    expect(STEPS.get('wink-architect-t2')?.step.name).toBe('Experienced Architect');
    expect(STEPS.get('wink-architect-t3')?.step.name).toBe('Master Architect');
  });

  it('Erin: Recycler, Recycler II (a switch) and Instructor', () => {
    const back = 'When Erin uses a tool, she gets a random resource back.';
    const last = 'A tool’s last use gives one more.';
    const only = 'Recycler gives only resources from the tool’s Tier I recipe';
    expect(words('erin-support-t1', 1)).toBe(back);
    expect(words('erin-support-t1', 2)).toBe(`${back} ${last}`);
    expect(STEPS.get('erin-support-t2')?.step.kind).toBe('toggle');
    expect(words('erin-support-t2', 1)).toBe(
      `${back} ${only}. / ${back} Recycler gives any resource.`,
    );
    expect(words('erin-support-t2', 2, { 'erin-support-t1': 2 })).toBe(
      `${back} ${last} ${only}, and one more. / ${back} ${last} Recycler gives any resource.`,
    );
    expect(words('erin-support-t3', 1)).toBe(
      'Once a day, for 4 Morale, another hiker gets another action.',
    );
    expect(words('erin-support-t3', 3)).toBe(
      'Once a day, for 2 Morale, another hiker gets another action.',
    );
  });

  it('none of the five changed trees reads a top-level constant in its words', () => {
    /** The source between two markers. */
    const block = (src: string, from: string, to: string) => {
      const start = src.indexOf(from);
      expect(start, from).toBeGreaterThanOrEqual(0);
      return src.slice(start, src.indexOf(to, start + from.length));
    };
    const blocks = [
      block(TREES_DEC7, '// ── Wywee: Scout', '// ── Graduate Mom'),
      block(TREES_DEC7, "tree('wywee-scout'", '      ]),'),
      block(TREES_DEC5C, '// Therapist, reworked', '\nconst PSYCH'),
      block(TREES_DEC5C, "madelineSupport(1, 'Therapist'", '      ]),'),
      block(TREES, '// ── Wyatt: Game Sight', '\n\n'),
      block(TREES, "tree('wyatt-scout'", '      ]),'),
      block(TREES, '// ── Erin: Support', '\n\n'),
      block(TREES, "tree('erin-support'", '      ]),'),
      block(TREES, "'wink-architect',", '      ),'),
    ];
    for (const b of blocks) expect(b).not.toMatch(/_TOP\b|[a-z]Top\b|\btop\(/);
  });
});

describe('Wywee: Hike and Seek', () => {
  const game = (...steps: string[]) => {
    const s = learn(trailGame([['wywee', 'wywee-scout'], 'gdog', 'mom']), 'wywee', ...steps);
    for (const id of ['wywee', 'gdog', 'mom']) place(s, id, 'T', { energy: 5, appetite: 5 });
    return s;
  };

  it('leaving the others for an empty tile costs him no Appetite; then Energy, then Appetite too', () => {
    const s = game();
    expect(moveCost(s, 'wywee', 'L')?.appetite).toBe(0);
    // Someone already there: the usual cost.
    place(s, 'mom', 'L');
    expect(moveCost(s, 'wywee', 'L')?.appetite).toBeGreaterThan(0);
    // Nobody to leave: the usual cost.
    const alone = game();
    place(alone, 'gdog', 'M');
    place(alone, 'mom', 'M');
    expect(moveCost(alone, 'wywee', 'L')?.appetite).toBeGreaterThan(0);

    const gains = (level: number) => {
      const t = toLevel(game(), 'wywee', 'wywee-scout-t1', level);
      const after = run(t, { type: 'move', hikerId: 'wywee', toTileId: 'L' });
      const w = hiker(after, 'wywee').stats;
      return [w.energy - 5, w.appetite - 5];
    };
    expect(gains(1)).toEqual([0, 0]);
    expect(gains(2)).toEqual([WY.hikeAndSeek.energy, 0]);
    expect(gains(3)).toEqual([WY.hikeAndSeek.energy, WY.hikeAndSeek.appetite]);
  });

  it('Hike and Seek II: moving onto a tile where he’s alone is free, a Move All too; level 2 even if others are there', () => {
    const s = game('wywee-scout-t2');
    place(s, 'wywee', 'L');
    expect(moveCost(s, 'gdog', 'L')?.appetite).toBe(0);
    expect(moveAllCost(s, 'mom', 'L', ['gdog'])?.map((c) => c.cost.appetite)).toEqual([0, 0]);
    // Elsewhere: the usual cost.
    expect(moveCost(s, 'gdog', 'M')?.appetite).toBeGreaterThan(0);
    // Not alone there: the usual cost, until level 2.
    place(s, 'mom', 'L');
    expect(moveCost(s, 'gdog', 'L')?.appetite).toBeGreaterThan(0);
    toLevel(s, 'wywee', 'wywee-scout-t2', 2);
    expect(moveCost(s, 'gdog', 'L')?.appetite).toBe(0);
  });
});

describe('Wywee: Seeker', () => {
  const minigame = CHALLENGES.find((c) => !!c.minigame && c.nodes === 'any' && c.tier === 1)!;
  const opportunity = Object.values(CARDS).find((c) => c.kind === 'opportunity')!;
  /** Wywee on T, Gdog on M; L holds a Tier II challenge, M an opportunity, R a Tier I challenge. */
  const game = (...steps: string[]) => {
    const s = learn(
      trailGame([['wywee', 'wywee-scout'], 'gdog'], { challenges: true }),
      'wywee',
      'wywee-scout-t2',
      'wywee-scout-t3',
      ...steps,
    );
    for (const t of ['L', 'M', 'R', 'C']) delete s.section.tiles[t]!.revealedCard;
    s.section.tiles.R!.special = null;
    const hide = (id: string, cardId: string, tier: 1 | 2) =>
      (s.section.tiles[id]!.revealedCard = { cardId, tier, scale: 1, hidden: true });
    hide('L', minigame.id, 2);
    hide('M', opportunity.id, 1);
    hide('R', minigame.id, 1);
    place(s, 'wywee', 'T');
    place(s, 'gdog', 'T');
    return s;
  };
  const scan = (s: GameState, id: string) => s.section.tiles[id]?.scan;

  it('once a day, a connected tile: ! for a challenge, – for none; it doesn’t use his turn', () => {
    let s = game();
    const ability = 'wyweeSeeker';
    s = run(s, use('wywee', ability, 'L'));
    expect(scan(s, 'L')).toEqual({ has: true, seeker: true });
    expect(hiker(s, 'wywee').acted).toBe(false);
    expect(validateAction(s, use('wywee', ability, 'M'))).toMatch(/used up/);
    // The checkpoint isn't a choice; a known tile isn't either.
    const t = run(game(), use('wywee', ability, 'M'));
    expect(scan(t, 'M')).toEqual({ has: false, seeker: true });
    expect(validateAction(game(), use('wywee', ability, 'C'))).toBeTruthy();
    // Nothing was shown.
    expect(t.section.tiles.M!.revealedCard?.hidden).toBe(true);
  });

  it('level 2 gives the Tier; level 3 is once a phase', () => {
    let s = toLevel(game(), 'wywee', 'wywee-scout-t3', 2);
    s = run(s, use('wywee', 'wyweeSeeker', 'L'));
    expect(scan(s, 'L')).toEqual({ has: true, seeker: true, kind: 'challenge', tier: 2 });
    expect(validateAction(s, use('wywee', 'wyweeSeeker', 'R'))).toMatch(/used up today/);
    let t = toLevel(game(), 'wywee', 'wywee-scout-t3', 3);
    t = run(t, use('wywee', 'wyweeSeeker', 'L'), END);
    expect(validateAction(t, use('wywee', 'wyweeSeeker', 'R'))).toBeNull();
  });

  it('Seeker II checks every connected tile at once; level 2 reveals the challenges', () => {
    const s = run(game('wywee-scout-t4'), use('wywee', 'wyweeSeeker'));
    expect(['L', 'M', 'R'].map((id) => scan(s, id)?.has)).toEqual([true, false, true]);
    expect(validateAction(s, use('wywee', 'wyweeSeeker'))).toMatch(/used up/);
    const t = run(
      toLevel(game('wywee-scout-t4'), 'wywee', 'wywee-scout-t4', 2),
      use('wywee', 'wyweeSeeker'),
    );
    const shown = (id: string) => t.section.tiles[id]!.revealedCard?.hidden !== true;
    expect(['L', 'M', 'R'].map(shown)).toEqual([true, false, true]);
    expect(scan(t, 'L')).toBeUndefined();
    expect(scan(t, 'M')).toEqual({ has: false, seeker: true });
  });

  it('a mark goes when the party leaves its tile behind', () => {
    const s = game();
    // X hangs below L, on the trailhead's row.
    const x: Tile = { ...s.section.tiles.L!, id: 'X', row: 0, col: 0 };
    delete x.revealedCard;
    s.section.tiles.X = x;
    s.section.lines.push({ id: 'L-X', a: 'L', b: 'X', kind: 'normal' });
    place(s, 'wywee', 'L');
    place(s, 'gdog', 'T');
    let after = run(s, use('wywee', 'wyweeSeeker', 'X'));
    expect(scan(after, 'X')?.seeker).toBe(true);
    // Gdog still on row 0: kept. Then Gdog moves up to row 1: left behind.
    after = run(after, { type: 'move', hikerId: 'gdog', toTileId: 'M' });
    expect(scan(after, 'X')).toBeUndefined();
  });

  it('Wywee’s classes are Trekker, Controller and Scout', () => {
    expect(ROSTER_BY_ID.get('wywee')?.classes).toEqual(['trekker', 'controller', 'scout']);
  });
});

describe('Madeline: Therapist', () => {
  /** Madeline, Gdog and Mom on L. Gdog hasn't moved, and is Wanderlust: −1 Morale at the end of the phase. */
  function office(...steps: string[]): GameState {
    const s = learn(trailGame([['madeline', 'madeline-support'], 'gdog', 'mom']), 'madeline');
    learn(s, 'madeline', ...steps);
    for (const id of ['madeline', 'gdog', 'mom']) place(s, id, 'L', { morale: 5 });
    hiker(s, 'gdog').moraleType = 'wanderlust';
    return s;
  }
  /** Runs the end of the phase with Therapist's chance (and Therapist II's) set to this. */
  function endWith(s: GameState, chance: number): GameState {
    let after = s;
    withNumbers(M.therapist.chance, [chance, chance, chance, chance], () =>
      withNumbers(M.therapistII.chance, [chance, chance], () => {
        after = run(s, END);
      }),
    );
    return after;
  }

  it('a hit keeps a hiker on her tile from losing Morale to their Morale type', () => {
    const kept = endWith(office(), 1);
    expect(hiker(kept, 'gdog').stats.morale).toBe(5);
    expect(
      kept.log.some((e) => e.kind === 'trait' && e.text === 'Gdog lost no Morale (Wanderlust).'),
    ).toBe(true);
    expect(hiker(endWith(office(), 0), 'gdog').stats.morale).toBe(4);
    // Off her tile: no chance.
    const away = office();
    place(away, 'gdog', 'M');
    expect(hiker(endWith(away, 1), 'gdog').stats.morale).toBe(4);
  });

  it('Therapist II: 1 Morale at the same chance; Inspired from level 4', () => {
    const s = endWith(office('madeline-support-t2'), 1);
    expect(hiker(s, 'gdog').stats.morale).toBe(5 + M.therapistII.morale);
    expect(has(s, 'gdog', 'inspired')).toBe(false);
    const top = toLevel(office('madeline-support-t2'), 'madeline', 'madeline-support-t2', 4);
    const t = endWith(top, 1);
    expect(has(t, 'gdog', 'inspired')).toBe(true);
    expect(has(t, 'mom', 'inspired')).toBe(true);
    // Its levels raise the chance, never lower it.
    expect(M.therapistII.chance).toEqual([0.55, 0.65]);
  });

  it('Therapist III: each bad condition but Bleeding is 1 phase shorter, then 2; days count in phases', () => {
    const sick = (level: number, chance: number) => {
      const s = office('madeline-support-t2', 'madeline-support-t3');
      toLevel(s, 'madeline', 'madeline-support-t3', level);
      addCondition(s, hiker(s, 'gdog'), 'bleeding', 3, 'phases', 'test');
      addCondition(s, hiker(s, 'mom'), 'wet', 2, 'days', 'test');
      addCondition(s, hiker(s, 'mom'), 'lucky', 2, 'days', 'test');
      const after = endWith(s, chance);
      const left = (id: string, c: string) => {
        const x = hiker(after, id).conditions.find((y) => y.id === c);
        return x && `${x.remaining} ${x.unit}`;
      };
      return [left('gdog', 'bleeding'), left('mom', 'wet'), left('mom', 'lucky')];
    };
    // Bleeding only ticks (it was new this phase, so not even that); Wet: 2 days is 6 phases from
    // this morning, 1 off, then this phase's tick.
    expect(sick(1, 1)).toEqual(['3 phases', '4 phases', '2 days']);
    expect(sick(2, 1)).toEqual(['3 phases', '3 phases', '2 days']);
    expect(sick(1, 0)).toEqual(['3 phases', '2 days', '2 days']);
  });

  it('one roll does everything: no loss, the Morale, Inspired and shorter conditions come together', () => {
    let hits = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = toLevel(
        office('madeline-support-t2', 'madeline-support-t3'),
        'madeline',
        'madeline-support-t2',
        4,
      );
      s.rng = seedRng(seed);
      addCondition(s, hiker(s, 'gdog'), 'wet', 2, 'phases', 'test');
      const after = run(s, END);
      const g = hiker(after, 'gdog');
      const kept = g.stats.morale === 5 + M.therapistII.morale;
      if (kept) hits++;
      else expect(g.stats.morale, `seed ${seed}`).toBe(4);
      expect(has(after, 'gdog', 'inspired'), `seed ${seed}`).toBe(kept);
      // Wet: 2 phases, fresh this phase; a hit takes 1 off and then it ticks.
      expect(has(after, 'gdog', 'wet'), `seed ${seed}`).toBe(!kept);
    }
    // At 65%, both happen across 40 seeds.
    expect(hits).toBeGreaterThan(10);
    expect(hits).toBeLessThan(40);
  });
});

describe('Grandpa Wink: Architect in place of Packer', () => {
  it('no Packer steps; his classes are Leader, Smith and Architect', () => {
    expect([...STEPS.keys()].filter((id) => id.startsWith('wink-packer'))).toEqual([]);
    expect(ROSTER_BY_ID.get('grandpaWink')?.classes).toEqual(['leader', 'smith', 'architect']);
  });

  it('after Artisan Architect he crafts Tier II shelters at Quality 2 or less, then 3, then any', () => {
    const s = trailGame([['grandpaWink', 'wink-architect']]);
    const wink = () => hiker(s, 'grandpaWink');
    expect(ownCraftTier(wink(), 'shelter', s)).toBe(2);
    expect(craftSetup(s, wink(), 'shelter').limit(2)).toBe(2);
    toLevel(s, 'grandpaWink', 'wink-architect-t1', 2);
    expect(craftSetup(s, wink(), 'shelter').limit(2)).toBe(3);
    toLevel(s, 'grandpaWink', 'wink-architect-t1', 3);
    expect(craftSetup(s, wink(), 'shelter').limit(2)).toBe(5);
    learn(s, 'grandpaWink', 'wink-architect-t2');
    expect(ownCraftTier(wink(), 'shelter', s)).toBe(3);
    expect(craftSetup(s, wink(), 'shelter').limit(3)).toBe(2);
  });

  it('the Packer’s numbers are gone', () => {
    expect('prepper' in T).toBe(false);
    expect('prepperII' in T).toBe(false);
  });
});

describe('Erin: Recycler and Instructor', () => {
  /** Erin with a Stuffed Animal (2 uses at Quality 3), used once or twice. */
  function recycle(times: number, steps: string[] = [], seed = 1): ResourceId[] {
    let s = learn(trailGame([['erin', 'erin-support']], { seed }), 'erin', ...steps);
    hiker(s, 'erin').inventory.resources = {};
    const toy = makeItem(s, 'stuffedAnimal', { quality: 3 });
    hiker(s, 'erin').inventory.bag.push(toy);
    for (let i = 0; i < times; i++) {
      hiker(s, 'erin').stats.morale = 1;
      s = run(s, { type: 'useItem', hikerId: 'erin', itemUid: toy.uid, targetId: 'erin' });
    }
    return s.log
      .filter((e) => e.kind === 'gained' && e.cause.startsWith('Recycler'))
      .flatMap((e) => (e.kind === 'gained' ? e.resources : []));
  }

  it('Recycler: a random resource for each use of a tool; level 2, one more on its last use', () => {
    expect(recycle(1)).toHaveLength(T.recycler.resources);
    expect(recycle(2)).toHaveLength(2 * T.recycler.resources);
    // Level 2: the second use is the toy's last.
    const s = trailGame([['erin', 'erin-support']]);
    expect(hiker(s, 'erin').trails?.learned).toEqual(['erin-support-t1']);
    expect(recycle(2, ['erin-support-t1'])).toHaveLength(
      2 * T.recycler.resources + T.recycler.lastUse,
    );
  });

  it('Recycler II on: only the tools’ Tier I recipe resources (Metal, Wood); level 2 one more; off: any', () => {
    const recipe = ['metal', 'wood'];
    for (let seed = 1; seed <= 5; seed++) {
      const got = recycle(2, ['erin-support-t2'], seed);
      expect(got).toHaveLength(2 * T.recycler.resources);
      for (const r of got) expect(recipe).toContain(r);
    }
    expect(recycle(1, ['erin-support-t2', 'erin-support-t2'])).toHaveLength(
      T.recycler.resources + T.recycler.onMore,
    );
    // Off: any of the 16.
    let s = learn(trailGame([['erin', 'erin-support']]), 'erin', 'erin-support-t2');
    s = run(s, { type: 'toggleTrait', hikerId: 'erin', traitId: 'erin-support-t2' });
    const seen = new Set<ResourceId>();
    for (let i = 0; i < 12; i++) {
      const toy = makeItem(s, 'stuffedAnimal', { quality: 3 });
      hiker(s, 'erin').inventory.bag.push(toy);
      hiker(s, 'erin').inventory.resources = {};
      hiker(s, 'erin').stats.morale = 1;
      s = run(s, { type: 'useItem', hikerId: 'erin', itemUid: toy.uid, targetId: 'erin' });
    }
    for (const e of s.log) {
      if (e.kind === 'gained' && e.cause === 'Recycler') e.resources.forEach((r) => seen.add(r));
    }
    expect([...seen].some((r) => !recipe.includes(r))).toBe(true);
  });

  it('Chatter’s numbers are gone; Instructor is 4, 3, then 2 Morale', () => {
    expect('chatter' in T).toBe(false);
    expect('chatterII' in T).toBe(false);
    expect(T.instructor.morale).toEqual([4, 3, 2]);
  });
});

describe('an older hike’s save (58, section 23)', () => {
  /** A save from before Dec 9, with these hikers' old steps and levels. */
  function oldSave(): GameState {
    const s = trailGame([
      ['grandpaWink', 'wink-leader'],
      ['erin', 'erin-support'],
      ['wyatt', 'wyatt-scout'],
      ['madeline', 'madeline-support'],
    ]);
    const old = JSON.parse(serialize(s));
    old.saveVersion = 62;
    const trails = (id: string) =>
      old.hikers.find((h: { id: string }) => h.id === id).trails as {
        learned: string[];
        levels?: Record<string, number>;
        off?: string[];
      };
    // Wink started on Packer, and pressed Tinkerer 4 more times.
    Object.assign(trails('grandpaWink'), {
      learned: ['wink-packer-t1', 'wink-leader-t1', 'wink-packer-t2', 'wink-packer-t3'],
      levels: { 'wink-packer-t1': 3, 'wink-packer-t2': 5, 'wink-packer-t3': 2 },
    });
    old.hikers.find((h: { id: string }) => h.id === 'grandpaWink').classes = [
      'leader',
      'smith',
      'packer',
    ];
    // Erin started on Chatter (level 3), then Chatter II (level 2) and Instructor (level 2).
    Object.assign(trails('erin'), {
      learned: ['erin-support-t1', 'erin-support-t2', 'erin-support-t3'],
      levels: { 'erin-support-t1': 3, 'erin-support-t2': 2, 'erin-support-t3': 2 },
    });
    // Wyatt: Game Sight at its old level 4, and the old Game Sight III at level 2.
    Object.assign(trails('wyatt'), {
      learned: ['wyatt-scout-t1', 'wyatt-scout-t2', 'wyatt-scout-t3'],
      levels: { 'wyatt-scout-t1': 4, 'wyatt-scout-t3': 2 },
    });
    // Madeline: the old Therapist at level 3 and Therapist II at level 4 keep their ids and levels.
    Object.assign(trails('madeline'), {
      learned: ['madeline-support-t1', 'madeline-support-t2'],
      levels: { 'madeline-support-t1': 3, 'madeline-support-t2': 4 },
    });
    old.party = { xp: 0, level: 6, points: 1 };
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) throw new Error('no load');
    return loaded.state;
  }

  it('steps that went give their points back; kept steps keep their ids and levels', () => {
    const s = oldSave();
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(63);
    const wink = hiker(s, 'grandpaWink');
    // Packer's start becomes Architect's Tier I, free; the rest went.
    expect(wink.trails?.learned).toEqual(['wink-architect-t1', 'wink-leader-t1']);
    expect(wink.classes).toEqual(['leader', 'smith', 'architect']);
    const winkBack = 2 * PAID + (C.tier2 + 4 * PAID) + (C.tier3 + PAID);
    const erin = hiker(s, 'erin');
    // Her free start keeps its id (Recycler now) at level 1; Chatter II went; Instructor stays.
    expect(erin.trails?.learned).toEqual(['erin-support-t1', 'erin-support-t3']);
    expect(erin.trails?.levels).toEqual({ 'erin-support-t3': 2 });
    const erinBack = 2 * PAID + (C.tier2 + PAID);
    const wyatt = hiker(s, 'wyatt');
    expect(wyatt.trails?.learned).toEqual(['wyatt-scout-t1', 'wyatt-scout-t2']);
    expect(wyatt.trails?.levels).toEqual({ 'wyatt-scout-t1': 2 });
    const wyattBack = 2 * PAID + (C.tier3 + PAID);
    const madeline = hiker(s, 'madeline');
    expect(madeline.trails?.learned).toEqual(['madeline-support-t1', 'madeline-support-t2']);
    expect(madeline.trails?.levels).toEqual({ 'madeline-support-t1': 3, 'madeline-support-t2': 4 });
    expect(s.party?.points).toBe(1 + winkBack + erinBack + wyattBack);
    // What they kept is what they paid for now.
    expect(pointsSpentOn(wyatt)).toBe(C.tier2 + C.levelByTier[1]);
    // A line for each hiker whose steps changed.
    const lines = s.log.filter((e) => e.kind === 'trait' && e.trait === 'Skill Trails');
    expect(lines.map((e) => (e.kind === 'trait' ? e.hikerId : ''))).toEqual([
      'grandpaWink',
      'erin',
      'wyatt',
    ]);
    expect(lines[0]).toMatchObject({
      text: `Grandpa Wink’s changed steps were reset: ${winkBack} points back to the party.`,
    });
    // Their slots follow (Recycler is a trait now), and it plays on.
    expect(erin.slots.map((x) => x.traitId)).toContain('erin-support-t1');
    expect(() => run(s, END)).not.toThrow();
  });

  it('a save with Prepper learned gets its points back', () => {
    const s = trailGame([['grandpaWink', 'wink-leader']]);
    const old = JSON.parse(serialize(s));
    old.saveVersion = 62;
    old.hikers[0].trails.learned = ['wink-leader-t1', 'wink-packer-t1'];
    old.party = { xp: 0, level: 1, points: 0 };
    const loaded = deserialize(JSON.stringify(old));
    if (!loaded.ok) throw new Error('no load');
    expect(hiker(loaded.state, 'grandpaWink').trails?.learned).toEqual(['wink-leader-t1']);
    expect(loaded.state.party?.points).toBe(C.openTree);
  });

  it('a hike saved now loads as it was, Seeker marks too', () => {
    const s = learn(
      trailGame([['wywee', 'wywee-scout'], 'gdog'], { challenges: true }),
      'wywee',
      'wywee-scout-t2',
      'wywee-scout-t3',
    );
    s.section.tiles.L!.scan = { has: false, seeker: true };
    const text = serialize(s);
    const loaded = deserialize(text);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.state.section.tiles.L?.scan).toEqual({ has: false, seeker: true });
    expect(serialize(loaded.state)).toBe(text);
  });
});
