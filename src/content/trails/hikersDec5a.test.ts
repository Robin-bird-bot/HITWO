/**
 * The Dec 5 hikers, group A (48-hikers-games-and-gallery.md, section 4.1–4.3):
 * Kai, Boss & Gracie and Loki. Each step's effect at its levels, with fixed seeds.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../../engine/applyAction';
import { applyEffects } from '../../engine/challenges/applyEffects';
import { moveCost } from '../../engine/costs';
import {
  craftModifiers,
  firePhaseStart,
  lastBiteBonus,
  scavengeModifiers,
} from '../../engine/effects';
import { bagSlots, resourceLimit } from '../../engine/inventory';
import { makeItem } from '../../engine/items/make';
import { seedRng } from '../../engine/rng';
import { scavengeCost, scavengeSetup } from '../../engine/scavenge/setup';
import { givePoints, hiker, place, run, END, trailGame } from '../../engine/test/fixtures';
import { learnReason, learnStep, toggleOn } from '../../engine/trails';
import type { Action, GameState } from '../../engine/types';
import { ROSTER_BY_ID } from '../roster';
import { atLevel, HIKER_TREES, levelCount } from './trees';

const T = BALANCE.trails;
const NORMAL = BALANCE.lines.baseAppetite.normal;

/** Learns steps in order; a step already learned goes up a level. */
function learn(s: GameState, hikerId: string, ...stepIds: string[]): GameState {
  for (const id of stepIds) learnStep(s, hiker(s, hikerId), id);
  return s;
}
const ability = (hikerId: string, abilityId: string, choice?: string): Action => ({
  type: 'useAbility',
  hikerId,
  abilityId,
  ...(choice === undefined ? {} : { choice }),
});
const energized = (s: GameState, id: string) =>
  hiker(s, id).conditions.find((c) => c.id === 'energized');
const has = (s: GameState, id: string, condition: string) =>
  hiker(s, id).conditions.some((c) => c.id === condition);
/** The Luck a source gives a hiker's scavenge now. */
const luckOf = (s: GameState, id: string, source: string) =>
  scavengeModifiers(s, hiker(s, id), { tileId: hiker(s, id).tileId, phase: s.phase }).find(
    (m) => m.source === source,
  )?.luck;
/** The stat changes a source made for a hiker, summed. */
const statFrom = (s: GameState, id: string, stat: string, cause: string) =>
  s.log
    .filter((e) => e.kind === 'stat' && e.hikerId === id && e.stat === stat && e.cause === cause)
    .reduce((n, e) => n + (e.kind === 'stat' ? e.to - e.from : 0), 0);

const ROWS = { kai: 3, bossGracie: 2, loki: 3 } as const;

describe('the trees', () => {
  it('Kai, Boss & Gracie and Loki have their paths, classes and step ids', () => {
    for (const [id, paths] of Object.entries(ROWS)) {
      const t = HIKER_TREES.find((h) => h.hikerId === id)!;
      expect(t.trees, id).toHaveLength(paths);
      expect(ROSTER_BY_ID.get(id)?.classes).toEqual([...new Set(t.trees.map((x) => x.cls))]);
      expect(ROSTER_BY_ID.get(id)?.slots).toEqual([]);
    }
    const ids = (id: string) =>
      HIKER_TREES.find((h) => h.hikerId === id)!.trees.flatMap((t) => t.steps.map((s) => s.id));
    expect(ids('kai')).toEqual([
      'kai-support-t1',
      'kai-support-t2',
      'kai-support-t3',
      'kai-packer-t1',
      'kai-packer-t2',
      'kai-packer-t3',
      'kai-controller-t1',
      'kai-controller-t2',
      'kai-controller-t3',
    ]);
    expect(ids('bossGracie')).toEqual([
      'bossgracie-boss-t1',
      'bossgracie-boss-t2',
      'bossgracie-boss-t3',
      'bossgracie-double-t4',
      'bossgracie-gracie-t1',
      'bossgracie-gracie-t2',
      'bossgracie-gracie-t3',
    ]);
    expect(ids('loki')).toEqual([
      'loki-leader-t1',
      'loki-leader-t2',
      'loki-leader-t3',
      'loki-naturalist-t1',
      'loki-naturalist-t2',
      'loki-naturalist-t3',
      'loki-hardy-t1',
      'loki-hardy-t2',
      'loki-hardy-t3',
    ]);
  });

  it('every step’s words at every level: no brackets, and each changed part is there', () => {
    for (const id of Object.keys(ROWS)) {
      for (const tree of HIKER_TREES.find((h) => h.hikerId === id)!.trees) {
        for (const step of tree.steps) {
          for (let l = 1; l <= levelCount(step); l++) {
            const w = atLevel(step, l);
            const words = [w.text, w.on, w.off].filter(Boolean).join(' / ');
            expect(words, `${step.id} ${l}`).not.toMatch(/[[\]]/);
            for (const c of w.changed ?? []) expect(words, `${step.id} ${l}`).toContain(c);
          }
        }
      }
    }
  });

  it('the words at a few levels read as the game text does', () => {
    const step = (id: string) =>
      HIKER_TREES.flatMap((h) => h.trees.flatMap((t) => t.steps)).find((s) => s.id === id)!;
    expect(atLevel(step('kai-support-t1'), 3).text).toBe(
      'Once a phase, for 1 Appetite, a hiker on Kai’s tile is Energized for a day.',
    );
    expect(atLevel(step('bossgracie-gracie-t1'), 5).on).toBe(
      'Scavenging costs 2 Appetite (a 25% chance it costs 1) and you keep 1 more card.',
    );
    expect(atLevel(step('loki-leader-t1'), 4).text).toBe(
      'Loki gains 2 Energy leading a Move All, with a 25% chance of 1 more.',
    );
    expect(step('bossgracie-double-t4').text).toBe(
      'With Boss Mode and Gracie Mode both on: 1 more card, and keep 1 more.',
    );
  });
});

describe('Kai: Hyper', () => {
  it('for 3 / 2 / 1 Appetite, a hiker on his tile is Energized for a day, once a phase', () => {
    for (const [level, cost] of [
      [1, 3],
      [2, 2],
      [3, 1],
    ] as const) {
      let s = trailGame([['kai', 'kai-support'], 'finn']);
      for (let l = 1; l < level; l++) learn(s, 'kai', 'kai-support-t1');
      place(s, 'kai', 'T', { appetite: 10 });
      place(s, 'finn', 'T');
      s = run(s, ability('kai', 'hyper', 'finn'));
      expect(hiker(s, 'kai').stats.appetite).toBe(10 - cost);
      expect(energized(s, 'finn')).toMatchObject({ remaining: 1, unit: 'days' });
      expect(energized(s, 'finn')?.stacks ?? 1).toBe(1);
      expect(validateAction(s, ability('kai', 'hyper', 'finn'))).toMatch(/used up/);
    }
  });

  it('needs the Appetite, and only hikers on his tile', () => {
    const s = trailGame([['kai', 'kai-support'], 'finn']);
    place(s, 'kai', 'T', { appetite: 2 });
    place(s, 'finn', 'T');
    expect(validateAction(s, ability('kai', 'hyper', 'finn'))).toBe('Needs 3 Appetite.');
    hiker(s, 'kai').stats.appetite = 10;
    place(s, 'finn', 'L');
    expect(validateAction(s, ability('kai', 'hyper', 'finn'))).toMatch(/Choose/);
  });

  it('Hyper II: 2 / 3 stacks; Hyper III: another turn as well', () => {
    let s = trailGame([['kai', 'kai-support'], 'finn']);
    learn(s, 'kai', 'kai-support-t2');
    place(s, 'kai', 'T', { appetite: 10 });
    place(s, 'finn', 'T');
    s = run(s, ability('kai', 'hyper', 'finn'));
    expect(energized(s, 'finn')?.stacks).toBe(2);

    s = trailGame([['kai', 'kai-support'], 'finn']);
    learn(s, 'kai', 'kai-support-t2', 'kai-support-t2', 'kai-support-t3');
    place(s, 'kai', 'T', { appetite: 10 });
    place(s, 'finn', 'T');
    hiker(s, 'finn').acted = true;
    s = run(s, ability('kai', 'hyper', 'finn'));
    expect(energized(s, 'finn')?.stacks).toBe(3);
    expect(hiker(s, 'finn').acted).toBe(false);
  });
});

describe('Kai: Carrier Dog', () => {
  it('room for 1 / 2 / 3 / 5 more resources, then 1 / 2 more items', () => {
    const s = trailGame([['kai', 'kai-support']]);
    const kai = hiker(s, 'kai');
    const resources = resourceLimit(s, kai);
    const items = bagSlots(s, kai).total;
    learn(s, 'kai', 'kai-packer-t1');
    expect(resourceLimit(s, kai)).toBe(resources + 1);
    learn(s, 'kai', 'kai-packer-t1', 'kai-packer-t1', 'kai-packer-t1');
    expect(resourceLimit(s, kai)).toBe(resources + 5);
    learn(s, 'kai', 'kai-packer-t2');
    expect(bagSlots(s, kai).total).toBe(items + 1);
    expect(resourceLimit(s, kai)).toBe(resources + 5);
    learn(s, 'kai', 'kai-packer-t2');
    expect(bagSlots(s, kai).total).toBe(items + 2);
  });

  it('Carrier Dog III: challenges can’t take his resources or items; level 2, nor bites', () => {
    const s = trailGame([['kai', 'kai-packer'], 'finn']);
    learn(s, 'kai', 'kai-packer-t2', 'kai-packer-t3');
    const kai = hiker(s, 'kai');
    const finn = hiker(s, 'finn');
    for (const h of [kai, finn]) {
      h.inventory.resources = { wood: 3 };
      h.inventory.bag = [makeItem(s, 'trailMix', { prefix: 't' })];
    }
    const hit = (effects: Parameters<typeof applyEffects>[2]) =>
      applyEffects(
        s,
        {
          card: { name: 'Bear' },
          source: { kind: 'other' },
          tileId: 'T',
          targets: [kai, finn],
          onTile: [kai, finn],
          rolls: { x: {}, y: {}, includes: {}, luck: 0 },
        },
        effects,
      );
    hit([
      { op: 'loseResources', count: 2, from: 'hiker' },
      { op: 'stealItems', count: 1 },
    ]);
    expect(kai.inventory.resources.wood).toBe(3);
    expect(kai.inventory.bag).toHaveLength(1);
    expect(finn.inventory.resources.wood).toBe(1);
    expect(finn.inventory.bag).toHaveLength(0);
    expect(s.log.some((e) => e.kind === 'trait' && e.trait === 'Carrier Dog III')).toBe(true);
    // Level 1: a bite can still go; level 2: not even that.
    const bites = () => kai.inventory.bag[0]?.bitesLeft;
    hit([{ op: 'loseBite' }]);
    const after = bites();
    expect(after).toBeDefined();
    learn(s, 'kai', 'kai-packer-t3');
    hit([{ op: 'loseBite' }]);
    expect(bites()).toBe(after);
  });
});

describe('Kai: Commander', () => {
  const setUp = (...steps: string[]) => {
    const s = trailGame([['kai', 'kai-controller'], 'pearl', 'finn']);
    learn(s, 'kai', ...steps);
    place(s, 'kai', 'C', { appetite: 10 });
    place(s, 'pearl', 'T', { appetite: 10 });
    place(s, 'finn', 'T', { appetite: 10 });
    return s;
  };

  it('moves Pearl from anywhere, for 1 more Appetite than it costs her; it doesn’t use her turn', () => {
    let s = setUp();
    const cost = moveCost(s, 'pearl', 'L')!.appetite;
    expect(cost).toBe(NORMAL);
    s = run(s, ability('kai', 'commander', 'pearl|L'));
    expect(hiker(s, 'pearl').tileId).toBe('L');
    expect(hiker(s, 'pearl').acted).toBe(false);
    expect(hiker(s, 'pearl').stats.appetite).toBe(10 - cost);
    expect(hiker(s, 'kai').stats.appetite).toBe(10 - cost - 1);
    // Once a day.
    expect(validateAction(s, ability('kai', 'commander', 'pearl|M'))).toMatch(/used up/);
  });

  it('the same at level 2, nothing at level 3; only Grandpa Sherman or Pearl until Commander II', () => {
    let s = setUp('kai-controller-t1');
    s = run(s, ability('kai', 'commander', 'pearl|L'));
    expect(hiker(s, 'kai').stats.appetite).toBe(10 - NORMAL);
    s = setUp('kai-controller-t1', 'kai-controller-t1');
    expect(validateAction(s, ability('kai', 'commander', 'finn|L'))).toMatch(/Choose/);
    s = run(s, ability('kai', 'commander', 'pearl|L'));
    expect(hiker(s, 'kai').stats.appetite).toBe(10);
  });

  it('needs a tile next to theirs, and Kai’s Appetite', () => {
    const s = setUp();
    expect(validateAction(s, ability('kai', 'commander', 'pearl|C'))).toMatch(/^Pick Row 2/);
    hiker(s, 'kai').stats.appetite = NORMAL;
    expect(validateAction(s, ability('kai', 'commander', 'pearl|L'))).toBe(
      `Needs ${NORMAL + 1} Appetite.`,
    );
  });

  it('Commander II: it costs them nothing / every hiker / they’re Motivated', () => {
    let s = setUp('kai-controller-t2');
    s = run(s, ability('kai', 'commander', 'pearl|L'));
    expect(hiker(s, 'pearl').stats.appetite).toBe(10);
    s = setUp('kai-controller-t2', 'kai-controller-t2', 'kai-controller-t2');
    s = run(s, ability('kai', 'commander', 'finn|L'));
    expect(hiker(s, 'finn').tileId).toBe('L');
    expect(has(s, 'finn', 'motivated')).toBe(true);
  });

  it('Commander III: once every 2 phases, then once a phase', () => {
    let s = setUp('kai-controller-t2', 'kai-controller-t3');
    s = run(s, ability('kai', 'commander', 'pearl|L'));
    s = run(s, END);
    expect(s.phase).toBe('afternoon');
    expect(validateAction(s, ability('kai', 'commander', 'pearl|M'))).toMatch(/rests/);
    learn(s, 'kai', 'kai-controller-t3');
    expect(validateAction(s, ability('kai', 'commander', 'pearl|M'))).toBeNull();
  });
});

describe('Boss & Gracie: Boss Mode', () => {
  const setUp = (...steps: string[]) => {
    const s = trailGame([['bossGracie', 'bossgracie-boss']]);
    learn(s, 'bossGracie', ...steps);
    place(s, 'bossGracie', 'L', { energy: 10, appetite: 10 });
    return s;
  };
  const toggle = (s: GameState, traitId: string) =>
    run(s, { type: 'toggleTrait', hikerId: 'bossGracie', traitId });

  it('starts off; on, scavenging costs 2 more Energy and shows 1 / 2 / 3 more cards', () => {
    let s = setUp();
    const bg = () => hiker(s, 'bossGracie');
    expect(toggleOn(bg(), 'bossgracie-boss-t1')).toBe(false);
    const cost = scavengeCost(s, bg());
    const cards = scavengeSetup(s, bg()).count;
    s = toggle(s, 'bossgracie-boss-t1');
    expect(scavengeCost(s, bg())).toBe(cost + T.bossGracie.bossMode.energy);
    expect(scavengeSetup(s, bg()).count).toBe(cards + 1);
    learn(s, 'bossGracie', 'bossgracie-boss-t1', 'bossgracie-boss-t1');
    expect(scavengeSetup(s, bg()).count).toBe(cards + 3);
  });

  it('Boss Mode II: on costs 1 more / no more; off, a chance scavenging costs no Energy', () => {
    let s = setUp('bossgracie-boss-t2');
    const bg = () => hiker(s, 'bossGracie');
    const cost = scavengeCost(s, bg());
    s = toggle(s, 'bossgracie-boss-t2');
    expect(scavengeCost(s, bg())).toBe(cost + 1);
    learn(s, 'bossGracie', 'bossgracie-boss-t2');
    expect(scavengeCost(s, bg())).toBe(cost);
    let free = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let t = setUp('bossgracie-boss-t2');
      t.rng = seedRng(seed);
      t.debugDeal = Array(8).fill('resource');
      t = run(t, { type: 'scavenge', hikerId: 'bossGracie' }, { type: 'scavengeFlip', cards: [0] });
      t = run(t, { type: 'scavengeTake', card: 0 });
      if (hiker(t, 'bossGracie').stats.energy === 10) free += 1;
    }
    expect(free).toBeGreaterThan(0);
    expect(free).toBeLessThan(40);
  });

  it('Boss Mode III: on, 1 / 2 / 3 more flips when crafting', () => {
    let s = setUp('bossgracie-boss-t2', 'bossgracie-boss-t3');
    const flips = () =>
      craftModifiers(s, hiker(s, 'bossGracie'), { type: 'food', tileId: 'L' }).find(
        (m) => m.source === 'Boss Mode III',
      )?.cards;
    expect(flips()).toBeUndefined();
    s = toggle(s, 'bossgracie-boss-t3');
    expect(flips()).toBe(1);
    learn(s, 'bossGracie', 'bossgracie-boss-t3', 'bossgracie-boss-t3');
    expect(flips()).toBe(3);
  });
});

describe('Boss & Gracie: Gracie Mode and Double Trouble', () => {
  const setUp = (...steps: string[]) => {
    const s = trailGame([['bossGracie', 'bossgracie-gracie']]);
    learn(s, 'bossGracie', ...steps);
    place(s, 'bossGracie', 'L', { energy: 10, appetite: 10 });
    return s;
  };
  const scavengeOnce = (s: GameState) => {
    s.debugDeal = Array(8).fill('resource');
    return run(
      s,
      { type: 'scavenge', hikerId: 'bossGracie' },
      { type: 'scavengeFlip', cards: [0] },
      { type: 'scavengeTake', card: 0 },
    );
  };

  it('on: scavenging costs 3 Appetite and keeps 1 more card; level 4 costs 2', () => {
    let s = setUp();
    s = run(s, { type: 'toggleTrait', hikerId: 'bossGracie', traitId: 'bossgracie-gracie-t1' });
    expect(scavengeSetup(s, hiker(s, 'bossGracie')).keeps).toBe(1);
    s = scavengeOnce(s);
    expect(statFrom(s, 'bossGracie', 'appetite', 'Gracie Mode')).toBe(-3);

    let t = setUp(...Array(3).fill('bossgracie-gracie-t1'));
    t = run(t, { type: 'toggleTrait', hikerId: 'bossGracie', traitId: 'bossgracie-gracie-t1' });
    t = scavengeOnce(t);
    expect(statFrom(t, 'bossGracie', 'appetite', 'Gracie Mode')).toBe(-2);
  });

  it('level 2: a 25% chance it costs 2', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      let s = setUp('bossgracie-gracie-t1');
      s = run(s, { type: 'toggleTrait', hikerId: 'bossGracie', traitId: 'bossgracie-gracie-t1' });
      s.rng = seedRng(seed);
      s = scavengeOnce(s);
      seen.add(statFrom(s, 'bossGracie', 'appetite', 'Gracie Mode'));
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([-3, -2]);
  });

  it('Gracie Mode II, off: Wild cards likelier, then Choice cards', () => {
    const s = setUp('bossgracie-gracie-t2');
    const w = () => scavengeSetup(s, hiker(s, 'bossGracie')).typeWeight ?? {};
    expect(w().wild).toBe(T.bossGracie.gracieModeII.wild[0]);
    expect(w().choice).toBeUndefined();
    learn(s, 'bossGracie', 'bossgracie-gracie-t2', 'bossgracie-gracie-t2');
    expect(w().choice).toBe(T.bossGracie.gracieModeII.choice[2]);
  });

  it('Gracie Mode III, on: item cards likelier, then Choice item cards', () => {
    let s = setUp('bossgracie-gracie-t2', 'bossgracie-gracie-t3');
    s = run(s, { type: 'toggleTrait', hikerId: 'bossGracie', traitId: 'bossgracie-gracie-t3' });
    const w = () => scavengeSetup(s, hiker(s, 'bossGracie')).typeWeight ?? {};
    expect(w().toolCard).toBe(T.bossGracie.gracieModeIII.items[0]);
    expect(w().choiceTool).toBeUndefined();
    learn(s, 'bossGracie', 'bossgracie-gracie-t3');
    expect(w().choiceTool).toBe(T.bossGracie.gracieModeIII.choiceItems[1]);
  });

  it('Double Trouble needs both Tier 3s and party level 6; both modes on, 1 more card and 1 more kept', () => {
    const s = trailGame([['bossGracie', 'bossgracie-boss']]);
    givePoints(s, 6, 20);
    learn(s, 'bossGracie', 'bossgracie-boss-t2', 'bossgracie-boss-t3');
    const bg = hiker(s, 'bossGracie');
    expect(learnReason(s, bg, 'bossgracie-double-t4', { anyTime: true })).toBe(
      'Learn Gracie Mode III first.',
    );
    learn(s, 'bossGracie', 'bossgracie-gracie-t1', 'bossgracie-gracie-t2', 'bossgracie-gracie-t3');
    givePoints(s, 5, 20);
    expect(learnReason(s, bg, 'bossgracie-double-t4', { anyTime: true })).toMatch(/level 6/);
    givePoints(s, 6, 20);
    expect(learnReason(s, bg, 'bossgracie-double-t4', { anyTime: true })).toBeUndefined();
    learn(s, 'bossGracie', 'bossgracie-double-t4');
    place(s, 'bossGracie', 'L');
    const before = scavengeSetup(s, bg);
    let on = run(s, { type: 'toggleTrait', hikerId: 'bossGracie', traitId: 'bossgracie-boss-t3' });
    expect(scavengeSetup(on, hiker(on, 'bossGracie')).keeps).toBe(before.keeps);
    on = run(on, { type: 'toggleTrait', hikerId: 'bossGracie', traitId: 'bossgracie-gracie-t3' });
    const both = scavengeSetup(on, hiker(on, 'bossGracie'));
    const bossCards = T.bossGracie.bossMode.cards[0]!;
    expect(both.count).toBe(before.count + bossCards + T.bossGracie.doubleTrouble.cards);
    expect(both.keeps).toBe(
      before.keeps + T.bossGracie.gracieMode.keep + T.bossGracie.doubleTrouble.keep,
    );
  });
});

describe('Loki: Boss Cat', () => {
  const setUp = (...steps: string[]) => {
    const s = trailGame([['loki', 'loki-leader'], 'finn', 'ellie']);
    learn(s, 'loki', ...steps);
    for (const id of ['loki', 'finn', 'ellie']) place(s, id, 'T', { energy: 5, appetite: 6 });
    return s;
  };
  const moveAll = (s: GameState, bring: string[]) =>
    run(s, { type: 'moveAll', hikerId: 'loki', toTileId: 'L', bring });

  it('leading a Move All, Loki gains 1 Energy; the hikers she brings don’t', () => {
    const s = moveAll(setUp(), ['finn']);
    expect(hiker(s, 'loki').stats.energy).toBe(6);
    expect(hiker(s, 'finn').stats.energy).toBe(5);
  });

  it('level 5: 2, with a 50% chance of 1 more', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 20; seed++) {
      const s = setUp(...Array(4).fill('loki-leader-t1'));
      s.rng = seedRng(seed);
      seen.add(hiker(moveAll(s, ['finn']), 'loki').stats.energy - 5);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([2, 3]);
  });

  it('Boss Cat II: the hikers she brings gain it too; III off: Appetite instead', () => {
    let s = moveAll(setUp('loki-leader-t2'), ['finn', 'ellie']);
    expect(hiker(s, 'finn').stats.energy).toBe(6);
    expect(hiker(s, 'ellie').stats.energy).toBe(6);
    s = setUp('loki-leader-t2', 'loki-leader-t3');
    s = run(s, { type: 'toggleTrait', hikerId: 'loki', traitId: 'loki-leader-t3' });
    s = moveAll(s, ['finn']);
    expect(hiker(s, 'loki').stats.energy).toBe(5);
    expect(statFrom(s, 'loki', 'appetite', 'Boss Cat')).toBe(1);
    expect(statFrom(s, 'finn', 'appetite', 'Boss Cat')).toBe(1);
  });
});

describe('Loki: Thunder God', () => {
  const setUp = (weather: GameState['weather']['today'], ...steps: string[]) => {
    const s = trailGame([['loki', 'loki-naturalist'], 'finn', 'ellie']);
    learn(s, 'loki', ...steps);
    for (const id of ['loki', 'finn', 'ellie']) place(s, id, 'T');
    s.weather.today = weather;
    s.weather.since = s.day;
    return s;
  };

  it('Energized in Rain, once for each spell of weather, until the weather changes', () => {
    const s = setUp('rain');
    firePhaseStart(s);
    expect(energized(s, 'loki')).toMatchObject({ unit: 'weather' });
    expect(energized(s, 'loki')?.stacks ?? 1).toBe(1);
    firePhaseStart(s);
    expect(energized(s, 'loki')?.stacks ?? 1).toBe(1);
    expect(energized(s, 'finn')).toBeUndefined();
  });

  it('in Snow too at level 2, any weather but Clear at level 3', () => {
    let s = setUp('snow');
    firePhaseStart(s);
    expect(energized(s, 'loki')).toBeUndefined();
    s = setUp('snow', 'loki-naturalist-t1');
    firePhaseStart(s);
    expect(energized(s, 'loki')).toBeDefined();
    s = setUp('wind', 'loki-naturalist-t1', 'loki-naturalist-t1');
    firePhaseStart(s);
    expect(energized(s, 'loki')).toBeDefined();
    s = setUp('clear', 'loki-naturalist-t1', 'loki-naturalist-t1');
    firePhaseStart(s);
    expect(energized(s, 'loki')).toBeUndefined();
  });

  it('Thunder God II: 2 stacks / +1 Luck while Energized / Motivated / +2 Luck', () => {
    const luck = (s: GameState) => luckOf(s, 'loki', 'Thunder God II');
    let s = setUp('rain', 'loki-naturalist-t2');
    place(s, 'loki', 'L');
    firePhaseStart(s);
    expect(energized(s, 'loki')?.stacks).toBe(2);
    expect(luck(s)).toBeUndefined();
    s = setUp('rain', ...Array(3).fill('loki-naturalist-t2'));
    place(s, 'loki', 'L');
    expect(luck(s)).toBeUndefined();
    firePhaseStart(s);
    expect(luck(s)).toBe(1);
    expect(has(s, 'loki', 'motivated')).toBe(true);
  });

  it('Thunder God III: every hiker on her tile / within 1 tile / everywhere', () => {
    const at = (level: number) => {
      const steps = ['loki-naturalist-t2', ...Array(level).fill('loki-naturalist-t3')];
      const s = setUp('rain', ...steps);
      place(s, 'finn', 'L');
      place(s, 'ellie', 'C');
      firePhaseStart(s);
      return [!!energized(s, 'finn'), !!energized(s, 'ellie')];
    };
    expect(at(1)).toEqual([false, false]);
    expect(at(2)).toEqual([true, false]);
    expect(at(3)).toEqual([true, true]);
    const s = setUp('rain', 'loki-naturalist-t2', 'loki-naturalist-t3');
    firePhaseStart(s);
    expect(energized(s, 'finn')?.stacks).toBe(T.loki.thunderGod.stacksII);
  });
});

describe('Loki: Garfield', () => {
  const eat = (...steps: string[]) => {
    const s = trailGame([['loki', 'loki-hardy']]);
    learn(s, 'loki', ...steps);
    place(s, 'loki', 'T', { appetite: 3, morale: 5 });
    const item = makeItem(s, 'trailMix', { prefix: 't' });
    hiker(s, 'loki').inventory.bag = [item];
    return run(s, { type: 'eat', hikerId: 'loki', itemUid: item.uid });
  };

  it('a 25% / 50% / 75% / 100% chance of +1 Appetite from food', () => {
    expect(statFrom(eat(...Array(3).fill('loki-hardy-t1')), 'loki', 'appetite', 'Garfield')).toBe(
      1,
    );
    let hits = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = trailGame([['loki', 'loki-hardy']], { seed });
      place(s, 'loki', 'T', { appetite: 3 });
      const item = makeItem(s, 'trailMix', { prefix: 't' });
      hiker(s, 'loki').inventory.bag = [item];
      s.rng = seedRng(seed);
      const after = run(s, { type: 'eat', hikerId: 'loki', itemUid: item.uid });
      if (statFrom(after, 'loki', 'appetite', 'Garfield') > 0) hits += 1;
    }
    expect(hits).toBeGreaterThan(0);
    expect(hits).toBeLessThan(40);
  });

  it('Garfield II: +1 Morale from food, then +1 Luck at max Morale; III: the last bite', () => {
    expect(statFrom(eat('loki-hardy-t2'), 'loki', 'morale', 'Garfield II')).toBe(1);
    const s = trailGame([['loki', 'loki-hardy']]);
    learn(s, 'loki', 'loki-hardy-t2', 'loki-hardy-t2');
    place(s, 'loki', 'L', { morale: 9 });
    const luck = () => luckOf(s, 'loki', 'Garfield II');
    expect(luck()).toBeUndefined();
    hiker(s, 'loki').stats.morale = BALANCE.stats.max;
    expect(luck()).toBe(1);
    learn(s, 'loki', 'loki-hardy-t3');
    expect(lastBiteBonus(s, hiker(s, 'loki'))).toBe(1);
    learn(s, 'loki', 'loki-hardy-t3');
    expect(lastBiteBonus(s, hiker(s, 'loki'))).toBe(2);
  });
});
