/**
 * Dec 21, part 2 (77-new-hikers-citro-tub-and-sounds.md, sections 1 to 5
 * and 11): Showqueen Gdog's and Modern Art Erin's Skill Trails with their
 * words from 77-game-text.md, Anni's Chef path, Loki's words, and the save
 * that gives points back.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../../engine/applyAction';
import { flipsOf } from '../../engine/actions/craft';
import {
  craftsAnyTier,
  fireChallengeBeaten,
  fireHook,
  guessOptions,
  madeSaleBonus,
} from '../../engine/effects';
import { craftRecipe, craftSetup, dealCraft } from '../../engine/items/craft';
import type { Recipe } from '../../engine/items/recipe';
import { fullCounters, makeItem } from '../../engine/items/make';
import { deserialize, SAVE_VERSION, serialize } from '../../engine/save';
import { hiker, place, run, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { GameState, PendingCraft } from '../../engine/types';
import { gainXp } from '../../engine/xp';
import { lockOf } from '../hikerLocks';
import { ITEMS } from '../items';
import { RESOURCES } from '../resources';
import { ROSTER_BY_ID, voiceOf } from '../roster';
import { atLevel, HIKER_TREES, levelCount, levelsOf, stepLevelOf, STEPS } from './trees';
import { DEC21 } from './treesDec21';

const SQ = BALANCE.trails.showqueenGdog;
const MA = BALANCE.trails.modernArtErin;
const S = DEC21;
const GDOG = 'showqueenGdog';
const ERIN = 'modernArtErin';

/** Learns each step once (a second time raises its level). */
function learn(s: GameState, hikerId: string, ...stepIds: string[]): GameState {
  for (const id of stepIds) learnStep(s, hiker(s, hikerId), id);
  return s;
}

/** Raises a learned step to this level (throws past its last level rather than looping). */
function toLevel(s: GameState, hikerId: string, stepId: string, level: number): GameState {
  while (stepLevelOf(hiker(s, hikerId), stepId) < level) {
    const was = stepLevelOf(hiker(s, hikerId), stepId);
    learnStep(s, hiker(s, hikerId), stepId);
    if (stepLevelOf(hiker(s, hikerId), stepId) === was)
      throw new Error(`${stepId} stops at ${was}`);
  }
  return s;
}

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

/** Puts a recipe's resources in a hiker's pack (the first of each part's choices). */
function stock(s: GameState, hikerId: string, recipe: Recipe): void {
  const res = hiker(s, hikerId).inventory.resources;
  for (const part of recipe) {
    const id =
      part.ids?.[0] ?? RESOURCES.find((r) => !part.nodes || part.nodes.includes(r.node))!.id;
    res[id] = (res[id] ?? 0) + part.n;
  }
}

const xpFrom = (
  s: GameState,
  id: string,
  base: number,
  source: 'challenge' | 'reward' = 'challenge',
) => gainXp(s, hiker(s, id), base, source, 'test');

/** Gdog eats (or drinks) a fresh item from her bag. */
function eat(s: GameState, itemId: string): GameState {
  const item = makeItem(s, itemId, { quality: 3 });
  hiker(s, GDOG).inventory.bag.push(item);
  return run(s, { type: 'eat', hikerId: GDOG, itemUid: item.uid });
}

const stepOf = (id: string) => STEPS.get(id)!.step;

describe('77 §1–2: the two new hikers', () => {
  it('Showqueen Gdog has Skill Trails in place of her slots, and three paths', () => {
    const r = ROSTER_BY_ID.get(GDOG)!;
    expect(r.slots).toEqual([]);
    expect(r.classes).toEqual(['academic', 'chef', 'entertainer']);
    expect(r.wip).toBeFalsy();
    const trees = HIKER_TREES.find((h) => h.hikerId === GDOG)!;
    expect(trees.trees.map((t) => t.cls)).toEqual(r.classes);
    expect(trees.trees.every((t) => t.steps.length === 4)).toBe(true);
  });

  it('Modern Art Erin is an Erin variant with her art, a woman’s voice and three paths', () => {
    const r = ROSTER_BY_ID.get(ERIN)!;
    expect(r).toMatchObject({
      name: 'Modern Art Erin',
      variantOf: 'erin',
      portrait: 'modern-art-erin',
      slots: [],
      difficulty: MA.difficulty,
      classes: ['scout', 'moneymaker', 'crafter'],
    });
    expect(r.wip).toBeFalsy();
    expect(voiceOf({ characterId: ERIN, family: 'human' })).toBe('woman');
    // Locked like every variant until its key is bought.
    expect(lockOf(ERIN, [], false)).toBe('locked');
    const trees = HIKER_TREES.find((h) => h.hikerId === ERIN)!;
    expect(trees.trees.map((t) => t.cls)).toEqual(r.classes);
    // Erin keeps her title (Claude's call).
    expect(ROSTER_BY_ID.get('erin')?.title).toBe('Modern Art');
  });

  it('every step’s words at every level match 77-game-text, with no brackets', () => {
    const rows: string[] = [];
    for (const id of [GDOG, ERIN]) {
      for (const t of HIKER_TREES.find((h) => h.hikerId === id)!.trees) {
        for (const step of t.steps) {
          for (let l = 1; l <= levelCount(step); l++) {
            const w = atLevel(step, l);
            expect(w.text, `${step.id} ${l}`).not.toMatch(/[[\]{}]/);
            for (const c of w.changed ?? []) expect(w.text, `${step.id} ${l}`).toContain(c);
            rows.push(`${step.name} ${l}: ${w.text} [${(w.changed ?? []).join(' | ')}]`);
          }
        }
      }
    }
    expect(rows).toMatchSnapshot();
  });

  it('upgrades read the steps below at their learned levels', () => {
    const s = trailGame([[GDOG, 'showqueenGdog-chef']]);
    toLevel(s, GDOG, S.splitIt, 3);
    const words = (id: string) => atLevel(stepOf(id), 1, levelsOf(hiker(s, GDOG))).text;
    expect(words(S.splitItII)).toBe(
      'When Gdog eats food, every hiker on her tile with less than 10 Appetite gains 1 Appetite. When she drinks, a random hiker on her tile with less than 10 Energy gains 1 Energy.',
    );
    const e = trailGame([[ERIN, 'modernArtErin-moneymaker']]);
    toLevel(e, ERIN, S.artGallery, 3);
    const lv = levelsOf(hiker(e, ERIN));
    expect(atLevel(stepOf(S.artGalleryII), 2, lv).text).toBe(
      'When Erin crafts, each card in the deal has a 50% chance to start face up. A face-up card doesn’t use a flip. Face-up cards are +1 Quality.',
    );
    expect(atLevel(stepOf(S.artGalleryII), 2, lv).changed).toEqual(['50% chance']);
  });
});

describe('Showqueen Gdog: Showgirl', () => {
  it('Showgirl: ×1.5, ×1.75, ×2 her challenge XP only; Inspired doubles it on top', () => {
    const s = trailGame([[GDOG, 'showqueenGdog-academic'], 'mom']);
    expect(xpFrom(s, GDOG, 4)).toBe(6);
    expect(xpFrom(s, GDOG, 4, 'reward')).toBe(4);
    toLevel(s, GDOG, S.showgirl, 2);
    expect(xpFrom(s, GDOG, 4)).toBe(7);
    toLevel(s, GDOG, S.showgirl, 3);
    expect(xpFrom(s, GDOG, 4)).toBe(8);
    expect(xpFrom(s, 'mom', 4)).toBe(4);
    hiker(s, GDOG).conditions.push({ id: 'inspired', remaining: 1, unit: 'phases' });
    expect(xpFrom(s, GDOG, 4)).toBe(16);
  });

  it('Showgirl II: her tile at Showgirl’s level, then the party; III: ×2.5, ×3', () => {
    const s = trailGame([[GDOG, 'showqueenGdog-academic'], 'mom', 'finn']);
    learn(s, GDOG, S.victoryDance, S.showgirlII);
    place(s, GDOG, 'L');
    place(s, 'mom', 'L');
    place(s, 'finn', 'M');
    expect([xpFrom(s, GDOG, 4), xpFrom(s, 'mom', 4), xpFrom(s, 'finn', 4)]).toEqual([6, 6, 4]);
    toLevel(s, GDOG, S.showgirlII, 2);
    expect([xpFrom(s, GDOG, 4), xpFrom(s, 'mom', 4), xpFrom(s, 'finn', 4)]).toEqual([6, 6, 6]);
    learn(s, GDOG, S.showgirlIII);
    expect([xpFrom(s, GDOG, 4), xpFrom(s, 'finn', 4)]).toEqual([10, 10]);
    toLevel(s, GDOG, S.showgirlIII, 2);
    expect(xpFrom(s, 'finn', 4)).toBe(12);
  });

  it('Victory Dance: Inspired for her and the tile’s passers, by tier and level', () => {
    const at = (level: number, tier: number) => {
      const s = trailGame([[GDOG, 'showqueenGdog-academic'], 'mom', 'finn', 'wyatt']);
      learn(s, GDOG, S.victoryDance);
      toLevel(s, GDOG, S.victoryDance, level);
      for (const id of [GDOG, 'mom', 'finn']) place(s, id, 'L');
      place(s, 'wyatt', 'M');
      fireChallengeBeaten(s, { hikerIds: [GDOG, 'mom', 'wyatt'], tier, tileId: 'L' });
      const inspired = (id: string) => hiker(s, id).conditions.find((c) => c.id === 'inspired');
      return { s, inspired };
    };
    expect(at(1, 2).inspired(GDOG)).toBeUndefined();
    const one = at(1, 3);
    expect(one.inspired(GDOG)).toMatchObject({ remaining: 1, unit: 'phases', fresh: true });
    expect(one.inspired('mom')).toBeDefined();
    // Finn was on the tile but didn't pass; Wyatt passed elsewhere.
    expect([one.inspired('finn'), one.inspired('wyatt')]).toEqual([undefined, undefined]);
    expect(one.s.log.at(-1)).toMatchObject({
      trait: 'Victory Dance',
      text: 'Showqueen Gdog and Mom Inspired.',
    });
    expect(at(2, 3).inspired(GDOG)?.remaining).toBe(2);
    expect(at(3, 2).inspired(GDOG)?.remaining).toBe(2);
    // The rest of the day: the morning counts, then the afternoon and night.
    const day = at(4, 2).inspired(GDOG);
    expect(day?.remaining).toBe(3);
    expect(day).not.toHaveProperty('fresh');
    expect(at(5, 1).inspired(GDOG)?.remaining).toBe(3);
  });
});

describe('Showqueen Gdog: We’ll Split It', () => {
  /** Gdog, Mom and Wyatt on L at 5 Appetite and Energy, Finn elsewhere. */
  function table(...steps: string[]): GameState {
    const s = trailGame([[GDOG, 'showqueenGdog-chef'], 'mom', 'wyatt', 'finn']);
    learn(s, GDOG, ...steps);
    for (const id of [GDOG, 'mom', 'wyatt']) place(s, id, 'L', { appetite: 5, energy: 5 });
    place(s, 'finn', 'M', { appetite: 5, energy: 5 });
    return s;
  }
  const gained = (before: GameState, after: GameState, stat: 'appetite' | 'energy') =>
    ['mom', 'wyatt', 'finn'].map(
      (id) => hiker(after, id).stats[stat] - hiker(before, id).stats[stat],
    );

  it('food: 1 random other hiker, then 2, then every one under 10; never Gdog twice', () => {
    const s = table();
    const one = eat(structuredClone(s), 'trailMix');
    expect(gained(s, one, 'appetite').reduce((a, b) => a + b, 0)).toBe(1);
    expect(gained(s, one, 'appetite')[2]).toBe(0);
    expect(
      one.log.some(
        (e) =>
          e.kind === 'trait' &&
          /^Showqueen Gdog shared a bite with (Mom|Wyatt): \+1 Appetite\.$/.test(e.text),
      ),
    ).toBe(true);
    toLevel(s, GDOG, S.splitIt, 3);
    hiker(s, 'wyatt').stats.appetite = 10;
    expect(gained(s, eat(structuredClone(s), 'trailMix'), 'appetite')).toEqual([1, 0, 0]);
    // A drink shares nothing before II.
    expect(gained(s, eat(structuredClone(s), 'citroDrink'), 'energy')).toEqual([0, 0, 0]);
  });

  it('II: a drink shares Energy; III: more when it gave her more than 1; IV: both with either', () => {
    const s = table(S.splitItII);
    toLevel(s, GDOG, S.splitIt, 3);
    toLevel(s, GDOG, S.splitItII, 3);
    expect(gained(s, eat(structuredClone(s), 'citroDrink'), 'energy')).toEqual([1, 1, 0]);
    learn(s, GDOG, S.splitItIII);
    // Citro Drink gave her 2 Energy, Trail Mix 2 Appetite: more than 1, so 1 more each.
    expect(gained(s, eat(structuredClone(s), 'citroDrink'), 'energy')).toEqual([2, 2, 0]);
    expect(gained(s, eat(structuredClone(s), 'trailMix'), 'appetite')).toEqual([2, 2, 0]);
    toLevel(s, GDOG, S.splitItIII, 4);
    expect(gained(s, eat(structuredClone(s), 'trailMix'), 'appetite')).toEqual([3, 3, 0]);
    expect(gained(s, eat(structuredClone(s), 'trailMix'), 'energy')).toEqual([0, 0, 0]);
    learn(s, GDOG, S.splitItIV);
    const both = eat(structuredClone(s), 'trailMix');
    expect([gained(s, both, 'appetite'), gained(s, both, 'energy')]).toEqual([
      [3, 3, 0],
      [3, 3, 0],
    ]);
  });

  it('plush never take an Appetite share', () => {
    const s = trailGame([[GDOG, 'showqueenGdog-chef'], 'pepper']);
    expect(hiker(s, 'pepper').family).toBe('plush');
    toLevel(s, GDOG, S.splitIt, 3);
    for (const id of [GDOG, 'pepper']) place(s, id, 'L', { appetite: 4, energy: 4 });
    const after = eat(structuredClone(s), 'trailMix');
    expect(hiker(after, 'pepper').stats.appetite).toBe(4);
  });
});

describe('Showqueen Gdog: Table Dancer and Lady Yummy Luck', () => {
  it('Table Dancer: a drink lifts everyone on her tile under the line, her too', () => {
    const s = trailGame([[GDOG, 'showqueenGdog-entertainer'], 'mom', 'wyatt']);
    place(s, GDOG, 'L', { morale: 5 });
    place(s, 'mom', 'L', { morale: 6 });
    place(s, 'wyatt', 'M', { morale: 2 });
    const after = eat(structuredClone(s), 'citroDrink');
    expect(['showqueenGdog', 'mom', 'wyatt'].map((id) => hiker(after, id).stats.morale)).toEqual([
      7, 6, 2,
    ]);
    expect(
      after.log.some((e) => e.kind === 'trait' && e.text === '+2 Morale for Showqueen Gdog.'),
    ).toBe(true);
    // Food doesn't count.
    expect(hiker(eat(structuredClone(s), 'trailMix'), 'mom').stats.morale).toBe(6);
    toLevel(s, GDOG, S.tableDancer, 3);
    learn(s, GDOG, S.tableDancerII);
    const two = eat(structuredClone(s), 'citroDrink');
    expect([hiker(two, GDOG).stats.morale, hiker(two, 'mom').stats.morale]).toEqual([8, 9]);
    toLevel(s, GDOG, S.tableDancerII, 2);
    expect(hiker(eat(structuredClone(s), 'citroDrink'), 'mom').stats.morale).toBe(10);
  });

  it('Lady Yummy Luck: each morning, at 10 Morale, a chance of Appetite (II’s chance)', () => {
    const s = trailGame([[GDOG, 'showqueenGdog-entertainer'], 'mom', 'wyatt', 'pepper']);
    learn(s, GDOG, S.tableDancerII, S.ladyYummyLuck, S.ladyYummyLuckII);
    toLevel(s, GDOG, S.ladyYummyLuck, 2);
    for (const id of [GDOG, 'mom', 'pepper'])
      place(s, id, 'L', { morale: 10, appetite: 4, energy: 4 });
    place(s, 'wyatt', 'L', { morale: 9, appetite: 4 });
    withNumbers(SQ.ladyYummyLuckII.chance, [1, 1, 1], () => {
      fireHook(s, hiker(s, GDOG), 'onStartOfDay');
    });
    expect([GDOG, 'mom', 'wyatt', 'pepper'].map((id) => hiker(s, id).stats.appetite)).toEqual([
      6, 6, 4, 4,
    ]);
    expect(s.log.some((e) => e.kind === 'trait' && e.text === '+2 Appetite for Mom.')).toBe(true);
  });

  it('Lady Yummy Luck rolls about 25% over many seeded mornings', () => {
    let got = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const s = trailGame([[GDOG, 'showqueenGdog-entertainer']], { seed });
      learn(s, GDOG, S.tableDancerII, S.ladyYummyLuck);
      place(s, GDOG, 'L', { morale: 10, appetite: 4 });
      fireHook(s, hiker(s, GDOG), 'onStartOfDay');
      if (hiker(s, GDOG).stats.appetite > 4) got++;
    }
    expect(got).toBeGreaterThan(70);
    expect(got).toBeLessThan(130);
  });
});

describe('Modern Art Erin: Beautiful View and Gorgeous View', () => {
  it('Beautiful View: she knows Binoculars at any tier; they show 2, then 1 when she uses them', () => {
    const s = trailGame([[ERIN, 'modernArtErin-scout'], 'mom']);
    expect(hiker(s, ERIN).blueprints).toContain('binoculars');
    expect(craftsAnyTier(s, hiker(s, ERIN), ITEMS.binoculars!)).toBe(true);
    expect(guessOptions(s, hiker(s, ERIN), 'binoculars')).toBeUndefined();
    toLevel(s, ERIN, S.beautifulView, 2);
    expect(guessOptions(s, hiker(s, ERIN), 'binoculars')).toBe(2);
    toLevel(s, ERIN, S.beautifulView, 3);
    expect(guessOptions(s, hiker(s, ERIN), 'binoculars')).toBe(1);
    expect(guessOptions(s, hiker(s, 'mom'), 'binoculars')).toBeUndefined();
  });

  it('Beautiful View 3 on a real tile: the guess is the one right challenge', () => {
    for (let seed = 1; seed <= 12; seed++) {
      let s = trailGame([[ERIN, 'modernArtErin-scout'], 'mom'], { seed, challenges: true });
      toLevel(s, ERIN, S.beautifulView, 3);
      const item = makeItem(s, 'binoculars', { quality: 1 });
      hiker(s, ERIN).inventory.bag.push(item);
      if (
        validateAction(s, {
          type: 'useItem',
          hikerId: ERIN,
          itemUid: item.uid,
          targetId: ERIN,
          choice: 'M',
        })
      )
        continue;
      s = run(s, {
        type: 'useItem',
        hikerId: ERIN,
        itemUid: item.uid,
        targetId: ERIN,
        choice: 'M',
      });
      const tile = s.section.tiles.M!;
      if (!tile.guess) continue;
      expect(tile.guess).toEqual([tile.revealedCard!.cardId]);
      return;
    }
    throw new Error('no seed put a challenge on M');
  });

  it('Beautiful View II: the Binoculars she crafts have more uses', () => {
    const s = trailGame([[ERIN, 'modernArtErin-scout'], 'mom']);
    learn(s, ERIN, S.beautifulViewII);
    toLevel(s, ERIN, S.beautifulViewII, 3);
    place(s, ERIN, 'T', { energy: 9 });
    stock(s, ERIN, craftRecipe(s, hiker(s, ERIN), 'tool', 'binoculars')!);
    const after = run(s, {
      type: 'craft',
      hikerId: ERIN,
      itemType: 'tool',
      blueprint: 'binoculars',
    });
    const made = hiker(after, ERIN).inventory.bag.find((i) => i.itemId === 'binoculars')!;
    expect(made.madeUses).toBe(MA.beautifulViewII.uses[2]);
    // The card shows them too (src/ui/items/cardCounter.test.ts).
    const usual = fullCounters(ITEMS.binoculars!, made.quality).usesLeft!;
    expect(made.usesLeft).toBe(usual + MA.beautifulViewII.uses[2]!);
  });

  it('Gorgeous View: the Linescan at any tier, its recipe shorter by level; II: more uses', () => {
    const s = trailGame([[ERIN, 'modernArtErin-scout']]);
    learn(s, ERIN, S.beautifulViewII, S.gorgeousView);
    expect(hiker(s, ERIN).blueprints).toContain('linescan');
    expect(craftsAnyTier(s, hiker(s, ERIN), ITEMS.linescan!)).toBe(true);
    const spaces = () =>
      craftRecipe(s, hiker(s, ERIN), 'tool', 'linescan')!.reduce((n, p) => n + p.n, 0);
    const full = spaces();
    toLevel(s, ERIN, S.gorgeousView, 4);
    expect(spaces()).toBe(full - 3);
    learn(s, ERIN, S.gorgeousViewII);
    place(s, ERIN, 'T', { energy: 9 });
    stock(s, ERIN, craftRecipe(s, hiker(s, ERIN), 'tool', 'linescan')!);
    const after = run(s, { type: 'craft', hikerId: ERIN, itemType: 'tool', blueprint: 'linescan' });
    expect(hiker(after, ERIN).inventory.bag.find((i) => i.itemId === 'linescan')?.madeUses).toBe(1);
  });
});

describe('Modern Art Erin: Art Gallery and Art Auction', () => {
  it('Art Gallery: cards start face up at its chance, and need no flip', () => {
    const s = trailGame([[ERIN, 'modernArtErin-moneymaker']]);
    expect(craftSetup(s, hiker(s, ERIN), 'tool').faceUp).toEqual({ chance: 0.15, quality: 0 });
    withNumbers(MA.artGallery.chance, [1, 1, 1, 1, 1], () => {
      place(s, ERIN, 'T', { energy: 9 });
      stock(s, ERIN, craftRecipe(s, hiker(s, ERIN), 'tool')!);
      const after = run(s, { type: 'craft', hikerId: ERIN, itemType: 'tool' });
      const open = after.crafting!;
      expect(open.options.every((c) => c.faceUp)).toBe(true);
      const { flipped, flips } = flipsOf(open);
      expect(flipped).toHaveLength(open.options.length);
      expect(flips - flipped.length).toBe(open.flips);
      expect(validateAction(after, { type: 'craftTake', index: 0 })).toBeNull();
    });
  });

  it('Art Gallery: over many seeded deals about 15% start face up; others need their flips', () => {
    let up = 0;
    let all = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const s = trailGame([[ERIN, 'modernArtErin-moneymaker']], { seed });
      const cards = dealCraft(s, 'clothes', 1, craftSetup(s, hiker(s, ERIN), 'clothes'));
      up += cards.filter((c) => c.faceUp).length;
      all += cards.length;
    }
    expect(up / all).toBeGreaterThan(0.1);
    expect(up / all).toBeLessThan(0.2);
    const open = {
      options: [{ itemId: 'compass', faceUp: true }, { itemId: 'compass' }],
      flips: 1,
      flipped: [],
    };
    expect(flipsOf(open as unknown as PendingCraft)).toEqual({ flipped: [0], flips: 2 });
  });

  it('Art Gallery II: its chance on top, and face-up cards gain Quality up to the limit', () => {
    const s = trailGame([[ERIN, 'modernArtErin-moneymaker']]);
    toLevel(s, ERIN, S.artGallery, 5);
    learn(s, ERIN, S.artAuction, S.artGalleryII);
    toLevel(s, ERIN, S.artGalleryII, 6);
    const setup = craftSetup(s, hiker(s, ERIN), 'clothes');
    expect(setup.faceUp).toEqual({ chance: 1, quality: 3 });
    const cards = dealCraft(s, 'clothes', 1, { ...setup, quality: 0 });
    for (const c of cards) {
      expect(c.faceUp).toBe(true);
      if (c.quality) expect(c.quality).toBeLessThanOrEqual(setup.limit(ITEMS[c.itemId]!.tier));
    }
    const limited = dealCraft(s, 'clothes', 1, { ...setup, limit: () => 2 });
    expect(limited.every((c) => !c.quality || c.quality <= 2)).toBe(true);
  });

  it('Art Auction: her clothes, then shelters, food and tools sell for more; II: 2, 3, 5', () => {
    const s = trailGame([[ERIN, 'modernArtErin-moneymaker'], 'mom']);
    learn(s, ERIN, S.artAuction);
    const made = (itemId: string, by = ERIN) => {
      const item = makeItem(s, itemId, { quality: 3 });
      item.madeBy = by;
      return madeSaleBonus(s, item);
    };
    const types = ['clothes', 'shelter', 'food', 'tool'] as const;
    const sample = types.map(
      (t) => Object.values(ITEMS).find((d) => d.type === t && d.tier === 1)!.id,
    );
    expect(sample.map((id) => made(id))).toEqual([1, 0, 0, 0]);
    expect(made(sample[0]!, 'mom')).toBe(0);
    toLevel(s, ERIN, S.artAuction, 4);
    expect(sample.map((id) => made(id))).toEqual([1, 1, 1, 1]);
    learn(s, ERIN, S.artAuctionII);
    expect(made(sample[3]!)).toBe(2);
    toLevel(s, ERIN, S.artAuctionII, 3);
    expect(made(sample[3]!)).toBe(5);
  });
});

describe('Modern Art Erin: Up to Interpretation', () => {
  const deal = (s: GameState) => dealCraft(s, 'tool', 1, craftSetup(s, hiker(s, ERIN), 'tool'));

  it('I: one card of another type (never a trinket), at 2, then 1 less Quality', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = trailGame([[ERIN, 'modernArtErin-crafter']], { seed });
      const cards = deal(s);
      const changed = cards.filter((c) => c.interpreted);
      expect(changed, `seed ${seed}`).toHaveLength(1);
      const def = ITEMS[changed[0]!.itemId]!;
      expect(['clothes', 'food', 'shelter']).toContain(def.type);
      expect(changed[0]!.changed).toBe(true);
    }
    const s = trailGame([[ERIN, 'modernArtErin-crafter']]);
    expect(craftSetup(s, hiker(s, ERIN), 'tool').change).toEqual({
      count: 1,
      quality: -2,
      tiers: 0,
    });
    toLevel(s, ERIN, S.upToInterpretation, 3);
    expect(craftSetup(s, hiker(s, ERIN), 'tool').change?.quality).toBe(0);
  });

  it('II: 2, 3, 4 cards; III: more chance of a tier higher; IV: a tier higher, then Quality 5', () => {
    const s = trailGame([[ERIN, 'modernArtErin-crafter']]);
    learn(s, ERIN, S.upToInterpretationII);
    toLevel(s, ERIN, S.upToInterpretationII, 3);
    expect(deal(s).filter((c) => c.interpreted)).toHaveLength(4);
    learn(s, ERIN, S.upToInterpretationIII);
    const higher = craftSetup(s, hiker(s, ERIN), 'tool').higher!;
    expect(higher).toBeCloseTo(BALANCE.items.craft.higher + 0.25);
    learn(s, ERIN, S.upToInterpretationIV);
    const raised = deal(s).filter((c) => c.interpreted);
    expect(raised.every((c) => ITEMS[c.itemId]!.tier === 2)).toBe(true);
    toLevel(s, ERIN, S.upToInterpretationIV, 2);
    const five = deal(s).filter((c) => c.interpreted);
    expect(five.every((c) => !c.quality || c.quality === 5)).toBe(true);
  });
});

describe('77 §3–5: Anni, Loki, Wise and Wine Tasting', () => {
  it('Anni’s Wine Expert is a Chef path, and her classes say each class once', () => {
    const trees = HIKER_TREES.find((h) => h.hikerId === 'anni')!;
    expect(trees.trees.find((t) => t.id === 'anni-crafter')?.cls).toBe('chef');
    expect(ROSTER_BY_ID.get('anni')?.classes).toEqual(['chef', 'trekker']);
  });

  it('Loki’s words say he and him', () => {
    const words = ['loki-leader-t2', 'loki-naturalist-t3'].flatMap((id) => {
      const step = stepOf(id);
      return Array.from({ length: levelCount(step) }, (_, i) => atLevel(step, i + 1).text ?? '');
    });
    expect(words.join(' ')).not.toMatch(/\b(she|her|herself)\b/);
    expect(words.join(' ')).toContain('The hikers he brings gain it too.');
    expect(words.join(' ')).toContain('Every hiker on his tile gets it.');
  });

  it('Wine Tasting II sells his Wine for 2 to 5 more caps; III is the old II', () => {
    const s = trailGame([['mitchell', 'mitchell-chef']]);
    learn(s, 'mitchell', 'mitchell-chef-t2');
    const wine = makeItem(s, 'wine', { quality: 3 });
    wine.madeBy = 'mitchell';
    expect(madeSaleBonus(s, wine)).toBe(2);
    toLevel(s, 'mitchell', 'mitchell-chef-t2', 4);
    expect(madeSaleBonus(s, wine)).toBe(5);
    const t3 = atLevel(stepOf('mitchell-chef-t3'), 1, levelsOf(hiker(s, 'mitchell'))).text;
    expect(t3).toContain('His Wine sells for 5 more caps.');
    expect(t3).toContain('His Wine is Lucky 75% of the time and Unlucky 25%, and gives +2 Morale.');
  });
});

describe('77 §11: SAVE_VERSION 71', () => {
  /** A made-up version-70 hike: Hershal at Wise 4 with the old Wise III, Mitchell with Wine Tasting II and III, Anni. */
  function oldSave(): string {
    const s = trailGame(
      [
        ['hershal', 'hershal-support'],
        ['mitchell', 'mitchell-chef'],
        ['anni', 'anni-chef'],
      ],
      {
        challenges: true,
      },
    );
    const h = hiker(s, 'hershal');
    h.trails = {
      ...h.trails!,
      learned: ['hershal-support-t1', 'hershal-support-t2', 'hershal-support-t3'],
      levels: { 'hershal-support-t1': 4, 'hershal-support-t3': 2 },
    };
    const m = hiker(s, 'mitchell');
    m.trails = {
      ...m.trails!,
      learned: ['mitchell-chef-t1', 'mitchell-chef-t2', 'mitchell-chef-t3'],
      levels: { 'mitchell-chef-t2': 3 },
    };
    hiker(s, 'anni').classes = ['chef', 'crafter', 'trekker'];
    s.party = { xp: 0, level: 4, points: 1 };
    const tile = Object.values(s.section.tiles).find((t) => t.kind === 'normal')!;
    tile.revealedCard = { cardId: 'gone-fishin', tier: 1, scale: 1 };
    const old = JSON.parse(serialize(s)) as { saveVersion: number };
    old.saveVersion = 70;
    return JSON.stringify(old);
  }

  it('is version 71', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(71);
  });

  it('gives Wise’s Level 4, the old Wise III and Wine Tasting II and III back as points, with a line each', () => {
    const loaded = deserialize(oldSave());
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const s = loaded.state;
    // A level cost 1 when these were paid for (80, section 3), so 1 comes back.
    const C = { ...BALANCE.trails.cost, level: 1 };
    const h = hiker(s, 'hershal');
    expect(h.trails?.learned).toEqual(['hershal-support-t1', 'hershal-support-t2']);
    expect(stepLevelOf(h, 'hershal-support-t1')).toBe(3);
    const m = hiker(s, 'mitchell');
    expect(m.trails?.learned).toEqual(['mitchell-chef-t1']);
    const hershalBack = C.level + C.tier3 + C.level;
    const mitchellBack = C.tier2 + 2 * C.level + C.tier3;
    expect(s.party?.points).toBe(1 + hershalBack + mitchellBack);
    const lines = s.log
      .filter((e) => e.kind === 'trait' && e.trait === 'Skill Trails')
      .map((e) => (e.kind === 'trait' ? e.text : ''));
    expect(lines).toEqual([
      `Hershal’s Skill Trail changed: ${hershalBack} points back to the party.`,
      `Mitchell’s Skill Trail changed: ${mitchellBack} points back to the party.`,
    ]);
    expect(hiker(s, 'anni').classes).toEqual(['chef', 'trekker']);
    expect(Object.values(s.section.tiles).some((t) => t.revealedCard?.cardId === 'citro-tub')).toBe(
      true,
    );
    expect(
      Object.values(s.section.tiles).some((t) => t.revealedCard?.cardId === 'gone-fishin'),
    ).toBe(false);
  });

  it('gives back what the log says each step and level cost', () => {
    const s = trailGame([['mitchell', 'mitchell-chef'], 'mom']);
    s.party = { xp: 0, level: 9, points: 40 };
    learn(s, 'mitchell', 'mitchell-chef-t2');
    toLevel(s, 'mitchell', 'mitchell-chef-t2', 3);
    learn(s, 'mitchell', 'mitchell-chef-t3');
    const left = s.party.points;
    const paid = s.log.filter((e) => e.kind === 'learned' && e.hikerId === 'mitchell' && !e.start);
    expect(paid).toHaveLength(4);
    // A discount once paid less: that's what comes back.
    const first = paid[0]!;
    if (first.kind === 'learned') first.cost = 1;
    const spent = paid.reduce((n, e) => n + (e.kind === 'learned' ? e.cost : 0), 0);
    const old = JSON.parse(serialize(s)) as { saveVersion: number };
    old.saveVersion = 70;
    const loaded = deserialize(JSON.stringify(old));
    if (!loaded.ok) throw new Error('did not load');
    expect(loaded.state.party?.points).toBe(left + spent);
    expect(hiker(loaded.state, 'mitchell').trails?.learned).toEqual(['mitchell-chef-t1']);
    expect(hiker(loaded.state, 'mitchell').trails?.levels).not.toHaveProperty('mitchell-chef-t2');
  });

  it('round-trips at version 71', () => {
    const loaded = deserialize(oldSave());
    if (!loaded.ok) throw new Error('did not load');
    const again = deserialize(serialize(loaded.state));
    expect(again.ok && again.state).toEqual(loaded.state);
  });
});
