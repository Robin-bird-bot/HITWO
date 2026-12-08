/**
 * Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, sections 26, 27, 31,
 * 32 and 33): the plush rule, and Pepper's and Goldie's Skill Trails, every
 * step at every level.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../../engine/applyAction';
import { moveCost } from '../../engine/costs';
import { guardNight, moveReach } from '../../engine/effects';
import { craftSetup, ownCraftTier } from '../../engine/items/craft';
import { makeItem } from '../../engine/items/make';
import { hitChance } from '../../engine/night/nightEvents';
import { farMoveTargets } from '../../engine/offTrail';
import { deserialize, serialize } from '../../engine/save';
import { scavengeSetup } from '../../engine/scavenge/setup';
import { END, hiker, place, run, toNight, trailGame } from '../../engine/test/fixtures';
import { withRetiredCards } from '../../engine/test/retiredChallenges';
import { learnReason, learnStep, levelCost, switchToggle } from '../../engine/trails';
import type { Action, ChallengeSection, GameState } from '../../engine/types';
import TEXT from '../../../docs/design/55-game-text.md?raw';
import { FAMILIES } from '../families';
import { ROSTER_BY_ID } from '../roster';
import { atLevel, DESIGNED_HIKERS, HIKER_TREES, levelCount, stepLevelOf, STEPS } from './trees';

// The challenge mechanics are tested on the cards they were written for (Steep Trail).
withRetiredCards();

const PE = BALANCE.trails.pepper;
const GO = BALANCE.trails.goldie;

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

/** Every step's words at every level, as one line each: "Shifty 2: …". */
function wordsOf(id: string): string[] {
  return trees(id).trees.flatMap((t) =>
    t.steps.flatMap((step) =>
      Array.from({ length: levelCount(step) }, (_, i) => {
        const w = atLevel(step, i + 1);
        const all = [w.text, w.on, w.off].filter(Boolean).join(' / ');
        expect(all, `${step.id} ${i + 1}`).not.toMatch(/[[\]]|^As /);
        for (const c of w.changed ?? []) expect(all, `${step.id} ${i + 1}`).toContain(c);
        return `${step.name} ${i + 1}: ${all}`;
      }),
    ),
  );
}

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
      hiker(s, 'pepper').stats.energy = 2;
      expect(validateAction(s, teleport('R'))).toBe('Needs 3 Stuffing.');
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

describe('saves', () => {
  it('what Golden Crafter rolled survives a save and reload', () => {
    const s = trailGame([['goldie', 'goldie-crafter']]);
    learnStep(s, hiker(s, 'goldie'), 'goldie-crafter-t1');
    expect(deserialize(serialize(s))).toEqual({ ok: true, state: s });
  });
});
