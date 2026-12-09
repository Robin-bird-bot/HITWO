/**
 * Dec 9 (58-hikers-unlocks-and-crafters.md, sections 1 to 4): the Skill
 * Trails of Nathan, Mitchell, Leah and Prepared Wink, with their words from
 * 58-game-text.md, and what every craft remembering its maker changes.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../../engine/applyAction';
import { opensOnArrival, revealTile } from '../../engine/challenges/reveal';
import { craftRecipe, craftSetup, rollSwapUp } from '../../engine/items/craft';
import type { Recipe } from '../../engine/items/recipe';
import { makeItem } from '../../engine/items/make';
import { SAVE_VERSION, deserialize, serialize } from '../../engine/save';
import { buyPrice } from '../../engine/station/prices';
import { statMax } from '../../engine/stats';
import { givePoints, hiker, place, run, trailGame } from '../../engine/test/fixtures';
import { learnReason, learnStep, switchToggle } from '../../engine/trails';
import type { Action, GameState } from '../../engine/types';
import TEXT from '../../../docs/design/58-game-text.md?raw';
import { CARDS } from '../challenges';
import { ITEMS, isOfferedOn } from '../items';
import { RESOURCES } from '../resources';
import { ROSTER_BY_ID } from '../roster';
import {
  ALL_KNOWN,
  atLevel,
  DESIGNED_HIKERS,
  HIKER_TREES,
  levelCount,
  ROMAN,
  stepLevelOf,
  STEPS,
} from './trees';
import { DEC9 } from './treesDec9';

const N = BALANCE.trails.nathan;
const MI = BALANCE.trails.mitchell;
const L = BALANCE.trails.leah;
const PW = BALANCE.trails.preparedWink;
const NEW = ['nathan', 'mitchell', 'leah', 'preparedWink'] as const;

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

/** A challenge whose punishment sends hikers back (Stay on the Trail). */
const BACK = Object.values(CARDS).find((c) => c.name === 'Stay on the Trail')!;

describe('the four hikers, playable (58, sections 1 to 4)', () => {
  const CLASSES = {
    nathan: ['entertainer', 'hardy', 'smith'],
    mitchell: ['challenger', 'moneymaker', 'chef'],
    leah: ['follower', 'support', 'entertainer'],
    preparedWink: ['leader', 'scout', 'crafter'],
  };
  const MORALE = {
    nathan: 'extrovert',
    mitchell: 'homebody',
    leah: 'ambivert',
    preparedWink: 'ambivert',
  };

  it('their classes and morale types; Skill Trails in place of slots; not WIP', () => {
    for (const id of NEW) {
      const r = ROSTER_BY_ID.get(id)!;
      expect(r.classes, id).toEqual(CLASSES[id]);
      expect(r.slots, id).toEqual([]);
      expect(r.wip, id).toBeFalsy();
      expect(DESIGNED_HIKERS).toContain(id);
      expect(HIKER_TREES.find((h) => h.hikerId === id)!.moraleType, id).toBe(MORALE[id]);
    }
    // Prepared Wink's is Grandpa Wink's.
    expect(MORALE.preparedWink).toBe(
      HIKER_TREES.find((h) => h.hikerId === 'grandpaWink')!.moraleType,
    );
  });

  it('every step is the Game Text’s, in its order and at its tier', () => {
    const headings: Record<(typeof NEW)[number], string> = {
      nathan: '## Nathan',
      mitchell: '## Mitchell',
      leah: '## Leah',
      preparedWink: '## Prepared Wink',
    };
    for (const id of NEW) {
      const section = TEXT.split(headings[id])[1]!.split('\n## ')[0]!;
      const doc = section
        .split('\n')
        .map((l) => /^- \*\*(.+?)(?: \(upgrades [^)]*\))?\*\* \(Tier ([IV]+)/.exec(l))
        .filter((m): m is RegExpExecArray => !!m)
        .map((m) => `${m[1]} ${m[2]}`);
      const ours = HIKER_TREES.find((h) => h.hikerId === id)!.trees.flatMap((t) =>
        t.steps.map((s) => `${s.name} ${ROMAN[s.tier]}`),
      );
      expect(ours, id).toEqual(doc);
    }
    // Every step id the effects use is a step in the trees.
    for (const stepId of Object.values(DEC9)) expect(STEPS.has(stepId), stepId).toBe(true);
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

  it('an upgrade’s words read the level learned of the step it upgrades', () => {
    const s = learn(trailGame([['nathan', 'nathan-entertainer'], 'gdog']), 'nathan', DEC9.choir);
    const words = () => {
      const step = STEPS.get(DEC9.choir)!.step;
      const n = hiker(s, 'nathan');
      return atLevel(step, 1, (id) => stepLevelOf(n, id)).text;
    };
    expect(words()).toContain('for 2 Energy');
    toLevel(s, 'nathan', DEC9.singer, 3);
    expect(words()).toMatch(/^Once every 2 phases, for 1 Energy/);
  });
});

describe('Nathan', () => {
  it('Choir: 2 humans and a dog on his tile, each gains 2 Morale', () => {
    const s = learn(
      trailGame([['nathan', 'nathan-entertainer'], 'mom', 'ellie', 'gdog']),
      'nathan',
      DEC9.choir,
    );
    for (const id of ['nathan', 'mom', 'ellie']) place(s, id, 'L', { morale: 5, energy: 8 });
    place(s, 'gdog', 'M', { morale: 5 });
    const after = run(s, { type: 'useAbility', hikerId: 'nathan', abilityId: 'singer' });
    expect(['nathan', 'mom', 'ellie', 'gdog'].map((id) => hiker(after, id).stats.morale)).toEqual([
      7, 7, 7, 5,
    ]);
    // Singer at level 1: 2 Energy.
    expect(hiker(after, 'nathan').stats.energy).toBe(8 - N.singer.energy[0]!);
  });

  it('Strong Starter: Black Diamond’s Embers count as the second biome', () => {
    const s = trailGame([['nathan', 'nathan-hardy'], 'gdog']);
    s.runBiomes = ['nightmareLands'];
    const max = (stage: number) => {
      s.stage = stage;
      return statMax(s, hiker(s, 'nathan'), 'energy');
    };
    const ashes = max(0);
    const plain = max(1);
    expect(ashes - plain).toBe(N.strongStarter.energy[0]);
    expect(max(2)).toBe(plain);
    // Strong Starter III: the Embers' mornings, not the Blaze's; then the Blaze's too.
    learn(s, 'nathan', DEC9.strongStarterII, DEC9.strongStarterIII);
    expect(s.phase).toBe('morning');
    expect([max(1), max(2)]).toEqual([ashes, plain]);
    toLevel(s, 'nathan', DEC9.strongStarterIII, 2);
    expect(max(2)).toBe(ashes);
    s.phase = 'afternoon';
    expect(max(1)).toBe(plain);
    toLevel(s, 'nathan', DEC9.strongStarterIII, 3);
    expect([max(1), max(2)]).toEqual([ashes, ashes]);
  });

  it('Software Engineer II at 100%: one card he turns over is always a tool a tier up', () => {
    expect(N.softwareEngineerII.chance.at(-1)).toBe(1);
    for (let seed = 1; seed <= 12; seed++) {
      const s = learn(
        trailGame([['nathan', 'nathan-smith'], 'gdog'], { seed }),
        'nathan',
        DEC9.softwareEngineerII,
      );
      toLevel(s, 'nathan', DEC9.softwareEngineerII, 4);
      const setup = craftSetup(s, hiker(s, 'nathan'), 'tool');
      expect(setup.swapUp).toBe(1);
      const swap = rollSwapUp(s, 'tool', 1, setup, setup.flips)!;
      expect(swap, `seed ${seed}`).toBeDefined();
      expect(ITEMS[swap.card.itemId]).toMatchObject({ type: 'tool', tier: 2 });
    }
    // Played out: the flip it fell on turns over the higher card.
    const s = learn(
      trailGame([['nathan', 'nathan-smith'], 'gdog']),
      'nathan',
      DEC9.softwareEngineerII,
    );
    toLevel(s, 'nathan', DEC9.softwareEngineerII, 4);
    place(s, 'nathan', 'T', { energy: 9 });
    stock(s, 'nathan', craftRecipe(s, hiker(s, 'nathan'), 'tool')!);
    let after = run(s, { type: 'craft', hikerId: 'nathan', itemType: 'tool' });
    const open = after.crafting!;
    expect(open.flips).toBe(
      craftSetup(trailGame(['gdog']), hiker(trailGame(['gdog']), 'gdog'), 'tool').flips +
        N.softwareEngineer.flips,
    );
    const flip = open.swapUp!.flip;
    for (let k = 0; k <= flip; k++) after = run(after, { type: 'craftFlip', index: k });
    expect(ITEMS[after.crafting!.options[flip]!.itemId]).toMatchObject({ type: 'tool', tier: 2 });
  });
});

describe('Mitchell', () => {
  it('Wine Tasting: he knows Wine; at level 4 with 8 Morale it’s Quality 5, and remembers him', () => {
    const s = trailGame([['mitchell', 'mitchell-chef'], 'gdog']);
    expect(hiker(s, 'mitchell').blueprints).toContain('wine');
    toLevel(s, 'mitchell', DEC9.wineTasting, 4);
    expect(MI.wineTasting.fiveAtMorale[3]).toBe(8);
    const wineQuality = (morale: number) => {
      place(s, 'mitchell', 'T', { morale });
      return craftSetup(s, hiker(s, 'mitchell'), 'food').itemQuality?.wine;
    };
    expect(wineQuality(7)).toBe(MI.wineTasting.quality[3]);
    expect(wineQuality(8)).toBe(5);
    place(s, 'mitchell', 'T', { morale: 8, energy: 9 });
    stock(s, 'mitchell', craftRecipe(s, hiker(s, 'mitchell'), 'food', 'wine')!);
    const after = run(s, {
      type: 'craft',
      hikerId: 'mitchell',
      itemType: 'food',
      blueprint: 'wine',
    });
    const wine = hiker(after, 'mitchell').inventory.bag.find((i) => i.itemId === 'wine');
    expect(wine).toMatchObject({ quality: 5, madeBy: 'mitchell' });
    // Gdog's food crafts don't change.
    expect(craftSetup(after, hiker(after, 'gdog'), 'food').itemQuality?.wine).toBeUndefined();
  });

  it('Customer Service Voice never makes a price 0', () => {
    const s = trailGame([['mitchell', 'mitchell-moneymaker'], 'gdog']);
    toLevel(s, 'mitchell', DEC9.customerService, 4);
    const m = hiker(s, 'mitchell');
    const less = MI.customerService.less[3]!;
    for (const price of [1, 2, 3, 5, 6, 10]) {
      expect(buyPrice(s, m, price, 'resource'), `${price}`).toBe(Math.max(1, price - less));
    }
    // Items and blueprints from II; nobody else's prices.
    expect(buyPrice(s, m, 6, 'item')).toBe(6);
    learn(s, 'mitchell', DEC9.customerServiceII);
    expect([buyPrice(s, m, 6, 'item'), buyPrice(s, m, 6, 'blueprint')]).toEqual([1, 6]);
    toLevel(s, 'mitchell', DEC9.customerServiceII, 2);
    expect([buyPrice(s, m, 1, 'item'), buyPrice(s, m, 6, 'blueprint')]).toEqual([1, 1]);
    expect(buyPrice(s, hiker(s, 'gdog'), 6, 'resource')).toBe(6);
  });
});

describe('Leah', () => {
  /** Leah (with Tiny) and Gdog: a challenge placed on L, the Woods Monster met already. */
  function tinyGame(seed = 1): GameState {
    const s = learn(
      trailGame([['leah', 'leah-follower'], 'gdog'], { seed, challenges: true }),
      'leah',
      DEC9.tiny,
    );
    s.section.monsterMet = true;
    return s;
  }
  const placeCard = (s: GameState) => {
    delete s.challenge;
    s.section.tiles.L!.revealedCard = { cardId: BACK.id, tier: 1, scale: 1 };
  };

  it('Tiny sits her out about 15% of the time over 1000 seeded landings', () => {
    expect(L.tiny.chance[0]).toBe(0.15);
    const s = tinyGame();
    for (const id of ['leah', 'gdog']) place(s, id, 'L');
    let out = 0;
    for (let i = 0; i < 1000; i++) {
      placeCard(s);
      revealTile(s, 'L', ['leah', 'gdog']);
      const open = s.challenge!;
      expect(open.cardId).toBe(BACK.id);
      if (open.sitOut?.some((t) => t.hikerId === 'leah')) {
        expect(open.hikerIds).toEqual(['gdog']);
        out++;
      }
    }
    expect(out).toBeGreaterThan(110);
    expect(out).toBeLessThan(190);
  });

  it('Tiny: alone, the challenge doesn’t trigger; it waits for the next hiker; off, she faces it', () => {
    withNumbers(L.tiny.chance, [1, 1, 1, 1], () => {
      const s = tinyGame();
      place(s, 'leah', 'L');
      place(s, 'gdog', 'T', { energy: 9, appetite: 9 });
      placeCard(s);
      revealTile(s, 'L', ['leah']);
      expect(s.challenge).toBeUndefined();
      const tile = s.section.tiles.L!;
      expect(tile.revealedCard).toMatchObject({ cardId: BACK.id, waits: true });
      tile.visited = true;
      expect(opensOnArrival(tile)).toBe(true);
      const after = run(s, { type: 'move', hikerId: 'gdog', toTileId: 'L' });
      expect(after.challenge).toMatchObject({ cardId: BACK.id, tileId: 'L' });
      expect(after.challenge!.hikerIds).toEqual(['gdog']);

      const off = tinyGame();
      switchToggle(off, hiker(off, 'leah'), DEC9.tiny);
      place(off, 'leah', 'L');
      placeCard(off);
      revealTile(off, 'L', ['leah']);
      expect(off.challenge?.hikerIds).toEqual(['leah']);
    });
  });
});

describe('Prepared Wink', () => {
  it('Follows the Instructions repeats until he knows every Tier I blueprint (ALL KNOWN)', () => {
    const s = givePoints(trailGame([['preparedWink', 'preparedWink-crafter'], 'gdog']), 5, 99);
    const w = hiker(s, 'preparedWink');
    const step = STEPS.get(DEC9.followsInstructions)!.step;
    expect(levelCount(step)).toBe(1 + PW.followsInstructions.repeats);
    const tierOne = Object.values(ITEMS)
      .filter((d) => d.tier === 1 && !!d.recipe && isOfferedOn(s, d))
      .map((d) => d.id);
    const last = tierOne.slice(-2);
    w.blueprints = tierOne.filter((id) => !last.includes(id));
    expect(learnReason(s, w, DEC9.followsInstructions, { anyTime: true })).toBeUndefined();
    learnStep(s, w, DEC9.followsInstructions);
    expect(w.blueprints).toHaveLength(tierOne.length - 1);
    learnStep(s, w, DEC9.followsInstructions);
    expect([...w.blueprints].sort()).toEqual([...tierOne].sort());
    expect(stepLevelOf(w, DEC9.followsInstructions)).toBe(3);
    expect(learnReason(s, w, DEC9.followsInstructions, { anyTime: true })).toBe(ALL_KNOWN);
  });

  /** Wink leads a Move All with Gdog from T onto L, where Stay on the Trail waits. */
  function led(steps: string[] = []): GameState {
    const s = learn(
      trailGame([['preparedWink', 'preparedWink-leader'], 'gdog'], { challenges: true }),
      'preparedWink',
      ...steps,
    );
    s.section.monsterMet = true;
    for (const id of ['preparedWink', 'gdog']) place(s, id, 'T', { energy: 9, appetite: 9 });
    s.section.tiles.L!.revealedCard = { cardId: BACK.id, tier: 1, scale: 1 };
    const after = run(s, {
      type: 'moveAll',
      hikerId: 'preparedWink',
      toTileId: 'L',
      bring: ['gdog'],
    });
    expect(after.challenge).toMatchObject({ cardId: BACK.id, leaderId: 'preparedWink' });
    return after;
  }
  const fail: Action = {
    type: 'resolveMinigameChallenge',
    outcome: { passed: [], order: ['preparedWink', 'gdog'] },
    spent: [],
  };
  const NOLB = [DEC9.comingPreparedII, DEC9.noOneLeftBehind];

  it('No One Left Behind keeps a failing brought hiker on the tile; level 2, 1 less Energy', () => {
    const plain = run(led(), fail);
    expect(hiker(plain, 'gdog').tileId).toBe('T');
    const kept = run(led(NOLB), fail);
    expect(['preparedWink', 'gdog'].map((id) => hiker(kept, id).tileId)).toEqual(['L', 'L']);
    // The same roll for both: level 2 loses one less.
    const lost = hiker(kept, 'gdog').stats.energy;
    const s = led(NOLB);
    toLevel(s, 'preparedWink', DEC9.noOneLeftBehind, 2);
    expect(PW.noOneLeftBehind.energy[1]).toBe(1);
    expect(hiker(run(s, fail), 'gdog').stats.energy).toBe(Math.min(9, lost + 1));
  });
});

describe('every craft remembers its maker (58, section 2); Nugget Puker keys off the kind', () => {
  /** Catie (Nugget Puker III at level 1) and Gdog on L; her last bite left Puked Nuggets. */
  function catie(): GameState {
    const s = learn(
      trailGame([['catie', 'catie-hardy'], 'gdog']),
      'catie',
      'catie-hardy-t2',
      'catie-hardy-t3',
    );
    place(s, 'catie', 'L', { energy: 5, appetite: 5, morale: 5 });
    place(s, 'gdog', 'L', { appetite: 5 });
    const food = makeItem(s, 'pelmeni', { quality: 3 });
    food.bitesLeft = 1;
    hiker(s, 'catie').inventory.bag.push(food);
    return run(s, { type: 'eat', hikerId: 'catie', itemUid: food.uid });
  }
  const poisoned = (s: GameState) =>
    hiker(s, 'gdog').conditions.some((c) => c.id === 'foodPoisoning');

  it('her Puked Nuggets still poison; something else she made doesn’t, and can be given', () => {
    const s = catie();
    const nuggets = hiker(s, 'catie').inventory.bag.find((i) => i.itemId === 'pukedNuggets')!;
    expect(nuggets.madeBy).toBe('catie');
    let a = run(s, { type: 'give', fromId: 'catie', toId: 'gdog', itemUid: nuggets.uid });
    a = run(a, { type: 'eat', hikerId: 'gdog', itemUid: nuggets.uid });
    expect(poisoned(a)).toBe(true);

    const b = catie();
    const made = makeItem(b, 'pelmeni', { quality: 3 });
    made.madeBy = 'catie';
    hiker(b, 'catie').inventory.bag.push(made);
    const give: Action = { type: 'give', fromId: 'catie', toId: 'gdog', itemUid: made.uid };
    expect(validateAction(b, give)).toBeNull();
    const ate = run(b, give, { type: 'eat', hikerId: 'gdog', itemUid: made.uid });
    expect(poisoned(ate)).toBe(false);
  });

  it('before Nugget Puker III, only Puked Nuggets stay in her bag', () => {
    const s = learn(trailGame([['catie', 'catie-hardy'], 'gdog']), 'catie');
    place(s, 'gdog', hiker(s, 'catie').tileId);
    const nuggets = makeItem(s, 'pukedNuggets', { quality: 1 });
    nuggets.madeBy = 'catie';
    const made = makeItem(s, 'pelmeni', { quality: 3 });
    made.madeBy = 'catie';
    hiker(s, 'catie').inventory.bag.push(nuggets, made);
    const give = (uid: string): Action => ({
      type: 'give',
      fromId: 'catie',
      toId: 'gdog',
      itemUid: uid,
    });
    expect(validateAction(s, give(nuggets.uid))).not.toBeNull();
    expect(validateAction(s, give(made.uid))).toBeNull();
  });
});

describe('saves', () => {
  it('version 62: what the steps keep survives a save and reload; a version 61 save loads', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(62);
    const s = trailGame([['mitchell', 'mitchell-chef'], 'gdog']);
    const tile = s.section.tiles.L!;
    tile.revealedCard = { cardId: BACK.id, tier: 2, scale: 1, waits: true, tierHidden: true };
    tile.lowered = 1;
    hiker(s, 'gdog').luckBonus = { amount: 1, until: 3, cause: 'Singer III' };
    const wine = makeItem(s, 'wine', { quality: 3 });
    wine.madeBy = 'mitchell';
    hiker(s, 'gdog').inventory.bag.push(wine);
    expect(deserialize(serialize(s))).toEqual({ ok: true, state: s });

    const old = JSON.parse(serialize(s)) as GameState;
    old.saveVersion = 61;
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.state.saveVersion).toBe(SAVE_VERSION);
      expect(loaded.state.section.tiles.L!.lowered).toBe(1);
    }
  });
});
