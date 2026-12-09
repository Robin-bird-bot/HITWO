/**
 * Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, sections 26 to 33):
 * the plush rule, and the Skill Trails of Mindy, Wywee, Graduate Mom, Pepper
 * and Goldie, every step at every level.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../../engine/applyAction';
import { moveAllCost, moveCost } from '../../engine/costs';
import {
  fireNoRoomSince,
  gainResources,
  guardNight,
  moveReach,
  stepRecipesFor,
} from '../../engine/effects';
import { craftSetup, craftTier, dealCraft, ownCraftTier } from '../../engine/items/craft';
import { makeItem } from '../../engine/items/make';
import { resourceLimit } from '../../engine/inventory';
import { hitChance } from '../../engine/night/nightEvents';
import { farMoveTargets } from '../../engine/offTrail';
import { deserialize, serialize } from '../../engine/save';
import { scavengeSetup } from '../../engine/scavenge/setup';
import { sellPrice } from '../../engine/station/prices';
import { knownInDemand, nextInDemand } from '../../engine/station/stock';
import { END, hiker, place, run, toNight, trailGame } from '../../engine/test/fixtures';
import { withRetiredCards } from '../../engine/test/retiredChallenges';
import { learnReason, learnStep, levelCost, switchToggle, toggleOn } from '../../engine/trails';
import type { Action, ChallengeSection, GameEvent, GameState } from '../../engine/types';
import TEXT from '../../../docs/design/55-game-text.md?raw';
import { FAMILIES } from '../families';
import { MEDICAL_TOOLS } from '../items/tools';
import { ITEMS } from '../items';
import { ROSTER_BY_ID } from '../roster';
import {
  atLevel,
  DESIGNED_HIKERS,
  HIKER_TREES,
  LEVEL_ONE,
  levelCount,
  stepLevelOf,
  STEPS,
  type LevelOf,
} from './trees';

// The challenge mechanics are tested on the cards they were written for (Steep Trail).
withRetiredCards();

const MI = BALANCE.trails.mindy;
const WY = BALANCE.trails.wywee;
const GM = BALANCE.trails.graduateMom;
const PE = BALANCE.trails.pepper;
const GO = BALANCE.trails.goldie;

/** Runs `fn` with a BALANCE list set to these numbers, then puts them back. */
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

const abilityAction = (hikerId: string, abilityId: string, choice?: string): Action => ({
  type: 'useAbility',
  hikerId,
  abilityId,
  ...(choice ? { choice } : {}),
});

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

const stuffing = (s: GameState, id = 'pepper') => hiker(s, id).stats.energy;
const move = (hikerId: string, toTileId: string): Action => ({ type: 'move', hikerId, toTileId });
const moveAll = (hikerId: string, toTileId: string, bring: string[]): Action => ({
  type: 'moveAll',
  hikerId,
  toTileId,
  bring,
});
const trees = (id: string) => HIKER_TREES.find((h) => h.hikerId === id)!;

/** Every step learned at its last level: an upgrade reads the steps below at their top. */
const TOP: LevelOf = (id) => levelCount(STEPS.get(id)!.step);

/**
 * Every step's words at every level, as one line each: "Shifty 2: …", read
 * with these learned levels (58, section 11; the steps below at their top
 * unless said).
 */
function wordsOf(id: string, lvOf: LevelOf = TOP): string[] {
  return trees(id).trees.flatMap((t) =>
    t.steps.flatMap((step) =>
      Array.from({ length: levelCount(step) }, (_, i) => {
        const w = atLevel(step, i + 1, lvOf);
        const all = [w.text, w.on, w.off].filter(Boolean).join(' / ');
        expect(all, `${step.id} ${i + 1}`).not.toMatch(/[[\]]|^As /);
        // Each highlight is in the words, once (it marks the first it finds).
        for (const c of w.changed ?? []) {
          expect(all.split(c).length - 1, `${step.id} ${i + 1}: ${c}`).toBe(1);
        }
        return `${step.name} ${i + 1}: ${all}`;
      }),
    ),
  );
}

/** The upgrade steps' lines only. */
const upgradeLines = (id: string, lvOf: LevelOf) => {
  const names = new Set(
    trees(id)
      .trees.flatMap((t) => t.steps)
      .filter((s) => s.step === 'upgrade')
      .map((s) => s.name),
  );
  return wordsOf(id, lvOf).filter((w) => names.has(w.replace(/ \d+: .*$/, '')));
};

/** The Game Text doc's rows for a hiker: [name, "Tier N"], in its order. */
function docRows(heading: string, prefix: string): string[][] {
  return TEXT.split(heading)[1]!
    .split('\n')
    .filter((l) => l.includes(`\`step:${prefix}-`))
    .map((l) => /^\| (.+?) \((Tier \d)/.exec(l)!.slice(1, 3));
}

describe('Pepper and Goldie, playable (55, section 26)', () => {
  it('Pepper: Trekker and Hardy; no slots, no kit, Introvert, difficulty 9', () => {
    const r = ROSTER_BY_ID.get('pepper')!;
    expect(r.wip).toBeFalsy();
    expect(r.title).toBe('The Troublemaker');
    expect(r.family).toBe('plush');
    expect(r.slots).toEqual([]);
    expect(r.startingBag).toEqual({});
    expect(r.classes).toEqual(['trekker', 'hardy']);
    expect(r.difficulty).toBe(PE.difficulty);
    expect(PE.difficulty).toBe(9);
    expect(trees('pepper').moraleType).toBe('introvert');
    expect(trees('pepper').trees.map((t) => t.cls)).toEqual(['trekker', 'hardy']);
    expect(DESIGNED_HIKERS).toContain('pepper');
  });

  it('Goldie: “The Golden”, Support and Crafter; no slots, no kit, Extrovert, difficulty 6', () => {
    const r = ROSTER_BY_ID.get('goldie')!;
    expect(r.wip).toBeFalsy();
    expect(r.title).toBe('The Golden');
    expect(r.family).toBe('plush');
    expect(r.slots).toEqual([]);
    expect(r.startingBag).toEqual({});
    expect(r.classes).toEqual(['support', 'crafter']);
    expect(r.difficulty).toBe(GO.difficulty);
    expect(GO.difficulty).toBe(6);
    expect(trees('goldie').moraleType).toBe('extrovert');
    expect(trees('goldie').trees.map((t) => t.cls)).toEqual(['support', 'crafter']);
    expect(DESIGNED_HIKERS).toContain('goldie');
  });

  it('the steps, their kinds, and the Game Text doc’s names and tiers', () => {
    for (const [id, heading] of [
      ['pepper', "## Pepper's paths"],
      ['goldie', "## Goldie's paths"],
    ] as const) {
      const steps = trees(id).trees.flatMap((t) => t.steps);
      expect(docRows(heading, id)).toEqual(steps.map((s) => [s.name, `Tier ${s.tier}`]));
      for (const s of steps) expect(STEPS.get(s.id)?.owners).toEqual([id]);
    }
    const kinds = (id: string) =>
      trees(id).trees.flatMap((t) => t.steps.map((s) => [s.id, s.step, s.kind, s.upgrades]));
    expect(kinds('pepper')).toEqual([
      ['pepper-trekker-t1', 'new', 'passive', undefined],
      ['pepper-trekker-t2', 'upgrade', 'passive', 'pepper-trekker-t1'],
      ['pepper-trekker-t3', 'new', 'toggle', undefined],
      ['pepper-trekker-t4', 'new', 'usable', undefined],
      ['pepper-hardy-t1', 'new', 'passive', undefined],
      ['pepper-hardy-t2', 'upgrade', 'passive', 'pepper-hardy-t1'],
      ['pepper-hardy-t3', 'new', 'passive', undefined],
      ['pepper-hardy-t4', 'upgrade', 'passive', 'pepper-hardy-t3'],
    ]);
    expect(kinds('goldie')).toEqual([
      ['goldie-support-t1', 'new', 'passive', undefined],
      ['goldie-support-t2', 'new', 'passive', undefined],
      ['goldie-support-t3', 'upgrade', 'passive', 'goldie-support-t1'],
      ['goldie-support-t4', 'upgrade', 'passive', 'goldie-support-t2'],
      ['goldie-crafter-t1', 'new', 'passive', undefined],
      ['goldie-crafter-t2', 'upgrade', 'passive', 'goldie-crafter-t1'],
      ['goldie-crafter-t3', 'new', 'passive', undefined],
      ['goldie-crafter-t4', 'upgrade', 'passive', 'goldie-crafter-t3'],
    ]);
  });

  it('Pepper’s words at every level, written out', () => {
    const SNEAK = 'When no one else is on his tile, Pepper can move to';
    const REST =
      'A challenge he triggers or beats alone stays on its tile. He can’t check in by himself.';
    const EXTRAS = 'His moves pay no extra costs for special lines.';
    const HIDE =
      'Pepper doesn’t trigger challenges, and sits out a challenge the group brings him into.';
    const TROUBLE =
      'Alone, night events can’t happen to Pepper, but hikers on tiles next to his are 10% more likely to have one.';
    const AWAKE = 'Pepper gets another turn at Night, and +2 Luck at Night.';
    expect(wordsOf('pepper')).toEqual([
      `Shifty 1: ${SNEAK} a tile next to his. ${REST}`,
      `Shifty 2: ${SNEAK} a tile next to his. ${REST} ${EXTRAS}`,
      `Shifty II 1: ${SNEAK} a tile up to 2 lines away. ${REST} ${EXTRAS}`,
      `Shifty II 2: ${SNEAK} a tile up to 3 lines away. ${REST} ${EXTRAS}`,
      `Shifty II 3: ${SNEAK} a tile up to 4 lines away. ${REST} ${EXTRAS}`,
      `Hidden 1: ${HIDE} / Pepper faces challenges as usual.`,
      `Hidden 2: ${HIDE} / Pepper faces challenges as usual, and a challenge he beats is removed, even when he’s alone.`,
      'Teleport 1: For 3 Stuffing, Pepper moves to any tile in this biome.',
      'Teleport 2: For 2 Stuffing, Pepper moves to any tile in this biome.',
      'Teleport 3: Once a phase, for 2 Stuffing, Pepper moves to any tile in this biome.',
      'Troublemaker 1: Alone, Pepper is 50% less likely to have a night event, but hikers on tiles next to his are 10% more likely.',
      `Troublemaker 2: ${TROUBLE}`,
      `Troublemaker II 1: ${TROUBLE} Everyone on Pepper’s tile is 25% less likely to have a night event.`,
      `Troublemaker II 2: ${TROUBLE} Everyone on Pepper’s tile is 50% less likely to have a night event.`,
      `Troublemaker II 3: ${TROUBLE} Everyone on Pepper’s tile is 75% less likely to have a night event.`,
      'Always Awake 1: Pepper gets another turn at Night.',
      `Always Awake 2: ${AWAKE}`,
      `Always Awake II 1: ${AWAKE} Every hiker on Pepper’s tile gets another turn at Night.`,
    ]);
  });

  it('Goldie’s words at every level, written out', () => {
    const CHILD = '+1 Luck for every hiker on Goldie’s tile, +2 while Goldie has 8 or more Morale.';
    const HAND = 'Goldie’s crafts reveal 2 more cards, and his scavenges draw 1 more card.';
    const rolls = (n: string, tier: string) =>
      `Goldie crafts ${n} random type${n === 'one' ? '' : 's'} at Tier ${tier}, at Quality 2 or less.`;
    expect(wordsOf('goldie')).toEqual([
      'Golden Child 1: +1 Luck for every hiker on Goldie’s tile.',
      'Golden Child 2: +1 Luck for every hiker on Goldie’s tile, +2 while Goldie has 10 or more Morale.',
      `Golden Child 3: ${CHILD}`,
      'Golden Hand 1: Goldie’s crafts reveal 1 more card.',
      'Golden Hand 2: Goldie’s crafts reveal 1 more card, and his scavenges draw 1 more card.',
      `Golden Hand 3: ${HAND}`,
      `Golden Child II 1: ${CHILD} Items crafted on Goldie’s tile get +1 Quality.`,
      `Golden Child II 2: ${CHILD} Items crafted on Goldie’s tile get +2 Quality.`,
      `Golden Hand II 1: ${HAND} Every hiker on Goldie’s tile has Golden Hand.`,
      `Golden Hand II 2: ${HAND} Every hiker on Goldie’s tile, and on the tiles next to Goldie’s, has Golden Hand.`,
      `Golden Hand II 3: ${HAND} Every hiker, everywhere, has Golden Hand.`,
      ...['one', 'two', 'three', 'four'].map(
        (n, i) => `Golden Crafter ${i + 1}: ${rolls(n, 'II')}`,
      ),
      'Golden Crafter II 1: Goldie crafts his Golden Crafter types at Tier II, at Quality 3 or less.',
      'Golden Crafter II 2: Goldie crafts his Golden Crafter types at Tier II, at any Quality.',
      ...['one', 'two', 'three', 'four'].map(
        (n, i) => `Super Golden Crafter ${i + 1}: ${rolls(n, 'III')}`,
      ),
      'Super Golden Crafter II 1: Goldie crafts his Super Golden Crafter types at Tier III, at Quality 3 or less.',
      'Super Golden Crafter II 2: Goldie crafts his Super Golden Crafter types at Tier III, at any Quality.',
    ]);
  });
});

describe('the plush rule (55, section 27)', () => {
  /** Pepper (on these steps) and Gdog, both on L. */
  function pair(start = 'pepper-hardy', steps: string[] = []): GameState {
    const s = learn(trailGame([['pepper', start], 'gdog']), 'pepper', ...steps);
    for (const id of ['pepper', 'gdog']) place(s, id, 'L');
    return s;
  }

  it('a plush can’t be the mover of a Move All', () => {
    expect(validateAction(pair(), moveAll('pepper', 'M', ['gdog']))).toBe(
      'Pepper is a plush. Someone has to carry them.',
    );
    expect(FAMILIES.plush.rules).toBe(
      'Stuffing instead of Appetite and Energy. Can’t move alone or lead the group; others carry them for free (it uses their turn).',
    );
  });

  it('being brought uses their action and costs the mover nothing extra', () => {
    const s = pair();
    const alone = run(pair(), move('gdog', 'M'));
    const after = run(s, moveAll('gdog', 'M', ['pepper']));
    expect(hiker(after, 'pepper').tileId).toBe('M');
    expect(hiker(after, 'pepper').acted).toBe(true);
    expect(stuffing(after)).toBe(BALANCE.plush.stuffingMax);
    expect(hiker(after, 'gdog').stats.appetite).toBe(hiker(alone, 'gdog').stats.appetite);
  });

  it('a plush that has acted can’t be brought, unless the mover has Tank Butt', () => {
    const s = pair();
    hiker(s, 'pepper').acted = true;
    expect(validateAction(s, moveAll('gdog', 'M', ['pepper']))).toBe(
      'Pepper has already acted this morning.',
    );
    const tank = learn(
      trailGame([
        ['pepper', 'pepper-hardy'],
        ['grandpaSherman', 'sherman-leader'],
      ]),
      'pepper',
    );
    for (const id of ['pepper', 'grandpaSherman']) place(tank, id, 'L');
    hiker(tank, 'pepper').acted = true;
    expect(validateAction(tank, moveAll('grandpaSherman', 'M', ['pepper']))).toBeNull();
  });

  it('Shifty and Teleport can’t end on the checkpoint; a Move All that brings him there checks him in', () => {
    const s = pair('pepper-trekker', [
      'pepper-trekker-t2',
      'pepper-trekker-t3',
      'pepper-trekker-t4',
    ]);
    place(s, 'gdog', 'M');
    const NO = 'Pepper can’t check in alone. Someone has to bring them.';
    expect(validateAction(s, move('pepper', 'C'))).toBe(NO);
    // Shifty II: the checkpoint 2 lines from the trailhead.
    place(s, 'pepper', 'T');
    expect(validateAction(s, move('pepper', 'C'))).toBe(NO);
    expect(
      validateAction(s, {
        type: 'useAbility',
        hikerId: 'pepper',
        abilityId: 'pepperTeleport',
        choice: 'C',
      }),
    ).toBeTruthy();
    place(s, 'pepper', 'M');
    const brought = run(s, moveAll('gdog', 'C', ['pepper']));
    expect(hiker(brought, 'pepper').status).toBe('checkedIn');
    expect(hiker(brought, 'gdog').status).toBe('checkedIn');
  });

  it('never stranded: once everyone else has checked in, a plush makes its own way in', () => {
    const NO = 'Pepper can’t check in alone. Someone has to bring them.';
    const s = pair('pepper-trekker');
    place(s, 'gdog', 'R');
    expect(validateAction(s, move('pepper', 'C')), 'Gdog is still out there').toBe(NO);
    const gdogIn = run(s, move('gdog', 'C'));
    expect(hiker(gdogIn, 'gdog').status).toBe('checkedIn');
    const after = run(gdogIn, move('pepper', 'C'));
    expect(hiker(after, 'pepper').status).toBe('checkedIn');
    expect(!!after.station || !!after.summit, 'the section ends').toBe(true);
    // A plush with no Shifty too: Goldie walks in by himself.
    const g = trailGame(['goldie', 'gdog']);
    place(g, 'goldie', 'L');
    place(g, 'gdog', 'R');
    expect(validateAction(g, move('goldie', 'M'))).toMatch(/can’t move alone/);
    const alone = run(g, move('gdog', 'C'));
    expect(validateAction(alone, move('goldie', 'M'))).toBeNull();
    expect(hiker(run(alone, move('goldie', 'C')), 'goldie').status).toBe('checkedIn');
  });

  it('the Trampoline’s hop is a move: a plush can’t hop alone or onto the checkpoint', () => {
    const hop = (g: GameState, hikerId: string, to: string): Action => {
      const item = makeItem(g, 'trampoline', { quality: 3 });
      hiker(g, hikerId).inventory.bag.push(item);
      return { type: 'useItem', hikerId, itemUid: item.uid, targetId: hikerId, choice: to };
    };
    // Goldie (no Shifty) on L, Gdog out on R: no hop at all, not even off the checkpoint.
    const g = trailGame(['goldie', 'gdog']);
    place(g, 'goldie', 'L');
    place(g, 'gdog', 'R');
    expect(validateAction(g, hop(g, 'goldie', 'C'))).toMatch(/can’t move alone/);
    expect(validateAction(g, hop(g, 'goldie', 'T'))).toMatch(/can’t move alone/);
    // Pepper with Shifty, alone: he may hop, but not onto the checkpoint.
    const s = pair('pepper-trekker');
    place(s, 'gdog', 'R');
    expect(validateAction(s, hop(s, 'pepper', 'C'))).toBe(
      'Pepper can’t check in alone. Someone has to bring them.',
    );
    expect(validateAction(s, hop(s, 'pepper', 'T'))).toBeNull();
    // Once Gdog has checked in, Goldie hops in by himself.
    const alone = run(g, move('gdog', 'C'));
    const after = run(alone, hop(alone, 'goldie', 'C'));
    expect(hiker(after, 'goldie').status).toBe('checkedIn');
  });

  it('Very Low Stuffing still lets others bring them', () => {
    const s = pair();
    hiker(s, 'pepper').stats.energy = BALANCE.plush.veryLow;
    hiker(s, 'pepper').stats.appetite = BALANCE.plush.veryLow;
    expect(validateAction(s, moveAll('gdog', 'M', ['pepper']))).toBeNull();
  });
});

describe('Pepper’s Trekker path: Shifty, Hidden, Teleport', () => {
  /** Pepper alone on L (Gdog on R), with these steps. */
  function sneak(steps: string[] = []): GameState {
    const s = learn(trailGame([['pepper', 'pepper-trekker'], 'gdog']), 'pepper', ...steps);
    place(s, 'pepper', 'L');
    place(s, 'gdog', 'R');
    return s;
  }
  /** A card waiting on a tile, as the pool places it. */
  const cardOn = (s: GameState, tileId: string, cardId = 'steep-trail') => {
    delete s.noChallenges;
    s.section.tiles[tileId]!.revealedCard = { cardId, tier: 1, scale: 1 };
    return s;
  };
  const resolve = (...sections: ChallengeSection[]): Action => ({
    type: 'resolveChallenge',
    sections,
  });
  const pays = (hikerId: string): ChallengeSection => ({
    hikerId,
    pay: true,
    option: 0,
    gifts: [{ kind: 'stat', req: 0, from: hikerId, stat: 'energy', count: 2 }],
  });

  it('Shifty: alone, a normal move (his turn, Stuffing for the line); not with someone watching', () => {
    const s = sneak();
    const cost = moveCost(s, 'pepper', 'M')!;
    // L–M is muddy: 1 Appetite to cross and 1 more.
    expect(cost.appetite).toBe(2);
    const after = run(s, move('pepper', 'M'));
    expect(hiker(after, 'pepper').tileId).toBe('M');
    expect(hiker(after, 'pepper').acted).toBe(true);
    expect(stuffing(after)).toBe(BALANCE.plush.stuffingMax - 2);
    place(s, 'gdog', 'L');
    expect(validateAction(s, move('pepper', 'M'))).toBe(
      'Pepper only sneaks off when no one’s watching.',
    );
    // Without Shifty, a plush doesn’t move by himself at all.
    const hardy = trailGame([['pepper', 'pepper-hardy'], 'gdog']);
    place(hardy, 'gdog', 'R');
    expect(validateAction(hardy, move('pepper', 'L'))).toMatch(/can’t move alone/);
  });

  it('Shifty, level 2: no extra costs for special lines', () => {
    const s = sneak();
    place(s, 'pepper', 'T');
    expect(moveCost(s, 'pepper', 'M')).toMatchObject({ appetite: 1, energy: 1 });
    toLevel(s, 'pepper', 'pepper-trekker-t1', 2);
    expect(moveCost(s, 'pepper', 'M')).toMatchObject({ appetite: 1, energy: 0 });
    place(s, 'pepper', 'L');
    expect(moveCost(s, 'pepper', 'M')).toMatchObject({ appetite: 1 });
  });

  it('Shifty: a challenge he triggers alone stays on its tile, face up, passed or not', () => {
    const s = run(cardOn(sneak(), 'M'), move('pepper', 'M'));
    expect(s.challenge).toMatchObject({ tileId: 'M', hikerIds: ['pepper'], cardId: 'steep-trail' });
    expect(s.section.tiles.M!.revealedCard).toBeUndefined();
    const passed = run(s, resolve(pays('pepper')));
    expect(passed.challenge).toBeUndefined();
    expect(passed.section.tiles.M!.revealedCard).toMatchObject({ cardId: 'steep-trail' });
    expect(passed.section.tiles.M!.revealedCard?.hidden).toBeUndefined();
    const failed = run(s, resolve({ hikerId: 'pepper', pay: false, gifts: [] }));
    expect(failed.section.tiles.M!.revealedCard).toMatchObject({ cardId: 'steep-trail' });
    // Faced with someone else, it goes as usual.
    const both = cardOn(sneak(), 'M');
    place(both, 'gdog', 'L');
    const group = run(both, moveAll('gdog', 'M', ['pepper']));
    // Hidden isn't learned: Pepper faces it too.
    expect([...(group.challenge?.hikerIds ?? [])].sort()).toEqual(['gdog', 'pepper']);
    const done = run(group, resolve(pays('gdog'), pays('pepper')));
    expect(done.section.tiles.M!.revealedCard).toBeUndefined();
  });

  it('Shifty II: a tile up to 2, 3 or 4 lines away, for the first line’s cost; the tiles between aren’t visited', () => {
    const s = sneak(['pepper-trekker-t2']);
    expect(moveReach(s, hiker(s, 'pepper'))).toBe(2);
    toLevel(s, 'pepper', 'pepper-trekker-t2', 2);
    expect(moveReach(s, hiker(s, 'pepper'))).toBe(3);
    toLevel(s, 'pepper', 'pepper-trekker-t2', 3);
    expect(moveReach(s, hiker(s, 'pepper'))).toBe(4);
    // On the fixture map, R is 2 lines from L (by T, M or C).
    expect(farMoveTargets(s, hiker(s, 'pepper'))).toEqual(['R']);
    place(s, 'gdog', 'M');
    for (const id of ['M', 'R', 'C']) delete s.section.tiles[id]!.visited;
    // The cheapest first line is the normal one to T: 1 Stuffing.
    expect(moveCost(s, 'pepper', 'R')).toMatchObject({ appetite: 1, energy: 0 });
    const after = run(s, move('pepper', 'R'));
    expect(hiker(after, 'pepper').tileId).toBe('R');
    expect(stuffing(after)).toBe(BALANCE.plush.stuffingMax - 1);
    expect(after.section.tiles.R!.visited).toBe(true);
    expect(after.section.tiles.C!.visited).toBeFalsy();
    // Without Shifty II, only the tiles next to his.
    expect(farMoveTargets(sneak(), hiker(sneak(), 'pepper'))).toEqual([]);
    expect(validateAction(sneak(), move('pepper', 'R'))).toBe(
      'That tile isn’t connected to this one.',
    );
  });

  it('Hidden (on, as learned): he triggers nothing, and the card stays for whoever comes next', () => {
    const s = cardOn(sneak(['pepper-trekker-t2', 'pepper-trekker-t3']), 'M');
    const after = run(s, move('pepper', 'M'));
    expect(after.challenge).toBeUndefined();
    expect(after.section.tiles.M!.revealedCard).toMatchObject({ cardId: 'steep-trail' });
    expect(after.log.findLast((e) => e.kind === 'trait')).toMatchObject({
      hikerId: 'pepper',
      trait: 'Hidden',
      text: 'Pepper is hiding. He sits this one out.',
    });
    // Gdog comes next: it opens for Gdog only, Pepper sitting it out.
    place(after, 'gdog', 'L');
    const next = run(after, move('gdog', 'M'));
    expect(next.challenge).toMatchObject({ hikerIds: ['gdog'] });
  });

  it('Hidden: brought onto a challenge, he sits it out', () => {
    const s = cardOn(sneak(['pepper-trekker-t2', 'pepper-trekker-t3']), 'M');
    place(s, 'gdog', 'L');
    const after = run(s, moveAll('gdog', 'M', ['pepper']));
    expect(after.challenge).toMatchObject({
      hikerIds: ['gdog'],
      sitOut: [
        { hikerId: 'pepper', source: 'Hidden', line: 'Pepper is hiding. He sits this one out.' },
      ],
    });
  });

  it('Hidden at Very low Stuffing: the switch keeps its setting but does nothing (56, section 24)', () => {
    const s = cardOn(sneak(['pepper-trekker-t2', 'pepper-trekker-t3']), 'M');
    place(s, 'gdog', 'L');
    hiker(s, 'pepper').stats.energy = BALANCE.plush.veryLow;
    hiker(s, 'pepper').stats.appetite = BALANCE.plush.veryLow;
    expect(
      validateAction(s, { type: 'toggleTrait', hikerId: 'pepper', traitId: 'pepper-trekker-t3' }),
    ).toBe('Pepper’s Stuffing is too low to use their traits.');
    expect(toggleOn(hiker(s, 'pepper'), 'pepper-trekker-t3')).toBe(true);
    // Brought onto a challenge, he faces it: Hidden is off with his other traits.
    const after = run(s, moveAll('gdog', 'M', ['pepper']));
    expect([...(after.challenge?.hikerIds ?? [])].sort()).toEqual(['gdog', 'pepper']);
    expect(after.challenge?.sitOut).toBeUndefined();
    // Above 5, it's back.
    hiker(s, 'pepper').stats.energy = BALANCE.plush.veryLow + 1;
    hiker(s, 'pepper').stats.appetite = BALANCE.plush.veryLow + 1;
    expect(run(s, moveAll('gdog', 'M', ['pepper'])).challenge).toMatchObject({
      hikerIds: ['gdog'],
    });
  });

  it('Hidden off: as usual; level 2, a challenge he beats alone is removed', () => {
    const s = sneak(['pepper-trekker-t2', 'pepper-trekker-t3']);
    switchToggle(s, hiker(s, 'pepper'), 'pepper-trekker-t3');
    const opened = run(cardOn(s, 'M'), move('pepper', 'M'));
    expect(opened.challenge).toMatchObject({ hikerIds: ['pepper'] });
    // Level 1: Shifty keeps it.
    expect(run(opened, resolve(pays('pepper'))).section.tiles.M!.revealedCard).toBeDefined();
    // Level 2: beaten, it goes; failed, it stays.
    const l2 = toLevel(
      sneak(['pepper-trekker-t2', 'pepper-trekker-t3']),
      'pepper',
      'pepper-trekker-t3',
      2,
    );
    switchToggle(l2, hiker(l2, 'pepper'), 'pepper-trekker-t3');
    const open2 = run(cardOn(l2, 'M'), move('pepper', 'M'));
    expect(run(open2, resolve(pays('pepper'))).section.tiles.M!.revealedCard).toBeUndefined();
    const failed = run(open2, resolve({ hikerId: 'pepper', pay: false, gifts: [] }));
    expect(failed.section.tiles.M!.revealedCard).toBeDefined();
  });

  describe('Teleport', () => {
    const ALL = ['pepper-trekker-t2', 'pepper-trekker-t3', 'pepper-trekker-t4'];
    const teleport = (choice: string): Action => ({
      type: 'useAbility',
      hikerId: 'pepper',
      abilityId: 'pepperTeleport',
      choice,
    });

    it('for 3 Stuffing, any tile in this biome; a free use, with anyone on his tile, once a day', () => {
      const s = sneak(ALL);
      place(s, 'gdog', 'L');
      const after = run(s, teleport('R'));
      expect(hiker(after, 'pepper').tileId).toBe('R');
      expect(stuffing(after)).toBe(BALANCE.plush.stuffingMax - 3);
      expect(hiker(after, 'pepper').acted).toBe(false);
      expect(validateAction(after, teleport('M'))).toBe('Teleport is used up today.');
      // Not his own tile, nor the checkpoint.
      expect(validateAction(s, teleport('L'))).toBeTruthy();
      expect(validateAction(s, teleport('C'))).toBeTruthy();
      // Below 3 Stuffing his traits are off now (Very low is 5 or less: 56, section 24),
      // so that's the refusal; at 6, Teleport works.
      hiker(s, 'pepper').stats.energy = 2;
      expect(validateAction(s, teleport('R'))).toBe(
        'Pepper’s Stuffing is too low to use their traits.',
      );
      hiker(s, 'pepper').stats.energy = BALANCE.plush.veryLow + 1;
      expect(validateAction(s, teleport('R'))).toBeNull();
    });

    it('level 2: 2 Stuffing; level 3: once a phase', () => {
      const s = toLevel(sneak(ALL), 'pepper', 'pepper-trekker-t4', 2);
      const after = run(s, teleport('R'));
      expect(stuffing(after)).toBe(BALANCE.plush.stuffingMax - 2);
      expect(validateAction(run(after, END), teleport('M'))).toBe('Teleport is used up today.');
      const l3 = toLevel(sneak(ALL), 'pepper', 'pepper-trekker-t4', 3);
      const once = run(l3, teleport('R'));
      expect(validateAction(once, teleport('M'))).toBe('Teleport is used up this phase.');
      expect(validateAction(run(once, END), teleport('M'))).toBeNull();
    });

    it('arriving opens the tile’s card as a move would, unless Hidden is on', () => {
      const hidden = run(cardOn(sneak(ALL), 'M'), teleport('M'));
      expect(hidden.challenge).toBeUndefined();
      expect(hidden.section.tiles.M!.revealedCard).toMatchObject({ cardId: 'steep-trail' });
      const s = cardOn(sneak(ALL), 'M');
      switchToggle(s, hiker(s, 'pepper'), 'pepper-trekker-t3');
      const opened = run(s, teleport('M'));
      expect(opened.challenge).toMatchObject({ tileId: 'M', hikerIds: ['pepper'] });
    });
  });
});

describe('Pepper’s Hardy path: Troublemaker, Always Awake', () => {
  /** Pepper on L and Gdog on M (next to L), with these steps; Ash-like baseline on the other path. */
  function night(start: string, steps: string[] = []): GameState {
    const s = learn(trailGame([['pepper', start], 'gdog']), 'pepper', ...steps);
    place(s, 'pepper', 'L', { morale: 8 });
    place(s, 'gdog', 'M', { morale: 8 });
    return s;
  }
  const chance = (s: GameState, id: string) => hitChance(s, hiker(s, id));
  const base = night('pepper-trekker');

  it('Troublemaker: alone, Pepper ×0.5 and the tiles next to his ×1.1; not alone, nothing', () => {
    const s = night('pepper-hardy');
    expect(chance(s, 'pepper') / chance(base, 'pepper')).toBeCloseTo(PE.troublemaker.alone);
    expect(chance(s, 'gdog') / chance(base, 'gdog')).toBeCloseTo(PE.troublemaker.nextTo);
    // Not next to him: as usual.
    place(s, 'gdog', 'R');
    place(base, 'gdog', 'R');
    expect(chance(s, 'gdog')).toBeCloseTo(chance(base, 'gdog'));
    // With Gdog on his tile, he isn't alone.
    place(s, 'gdog', 'L');
    place(base, 'gdog', 'L');
    expect(chance(s, 'pepper')).toBeCloseTo(chance(base, 'pepper'));
    expect(chance(s, 'gdog')).toBeCloseTo(chance(base, 'gdog'));
    place(base, 'gdog', 'M');
  });

  it('Troublemaker, level 2: alone, night events can’t happen to him', () => {
    const s = toLevel(night('pepper-hardy'), 'pepper', 'pepper-hardy-t1', 2);
    expect(guardNight(s, hiker(s, 'pepper'), ['resources'])).toMatchObject({
      trait: 'Troublemaker',
    });
    expect(guardNight(s, hiker(s, 'gdog'), ['resources'])).toBeUndefined();
    place(s, 'gdog', 'L');
    expect(guardNight(s, hiker(s, 'pepper'), ['resources'])).toBeUndefined();
    expect(guardNight(night('pepper-hardy'), hiker(s, 'pepper'), ['resources'])).toBeUndefined();
  });

  it('Troublemaker II: everyone on his tile ×0.75, ×0.5, ×0.25, alone or not; the chances multiply', () => {
    for (const level of [1, 2, 3]) {
      const s = toLevel(
        night('pepper-hardy', ['pepper-hardy-t2']),
        'pepper',
        'pepper-hardy-t2',
        level,
      );
      const x = PE.troublemaker.tile[level - 1]!;
      place(s, 'gdog', 'L');
      place(base, 'gdog', 'L');
      expect(chance(s, 'pepper') / chance(base, 'pepper'), `level ${level}`).toBeCloseTo(x);
      expect(chance(s, 'gdog') / chance(base, 'gdog'), `level ${level}`).toBeCloseTo(x);
      // Alone, his own ×0.5 too.
      place(s, 'gdog', 'R');
      place(base, 'gdog', 'R');
      expect(chance(s, 'pepper') / chance(base, 'pepper')).toBeCloseTo(PE.troublemaker.alone * x);
    }
    place(base, 'gdog', 'M');
  });

  /** Keeps watch, then sleeps: the second turn is Always Awake's. */
  const watch = (id: string): Action => ({ type: 'keepWatch', hikerId: id });
  const sleep = (id: string): Action => ({ type: 'sleep', hikerId: id });

  it('Always Awake: another turn at Night, once a night, after his first', () => {
    let s = toNight(night('pepper-hardy', ['pepper-hardy-t2', 'pepper-hardy-t3']));
    s = run(s, watch('pepper'));
    expect(hiker(s, 'pepper').acted).toBe(false);
    s = run(s, sleep('pepper'));
    expect(hiker(s, 'pepper').acted).toBe(true);
    // Not by day.
    const day = night('pepper-hardy', ['pepper-hardy-t2', 'pepper-hardy-t3']);
    place(day, 'pepper', 'L');
    expect(hiker(run(day, { type: 'tend', hikerId: 'pepper' }), 'pepper').acted).toBe(true);
    // Gdog beside him gets nothing.
    let g = toNight(night('pepper-hardy', ['pepper-hardy-t2', 'pepper-hardy-t3']));
    place(g, 'gdog', 'L');
    g = run(g, watch('gdog'));
    expect(hiker(g, 'gdog').acted).toBe(true);
  });

  it('Always Awake, level 2: +2 Luck at Night, scavenging and crafting', () => {
    const steps = ['pepper-hardy-t2', 'pepper-hardy-t3'];
    const s = toLevel(night('pepper-hardy', steps), 'pepper', 'pepper-hardy-t3', 2);
    const one = night('pepper-hardy', steps);
    const luck = (st: GameState) => scavengeSetup(st, hiker(st, 'pepper')).luck;
    const craft = (st: GameState) => craftSetup(st, hiker(st, 'pepper'), 'tool').luck;
    expect(luck(s)).toBe(luck(one));
    s.phase = 'night';
    one.phase = 'night';
    expect(luck(s) - luck(one)).toBe(PE.alwaysAwake.luck);
    expect(craft(s) - craft(one)).toBe(PE.alwaysAwake.luck);
  });

  it('Always Awake II: every hiker on his tile gets another turn at Night, once', () => {
    const steps = ['pepper-hardy-t2', 'pepper-hardy-t3', 'pepper-hardy-t4'];
    let s = toNight(night('pepper-hardy', steps));
    place(s, 'gdog', 'L');
    s = run(s, watch('gdog'));
    expect(hiker(s, 'gdog').acted).toBe(false);
    s = run(s, sleep('gdog'));
    expect(hiker(s, 'gdog').acted).toBe(true);
    // Pepper's own still works.
    s = run(s, sleep('pepper'));
    expect(hiker(s, 'pepper').acted).toBe(false);
    // Off his tile: no.
    let off = toNight(night('pepper-hardy', steps));
    off = run(off, watch('gdog'));
    expect(hiker(off, 'gdog').acted).toBe(true);
  });

  it('Always Awake II: a move counts on the tile it sets off from', () => {
    const steps = ['pepper-hardy-t2', 'pepper-hardy-t3', 'pepper-hardy-t4'];
    // Leaving his tile: another turn.
    const away = toNight(night('pepper-hardy', steps));
    place(away, 'gdog', 'L');
    const left = run(away, move('gdog', 'M'));
    expect(hiker(left, 'gdog')).toMatchObject({ tileId: 'M', acted: false });
    // Coming onto his tile: no.
    const onto = run(toNight(night('pepper-hardy', steps)), move('gdog', 'L'));
    expect(hiker(onto, 'gdog')).toMatchObject({ tileId: 'L', acted: true });
    // Bringing him along: they set off from his tile together.
    const both = toNight(night('pepper-hardy', steps));
    place(both, 'gdog', 'L');
    const group = run(both, moveAll('gdog', 'M', ['pepper']));
    expect(hiker(group, 'gdog')).toMatchObject({ tileId: 'M', acted: false });
  });
});

describe('Goldie’s Support path: Golden Child, Golden Hand', () => {
  /** Goldie and Gdog on L, with these steps; Goldie at this Morale. */
  function golden(start: string, steps: string[] = [], morale = 5): GameState {
    const s = learn(trailGame([['goldie', start], 'gdog']), 'goldie', ...steps);
    place(s, 'goldie', 'L', { morale });
    place(s, 'gdog', 'L', { morale: 5 });
    return s;
  }
  const plain = golden('goldie-crafter');
  const luck = (s: GameState, id: string) => scavengeSetup(s, hiker(s, id)).luck;
  const craftLuck = (s: GameState, id: string) => craftSetup(s, hiker(s, id), 'tool').luck;

  it('Golden Child: +1 Luck for every hiker on his tile, him too; not next door', () => {
    const s = golden('goldie-support');
    for (const id of ['goldie', 'gdog']) {
      expect(luck(s, id) - luck(plain, id), id).toBe(1);
      expect(craftLuck(s, id) - craftLuck(plain, id), id).toBe(1);
    }
    expect(scavengeSetup(s, hiker(s, 'gdog')).bonuses.map((b) => b.label)).toContain(
      'Golden Child: +1 Luck (Goldie is here)',
    );
    place(s, 'gdog', 'M');
    place(plain, 'gdog', 'M');
    expect(luck(s, 'gdog')).toBe(luck(plain, 'gdog'));
    place(plain, 'gdog', 'L');
  });

  it('Golden Child, levels 2 and 3: +2 while his Morale is 10 or more, then 8 or more', () => {
    const at = (level: number, morale: number) => {
      const s = toLevel(golden('goldie-support', [], morale), 'goldie', 'goldie-support-t1', level);
      const p = golden('goldie-crafter', [], morale);
      return luck(s, 'gdog') - luck(p, 'gdog');
    };
    expect(at(2, 10)).toBe(2);
    expect(at(2, 9)).toBe(1);
    expect(at(3, 8)).toBe(2);
    expect(at(3, 7)).toBe(1);
    expect(at(1, 10)).toBe(1);
  });

  it('Golden Hand: his crafts reveal 1 more card (level 3: 2); level 2, his scavenges draw 1 more', () => {
    const flips = (s: GameState, id = 'goldie') => craftSetup(s, hiker(s, id), 'tool').flips;
    const draws = (s: GameState, id = 'goldie') => scavengeSetup(s, hiker(s, id)).count;
    const s = golden('goldie-support', ['goldie-support-t2']);
    expect(flips(s) - flips(plain)).toBe(1);
    expect(draws(s)).toBe(draws(plain));
    toLevel(s, 'goldie', 'goldie-support-t2', 2);
    expect(flips(s) - flips(plain)).toBe(1);
    expect(draws(s) - draws(plain)).toBe(1);
    toLevel(s, 'goldie', 'goldie-support-t2', 3);
    expect(flips(s) - flips(plain)).toBe(2);
    expect(draws(s) - draws(plain)).toBe(1);
    // Only Goldie's.
    expect(flips(s, 'gdog')).toBe(flips(plain, 'gdog'));
  });

  it('Golden Child II: items crafted on his tile get +1 Quality (level 2: +2), Goldie’s too', () => {
    const steps = ['goldie-support-t2', 'goldie-support-t3'];
    const s = golden('goldie-support', steps);
    const q = (st: GameState, id: string) => craftSetup(st, hiker(st, id), 'tool').quality;
    expect(q(s, 'gdog') - q(plain, 'gdog')).toBe(1);
    expect(q(s, 'goldie') - q(plain, 'goldie')).toBe(1);
    toLevel(s, 'goldie', 'goldie-support-t3', 2);
    expect(q(s, 'gdog') - q(plain, 'gdog')).toBe(2);
    // Golden Child's Luck stays.
    expect(craftLuck(s, 'gdog') - craftLuck(plain, 'gdog')).toBe(1);
    place(s, 'gdog', 'M');
    place(plain, 'gdog', 'M');
    expect(q(s, 'gdog')).toBe(q(plain, 'gdog'));
    place(plain, 'gdog', 'L');
  });

  it('Golden Hand II: hikers on his tile have Golden Hand at his level; then the tiles next to his; then everyone', () => {
    const steps = ['goldie-support-t2', 'goldie-support-t3', 'goldie-support-t4'];
    const s = toLevel(golden('goldie-support', steps), 'goldie', 'goldie-support-t2', 3);
    const flips = (st: GameState) => craftSetup(st, hiker(st, 'gdog'), 'tool').flips;
    const draws = (st: GameState) => scavengeSetup(st, hiker(st, 'gdog')).count;
    expect(flips(s) - flips(plain)).toBe(GO.goldenHand.flips[2]);
    expect(draws(s) - draws(plain)).toBe(GO.goldenHand.cards[2]);
    // Next door (M): only from level 2.
    place(s, 'gdog', 'M');
    place(plain, 'gdog', 'M');
    expect(flips(s)).toBe(flips(plain));
    toLevel(s, 'goldie', 'goldie-support-t4', 2);
    expect(flips(s) - flips(plain)).toBe(GO.goldenHand.flips[2]);
    // Two lines away (R): only at level 3.
    place(s, 'gdog', 'R');
    place(plain, 'gdog', 'R');
    expect(flips(s)).toBe(flips(plain));
    toLevel(s, 'goldie', 'goldie-support-t4', 3);
    expect(flips(s) - flips(plain)).toBe(GO.goldenHand.flips[2]);
    // Goldie's own isn't counted twice.
    expect(
      craftSetup(s, hiker(s, 'goldie'), 'tool').flips -
        craftSetup(plain, hiker(plain, 'goldie'), 'tool').flips,
    ).toBe(2);
    place(plain, 'gdog', 'L');
  });
});

describe('Goldie’s Crafter path: Golden Crafter, Super Golden Crafter', () => {
  const TYPES = ['tool', 'clothes', 'food', 'shelter'] as const;
  const WORDS: Record<string, string> = {
    tool: 'Tools',
    clothes: 'Clothes',
    food: 'Food',
    shelter: 'Shelter',
  };
  const crafter = (seed = 1) => trailGame([['goldie', 'goldie-crafter'], 'gdog'], { seed });
  const rolled = (s: GameState, step: string) => hiker(s, 'goldie').trails?.rolled?.[step] ?? [];
  const tier = (s: GameState, type: (typeof TYPES)[number]) =>
    ownCraftTier(hiker(s, 'goldie'), type, s);
  const limit = (s: GameState, type: (typeof TYPES)[number], t: number) =>
    craftSetup(s, hiker(s, 'goldie'), type).limit(t);
  const popups = (s: GameState) =>
    s.log.filter((e) => e.kind === 'trait' && e.hikerId === 'goldie' && e.popup);

  it('Golden Crafter: one random type at Tier II, at Quality 2 or less, with a pop-up', () => {
    const s = crafter();
    const [type] = rolled(s, 'goldie-crafter-t1');
    expect(TYPES).toContain(type);
    const t = type as (typeof TYPES)[number];
    expect(tier(s, t)).toBe(2);
    expect(limit(s, t, 2)).toBe(2);
    expect(limit(s, t, 1)).toBe(5);
    for (const other of TYPES.filter((x) => x !== t)) expect(tier(s, other)).toBe(1);
    expect(popups(s)).toHaveLength(1);
    expect(popups(s)[0]).toMatchObject({
      trait: 'Golden Crafter',
      text: `Goldie crafts ${WORDS[t]} at Tier II!`,
      popup: { bold: WORDS[t] },
    });
  });

  it('its levels: another type each, for 1, 2 and 3 points; never one he has', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const s = crafter(seed);
      const h = hiker(s, 'goldie');
      expect(
        [2, 3, 4].map(() => {
          const cost = levelCost(h, 'goldie-crafter-t1');
          learnStep(s, h, 'goldie-crafter-t1');
          return cost;
        }),
      ).toEqual(GO.crafter.levelCost);
      expect([...rolled(s, 'goldie-crafter-t1')].sort()).toEqual([...TYPES].sort());
      for (const t of TYPES) expect(tier(s, t)).toBe(2);
      expect(popups(s)).toHaveLength(4);
    }
    // Seeded: the same seed rolls the same types.
    const a = crafter(9);
    const b = crafter(9);
    expect(rolled(a, 'goldie-crafter-t1')).toEqual(rolled(b, 'goldie-crafter-t1'));
  });

  it('a type he already crafts at Tier II isn’t rolled; with none left, the level waits', () => {
    const s = crafter(3);
    const h = hiker(s, 'goldie');
    const [first] = rolled(s, 'goldie-crafter-t1');
    const others = TYPES.filter((t) => t !== first);
    h.craftTier = { [others[0]!]: 2, [others[1]!]: 2 };
    learnStep(s, h, 'goldie-crafter-t1');
    expect(rolled(s, 'goldie-crafter-t1')).toEqual([first, others[2]]);
    h.craftTier = { ...h.craftTier, [others[2]!]: 2 };
    s.party = { xp: 0, level: 6, points: 9 };
    s.phase = 'night';
    expect(learnReason(s, h, 'goldie-crafter-t1')).toBe(
      'Goldie already crafts every type at Tier II.',
    );
  });

  it('at Very low Stuffing his Golden Crafter types are back at Tier I, and Tier II is refused (56, section 24)', () => {
    const s = crafter();
    const t = rolled(s, 'goldie-crafter-t1')[0] as (typeof TYPES)[number];
    hiker(s, 'goldie').stats.energy = BALANCE.plush.veryLow;
    hiker(s, 'goldie').stats.appetite = BALANCE.plush.veryLow;
    expect(tier(s, t)).toBe(1);
    // What he rolled is kept.
    expect(rolled(s, 'goldie-crafter-t1')).toEqual([t]);
    // At a station's Workbench (no action needed), one more tier than that.
    const at = run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'businessman' } });
    hiker(at, 'goldie').stats.energy = BALANCE.plush.veryLow;
    hiker(at, 'goldie').stats.appetite = BALANCE.plush.veryLow;
    expect(craftTier(at, hiker(at, 'goldie'), t)).toBe(2);
    expect(validateAction(at, { type: 'craft', hikerId: 'goldie', itemType: t, tier: 3 })).toBe(
      'Goldie’s Stuffing is too low to use their traits.',
    );
    hiker(at, 'goldie').stats.energy = BALANCE.plush.veryLow + 1;
    hiker(at, 'goldie').stats.appetite = BALANCE.plush.veryLow + 1;
    expect(craftTier(at, hiker(at, 'goldie'), t)).toBe(3);
    hiker(s, 'goldie').stats.energy = BALANCE.plush.veryLow + 1;
    expect(tier(s, t)).toBe(2);
  });

  it('Golden Crafter II: his Tier II items can be Quality 3; level 2, any Quality', () => {
    const s = learn(crafter(), 'goldie', 'goldie-crafter-t2');
    const t = rolled(s, 'goldie-crafter-t1')[0] as (typeof TYPES)[number];
    expect(tier(s, t)).toBe(2);
    expect(limit(s, t, 2)).toBe(3);
    toLevel(s, 'goldie', 'goldie-crafter-t2', 2);
    expect(limit(s, t, 2)).toBe(5);
  });

  it('Super Golden Crafter: a type at Tier III, Golden Crafter’s too; II raises its Quality', () => {
    const s = learn(crafter(), 'goldie', 'goldie-crafter-t2', 'goldie-crafter-t3');
    const [t3] = rolled(s, 'goldie-crafter-t3');
    const t = t3 as (typeof TYPES)[number];
    expect(tier(s, t)).toBe(3);
    expect(limit(s, t, 3)).toBe(2);
    expect(popups(s).at(-1)).toMatchObject({ text: `Goldie crafts ${WORDS[t]} at Tier III!` });
    toLevel(s, 'goldie', 'goldie-crafter-t3', 4);
    expect([...rolled(s, 'goldie-crafter-t3')].sort()).toEqual([...TYPES].sort());
    learn(s, 'goldie', 'goldie-crafter-t4');
    expect(limit(s, t, 3)).toBe(3);
    toLevel(s, 'goldie', 'goldie-crafter-t4', 2);
    expect(limit(s, t, 3)).toBe(5);
  });
});

describe('Mindy, Wywee and Graduate Mom, playable (55, section 26)', () => {
  it('their paths, classes, morale types and difficulty; no slots, no kit', () => {
    for (const [id, classes, moraleType, difficulty] of [
      ['mindy', ['leader', 'smith', 'support'], 'ambivert', MI.difficulty],
      // Scout since Dec 9 (58, section 5).
      ['wywee', ['trekker', 'controller', 'scout'], 'energetic', WY.difficulty],
      ['graduateMom', ['academic', 'moneymaker', 'packer'], 'homebody', GM.difficulty],
    ] as const) {
      const r = ROSTER_BY_ID.get(id)!;
      expect(r.wip, id).toBeFalsy();
      expect(r.slots, id).toEqual([]);
      expect(r.startingBag ?? {}, id).toEqual({});
      expect(r.classes, id).toEqual(classes);
      expect(r.difficulty, id).toBe(difficulty);
      expect(trees(id).moraleType, id).toBe(moraleType);
      expect(trees(id).trees.map((t) => t.cls)).toEqual(classes);
      expect(DESIGNED_HIKERS).toContain(id);
    }
    expect([MI.difficulty, WY.difficulty, GM.difficulty]).toEqual([5, 2, 5]);
  });

  it('the steps, their kinds, and the Game Text doc’s names and tiers', () => {
    for (const [id, heading] of [
      ['mindy', "## Mindy's paths"],
      ['wywee', "## Wywee's paths"],
      ['graduateMom', "## Graduate Mom's paths"],
    ] as const) {
      // Wywee's Scout tree came on Dec 9 (58, section 5): it isn't in this doc.
      const steps = trees(id)
        .trees.filter((t) => t.id !== 'wywee-scout')
        .flatMap((t) => t.steps);
      expect(docRows(heading, id)).toEqual(steps.map((s) => [s.name, `Tier ${s.tier}`]));
      for (const s of steps) expect(STEPS.get(s.id)?.owners).toEqual([id]);
    }
    const kinds = (id: string) =>
      trees(id).trees.flatMap((t) => t.steps.map((s) => [s.id, s.step, s.kind, s.upgrades]));
    expect(kinds('mindy')).toEqual([
      ['mindy-leader-t1', 'new', 'passive', undefined],
      ['mindy-leader-t2', 'upgrade', 'passive', 'mindy-leader-t1'],
      ['mindy-leader-t3', 'upgrade', 'passive', 'mindy-leader-t2'],
      ['mindy-smith-t1', 'new', 'passive', undefined],
      ['mindy-smith-t2', 'new', 'passive', undefined],
      ['mindy-smith-t3', 'new', 'passive', undefined],
      ['mindy-support-t1', 'new', 'passive', undefined],
      ['mindy-support-t2', 'upgrade', 'passive', 'mindy-support-t1'],
      ['mindy-support-t3', 'upgrade', 'passive', 'mindy-support-t2'],
    ]);
    expect(kinds('wywee')).toEqual([
      ['wywee-trekker-t1', 'new', 'passive', undefined],
      ['wywee-trekker-t2', 'upgrade', 'passive', 'wywee-trekker-t1'],
      ['wywee-trekker-t3', 'upgrade', 'passive', 'wywee-trekker-t2'],
      ['wywee-trekker-t4', 'new', 'passive', undefined],
      ['wywee-controller-t1', 'new', 'usable', undefined],
      ['wywee-controller-t2', 'new', 'usable', undefined],
      ['wywee-controller-t3', 'new', 'passive', undefined],
      ['wywee-controller-t4', 'new', 'passive', undefined],
      ['wywee-scout-t1', 'new', 'passive', undefined],
      ['wywee-scout-t2', 'upgrade', 'passive', 'wywee-scout-t1'],
      ['wywee-scout-t3', 'new', 'usable', undefined],
      ['wywee-scout-t4', 'upgrade', 'usable', 'wywee-scout-t3'],
    ]);
    expect(kinds('graduateMom')).toEqual([
      ['graduateMom-academic-t1', 'new', 'toggle', undefined],
      ['graduateMom-academic-t2', 'upgrade', 'toggle', 'graduateMom-academic-t1'],
      ['graduateMom-academic-t3', 'upgrade', 'passive', 'graduateMom-academic-t2'],
      ['graduateMom-moneymaker-t1', 'new', 'passive', undefined],
      ['graduateMom-moneymaker-t2', 'upgrade', 'passive', 'graduateMom-moneymaker-t1'],
      ['graduateMom-moneymaker-t3', 'new', 'usable', undefined],
      ['graduateMom-packer-t1', 'new', 'passive', undefined],
      ['graduateMom-packer-t2', 'upgrade', 'passive', 'graduateMom-packer-t1'],
      ['graduateMom-packer-t3', 'new', 'passive', undefined],
    ]);
  });

  it('Mindy’s words at every level, written out', () => {
    const one = 'When Mindy moves the group with only 1 other hiker';
    const top = `${one}, it costs no Appetite, and Mindy and the hiker she brings each gain 1 Energy.`;
    const many = (n: number) =>
      `When Mindy moves the group with up to ${n} other hikers, it costs no Appetite, and Mindy and the hikers she brings each gain 1 Energy. A Best Friend move doesn’t use the other hikers’ turns, and it pays no extra costs for special lines. Mindy gets another turn after it, but can’t move again this phase.`;
    const keeps = 'A Best Friend move doesn’t use the other hiker’s turn';
    const likelier = 'Medical tools are likelier when Mindy crafts tools';
    const even =
      'Medical tools are even likelier when Mindy crafts tools, and the ones she crafts get +1 Quality.';
    const lll = (p: number) =>
      `Live Laugh Love ${p / 10}: At the start of each phase, a ${p}% chance a random hiker on Mindy’s tile gains 1 Morale, Appetite or Energy.`;
    const each = (n: number) =>
      `At the start of each phase, each hiker on Mindy’s tile has a 40% chance to gain ${n} Morale, Appetite or Energy.`;
    expect(wordsOf('mindy')).toEqual([
      `Best Friend 1: ${one}, it costs 1 less Appetite.`,
      `Best Friend 2: ${one}, it costs 1 less Appetite, and Mindy gains 1 Energy.`,
      `Best Friend 3: ${one}, it costs no Appetite, and Mindy gains 1 Energy.`,
      `Best Friend 4: ${top}`,
      `Best Friend II 1: ${top} ${keeps}.`,
      `Best Friend II 2: ${top} ${keeps}, and it pays no extra costs for special lines.`,
      `Best Friend II 3: ${top} ${keeps}, and it pays no extra costs for special lines. Mindy gets another turn after it, but can’t move again this phase.`,
      `Best Friend III 1: ${many(2)}`,
      `Best Friend III 2: ${many(3)}`,
      'First Aid 1: Mindy knows the recipe for Bandaids.',
      'First Aid 2: Mindy knows the recipes for Bandaids and Hello Kitty Bandaids.',
      'First Aid 3: Mindy knows the recipes for Bandaids, Hello Kitty Bandaids and Ointment.',
      'First Aid 4: Mindy knows the recipes for Bandaids, Hello Kitty Bandaids, Ointment and Bandages.',
      `Seen Some Things 1: ${likelier}.`,
      `Seen Some Things 2: ${likelier}, and the ones she crafts get +1 Quality.`,
      `Seen Some Things 3: ${even}`,
      `Seen Some Things 4: ${even} Her tool crafts reveal 2 more cards.`,
      'Field Medic 1: Medical tools Mindy crafts get +1 use.',
      'Field Medic 2: Medical tools Mindy crafts get +1 use, and she knows the recipe for Healing Spray.',
      'Field Medic 3: Medical tools Mindy crafts get +1 use, and she knows the recipes for Healing Spray and the Medkit.',
      ...[10, 20, 30, 40].map(lll),
      `Live Laugh Love II 1: ${each(1)}`,
      `Live Laugh Love III 1: ${each(2)}`,
      `Live Laugh Love III 2: ${each(3)}`,
    ]);
  });

  it('Wywee’s words at every level, written out', () => {
    const trooper =
      'Wywee pays no extra costs for special lines, and gets +1 Morale each time he crosses one (paved too).';
    const bad = 'a steep, muddy or rough line he crosses turns normal afterwards';
    const paved = 'every line he crosses turns paved afterwards.';
    const group = 'Trooper covers the whole group on a Move All he’s in.';
    const dictated =
      'another hiker on Wywee’s tile draws 2 more cards when they scavenge, or reveals 2 more when they craft, this phase.';
    // The Scout tree's words (Dec 9) are in treeChanges.test.ts.
    expect(wordsOf('wywee').filter((w) => !/^(Hike and Seek|Seeker)/.test(w))).toEqual([
      'Trooper 1: Wywee pays no extra costs for special lines.',
      `Trooper 2: ${trooper}`,
      `Trooper II 1: ${trooper} At 10 or more Morale, ${bad}.`,
      `Trooper II 2: ${trooper} At 8 or more Morale, ${bad}.`,
      `Trooper II 3: ${trooper} At 8 or more Morale, ${bad}, and a normal line turns paved.`,
      `Trooper II 4: ${trooper} At 8 or more Morale, ${paved}`,
      `Trooper III 1: ${trooper} At 8 or more Morale, ${paved} ${group}`,
      `Trooper III 2: ${trooper} At any Morale, ${paved} ${group}`,
      'Super Trooper 1: Crossing a paved line doesn’t use Wywee’s turn (up to 3 a phase).',
      'Super Trooper 2: Crossing a paved line doesn’t use Wywee’s turn, and a Move All across one uses no one’s turn (up to 3 a phase).',
      'Super Trooper 3: Every hiker has Super Trooper: crossing a paved line doesn’t use their turn, and a Move All across one uses no one’s turn (up to 3 a phase each).',
      `Dictator 1: For 3 Energy, ${dictated}`,
      `Dictator 2: For 2 Energy, ${dictated}`,
      `Dictator 3: For 2 Energy, ${dictated} They get +1 Luck this phase too.`,
      `Dictator 4: For 1 Energy, ${dictated} They get +1 Luck this phase too.`,
      ...[3, 2, 1].map(
        (n, i) =>
          `LAH! ${i + 1}: For ${n} Appetite, another hiker on Wywee’s tile gets another turn.`,
      ),
      'Dictator II 1: Dictator and LAH! cost nothing.',
      'Dictator II 2: Dictator and LAH! cost nothing, and reach any hiker, on any tile.',
      'Dictator III 1: Dictator and LAH! can each be used twice a phase.',
    ]);
  });

  it('Graduate Mom’s words at every level, written out', () => {
    const aw = (who: string) => `1 Energy each phase, and ${who} that phase. / Nothing.`;
    const sd = 'Resources in demand at a ranger station pay Graduate Mom 2 more caps each.';
    const surplus = (caps: string, max: number) =>
      `When resources Graduate Mom gains don’t fit, she gets ${caps} for each one over, up to ${max} each time.`;
    expect(wordsOf('graduateMom')).toEqual([
      `Academic Weapon 1: ${aw('Graduate Mom is Inspired')}`,
      `Academic Weapon 2: ${aw('Graduate Mom and 1 other random hiker on her tile are Inspired')}`,
      `Academic Weapon 3: ${aw('every hiker on Graduate Mom’s tile is Inspired')}`,
      `Academic Weapon 4: ${aw('every hiker is Inspired')}`,
      'Academic Weapon II 1: 1 Energy, and every hiker is Inspired for 2 phases; again each time it runs out. / Nothing.',
      'Academic Weapon II 2: 1 Energy, and every hiker is Inspired for 1 day; again each time it runs out. / Nothing.',
      'Academic Weapon III 1: Academic Weapon costs no Energy and is always on: every hiker is Inspired for 1 day, again each time it runs out.',
      'Supply and Demand 1: Resources in demand at a ranger station pay Graduate Mom 1 more cap each.',
      `Supply and Demand 2: ${sd}`,
      `Supply and Demand II 1: ${sd} Each ranger station has 1 more resource in demand.`,
      `Supply and Demand II 2: ${sd} Each ranger station has 2 more resources in demand.`,
      ...[5, 4, 3].map(
        (n, i) =>
          `Insider Trading ${i + 1}: For ${n} Energy, see 1 resource that will be in demand at the next ranger station.`,
      ),
      ...[3, 4, 5, 6].map((n, i) => `Surplus Seller ${i + 1}: ${surplus('1 cap', n)}`),
      `Surplus Seller II 1: ${surplus('2 caps', 6)}`,
      `Surplus Seller II 2: ${surplus('2 caps', 6)} Each has a 25% chance to be 3 caps.`,
      `Surplus Seller II 3: ${surplus('2 caps', 6)} Each has a 50% chance to be 3 caps.`,
      'Long Distance Logistics 1: When Graduate Mom drops an item, the party gets its sell price, less 1, in caps.',
      'Long Distance Logistics 2: When Graduate Mom drops an item, the party gets its whole sell price in caps.',
    ]);
  });
});

describe('Mindy’s Leader path: Best Friend', () => {
  /** Mindy, Gdog, Ellie and Finn on the trailhead; Mindy on these steps. */
  function friends(start = 'mindy-leader', steps: string[] = []): GameState {
    const s = learn(trailGame([['mindy', start], 'gdog', 'ellie', 'finn']), 'mindy', ...steps);
    for (const id of ['mindy', 'gdog', 'ellie', 'finn']) {
      place(s, id, 'T', { appetite: 8, energy: 5, morale: 8 });
    }
    return s;
  }
  const plain = friends('mindy-smith');
  /** What Mindy pays (her part first), moving the group to a tile with these hikers. */
  const costs = (s: GameState, to: string, bring: string[]) =>
    moveAllCost(s, 'mindy', to, bring)!.map((c) => c.cost);
  const appetite = (s: GameState, bring: string[]) => costs(s, 'L', bring)[0]!.appetite;
  /** Best Friend at its top, then Best Friend II at this level. */
  const bfII = (level = 1) =>
    toLevel(
      learn(toLevel(friends(), 'mindy', 'mindy-leader-t1', 4), 'mindy', 'mindy-leader-t2'),
      'mindy',
      'mindy-leader-t2',
      level,
    );

  it('a Move All with 1 other costs 1 less Appetite; with 2 others, the usual', () => {
    const s = friends();
    expect(appetite(s, ['gdog'])).toBe(appetite(plain, ['gdog']) - MI.bestFriend.appetiteOff);
    expect(appetite(s, ['gdog', 'ellie'])).toBe(appetite(plain, ['gdog', 'ellie']));
    // Only when Mindy moves the group.
    const led = moveAllCost(s, 'gdog', 'L', ['mindy'])![0]!.cost.appetite;
    expect(led).toBe(moveAllCost(plain, 'gdog', 'L', ['mindy'])![0]!.cost.appetite);
  });

  it('Best Friend III: up to 2 others, then 3', () => {
    const s = learn(bfII(3), 'mindy', 'mindy-leader-t3');
    expect(appetite(s, ['gdog', 'ellie'])).toBe(0);
    expect(appetite(s, ['gdog', 'ellie', 'finn'])).toBe(appetite(plain, ['gdog', 'ellie', 'finn']));
    toLevel(s, 'mindy', 'mindy-leader-t3', 2);
    expect(appetite(s, ['gdog', 'ellie', 'finn'])).toBe(0);
  });

  it('level 2: +1 Energy for Mindy; level 3: no Appetite, but a steep line’s Energy; level 4: +1 Energy for who she brings', () => {
    const l2 = run(
      toLevel(friends(), 'mindy', 'mindy-leader-t1', 2),
      moveAll('mindy', 'L', ['gdog']),
    );
    expect(hiker(l2, 'mindy').stats.energy).toBe(5 + MI.bestFriend.energy);
    expect(hiker(l2, 'gdog').stats.energy).toBe(5);
    const l3 = toLevel(friends(), 'mindy', 'mindy-leader-t1', 3);
    // T–M is steep: 1 more Energy each, still paid.
    expect(costs(l3, 'M', ['gdog'])).toEqual([
      { appetite: 0, energy: 1, morale: 0 },
      { appetite: 0, energy: 1, morale: 0 },
    ]);
    expect(costs(l3, 'L', ['gdog'])[0]).toEqual({ appetite: 0, energy: 0, morale: 0 });
    const l4 = run(
      toLevel(friends(), 'mindy', 'mindy-leader-t1', 4),
      moveAll('mindy', 'L', ['gdog']),
    );
    expect(hiker(l4, 'mindy').stats.appetite).toBe(8);
    expect(hiker(l4, 'mindy').stats.energy).toBe(5 + MI.bestFriend.energy);
    expect(hiker(l4, 'gdog').stats.energy).toBe(5 + MI.bestFriend.broughtEnergy);
  });

  it('Best Friend II keeps the other hiker’s turn; level 2, no special line’s extras for either', () => {
    const after = run(bfII(), moveAll('mindy', 'L', ['gdog']));
    expect(hiker(after, 'gdog').acted).toBe(false);
    expect(hiker(after, 'mindy').acted).toBe(true);
    // Two others: not a Best Friend move.
    const two = run(bfII(), moveAll('mindy', 'L', ['gdog', 'ellie']));
    expect(hiker(two, 'gdog').acted).toBe(true);
    expect(costs(bfII(), 'M', ['gdog'])[1]!.energy).toBe(1);
    expect(costs(bfII(2), 'M', ['gdog'])).toEqual([
      { appetite: 0, energy: 0, morale: 0 },
      { appetite: 0, energy: 0, morale: 0 },
    ]);
  });

  it('Best Friend II, level 3: another turn for Mindy, and no other move this phase', () => {
    const after = run(bfII(3), moveAll('mindy', 'L', ['gdog']));
    expect(hiker(after, 'mindy').acted).toBe(false);
    const NO = 'Mindy already moved with her best friend this phase.';
    expect(validateAction(after, move('mindy', 'T'))).toBe(NO);
    expect(validateAction(after, moveAll('mindy', 'T', ['gdog']))).toBe(NO);
    expect(validateAction(after, moveAll('gdog', 'T', ['mindy']))).toBe(
      `Mindy can’t come along. ${NO}`,
    );
    // Her other turn is for something else.
    expect(validateAction(after, { type: 'tend', hikerId: 'mindy' })).not.toBe(NO);
    expect(validateAction(run(after, END), move('mindy', 'T'))).toBeNull();
  });
});

describe('Mindy’s Smith path: First Aid, Seen Some Things, Field Medic', () => {
  function medic(steps: string[] = [], seed = 1): GameState {
    const s = learn(trailGame([['mindy', 'mindy-smith'], 'gdog'], { seed }), 'mindy', ...steps);
    place(s, 'mindy', 'T', { energy: 8 });
    return s;
  }
  const recipeIds = (s: GameState) => stepRecipesFor(s, hiker(s, 'mindy')).map((r) => r.id);
  const craft = (stepRecipe: string, hikerId = 'mindy'): Action => ({
    type: 'craft',
    hikerId,
    itemType: 'tool',
    stepRecipe,
  });

  it('First Aid: a recipe more at each level; Field Medic’s levels 2 and 3, two more', () => {
    const s = medic();
    expect(recipeIds(s)).toEqual(['mindy-bandaid']);
    toLevel(s, 'mindy', 'mindy-smith-t1', 4);
    expect(recipeIds(s)).toEqual([
      'mindy-bandaid',
      'mindy-helloKittyBandaid',
      'mindy-ointment',
      'mindy-bandages',
    ]);
    learn(s, 'mindy', 'mindy-smith-t3');
    expect(recipeIds(s)).toHaveLength(4);
    toLevel(s, 'mindy', 'mindy-smith-t3', 3);
    expect(recipeIds(s).slice(4)).toEqual(['mindy-healingSpray', 'mindy-medkit']);
    expect(stepRecipesFor(s, hiker(s, 'mindy')).find((r) => r.id === 'mindy-medkit')).toMatchObject(
      { name: 'Medkit', type: 'tool', tier: 3, quality: 0, itemId: 'medkit' },
    );
  });

  it('a recipe makes its item at its own tier from a Tier I crafter; she can’t teach it', () => {
    const s = toLevel(medic(), 'mindy', 'mindy-smith-t1', 4);
    expect(craftTier(s, hiker(s, 'mindy'), 'tool')).toBe(1);
    Object.assign(hiker(s, 'mindy').inventory.resources, { fur: 2, moss: 2, salt: 1, wood: 2 });
    const after = run(s, craft('mindy-bandages'));
    expect(after.crafting).toBeUndefined();
    expect(hiker(after, 'mindy').inventory.bag.map((i) => i.itemId)).toEqual(['bandages']);
    expect(hiker(after, 'mindy').inventory.resources).toEqual({});
    expect(hiker(after, 'mindy').blueprints ?? []).not.toContain('bandages');
    expect(validateAction(s, craft('mindy-bandages', 'gdog'))).toMatch(/doesn’t know/);
  });

  it('Seen Some Things: medical tools ×3, then ×6, in her tool deals; +1 Quality; level 4, 5 flips', () => {
    const setup = (s: GameState) => craftSetup(s, hiker(s, 'mindy'), 'tool');
    const s = medic(['mindy-smith-t2']);
    for (const id of MEDICAL_TOOLS) expect(setup(s).weights?.[id], id).toBe(MI.medical.weight[0]);
    expect(setup(s).itemQuality).toBeUndefined();
    toLevel(s, 'mindy', 'mindy-smith-t2', 2);
    expect(setup(s).itemQuality?.bandaid).toBe(MI.medical.quality);
    toLevel(s, 'mindy', 'mindy-smith-t2', 3);
    expect(setup(s).weights?.medkit).toBe(MI.medical.weight[1]);
    expect(setup(s).flips).toBe(setup(medic()).flips);
    toLevel(s, 'mindy', 'mindy-smith-t2', 4);
    expect(setup(s).flips).toBe(5);
    // Gdog's crafts don't change.
    expect(craftSetup(s, hiker(s, 'gdog'), 'tool').weights).toBeUndefined();
    // In seeded deals, medical tools come up more often.
    const medical = (st: GameState) => {
      let n = 0;
      for (let i = 0; i < 40; i++) {
        const deal = dealCraft(st, 'tool', 1, setup(st));
        n += deal.filter((c) => MEDICAL_TOOLS.includes(c.itemId)).length;
      }
      return n;
    };
    expect(medical(medic(['mindy-smith-t2'], 3))).toBeGreaterThan(medical(medic([], 3)));
  });

  it('Seen Some Things, level 2: her medical tools come out with +1 Quality', () => {
    const quality = (steps: string[]) => {
      const s = medic(steps, 7);
      Object.assign(hiker(s, 'mindy').inventory.resources, { grass: 2, moss: 2, wood: 2 });
      const after = run(s, craft('mindy-bandaid'));
      return hiker(after, 'mindy').inventory.bag[0]!.quality ?? 0;
    };
    const base = quality([]);
    const raised = (() => {
      const s = toLevel(medic(['mindy-smith-t2'], 7), 'mindy', 'mindy-smith-t2', 2);
      Object.assign(hiker(s, 'mindy').inventory.resources, { grass: 2, moss: 2, wood: 2 });
      return hiker(run(s, craft('mindy-bandaid')), 'mindy').inventory.bag[0]!.quality ?? 0;
    })();
    expect(raised).toBe(Math.min(5, base + MI.medical.quality));
  });

  it('Field Medic: the medical tools she crafts get +1 use', () => {
    const made = (steps: string[]) => {
      const s = medic(steps, 2);
      Object.assign(hiker(s, 'mindy').inventory.resources, { grass: 2, moss: 2, wood: 2 });
      return hiker(run(s, craft('mindy-bandaid')), 'mindy').inventory.bag[0]!;
    };
    const plain = made([]);
    const more = made(['mindy-smith-t3']);
    expect(more.quality).toBe(plain.quality);
    expect(more.usesLeft).toBe((plain.usesLeft ?? 0) + MI.medical.uses);
  });
});

describe('Mindy’s Support path: Live Laugh Love', () => {
  /** Mindy and Gdog on L, Ellie on R; Mindy on these steps. */
  function love(steps: string[] = [], seed = 1): GameState {
    const s = learn(
      trailGame([['mindy', 'mindy-support'], 'gdog', 'ellie'], { seed }),
      'mindy',
      ...steps,
    );
    for (const [id, tile] of [
      ['mindy', 'L'],
      ['gdog', 'L'],
      ['ellie', 'R'],
    ] as const) {
      place(s, id, tile, { morale: 5, appetite: 5, energy: 5 });
    }
    return s;
  }
  /** The hearts at the start of the next phase: who, and the line. */
  const hearts = (s: GameState) => {
    const from = s.nextEventId;
    const after = run(s, END);
    return after.log.filter(
      (e): e is Extract<GameEvent, { kind: 'trait' }> =>
        e.id >= from && e.kind === 'trait' && e.trait === 'Live Laugh Love',
    );
  };
  const LINE = /^(Mindy|Gdog) \+(\d) (Morale|Appetite|Energy)\.$/;

  it('a seeded roll gives one hiker on her tile +1 of a random stat, with a heart', () => {
    withNumbers(MI.liveLaughLove.chance, [1, 1, 1, 1], () => {
      for (const seed of [1, 2, 3, 4]) {
        const got = hearts(love([], seed));
        expect(got).toHaveLength(1);
        expect(got[0]).toMatchObject({ mark: { heart: true } });
        const e = got[0]!;
        if (e.kind !== 'trait') throw new Error('trait');
        expect(e.text).toMatch(LINE);
        expect(LINE.exec(e.text)![2]).toBe('1');
      }
    });
    withNumbers(MI.liveLaughLove.chance, [0, 0, 0, 0], () => {
      expect(hearts(love())).toHaveLength(0);
    });
    // Seeded: the same seed gives the same.
    expect(hearts(love([], 5))).toEqual(hearts(love([], 5)));
  });

  it('Live Laugh Love II: each hiker on her tile rolls; III gives 2, then 3', () => {
    withNumbers(MI.liveLaughLove.chance, [1, 1, 1, 1], () => {
      const two = hearts(love(['mindy-support-t2']));
      expect(two.map((e) => e.hikerId).sort()).toEqual(['gdog', 'mindy']);
      const three = love(['mindy-support-t2', 'mindy-support-t3']);
      for (const e of hearts(three)) {
        if (e.kind === 'trait') expect(LINE.exec(e.text)![2]).toBe('2');
      }
      toLevel(three, 'mindy', 'mindy-support-t3', 2);
      for (const e of hearts(three)) {
        if (e.kind === 'trait') expect(LINE.exec(e.text)![2]).toBe('3');
      }
    });
  });
});

describe('Wywee’s Trekker path: Trooper, Super Trooper', () => {
  /** Wywee and Gdog on the trailhead; Wywee on these steps. */
  function trooper(steps: string[] = [], morale = 5): GameState {
    const s = learn(trailGame([['wywee', 'wywee-trekker'], 'gdog']), 'wywee', ...steps);
    place(s, 'wywee', 'T', { morale, appetite: 8, energy: 8 });
    place(s, 'gdog', 'T', { morale: 5, appetite: 8, energy: 8 });
    return s;
  }
  const plain = () => {
    const s = trailGame([['wywee', 'wywee-controller'], 'gdog']);
    for (const id of ['wywee', 'gdog']) place(s, id, 'T', { morale: 5, appetite: 8, energy: 8 });
    return s;
  };
  const kind = (s: GameState, id: string) => s.section.lines.find((l) => l.id === id)!.kind;
  /** Trooper II (or higher), Trooper at level 1. */
  const II = ['wywee-trekker-t2'];

  it('Trooper: no special line’s extras for his own crossings; level 2, +1 Morale on a special or paved line', () => {
    expect(moveCost(trooper(), 'wywee', 'M')).toMatchObject({ appetite: 1, energy: 0 });
    expect(moveCost(plain(), 'wywee', 'M')).toMatchObject({ appetite: 1, energy: 1 });
    expect(moveCost(trooper(), 'gdog', 'M')).toMatchObject({ energy: 1 });
    expect(hiker(run(trooper(), move('wywee', 'R')), 'wywee').stats.morale).toBe(5);
    const l2 = toLevel(trooper(), 'wywee', 'wywee-trekker-t1', 2);
    expect(hiker(run(l2, move('wywee', 'R')), 'wywee').stats.morale).toBe(5 + WY.trooper.morale);
    expect(hiker(run(l2, move('wywee', 'L')), 'wywee').stats.morale).toBe(5);
  });

  it('Trooper II: at 10 Morale, a steep line turns normal after the group crosses (they paid); no Morale', () => {
    const s = learn(trooper([], 10), 'wywee', ...II);
    const after = run(s, moveAll('wywee', 'M', ['gdog']));
    expect(hiker(after, 'gdog').stats.energy).toBe(7);
    expect(hiker(after, 'wywee').stats.energy).toBe(8);
    expect(hiker(after, 'wywee').stats.morale).toBe(10);
    expect(kind(after, 'T-M')).toBe('normal');
    expect(after.log.findLast((e) => e.kind === 'trait')).toMatchObject({
      hikerId: 'wywee',
      trait: 'Trooper',
      text: 'the line is normal now.',
      mark: { line: 'T-M' },
    });
    // Below 10, nothing; a normal line stays normal.
    expect(kind(run(learn(trooper([], 9), 'wywee', ...II), move('wywee', 'M')), 'T-M')).toBe(
      'steep',
    );
    expect(kind(run(s, move('wywee', 'L')), 'T-L')).toBe('normal');
  });

  it('Trooper II’s levels: 8 Morale; a normal line turns paved; every line turns paved', () => {
    const at = (level: number, morale: number) =>
      toLevel(learn(trooper([], morale), 'wywee', ...II), 'wywee', 'wywee-trekker-t2', level);
    expect(kind(run(at(2, 8), move('wywee', 'M')), 'T-M')).toBe('normal');
    expect(kind(run(at(2, 7), move('wywee', 'M')), 'T-M')).toBe('steep');
    expect(kind(run(at(2, 8), move('wywee', 'L')), 'T-L')).toBe('normal');
    expect(kind(run(at(3, 8), move('wywee', 'L')), 'T-L')).toBe('paved');
    expect(kind(run(at(3, 8), move('wywee', 'M')), 'T-M')).toBe('normal');
    expect(kind(run(at(4, 8), move('wywee', 'M')), 'T-M')).toBe('paved');
  });

  it('Trooper III: nobody in a Move All he’s in pays a special line’s extras, once; level 2, Trooper II at any Morale', () => {
    const s = learn(trooper(), 'wywee', ...II, 'wywee-trekker-t3');
    expect(moveAllCost(s, 'wywee', 'M', ['gdog'])!.map((c) => c.cost.energy)).toEqual([0, 0]);
    expect(moveAllCost(s, 'gdog', 'M', ['wywee'])!.map((c) => c.cost.energy)).toEqual([0, 0]);
    expect(moveAllCost(plain(), 'gdog', 'M', ['wywee'])!.map((c) => c.cost.energy)).toEqual([1, 1]);
    // Waived once, not twice: at night on the muddy line, Wywee still pays his own crossing.
    place(s, 'wywee', 'L');
    place(s, 'gdog', 'L');
    s.phase = 'night';
    expect(moveAllCost(s, 'wywee', 'M', ['gdog'])!.map((c) => c.cost.appetite)).toEqual([3, 1]);
    // Below the Morale Trooper II needs, until level 2.
    expect(kind(run(s, moveAll('wywee', 'M', ['gdog'])), 'L-M')).toBe('muddy');
    toLevel(s, 'wywee', 'wywee-trekker-t3', 2);
    expect(kind(run(s, moveAll('wywee', 'M', ['gdog'])), 'L-M')).toBe('normal');
  });

  it('Trooper or Shifty with a Trooper Mask: a line’s extras are waived once, not twice', () => {
    const mask = (st: GameState, id: string) => {
      hiker(st, id).inventory.equipped[ITEMS.trooperMask!.slot!] = makeItem(st, 'trooperMask', {
        quality: 3,
      });
      return st;
    };
    // L–M is muddy: 1 Appetite to cross and 1 more. Waived once, the crossing still costs 1.
    const s = mask(trooper(), 'wywee');
    place(s, 'wywee', 'L');
    expect(moveCost(s, 'wywee', 'M')).toMatchObject({ appetite: 1 });
    const p = toLevel(
      learn(trailGame([['pepper', 'pepper-trekker'], 'gdog']), 'pepper'),
      'pepper',
      'pepper-trekker-t1',
      2,
    );
    place(p, 'pepper', 'L');
    place(p, 'gdog', 'R');
    expect(moveCost(mask(p, 'pepper'), 'pepper', 'M')).toMatchObject({ appetite: 1 });
  });

  it('Super Trooper: 3 paved moves a phase keep his turn, the 4th doesn’t', () => {
    let s = learn(trooper(), 'wywee', 'wywee-trekker-t4');
    for (const to of ['R', 'T', 'R']) {
      s = run(s, move('wywee', to));
      expect(hiker(s, 'wywee').acted).toBe(false);
    }
    s = run(s, move('wywee', 'T'));
    expect(hiker(s, 'wywee').acted).toBe(true);
    expect(validateAction(run(s, END), move('wywee', 'R'))).toBeNull();
    // Not a paved line: as usual. Not Gdog's either.
    expect(
      hiker(run(learn(trooper(), 'wywee', 'wywee-trekker-t4'), move('wywee', 'L')), 'wywee').acted,
    ).toBe(true);
    expect(
      hiker(run(learn(trooper(), 'wywee', 'wywee-trekker-t4'), move('gdog', 'R')), 'gdog').acted,
    ).toBe(true);
  });

  it('Super Trooper, level 2: a Move All across a paved line uses no one’s turn; level 3, every hiker has it', () => {
    const l1 = run(learn(trooper(), 'wywee', 'wywee-trekker-t4'), moveAll('gdog', 'R', ['wywee']));
    expect([hiker(l1, 'gdog').acted, hiker(l1, 'wywee').acted]).toEqual([true, false]);
    const s = toLevel(
      learn(trooper(), 'wywee', 'wywee-trekker-t4'),
      'wywee',
      'wywee-trekker-t4',
      2,
    );
    const l2 = run(s, moveAll('gdog', 'R', ['wywee']));
    expect([hiker(l2, 'gdog').acted, hiker(l2, 'wywee').acted]).toEqual([false, false]);
    // Gdog's own paved move isn't free until level 3, with his own 3.
    expect(hiker(run(s, move('gdog', 'R')), 'gdog').acted).toBe(true);
    toLevel(s, 'wywee', 'wywee-trekker-t4', 3);
    let g = s;
    for (const to of ['R', 'T', 'R']) g = run(g, move('gdog', to));
    expect(hiker(g, 'gdog').acted).toBe(false);
    expect(hiker(run(g, move('gdog', 'T')), 'gdog').acted).toBe(true);
    expect(hiker(run(g, move('wywee', 'R')), 'wywee').acted).toBe(false);
  });
});

describe('Wywee’s Controller path: Dictator, LAH!', () => {
  /** Wywee and Gdog on L, Ellie on M; Wywee on these steps. */
  function boss(steps: string[] = []): GameState {
    const s = learn(trailGame([['wywee', 'wywee-controller'], 'gdog', 'ellie']), 'wywee', ...steps);
    place(s, 'wywee', 'L', { energy: 8, appetite: 8 });
    place(s, 'gdog', 'L', { energy: 8 });
    place(s, 'ellie', 'M', { energy: 8 });
    return s;
  }
  const order = (choice = 'gdog') => abilityAction('wywee', 'wyweeDictator', choice);
  const lah = (choice = 'gdog') => abilityAction('wywee', 'wyweeLah', choice);
  const draws = (s: GameState, id = 'gdog') => scavengeSetup(s, hiker(s, id)).count;

  it('Dictator: the hiker’s next scavenge draws 2 more cards, or their craft reveals 2 more; for 3 Energy', () => {
    const s = boss();
    const before = draws(s);
    const flips = craftSetup(s, hiker(s, 'gdog'), 'tool').flips;
    const after = run(s, order());
    expect(hiker(after, 'wywee').stats.energy).toBe(8 - WY.dictator.energy[0]!);
    expect(hiker(after, 'wywee').acted).toBe(false);
    expect(draws(after)).toBe(before + WY.dictator.cards);
    expect(craftSetup(after, hiker(after, 'gdog'), 'tool').flips).toBe(flips + WY.dictator.flips);
    expect(draws(after, 'ellie')).toBe(draws(s, 'ellie'));
    // The scavenge uses it.
    after.debugDeal = Array(8).fill('resource');
    const opened = run(after, { type: 'scavenge', hikerId: 'gdog' });
    expect(opened.scavenge?.cards).toHaveLength(before + WY.dictator.cards);
    const done = run(
      opened,
      { type: 'scavengeFlip', cards: [0] },
      { type: 'scavengeTake', card: 0 },
    );
    expect(draws(done)).toBe(before);
    // Once a phase; only someone on his tile.
    expect(validateAction(after, order('gdog'))).toBe('Dictator is used up this phase.');
    expect(validateAction(s, order('ellie'))).toBe('Choose Gdog.');
  });

  it('Dictator’s levels: 2 Energy, then +1 Luck this phase, then 1 Energy', () => {
    const paid = (level: number) => {
      const s = toLevel(boss(), 'wywee', 'wywee-controller-t1', level);
      return 8 - hiker(run(s, order()), 'wywee').stats.energy;
    };
    expect([1, 2, 3, 4].map(paid)).toEqual(WY.dictator.energy);
    const s = toLevel(boss(), 'wywee', 'wywee-controller-t1', 3);
    const luck = scavengeSetup(s, hiker(s, 'gdog')).luck;
    const after = run(s, order());
    expect(scavengeSetup(after, hiker(after, 'gdog')).luck).toBe(luck + WY.dictator.luck);
  });

  it('LAH!: for 3 Appetite, a hiker who has had their turn gets another; greyed on one who hasn’t', () => {
    const s = learn(boss(), 'wywee', 'wywee-controller-t2');
    expect(validateAction(s, lah())).toBe('Gdog hasn’t had their turn yet.');
    hiker(s, 'gdog').acted = true;
    const after = run(s, lah());
    expect(hiker(after, 'gdog').acted).toBe(false);
    expect(hiker(after, 'wywee').stats.appetite).toBe(8 - WY.lah.appetite[0]!);
    expect(hiker(after, 'wywee').acted).toBe(false);
    expect(validateAction(after, lah())).toBe('LAH! is used up this phase.');
    toLevel(s, 'wywee', 'wywee-controller-t2', 3);
    expect(hiker(run(s, lah()), 'wywee').stats.appetite).toBe(8 - WY.lah.appetite[2]!);
  });

  it('Dictator II: both cost nothing; level 2, they reach another tile. III: twice a phase', () => {
    const s = learn(boss(), 'wywee', 'wywee-controller-t2', 'wywee-controller-t3');
    hiker(s, 'gdog').acted = true;
    const after = run(s, order(), lah());
    expect(hiker(after, 'wywee').stats).toMatchObject({ energy: 8, appetite: 8 });
    expect(validateAction(s, order('ellie'))).toBe('Choose Gdog.');
    toLevel(s, 'wywee', 'wywee-controller-t3', 2);
    expect(validateAction(s, order('ellie'))).toBeNull();
    learn(s, 'wywee', 'wywee-controller-t4');
    const twice = run(s, order(), order('ellie'));
    expect(validateAction(twice, order())).toBe('Dictator is used up this phase.');
  });
});

describe('Graduate Mom’s Academic path: Academic Weapon', () => {
  /** Graduate Mom and Gdog on L, Ellie on R. */
  function weapon(steps: string[] = [], level = 1): GameState {
    const s = trailGame([['graduateMom', 'graduateMom-academic'], 'gdog', 'ellie']);
    toLevel(s, 'graduateMom', 'graduateMom-academic-t1', level);
    learn(s, 'graduateMom', ...steps);
    place(s, 'graduateMom', 'L', { energy: 6 });
    place(s, 'gdog', 'L');
    place(s, 'ellie', 'R');
    return s;
  }
  const inspired = (s: GameState, id: string) =>
    hiker(s, id).conditions.some((c) => c.id === 'inspired');
  /** How many times Academic Weapon paid since this event. */
  const paid = (s: GameState, from: number, cause = 'Academic Weapon') =>
    s.log.filter(
      (e) => e.id >= from && e.kind === 'stat' && e.cause === cause && e.stat === 'energy',
    ).length;

  it('on: 1 Energy at the start of each phase, and she’s Inspired that phase; off: nothing', () => {
    const s = weapon();
    const next = run(s, END);
    expect(paid(next, s.nextEventId)).toBe(1);
    expect(inspired(next, 'graduateMom')).toBe(true);
    expect(inspired(next, 'gdog')).toBe(false);
    const later = run(next, END);
    expect(paid(later, next.nextEventId)).toBe(1);
    // Off: nothing, and it runs out.
    const off = run(s);
    switchToggle(off, hiker(off, 'graduateMom'), 'graduateMom-academic-t1');
    const quiet = run(off, END);
    expect(paid(quiet, off.nextEventId)).toBe(0);
    expect(inspired(quiet, 'graduateMom')).toBe(false);
    // Switched on: it pays and inspires right away.
    const from = quiet.nextEventId;
    switchToggle(quiet, hiker(quiet, 'graduateMom'), 'graduateMom-academic-t1');
    expect(paid(quiet, from)).toBe(1);
    expect(inspired(quiet, 'graduateMom')).toBe(true);
  });

  it('its levels: 1 other on her tile; everyone on it; every hiker', () => {
    const who = (level: number) => {
      const next = run(weapon([], level), END);
      return ['graduateMom', 'gdog', 'ellie'].filter((id) => inspired(next, id));
    };
    expect(who(2)).toEqual(['graduateMom', 'gdog']);
    expect(who(3)).toEqual(['graduateMom', 'gdog']);
    expect(who(4)).toEqual(['graduateMom', 'gdog', 'ellie']);
    // Level 3 with Gdog away: only her.
    const s = weapon([], 3);
    place(s, 'gdog', 'R');
    expect(inspired(run(s, END), 'gdog')).toBe(false);
  });

  it('Academic Weapon II pays every 2 phases; III is free and always on', () => {
    let s = weapon(['graduateMom-academic-t2'], 4);
    const from = s.nextEventId;
    s = run(s, END);
    expect(paid(s, from, 'Academic Weapon II')).toBe(1);
    expect(inspired(s, 'ellie')).toBe(true);
    s = run(s, END);
    expect(paid(s, from, 'Academic Weapon II')).toBe(1);
    expect(inspired(s, 'graduateMom')).toBe(true);
    s = run(s, END);
    expect(paid(s, from, 'Academic Weapon II')).toBe(2);
    const free = weapon(['graduateMom-academic-t2', 'graduateMom-academic-t3'], 4);
    switchToggle(free, hiker(free, 'graduateMom'), 'graduateMom-academic-t1');
    const next = run(free, END);
    expect(paid(next, free.nextEventId, 'Academic Weapon III')).toBe(0);
    expect(['graduateMom', 'gdog', 'ellie'].every((id) => inspired(next, id))).toBe(true);
    // III keeps II's level: 2 phases, or a day once II is at level 2.
    const lasting = (st: GameState) =>
      hiker(st, 'graduateMom').conditions.find((c) => c.id === 'inspired');
    expect(lasting(next)).toMatchObject({ unit: 'phases' });
    const day = weapon(
      ['graduateMom-academic-t2', 'graduateMom-academic-t2', 'graduateMom-academic-t3'],
      4,
    );
    expect(stepLevelOf(hiker(day, 'graduateMom'), 'graduateMom-academic-t2')).toBe(2);
    expect(lasting(run(day, END))).toMatchObject({ unit: 'days' });
  });
});

describe('Graduate Mom’s Moneymaker path: Supply and Demand, Insider Trading', () => {
  function trader(start: string, steps: string[] = []): GameState {
    const s = learn(
      trailGame([['graduateMom', start], 'gdog'], { seed: 5 }),
      'graduateMom',
      ...steps,
    );
    place(s, 'graduateMom', 'T', { energy: 10 });
    return s;
  }
  const open = (s: GameState) =>
    run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'finn' } });
  const insider = abilityAction('graduateMom', 'graduateMomInsider');

  it('Supply and Demand: her sales of in-demand resources pay 1 more cap each; nothing on others', () => {
    const sell = (start: string, which: 'high' | 'other') => {
      const s = open(trader(start));
      const market = s.station!.market;
      const r =
        which === 'high'
          ? market.high[0]!
          : s.section &&
            ['wood', 'fish', 'moss', 'clay', 'salt'].find(
              (id) => !market.high.includes(id) && !market.low.includes(id),
            )!;
      hiker(s, 'graduateMom').inventory.resources[r] = 2;
      const after = run(s, { type: 'sell', hikerId: 'graduateMom', resource: r, count: 2 });
      return after.caps - s.caps;
    };
    expect(sell('graduateMom-moneymaker', 'high')).toBe(
      sell('graduateMom-packer', 'high') + 2 * GM.supplyAndDemand.caps[0]!,
    );
    expect(sell('graduateMom-moneymaker', 'other')).toBe(sell('graduateMom-packer', 'other'));
  });

  it('Supply and Demand II: the station wants 5 resources, then 6; the ×½ list stays 4', () => {
    const s = open(trader('graduateMom-moneymaker', ['graduateMom-moneymaker-t2']));
    expect(s.station!.market.high).toHaveLength(5);
    expect(s.station!.market.low).toHaveLength(4);
    const l2 = toLevel(
      trader('graduateMom-moneymaker', ['graduateMom-moneymaker-t2']),
      'graduateMom',
      'graduateMom-moneymaker-t2',
      2,
    );
    expect(open(l2).station!.market.high).toHaveLength(6);
  });

  it('Insider Trading: for 5 Energy, one of the next station’s wants at a time; the station opens with them', () => {
    let s = trader('graduateMom-moneymaker', ['graduateMom-moneymaker-t3']);
    const wants = nextInDemand(s);
    s = run(s, insider);
    expect(hiker(s, 'graduateMom').stats.energy).toBe(10 - GM.insiderTrading.energy[0]!);
    expect(knownInDemand(s)).toEqual(wants.slice(0, 1));
    expect(s.log.findLast((e) => e.kind === 'trait')).toMatchObject({ trait: 'Insider Trading' });
    for (let i = 1; i < wants.length; i++) {
      hiker(s, 'graduateMom').stats.energy = 10;
      s = run(s, insider);
    }
    expect(knownInDemand(s)).toEqual(wants);
    expect(validateAction(s, insider)).toBe('You know everything the next station wants.');
    expect(open(s).station!.market.high).toEqual(wants);
    // Looking ahead changes nothing else in the hike.
    expect(trader('graduateMom-moneymaker', ['graduateMom-moneymaker-t3']).rng).toEqual(
      run(trader('graduateMom-moneymaker', ['graduateMom-moneymaker-t3']), insider).rng,
    );
  });
});

describe('Graduate Mom’s Packer path: Surplus Seller, Long Distance Logistics', () => {
  function packer(steps: string[] = []): GameState {
    const s = learn(
      trailGame([['graduateMom', 'graduateMom-packer'], 'gdog']),
      'graduateMom',
      ...steps,
    );
    place(s, 'graduateMom', 'T');
    return s;
  }
  /** Fills her pack, then 5 more wood: the caps the party got. */
  const over = (s: GameState) => {
    const mom = hiker(s, 'graduateMom');
    mom.inventory.resources = { moss: resourceLimit(s, mom) };
    const caps = s.caps;
    const from = s.nextEventId;
    gainResources(s, mom, ['wood', 'wood', 'wood', 'wood', 'wood'], 'Test');
    fireNoRoomSince(s, from);
    return s.caps - caps;
  };

  it('Surplus Seller: 5 that don’t fit pay 3 caps (up to 3); level 4, 5; II, 2 caps each', () => {
    expect(over(packer())).toBe(3);
    expect(over(packer()), 'a second gain counts on its own').toBe(3);
    expect(over(toLevel(packer(), 'graduateMom', 'graduateMom-packer-t1', 4))).toBe(5);
    const two = learn(
      toLevel(packer(), 'graduateMom', 'graduateMom-packer-t1', 4),
      'graduateMom',
      'graduateMom-packer-t2',
    );
    expect(over(two)).toBe(10);
    expect(two.log.findLast((e) => e.kind === 'trait')).toMatchObject({
      trait: 'Surplus Seller',
      text: '+10 caps for what didn’t fit.',
    });
    withNumbers(GM.surplusSeller.threeChance, [0, 1, 1], () => {
      expect(over(toLevel(two, 'graduateMom', 'graduateMom-packer-t2', 2))).toBe(15);
    });
  });

  it('Surplus Seller: a scavenge card that doesn’t all fit pays for what was left', () => {
    /** Graduate Mom 1 short of full on L takes a card of 3 Wood: what's left, and the caps. */
    const take = (s: GameState) => {
      place(s, 'graduateMom', 'L', { appetite: 8, energy: 8 });
      const mom = hiker(s, 'graduateMom');
      mom.inventory.resources = { moss: resourceLimit(s, mom) - 1 };
      const open = run(s, { type: 'scavenge', hikerId: 'graduateMom' });
      open.scavenge!.cards[0] = {
        type: 'resource',
        resources: ['wood', 'wood', 'wood'],
        rarity: 'common',
        node: 'forest',
        flipped: true,
      };
      const after = run(open, { type: 'scavengeTake', card: 0 });
      const scavenged = after.log.findLast((e) => e.kind === 'scavenge');
      return {
        left: scavenged?.kind === 'scavenge' ? scavenged.left : 0,
        caps: after.caps - s.caps,
      };
    };
    expect(take(packer())).toEqual({ left: 2, caps: 2 });
    expect(take(learn(packer(), 'graduateMom', 'graduateMom-packer-t2')).caps).toBe(4);
    // Without Surplus Seller, nothing.
    const plain = trailGame([['graduateMom', 'graduateMom-academic'], 'gdog']);
    expect(take(plain)).toEqual({ left: 2, caps: 0 });
  });

  it('Long Distance Logistics: dropping a Quality 3 tool pays its sell price, less 1; level 2, all of it', () => {
    const drop = (s: GameState) => {
      const item = makeItem(s, 'ointment', { quality: 3 });
      hiker(s, 'graduateMom').inventory.bag.push(item);
      const after = run(s, { type: 'dropItem', hikerId: 'graduateMom', itemUid: item.uid });
      return { caps: after.caps - s.caps, price: sellPrice(item), log: after.log.at(-1) };
    };
    const l1 = drop(learn(packer(), 'graduateMom', 'graduateMom-packer-t3'));
    expect(l1.price).toBeGreaterThan(1);
    expect(l1.caps).toBe(l1.price - 1);
    expect(l1.log).toMatchObject({
      trait: 'Long Distance Logistics',
      text: `+${l1.price - 1} caps for the ${ITEMS.ointment!.name}.`,
    });
    const l2 = drop(
      toLevel(
        learn(packer(), 'graduateMom', 'graduateMom-packer-t3'),
        'graduateMom',
        'graduateMom-packer-t3',
        2,
      ),
    );
    expect(l2.caps).toBe(l2.price);
    expect(drop(packer()).caps).toBe(0);
  });
});

describe('saves', () => {
  it('what Golden Crafter rolled survives a save and reload', () => {
    const s = trailGame([['goldie', 'goldie-crafter']]);
    learnStep(s, hiker(s, 'goldie'), 'goldie-crafter-t1');
    expect(deserialize(serialize(s))).toEqual({ ok: true, state: s });
  });
});

describe('upgrade words follow what the hiker has learned (58, section 11)', () => {
  it('with no hiker, each upgrade reads the steps below at Level 1', () => {
    const first = (id: string) => upgradeLines(id, LEVEL_ONE).filter((w) => / 1: /.test(w));
    expect(first('mindy')).toEqual([
      'Best Friend II 1: When Mindy moves the group with only 1 other hiker, it costs 1 less Appetite. A Best Friend move doesn’t use the other hiker’s turn.',
      'Best Friend III 1: When Mindy moves the group with up to 2 other hikers, it costs 1 less Appetite. A Best Friend move doesn’t use the other hikers’ turns.',
      'Live Laugh Love II 1: At the start of each phase, each hiker on Mindy’s tile has a 10% chance to gain 1 Morale, Appetite or Energy.',
      'Live Laugh Love III 1: At the start of each phase, each hiker on Mindy’s tile has a 10% chance to gain 2 Morale, Appetite or Energy.',
    ]);
    expect(first('wywee')).toEqual([
      'Trooper II 1: Wywee pays no extra costs for special lines. At 10 or more Morale, a steep, muddy or rough line he crosses turns normal afterwards.',
      'Trooper III 1: Wywee pays no extra costs for special lines. At 10 or more Morale, a steep, muddy or rough line he crosses turns normal afterwards. Trooper covers the whole group on a Move All he’s in.',
      'Hike and Seek II 1: Moving from a tile with other hikers to one with none costs Wywee no Appetite. Hikers moving onto a tile where Wywee is alone pay no Appetite.',
      'Seeker II 1: Once a day, Wywee learns whether a connected tile has a challenge. It doesn’t use his turn. It checks every connected tile at once.',
    ]);
    expect(first('graduateMom')).toEqual([
      'Academic Weapon II 1: 1 Energy, and Graduate Mom is Inspired for 2 phases; again each time it runs out. / Nothing.',
      'Academic Weapon III 1: Academic Weapon costs no Energy and is always on: Graduate Mom is Inspired for 2 phases, again each time it runs out.',
      'Supply and Demand II 1: Resources in demand at a ranger station pay Graduate Mom 1 more cap each. Each ranger station has 1 more resource in demand.',
      'Surplus Seller II 1: When resources Graduate Mom gains don’t fit, she gets 2 caps for each one over, up to 3 each time.',
    ]);
    expect(first('pepper')).toEqual([
      'Shifty II 1: When no one else is on his tile, Pepper can move to a tile up to 2 lines away. A challenge he triggers or beats alone stays on its tile. He can’t check in by himself.',
      'Troublemaker II 1: Alone, Pepper is 50% less likely to have a night event, but hikers on tiles next to his are 10% more likely. Everyone on Pepper’s tile is 25% less likely to have a night event.',
      'Always Awake II 1: Pepper gets another turn at Night. Every hiker on Pepper’s tile gets another turn at Night.',
    ]);
    expect(first('goldie')).toEqual([
      'Golden Child II 1: +1 Luck for every hiker on Goldie’s tile. Items crafted on Goldie’s tile get +1 Quality.',
      'Golden Hand II 1: Goldie’s crafts reveal 1 more card. Every hiker on Goldie’s tile has Golden Hand.',
      'Golden Crafter II 1: Goldie crafts his Golden Crafter types at Tier II, at Quality 3 or less.',
      'Super Golden Crafter II 1: Goldie crafts his Super Golden Crafter types at Tier III, at Quality 3 or less.',
    ]);
  });

  it('a hiker’s own levels, step by step: Wywee’s Trooper III and Graduate Mom’s Academic Weapon III', () => {
    const at =
      (levels: Record<string, number>): LevelOf =>
      (id) =>
        levels[id] ?? 1;
    const trooperIII = STEPS.get('wywee-trekker-t3')!.step;
    expect(atLevel(trooperIII, 1, at({ 'wywee-trekker-t1': 2, 'wywee-trekker-t2': 3 })).text).toBe(
      'Wywee pays no extra costs for special lines, and gets +1 Morale each time he crosses one (paved too). At 8 or more Morale, a steep, muddy or rough line he crosses turns normal afterwards, and a normal line turns paved. Trooper covers the whole group on a Move All he’s in.',
    );
    const awIII = STEPS.get('graduateMom-academic-t3')!.step;
    expect(
      atLevel(awIII, 1, at({ 'graduateMom-academic-t1': 3, 'graduateMom-academic-t2': 2 })).text,
    ).toBe(
      'Academic Weapon costs no Energy and is always on: every hiker on Graduate Mom’s tile is Inspired for 1 day, again each time it runs out.',
    );
  });
});
