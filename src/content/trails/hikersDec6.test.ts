/**
 * Dec 6 (52-gallery-dodge-biome-games-and-muffin.md, sections 8, 9 and 12):
 * Muffin's Scavenger and Hardy paths, every step at every level, and Nose
 * for Trouble's words on Nosework Ellie.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { addCondition, removeCondition } from '../../engine/conditions';
import { firePhaseStart, guardNight } from '../../engine/effects';
import { craftSetup } from '../../engine/items/craft';
import { makeItem } from '../../engine/items/make';
import { runNightEvent } from '../../engine/night/nightEvents';
import { scavengeSetup } from '../../engine/scavenge/setup';
import { changeStat } from '../../engine/stats';
import { END, hiker, place, run, toNight, trailGame } from '../../engine/test/fixtures';
import { learnStep, toggleOn } from '../../engine/trails';
import type { GameState } from '../../engine/types';
import TEXT from '../../../docs/design/52-game-text.md?raw';
import { ROSTER_BY_ID } from '../roster';
import {
  atLevel,
  HIKER_TREES,
  LEVEL_ONE,
  levelCount,
  stepFor,
  stepLevelOf,
  STEPS,
  type LevelOf,
} from './trees';

const MU = BALANCE.trails.muffin;
const SCAVENGER = ['muffin-scavenger-t1', 'muffin-scavenger-t2', 'muffin-scavenger-t3'];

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

const stat = (s: GameState, id: string, k: 'energy' | 'appetite' | 'morale') =>
  hiker(s, id).stats[k];
/** Tends, with room for Abundance to rise (a full biome can't be tended). */
function tend(s: GameState, hikerId: string): GameState {
  s.abundance = 1;
  return run(s, { type: 'tend', hikerId });
}

const trees = () => HIKER_TREES.find((h) => h.hikerId === 'muffin')!;

/** Every step learned at its last level: an upgrade reads the steps below at their top. */
const TOP: LevelOf = (id) => levelCount(STEPS.get(id)!.step);

/** Every step's words at every level, read with these learned levels: "Restless 2: …". */
const wordsAt = (lvOf: LevelOf) =>
  trees().trees.flatMap((t) =>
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

describe('Muffin, playable', () => {
  it('two paths, Scavenger and Hardy; no slots, no kit, Energetic, difficulty 3', () => {
    const r = ROSTER_BY_ID.get('muffin')!;
    expect(r.wip).toBeFalsy();
    expect(r.slots).toEqual([]);
    expect(r.startingBag).toEqual({});
    expect(r.classes).toEqual(['scavenger', 'hardy']);
    expect(r.classes).not.toContain('crafter');
    expect(r.difficulty).toBe(MU.difficulty);
    expect(MU.difficulty).toBe(3);
    expect(trees().moraleType).toBe('energetic');
    expect(trees().trees.map((t) => t.cls)).toEqual(['scavenger', 'hardy']);
    expect(trees().trees.map((t) => t.steps.length)).toEqual([4, 4]);
  });

  it('the steps, their tiers and kinds, and the Game Text doc’s names', () => {
    const steps = trees().trees.flatMap((t) => t.steps);
    expect(steps.map((s) => [s.id, s.name, s.step, s.kind, s.upgrades])).toEqual([
      ['muffin-scavenger-t1', 'Early Cat Gets the Bird', 'new', 'passive', undefined],
      [
        'muffin-scavenger-t2',
        'Early Cat Gets the Bird II',
        'upgrade',
        'passive',
        'muffin-scavenger-t1',
      ],
      [
        'muffin-scavenger-t3',
        'Early Cat Gets the Bird III',
        'upgrade',
        'passive',
        'muffin-scavenger-t2',
      ],
      [
        'muffin-scavenger-t4',
        'Early Cat Gets the Bird IV',
        'upgrade',
        'passive',
        'muffin-scavenger-t3',
      ],
      ['muffin-hardy-t1', 'Food Finished', 'new', 'passive', undefined],
      ['muffin-hardy-t2', 'Catsumer', 'new', 'toggle', undefined],
      ['muffin-hardy-t3', 'Restless', 'new', 'passive', undefined],
      ['muffin-hardy-t4', 'Restless II', 'upgrade', 'passive', 'muffin-hardy-t3'],
    ]);
    // "Early Cat Gets the Bird (Tier 1)" … "Restless II (Tier 4)", in the doc's order.
    const rows = TEXT.split('## Muffin')[1]!
      .split('\n')
      .filter((l) => l.includes('`step:muffin-'))
      .map((l) => /^\| (.+?) \((Tier \d)/.exec(l)!.slice(1, 3));
    expect(rows).toEqual(steps.map((s) => [s.name, `Tier ${s.tier}`]));
    for (const s of steps) expect(STEPS.get(s.id)?.owners).toEqual(['muffin']);
  });

  it('every step’s words at every level, written out (the steps below at their top)', () => {
    const words = wordsAt(TOP);
    const IV = 'Early Cat Gets the Bird';
    const ALL_CARDS =
      'Scavenging in the Morning shows 2 more cards, and keep 1 more. Items are likelier when Muffin scavenges in the Morning.';
    const FED =
      'When a hiker on Muffin’s tile eats the last bite of a food, Muffin gains its Appetite too.';
    expect(words).toEqual([
      `${IV} 1: +1 Luck in the Morning.`,
      `${IV} 2: +1 Luck in the Morning, and +1 Morale at the start of each Morning.`,
      `${IV} 3: +1 Luck in the Morning, and +2 Morale at the start of each Morning.`,
      `${IV} II 1: +1 Luck in the Morning, and +2 Morale at the start of each Morning. Scavenging in the Morning shows 1 more card.`,
      `${IV} II 2: +1 Luck in the Morning, and +2 Morale at the start of each Morning. Scavenging in the Morning shows 2 more cards.`,
      `${IV} II 3: +1 Luck in the Morning, and +2 Morale at the start of each Morning. Scavenging in the Morning shows 2 more cards, and keep 1 more.`,
      `${IV} III 1: +1 Luck in the Morning, and +2 Morale at the start of each Morning. ${ALL_CARDS}`,
      `${IV} III 2: +2 Luck in the Morning, and +2 Morale at the start of each Morning. ${ALL_CARDS}`,
      `${IV} IV 1: +2 Luck in the Morning, and +2 Morale at the start of each Morning. ${ALL_CARDS} Muffin gets another turn in the Morning.`,
      `Food Finished 1: ${FED}`,
      `Food Finished 2: ${FED} Their first bite gives Muffin 1 Appetite.`,
      `Food Finished 3: ${FED} Every bite but the last gives Muffin 1 Appetite.`,
      'Catsumer 1: Appetite Muffin would gain is Energy instead. / Muffin gains Appetite as usual.',
      'Restless 1: Night events can’t happen to Muffin while his Energy is full.',
      'Restless 2: Night events can’t happen to Muffin while his Energy is at 9 or more.',
      'Restless 3: Night events can’t happen to Muffin while his Energy is at 8 or more.',
      'Restless 4: Night events can’t happen to Muffin while his Energy is at 7 or more.',
      'Restless II 1: Night events can’t happen to Muffin while his Energy is at 7 or more. When a phase starts with Muffin’s Energy full, he gets another turn that phase.',
    ]);
  });

  it('an upgrade’s words read the steps below at the hiker’s learned level (58, section 11)', () => {
    const IV = 'Early Cat Gets the Bird';
    const upgrades = wordsAt(LEVEL_ONE).filter((w) => / II+V? \d|IV \d/.test(w));
    expect(upgrades).toEqual([
      `${IV} II 1: +1 Luck in the Morning. Scavenging in the Morning shows 1 more card.`,
      `${IV} II 2: +1 Luck in the Morning. Scavenging in the Morning shows 2 more cards.`,
      `${IV} II 3: +1 Luck in the Morning. Scavenging in the Morning shows 2 more cards, and keep 1 more.`,
      `${IV} III 1: +1 Luck in the Morning. Scavenging in the Morning shows 1 more card. Items are likelier when Muffin scavenges in the Morning.`,
      `${IV} III 2: +2 Luck in the Morning. Scavenging in the Morning shows 1 more card. Items are likelier when Muffin scavenges in the Morning.`,
      `${IV} IV 1: +1 Luck in the Morning. Scavenging in the Morning shows 1 more card. Items are likelier when Muffin scavenges in the Morning. Muffin gets another turn in the Morning.`,
      'Restless II 1: Night events can’t happen to Muffin while his Energy is full. When a phase starts with Muffin’s Energy full, he gets another turn that phase.',
    ]);
    // A hiker's own levels: Early Cat at Level 2, II at Level 1.
    const step = STEPS.get('muffin-scavenger-t3')!.step;
    const lvOf: LevelOf = (id) => ({ 'muffin-scavenger-t1': 2 })[id] ?? 1;
    expect(atLevel(step, 1, lvOf).text).toBe(
      '+1 Luck in the Morning, and +1 Morale at the start of each Morning. Scavenging in the Morning shows 1 more card. Items are likelier when Muffin scavenges in the Morning.',
    );
  });
});

describe('Muffin’s Scavenger path: Early Cat Gets the Bird', () => {
  /** Muffin on L, on a path, with these steps. */
  function cat(start: string, steps: string[] = []): GameState {
    const s = learn(trailGame([['muffin', start], 'gdog']), 'muffin', ...steps);
    for (const id of ['muffin', 'gdog']) place(s, id, 'L', { energy: 6, appetite: 6, morale: 5 });
    return s;
  }
  const setup = (s: GameState) => scavengeSetup(s, hiker(s, 'muffin'));
  const afternoon = (s: GameState) => {
    s.phase = 'afternoon';
    return s;
  };
  const plain = cat('muffin-hardy');

  it('I: +1 Luck in the Morning, scavenging and crafting; not after', () => {
    const s = cat('muffin-scavenger');
    expect(setup(s).luck - setup(plain).luck).toBe(MU.earlyCat.luck);
    expect(setup(s).bonuses.map((b) => b.label)).toContain(
      'Early Cat Gets the Bird: +1 Luck in the Morning',
    );
    const craft = (st: GameState) => craftSetup(st, hiker(st, 'muffin'), 'tool').luck;
    expect(craft(s) - craft(plain)).toBe(MU.earlyCat.luck);
    afternoon(s);
    const later = afternoon(cat('muffin-hardy'));
    expect(setup(s).luck).toBe(setup(later).luck);
    expect(craft(s)).toBe(craft(later));
  });

  it('I, levels 2 and 3: +1, then +2 Morale at the start of each Morning, never another phase', () => {
    for (const [level, gain] of [
      [1, 0],
      [2, 1],
      [3, 2],
    ] as const) {
      const s = toLevel(cat('muffin-scavenger'), 'muffin', 'muffin-scavenger-t1', level);
      firePhaseStart(s);
      expect(stat(s, 'muffin', 'morale'), `level ${level}`).toBe(5 + gain);
      expect(stat(s, 'gdog', 'morale')).toBe(5);
      afternoon(s);
      firePhaseStart(s);
      s.phase = 'night';
      firePhaseStart(s);
      expect(stat(s, 'muffin', 'morale'), `level ${level}`).toBe(5 + gain);
    }
    // A new day's Morning gives it, from the day loop.
    const s = toLevel(cat('muffin-scavenger'), 'muffin', 'muffin-scavenger-t1', 3);
    const night = toNight(s);
    place(night, 'muffin', 'L', { morale: 5 });
    const morning = run(night, END);
    expect(morning.phase).toBe('morning');
    expect(
      morning.log.some(
        (e) =>
          e.kind === 'stat' &&
          e.hikerId === 'muffin' &&
          e.cause === 'Early Cat Gets the Bird' &&
          e.to - e.from === 2,
      ),
    ).toBe(true);
  });

  it('II: 1, then 2 more cards in the Morning; level 3 keeps 1 more; the Morning’s Luck stays', () => {
    const base = setup(plain);
    for (const [level, cards, keep] of [
      [1, 1, 0],
      [2, 2, 0],
      [3, 2, 1],
    ] as const) {
      const s = cat('muffin-scavenger', ['muffin-scavenger-t2']);
      toLevel(s, 'muffin', 'muffin-scavenger-t2', level);
      expect(setup(s).count - base.count, `level ${level}`).toBe(cards);
      expect(setup(s).keeps - base.keeps, `level ${level}`).toBe(keep);
      expect(setup(s).luck - base.luck).toBe(MU.earlyCat.luck);
      afternoon(s);
      expect(setup(s).count).toBe(setup(afternoon(cat('muffin-hardy'))).count);
      expect(setup(s).keeps).toBe(base.keeps);
    }
    // The Morale from Early Cat Gets the Bird's level still comes.
    const s = toLevel(cat('muffin-scavenger'), 'muffin', 'muffin-scavenger-t1', 2);
    learn(s, 'muffin', 'muffin-scavenger-t2');
    firePhaseStart(s);
    expect(stat(s, 'muffin', 'morale')).toBe(6);
  });

  it('III: item finds +5 points in the Morning, like Pirate; level 2 makes the Luck +2', () => {
    expect(MU.earlyCatIII.itemPoints).toBe(5);
    const s = cat('muffin-scavenger', SCAVENGER.slice(1));
    expect(setup(s).itemPoints ?? 0).toBe(MU.earlyCatIII.itemPoints);
    expect(setup(s).luck - setup(plain).luck).toBe(MU.earlyCat.luck);
    expect(setup(s).count - setup(plain).count).toBe(MU.earlyCatII.cards[0]);
    toLevel(s, 'muffin', 'muffin-scavenger-t3', 2);
    expect(setup(s).luck - setup(plain).luck).toBe(MU.earlyCatIII.luck);
    afternoon(s);
    expect(setup(s).itemPoints ?? 0).toBe(0);
  });

  it('IV: another turn in the Morning, once a day; not in the Afternoon', () => {
    const s = cat('muffin-scavenger', [...SCAVENGER.slice(1), 'muffin-scavenger-t4']);
    place(s, 'muffin', 'L', { energy: 9 });
    let after = tend(s, 'muffin');
    expect(hiker(after, 'muffin').acted).toBe(false);
    expect(after.log.some((e) => e.kind === 'freeAction' && e.hikerId === 'muffin')).toBe(true);
    after = tend(after, 'muffin');
    expect(hiker(after, 'muffin').acted).toBe(true);
    // The Afternoon: no extra turn.
    after = run(after, END);
    expect(after.phase).toBe('afternoon');
    after = tend(after, 'muffin');
    expect(hiker(after, 'muffin').acted).toBe(true);
    // The next Morning: again, once.
    after = run(toNight(after), END);
    expect(after.phase).toBe('morning');
    place(after, 'muffin', 'L', { energy: 9 });
    after = tend(after, 'muffin');
    expect(hiker(after, 'muffin').acted).toBe(false);
    after = tend(after, 'muffin');
    expect(hiker(after, 'muffin').acted).toBe(true);
    // Not before Tier IV.
    const three = cat('muffin-scavenger', SCAVENGER.slice(1));
    expect(hiker(tend(three, 'muffin'), 'muffin').acted).toBe(true);
  });

  it('IV with Restless II: a Morning that starts with his Energy full gives him three turns', () => {
    const s = cat('muffin-scavenger', [
      ...SCAVENGER.slice(1),
      'muffin-scavenger-t4',
      'muffin-hardy-t1',
      'muffin-hardy-t2',
      'muffin-hardy-t3',
      'muffin-hardy-t4',
    ]);
    place(s, 'muffin', 'L', { energy: 10 });
    firePhaseStart(s);
    let after = tend(s, 'muffin');
    expect(hiker(after, 'muffin').acted).toBe(false);
    after = tend(after, 'muffin');
    expect(hiker(after, 'muffin').acted).toBe(false);
    after = tend(after, 'muffin');
    expect(hiker(after, 'muffin').acted).toBe(true);
  });
});

describe('Muffin’s Hardy path', () => {
  /** Muffin and Gdog on L, Muffin on the Hardy path with these steps. */
  function hardy(steps: string[] = []): GameState {
    const s = learn(trailGame([['muffin', 'muffin-hardy'], 'gdog']), 'muffin', ...steps);
    for (const id of ['muffin', 'gdog']) place(s, id, 'L', { energy: 5, appetite: 5, morale: 5 });
    return s;
  }
  /** A fresh Pelmeni (1 Appetite a bite) in a hiker's bag. */
  function pelmeni(s: GameState, id: string) {
    const food = makeItem(s, 'pelmeni', { quality: 3 });
    hiker(s, id).inventory.bag.push(food);
    return food;
  }
  const eat = (s: GameState, id: string, itemUid: string): GameState =>
    run(s, { type: 'eat', hikerId: id, itemUid });

  /** What Muffin gains from each of Gdog's bites, the first to the last, at a Food Finished level. */
  function gains(level: number, appetiteMod = 0): number[] {
    let s = toLevel(hardy(), 'muffin', 'muffin-hardy-t1', level);
    const food = pelmeni(s, 'gdog');
    if (appetiteMod) food.appetiteMod = appetiteMod;
    const out: number[] = [];
    for (let i = 0; i < 10 && hiker(s, 'gdog').inventory.bag.length; i++) {
      place(s, 'muffin', 'L', { appetite: 2 });
      place(s, 'gdog', 'L', { appetite: 2 });
      s = eat(s, 'gdog', food.uid);
      out.push(stat(s, 'muffin', 'appetite') - 2);
    }
    return out;
  }

  it('Food Finished: another hiker’s last bite gives Muffin its Appetite', () => {
    const one = gains(1);
    expect(one.length).toBeGreaterThanOrEqual(3);
    expect(one).toEqual([...one.slice(0, -1).map(() => 0), 1]);
    // The bite's Appetite, with what's on the card (a +2 makes it 3).
    expect(gains(1, 2).at(-1)).toBe(3);
  });

  it('Food Finished, level 2: their first bite gives him 1 too; level 3: every bite but the last', () => {
    const two = gains(2);
    expect(two).toEqual([MU.foodFinished.bite, ...two.slice(1, -1).map(() => 0), 1]);
    const three = gains(3);
    expect(three).toEqual([...three.slice(0, -1).map(() => MU.foodFinished.bite), 1]);
    // A one-bite food: its only bite is its last (Khachapuri has 1 bite at Quality 1 since the food audit).
    for (const level of [1, 2, 3]) {
      const s = toLevel(hardy(), 'muffin', 'muffin-hardy-t1', level);
      const food = makeItem(s, 'khachapuri', { quality: 1 });
      hiker(s, 'gdog').inventory.bag.push(food);
      const after = eat(s, 'gdog', food.uid);
      expect(stat(after, 'muffin', 'appetite') - 5, `level ${level}`).toBe(
        BALANCE.itemNumbers.khachapuri?.appetite,
      );
    }
  });

  it('Food Finished: not his own bites, and not from another tile', () => {
    const s = toLevel(hardy(), 'muffin', 'muffin-hardy-t1', 3);
    const mine = pelmeni(s, 'muffin');
    mine.bitesLeft = 1;
    const after = eat(s, 'muffin', mine.uid);
    // His own last bite gives him its 1 Appetite, once.
    expect(stat(after, 'muffin', 'appetite')).toBe(6);
    const far = toLevel(hardy(), 'muffin', 'muffin-hardy-t1', 3);
    place(far, 'gdog', 'M');
    const theirs = pelmeni(far, 'gdog');
    theirs.bitesLeft = 1;
    expect(stat(eat(far, 'gdog', theirs.uid), 'muffin', 'appetite')).toBe(5);
  });

  it('Catsumer starts on: Appetite he’d gain is Energy instead, 1 for 1, up to his maximum', () => {
    const s = hardy(['muffin-hardy-t2']);
    expect(toggleOn(hiker(s, 'muffin'), 'muffin-hardy-t2')).toBe(true);
    // Anything: a plain gain.
    changeStat(s, hiker(s, 'muffin'), 'appetite', 2, 'test');
    expect([stat(s, 'muffin', 'appetite'), stat(s, 'muffin', 'energy')]).toEqual([5, 7]);
    // Eating.
    const own = pelmeni(s, 'muffin');
    let after = eat(s, 'muffin', own.uid);
    expect([stat(after, 'muffin', 'appetite'), stat(after, 'muffin', 'energy')]).toEqual([5, 8]);
    // Up to his maximum.
    place(after, 'muffin', 'L', { energy: 9 });
    changeStat(after, hiker(after, 'muffin'), 'appetite', 3, 'test');
    expect([stat(after, 'muffin', 'appetite'), stat(after, 'muffin', 'energy')]).toEqual([5, 10]);
    // Losses are as usual; nobody else changes.
    changeStat(after, hiker(after, 'muffin'), 'appetite', -1, 'test');
    expect(stat(after, 'muffin', 'appetite')).toBe(4);
    changeStat(after, hiker(after, 'gdog'), 'appetite', 1, 'test');
    expect(stat(after, 'gdog', 'appetite')).toBe(6);
    // Off: Appetite as usual.
    after = run(after, { type: 'toggleTrait', hikerId: 'muffin', traitId: 'muffin-hardy-t2' });
    expect(toggleOn(hiker(after, 'muffin'), 'muffin-hardy-t2')).toBe(false);
    place(after, 'muffin', 'L', { energy: 5, appetite: 5 });
    changeStat(after, hiker(after, 'muffin'), 'appetite', 2, 'test');
    expect([stat(after, 'muffin', 'appetite'), stat(after, 'muffin', 'energy')]).toEqual([7, 5]);
  });

  it('Catsumer with Food Finished: the bite Muffin gains is Energy', () => {
    const s = hardy(['muffin-hardy-t2']);
    const food = pelmeni(s, 'gdog');
    food.bitesLeft = 1;
    const after = eat(s, 'gdog', food.uid);
    expect([stat(after, 'muffin', 'appetite'), stat(after, 'muffin', 'energy')]).toEqual([5, 6]);
    expect(
      after.log.some(
        (e) =>
          e.kind === 'stat' &&
          e.hikerId === 'muffin' &&
          e.stat === 'energy' &&
          e.why === 'Catsumer',
      ),
    ).toBe(true);
  });

  it('Catsumer with Sated: its Appetite is Energy up to his maximum, taken back from Energy when it ends', () => {
    const s = hardy(['muffin-hardy-t2']);
    place(s, 'muffin', 'L', { energy: 8 });
    addCondition(s, hiker(s, 'muffin'), 'sated', 1, 'phases', 'test');
    expect([stat(s, 'muffin', 'appetite'), stat(s, 'muffin', 'energy')]).toEqual([5, 9]);
    removeCondition(s, hiker(s, 'muffin'), 'sated');
    expect([stat(s, 'muffin', 'appetite'), stat(s, 'muffin', 'energy')]).toEqual([5, 8]);
    // At his maximum: nothing more, and nothing taken back.
    place(s, 'muffin', 'L', { energy: 10 });
    addCondition(s, hiker(s, 'muffin'), 'sated', 1, 'phases', 'test');
    expect([stat(s, 'muffin', 'appetite'), stat(s, 'muffin', 'energy')]).toEqual([5, 10]);
    removeCondition(s, hiker(s, 'muffin'), 'sated');
    expect([stat(s, 'muffin', 'appetite'), stat(s, 'muffin', 'energy')]).toEqual([5, 10]);
    // Off: Sated is Appetite past the maximum, as usual, and taken back.
    const off = run(s, { type: 'toggleTrait', hikerId: 'muffin', traitId: 'muffin-hardy-t2' });
    place(off, 'muffin', 'L', { energy: 5, appetite: 10 });
    addCondition(off, hiker(off, 'muffin'), 'sated', 1, 'phases', 'test');
    expect([stat(off, 'muffin', 'appetite'), stat(off, 'muffin', 'energy')]).toEqual([11, 5]);
    removeCondition(off, hiker(off, 'muffin'), 'sated');
    expect([stat(off, 'muffin', 'appetite'), stat(off, 'muffin', 'energy')]).toEqual([10, 5]);
  });

  it('Food Finished: a drink’s sips aren’t a food’s bites', () => {
    let s = toLevel(hardy(), 'muffin', 'muffin-hardy-t1', 3);
    const cocoa = makeItem(s, 'hotCocoa', { quality: 5 });
    expect(cocoa.bitesLeft).toBeGreaterThanOrEqual(3);
    hiker(s, 'gdog').inventory.bag.push(cocoa);
    for (let i = 0; i < 10 && hiker(s, 'gdog').inventory.bag.length; i++) {
      s = run(s, { type: 'eat', hikerId: 'gdog', itemUid: cocoa.uid });
    }
    expect(hiker(s, 'gdog').inventory.bag).toHaveLength(0);
    expect(stat(s, 'muffin', 'appetite')).toBe(5);
  });

  /** Is Muffin kept from tonight's night events at this Energy? */
  const kept = (s: GameState, energy: number) => {
    place(s, 'muffin', 'L', { energy });
    return !!guardNight(s, hiker(s, 'muffin'), ['resources']);
  };

  it('Restless: night events can’t happen to him at full Energy, then 9, 8 and 7 or more', () => {
    const want: Record<number, number> = { 1: 10, 2: 9, 3: 8, 4: 7 };
    for (const level of [1, 2, 3, 4]) {
      const s = toLevel(
        hardy(['muffin-hardy-t2', 'muffin-hardy-t3']),
        'muffin',
        'muffin-hardy-t3',
        level,
      );
      for (let energy = 5; energy <= 10; energy++) {
        expect(kept(s, energy), `level ${level}, Energy ${energy}`).toBe(energy >= want[level]!);
      }
      // Only Muffin: Gdog beside him is hit as usual.
      place(s, 'muffin', 'L', { energy: 10 });
      expect(guardNight(s, hiker(s, 'gdog'), ['resources'])).toBeUndefined();
    }
    // Every night event, even one no other guard stops (taking caps, wearing a thing out).
    const s = hardy(['muffin-hardy-t2', 'muffin-hardy-t3']);
    place(s, 'muffin', 'L', { energy: 10 });
    expect(guardNight(s, hiker(s, 'muffin'), [])).toMatchObject({ trait: 'Restless' });
  });

  it('Restless in a night: Muffin isn’t hit, and the Trail Log says Restless kept it away', () => {
    let stopped = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = trailGame([['muffin', 'muffin-hardy'], 'gdog'], { seed, nightEvents: true });
      learn(s, 'muffin', 'muffin-hardy-t2', 'muffin-hardy-t3');
      for (const id of ['muffin', 'gdog']) place(s, id, 'L', { energy: 10 });
      hiker(s, 'muffin').inventory.resources = { wood: 3 };
      s.debugNight = { tier: 1, hit: 'muffin' };
      runNightEvent(s);
      const night = s.log.findLast((e) => e.kind === 'nightEvent');
      expect(night?.kind === 'nightEvent' && night.hits.some((h) => h.hikerId === 'muffin')).toBe(
        false,
      );
      expect(hiker(s, 'muffin').inventory.resources.wood).toBe(3);
      if (s.log.some((e) => e.kind === 'trait' && e.trait === 'Restless')) stopped++;
    }
    expect(stopped).toBeGreaterThan(0);
  });

  it('Restless II: a phase that starts with his Energy full gives another turn, once', () => {
    const steps = ['muffin-hardy-t2', 'muffin-hardy-t3', 'muffin-hardy-t4'];
    // Full at the start of the Afternoon.
    let s = hardy(steps);
    place(s, 'muffin', 'L', { energy: 10 });
    s = run(s, END);
    expect(s.phase).toBe('afternoon');
    s = tend(s, 'muffin');
    expect(hiker(s, 'muffin').acted).toBe(false);
    s = tend(s, 'muffin');
    expect(hiker(s, 'muffin').acted).toBe(true);
    // Not full when the phase started: no extra turn, even full by the time he acts.
    let t = hardy(steps);
    place(t, 'muffin', 'L', { energy: 8 });
    t = run(t, END);
    place(t, 'muffin', 'L', { energy: 10 });
    t = tend(t, 'muffin');
    expect(hiker(t, 'muffin').acted).toBe(true);
    // Restless alone gives no turn.
    let u = hardy(steps.slice(0, 2));
    place(u, 'muffin', 'L', { energy: 10 });
    u = run(u, END);
    u = tend(u, 'muffin');
    expect(hiker(u, 'muffin').acted).toBe(true);
    // In the Morning and at Night too.
    const morning = hardy(steps);
    place(morning, 'muffin', 'L', { energy: 10 });
    firePhaseStart(morning);
    let m = tend(morning, 'muffin');
    expect(hiker(m, 'muffin').acted).toBe(false);
    m = tend(m, 'muffin');
    expect(hiker(m, 'muffin').acted).toBe(true);
    const night = hardy(steps);
    night.phase = 'night';
    place(night, 'muffin', 'L', { energy: 10 });
    firePhaseStart(night);
    const watched = run(night, { type: 'keepWatch', hikerId: 'muffin' });
    expect(hiker(watched, 'muffin').watching).toBe(true);
    expect(hiker(watched, 'muffin').acted).toBe(false);
    // Without Restless II, keeping watch is his turn.
    const plainNight = hardy(steps.slice(0, 2));
    plainNight.phase = 'night';
    place(plainNight, 'muffin', 'L', { energy: 10 });
    firePhaseStart(plainNight);
    expect(hiker(run(plainNight, { type: 'keepWatch', hikerId: 'muffin' }), 'muffin').acted).toBe(
      true,
    );
    // Restless II still guards at Restless's level.
    const g = hardy(steps);
    toLevel(g, 'muffin', 'muffin-hardy-t3', 4);
    expect(kept(g, 7)).toBe(true);
    expect(kept(g, 6)).toBe(false);
  });
});

describe('Nose for Trouble on Nosework Ellie (52, section 9)', () => {
  const words = (hikerId: string) =>
    ['duke-scout-t1', 'duke-scout-t2', 'duke-scout-t3'].flatMap((id) => {
      const step = stepFor(hikerId, id)!;
      return Array.from({ length: levelCount(step) }, (_, i) => atLevel(step, i + 1).text ?? '');
    });

  it('her words name her, Duke’s name him; the same steps and effects', () => {
    const ellie = words('noseworkEllie');
    const duke = words('duke');
    expect(ellie[0]).toContain('each tile next to Ellie with no challenge');
    expect(duke[0]).toContain('each tile next to Duke with no challenge');
    expect(ellie[4]).toContain('up to 2 tiles from Ellie');
    expect(ellie[6]).toContain('costs Ellie 1 less Appetite');
    // Tier III's level 2 stays as written until Wyatt says (TODO(wyatt)).
    expect(ellie[7]).toContain('costs Duke, Cody and Scarlet 1 less Appetite');
    // Otherwise only the name differs.
    expect(ellie).toEqual(duke.map((w) => w.replace(/Duke(?!, Cody)/g, 'Ellie')));
    expect(ellie.filter((w) => w.includes('Duke'))).toEqual([ellie[7]]);
    // One path, two owners, Duke's ids.
    expect(STEPS.get('duke-scout-t1')?.owners).toEqual(['duke', 'noseworkEllie']);
    // Anyone else reads Duke's.
    expect(stepFor(undefined, 'duke-scout-t1')?.text).toBe(duke[0]);
  });

  it('it works from her tile, not Duke’s', () => {
    const s = trailGame([['noseworkEllie', 'duke-scout'], 'duke']);
    place(s, 'noseworkEllie', 'L');
    place(s, 'duke', 'R');
    for (const id of ['M', 'R']) s.section.tiles[id]!.quiet = true;
    const chance = BALANCE.trails.noseForTrouble.chance as number[];
    const before = [...chance];
    chance.fill(1);
    try {
      firePhaseStart(s);
    } finally {
      before.forEach((v, i) => (chance[i] = v));
    }
    // M is next to her; R is two lines away (and Duke, there, has no Nose for Trouble).
    expect(s.section.tiles.M?.scan?.nose).toBe(true);
    expect(s.section.tiles.R?.scan).toBeUndefined();
    expect(
      s.log.some(
        (e) =>
          e.kind === 'trait' &&
          e.hikerId === 'noseworkEllie' &&
          e.text === 'Nosework Ellie sniffed out 1 safe tile.',
      ),
    ).toBe(true);
  });
});
