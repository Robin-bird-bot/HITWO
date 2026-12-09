/**
 * Dec 5, group B (48-hikers-games-and-gallery.md, sections 3 and 4.4–4.7):
 * Melissa, Jackson, Nosework Ellie and Agility Finn. Their paths against the
 * Game Text tab, and each step's effect at its levels, with fixed seeds.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { validateAction } from '../../engine/applyAction';
import { moveAllCost, moveCost } from '../../engine/costs';
import {
  craftModifiers,
  dodgeSpeeds,
  fireChallengeResult,
  firePhaseStart,
  freePrepareSlots,
  scavengeModifiers,
  stepRecipesFor,
} from '../../engine/effects';
import { resourceLimit } from '../../engine/inventory';
import { craftTier } from '../../engine/items/craft';
import { freeMoveFor } from '../../engine/items/freeMoves';
import { seedRng } from '../../engine/rng';
import { dealCard } from '../../engine/scavenge/deal';
import { scavengeSetup } from '../../engine/scavenge/setup';
import { hiker, place, run, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { Action, GameState, OpenChallenge } from '../../engine/types';
import { newDodge, step as dodgeStep } from '../../minigames/dodge/logic';
import TEXT from '../../../docs/design/48-game-text.md?raw';
import { CARDS, CHALLENGES } from '../challenges';
import { ROSTER_BY_ID } from '../roster';
import { NOSE_FOR_TROUBLE, noseForTrouble } from './noseForTrouble';
import {
  atLevel,
  HIKER_TREES,
  LEVEL_ONE,
  levelCount,
  stepLevelOf,
  STEPS,
  type LevelOf,
  type Tree,
} from './trees';

const B = BALANCE.trails;
const GROUP = ['melissa', 'jackson', 'noseworkEllie', 'agilityFinn'] as const;
const NAMES: Record<string, string> = {
  Melissa: 'melissa',
  Jackson: 'jackson',
  'Nosework Ellie': 'noseworkEllie',
  'Agility Finn': 'agilityFinn',
};

function learn(s: GameState, hikerId: string, ...stepIds: string[]): GameState {
  for (const id of stepIds) learnStep(s, hiker(s, hikerId), id);
  return s;
}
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
const ability = (hikerId: string, abilityId: string, choice?: string): Action => ({
  type: 'useAbility',
  hikerId,
  abilityId,
  ...(choice ? { choice } : {}),
});
const has = (s: GameState, id: string, condition: string) =>
  hiker(s, id).conditions.find((c) => c.id === condition);
const sources = (s: GameState, id: string) =>
  scavengeModifiers(s, hiker(s, id), { tileId: hiker(s, id).tileId, phase: s.phase });
const crafts = (s: GameState, id: string) =>
  craftModifiers(s, hiker(s, id), { type: 'food', tileId: hiker(s, id).tileId });
/** A challenge (or opportunity) just played on a tile, as the engine has it when results fire. */
function played(s: GameState, tileId: string, shownTier: number, kind = 'challenge'): void {
  const card = Object.values(CARDS).find((c) => c.kind === kind)!;
  s.challenge = {
    cardId: card.id,
    tileId,
    tier: Math.min(3, shownTier) as 1 | 2 | 3,
    shownTier,
    scale: 1,
    hikerIds: [],
    rolls: {} as OpenChallenge['rolls'],
  } as OpenChallenge;
}

/**
 * A path's steps with their words read at every level (58, section 11: words
 * built from the learned levels are functions, so two copies compare by what
 * they say), with every other step at Level 1 and then at its top.
 */
const TOP: LevelOf = (id) => levelCount(STEPS.get(id)!.step);
const read = (t: Tree) =>
  t.steps.map((x) => ({
    id: x.id,
    name: x.name,
    tier: x.tier,
    step: x.step,
    kind: x.kind,
    upgrades: x.upgrades,
    words: [LEVEL_ONE, TOP].map((lvOf) =>
      Array.from({ length: levelCount(x) }, (_, i) => atLevel(x, i + 1, lvOf)),
    ),
  }));

// ── The paths ───────────────────────────────────────────────────────────────

describe('group B: the paths', () => {
  it('every step in the Game Text tab, by its name and id (Ellie’s Scout path is Duke’s)', () => {
    const rows = TEXT.split('\n')
      .filter((l) => l.startsWith('| '))
      .map((l) =>
        l
          .split('|')
          .slice(1, -1)
          .map((c) => c.trim()),
      )
      .filter(([who]) => who && NAMES[who]);
    expect(rows.length).toBe(9 + 10 + 7 + 9);
    for (const [who, , , name, , idCell] of rows) {
      const id = (idCell ?? '').replace(/`/g, '');
      const trees = HIKER_TREES.find((h) => h.hikerId === NAMES[who!])!;
      if (id === 'noseworkEllie-scout-t1') {
        // Duke's path and steps, its words naming her (52, section 9).
        const path = trees.trees[2]!;
        const own = noseForTrouble('Ellie');
        expect([path.id, path.cls, path.name]).toEqual([own.id, own.cls, own.name]);
        expect(read(path)).toEqual(read(own));
        expect([path.id, path.cls, path.name]).toEqual([
          NOSE_FOR_TROUBLE.id,
          NOSE_FOR_TROUBLE.cls,
          NOSE_FOR_TROUBLE.name,
        ]);
        expect(path.steps.map((x) => [x.id, x.name])).toEqual(
          NOSE_FOR_TROUBLE.steps.map((x) => [x.id, x.name]),
        );
        continue;
      }
      const found = trees.trees.flatMap((t) => t.steps).find((s) => s.id === id);
      expect(found?.name, id).toBe(name);
    }
  });

  it('upgrades, tiers, classes, slots and titles', () => {
    for (const id of GROUP) {
      const r = ROSTER_BY_ID.get(id)!;
      expect(r.wip, id).toBeFalsy();
      expect(r.slots, id).toEqual([]);
      const trees = HIKER_TREES.find((h) => h.hikerId === id)!;
      expect(trees.trees).toHaveLength(3);
      expect(r.classes).toEqual([...new Set(trees.trees.map((t) => t.cls))]);
    }
    expect(ROSTER_BY_ID.get('jackson')?.title).toBe('The Nature Knower');
    const mother = STEPS.get('jackson-naturalist-t4')!.step;
    expect(mother).toMatchObject({ tier: 4, step: 'upgrade', upgrades: 'jackson-naturalist-t3' });
    // Upgrades, as the spec marks them.
    const upgrades = [...STEPS.values()]
      .filter(({ hiker: h }) => (GROUP as readonly string[]).includes(h.hikerId))
      .filter(({ step }) => step.step === 'upgrade' && !step.id.startsWith('duke'))
      .map(({ step }) => step.name);
    expect(upgrades).toEqual([
      'Bossy II',
      'Bossy III',
      'Soccer Mom II',
      'D1 Athlete II',
      'D1 Athlete III',
      'Archeologist II',
      'Archeologist III',
      'Paleontologist II',
      'Mother Nature II',
      'Survivalist II',
      'Survivalist III',
      'Truffle Hunter II',
      'Dogility II',
      'Speed Racer II',
      'Speed Racer III',
      'Be Sexy II',
      'Be Sexy III',
    ]);
    // Nose for Trouble is one path with two owners.
    expect(STEPS.get('duke-scout-t1')?.owners).toEqual(['duke', 'noseworkEllie']);
  });

  it('every level’s words: no brackets, changed parts in the text', () => {
    for (const id of GROUP) {
      for (const tree of HIKER_TREES.find((h) => h.hikerId === id)!.trees) {
        for (const step of tree.steps) {
          for (let l = 1; l <= levelCount(step); l++) {
            const w = atLevel(step, l);
            expect(w.text, `${step.id} ${l}`).toBeTruthy();
            expect(w.text, `${step.id} ${l}`).not.toMatch(/[[\]]|undefined|NaN/);
            for (const c of w.changed ?? []) expect(w.text, `${step.id} ${l}`).toContain(c);
          }
        }
      }
    }
    expect(STEPS.get('melissa-soccermom-t1')?.step.levels?.map((x) => x.text)).toEqual([
      'Once a day, for 2 Energy, a human on her tile gets another turn.',
      'Once a day, for 1 Energy, a human on her tile gets another turn.',
    ]);
  });
});

// ── Melissa ─────────────────────────────────────────────────────────────────

describe('Melissa', () => {
  const party = () => {
    const s = trailGame([['melissa', 'melissa-bossy'], 'wyatt', 'finn']);
    for (const id of ['melissa', 'wyatt', 'finn']) place(s, id, 'L', { energy: 8, appetite: 6 });
    return s;
  };

  it('Bossy: once a day, for 1 Energy (level 2: nothing), her turn goes to another hiker who has acted', () => {
    const s = party();
    place(s, 'wyatt', 'R');
    expect(validateAction(s, ability('melissa', 'melissaBossy', 'wyatt'))).toMatch(
      /nothing|Choose/,
    );
    hiker(s, 'wyatt').acted = true;
    const after = run(s, ability('melissa', 'melissaBossy', 'wyatt'));
    expect(hiker(after, 'wyatt').acted).toBe(false);
    expect(hiker(after, 'melissa').acted).toBe(true);
    expect(hiker(after, 'melissa').stats.energy).toBe(8 - B.melissa.bossy.energy[0]!);
    // Once a day.
    hiker(after, 'finn').acted = true;
    hiker(after, 'melissa').acted = false;
    expect(validateAction(after, ability('melissa', 'melissaBossy', 'finn'))).toMatch(/used up/);
    const free = toLevel(party(), 'melissa', 'melissa-bossy-t1', 2);
    hiker(free, 'wyatt').acted = true;
    expect(
      hiker(run(free, ability('melissa', 'melissaBossy', 'wyatt')), 'melissa').stats.energy,
    ).toBe(8);
  });

  it('Bossy II: +1 Luck that phase / +1 Energy / +1 Appetite / +2 Luck', () => {
    for (const l of [1, 2, 3, 4]) {
      const s = learn(party(), 'melissa', 'melissa-bossy-t2');
      toLevel(s, 'melissa', 'melissa-bossy-t2', l);
      hiker(s, 'wyatt').acted = true;
      const after = run(s, ability('melissa', 'melissaBossy', 'wyatt'));
      const w = hiker(after, 'wyatt');
      expect(w.stats.energy).toBe(8 + B.melissa.bossyII.energy[l - 1]!);
      expect(w.stats.appetite).toBe(6 + B.melissa.bossyII.appetite[l - 1]!);
      const luck = B.melissa.bossyII.luck[l - 1]!;
      expect(sources(after, 'wyatt').find((m) => m.source === 'Bossy II')?.luck).toBe(luck);
      expect(crafts(after, 'wyatt').find((m) => m.source === 'Bossy II')?.luck).toBe(luck);
      // Only that phase.
      expect(
        sources(run(after, { type: 'endPhase' }), 'wyatt').some((m) => m.source === 'Bossy II'),
      ).toBe(false);
    }
  });

  it('Bossy III: it doesn’t use her turn; level 2, she’s Motivated after', () => {
    const s = learn(party(), 'melissa', 'melissa-bossy-t2', 'melissa-bossy-t3');
    hiker(s, 'wyatt').acted = true;
    const after = run(s, ability('melissa', 'melissaBossy', 'wyatt'));
    expect(hiker(after, 'melissa').acted).toBe(false);
    expect(has(after, 'melissa', 'motivated')).toBeUndefined();
    const two = toLevel(
      learn(party(), 'melissa', 'melissa-bossy-t2', 'melissa-bossy-t3'),
      'melissa',
      'melissa-bossy-t3',
      2,
    );
    hiker(two, 'wyatt').acted = true;
    expect(
      has(run(two, ability('melissa', 'melissaBossy', 'wyatt')), 'melissa', 'motivated'),
    ).toBeDefined();
  });

  it('Soccer Mom: once a day, for 3 / 2 / 1 Energy, a human on her tile gets another turn', () => {
    for (const l of [1, 2, 3]) {
      const s = trailGame([['melissa', 'melissa-soccermom'], 'wyatt', 'finn']);
      for (const id of ['melissa', 'wyatt', 'finn']) place(s, id, 'L', { energy: 8 });
      toLevel(s, 'melissa', 'melissa-soccermom-t1', l);
      hiker(s, 'wyatt').acted = true;
      hiker(s, 'finn').acted = true;
      // A Dog isn't a human.
      expect(validateAction(s, ability('melissa', 'melissaSoccerMom', 'finn'))).toMatch(/Choose/);
      const after = run(s, ability('melissa', 'melissaSoccerMom', 'wyatt'));
      expect(hiker(after, 'wyatt').acted).toBe(false);
      expect(hiker(after, 'melissa').acted).toBe(false);
      expect(hiker(after, 'melissa').stats.energy).toBe(8 - B.melissa.soccerMom.energy[l - 1]!);
      hiker(after, 'wyatt').acted = true;
      expect(validateAction(after, ability('melissa', 'melissaSoccerMom', 'wyatt'))).toMatch(
        /used up/,
      );
    }
  });

  it('Soccer Mom II: once every 2 phases, then once a phase', () => {
    const s = trailGame([['melissa', 'melissa-soccermom'], 'wyatt']);
    for (const id of ['melissa', 'wyatt']) place(s, id, 'L', { energy: 10 });
    learn(s, 'melissa', 'melissa-soccermom-t2', 'melissa-soccermom-t3');
    hiker(s, 'wyatt').acted = true;
    let t = run(s, ability('melissa', 'melissaSoccerMom', 'wyatt'), { type: 'endPhase' });
    hiker(t, 'wyatt').acted = true;
    expect(validateAction(t, ability('melissa', 'melissaSoccerMom', 'wyatt'))).toMatch(
      /next phase/,
    );
    toLevel(t, 'melissa', 'melissa-soccermom-t3', 2);
    expect(validateAction(t, ability('melissa', 'melissaSoccerMom', 'wyatt'))).toBeNull();
    t = run(t, ability('melissa', 'melissaSoccerMom', 'wyatt'));
    hiker(t, 'wyatt').acted = true;
    expect(validateAction(t, ability('melissa', 'melissaSoccerMom', 'wyatt'))).toMatch(/used up/);
  });

  it('Coach: after she beats a challenge, everyone on her tile is Energized, by level', () => {
    const want = [
      { n: 1, unit: 'phases', stacks: 1 },
      { n: 2, unit: 'phases', stacks: 1 },
      { n: 2, unit: 'phases', stacks: 2 },
      { n: 1, unit: 'days', stacks: 2 },
      { n: 1, unit: 'days', stacks: 2 },
    ];
    for (const l of [1, 2, 3, 4, 5]) {
      const s = trailGame([['melissa', 'melissa-soccermom'], 'wyatt', 'finn']);
      for (const id of ['melissa', 'wyatt']) place(s, id, 'L');
      place(s, 'finn', 'R');
      learn(s, 'melissa', 'melissa-soccermom-t2');
      toLevel(s, 'melissa', 'melissa-soccermom-t2', l);
      played(s, 'L', 3);
      fireChallengeResult(s, 'L', { passed: true, hikerIds: ['melissa', 'wyatt'] });
      const w = want[l - 1]!;
      for (const id of ['melissa', 'wyatt']) {
        const e = has(s, id, 'energized');
        expect(e, `${l} ${id}`).toMatchObject({ remaining: w.n, unit: w.unit });
        expect(e?.stacks ?? 1, `${l} ${id}`).toBe(w.stacks);
        expect(!!has(s, id, 'motivated'), `${l} ${id}`).toBe(l === 5);
      }
      expect(has(s, 'finn', 'energized')).toBeUndefined();
    }
    // Not after a failed one, one she wasn't in, an opportunity, or (level 5) Motivated under Tier III.
    const s = trailGame([['melissa', 'melissa-soccermom'], 'wyatt']);
    learn(s, 'melissa', 'melissa-soccermom-t2');
    toLevel(s, 'melissa', 'melissa-soccermom-t2', 5);
    played(s, 'T', 2);
    fireChallengeResult(s, 'T', { passed: false, hikerIds: ['melissa'] });
    fireChallengeResult(s, 'T', { passed: true, hikerIds: ['wyatt'] });
    expect(has(s, 'wyatt', 'energized')).toBeUndefined();
    played(s, 'T', 3, 'opportunity');
    fireChallengeResult(s, 'T', { passed: true, hikerIds: ['melissa'] });
    expect(has(s, 'wyatt', 'energized')).toBeUndefined();
    played(s, 'T', 2);
    fireChallengeResult(s, 'T', { passed: true, hikerIds: ['melissa'] });
    expect(has(s, 'wyatt', 'energized')).toBeDefined();
    expect(has(s, 'wyatt', 'motivated')).toBeUndefined();
  });

  it('D1 Athlete: her own move in the Morning costs no Appetite; her Move All costs 1 / 2 less', () => {
    for (const l of [1, 2, 3]) {
      const s = trailGame([['melissa', 'melissa-trekker'], 'wyatt']);
      toLevel(s, 'melissa', 'melissa-trekker-t1', l);
      expect(moveCost(s, 'melissa', 'L')?.appetite).toBe(0);
      const plain = moveAllCost(s, 'wyatt', 'L', ['melissa'])![0]!.cost.appetite;
      const hers = moveAllCost(s, 'melissa', 'L', ['wyatt'])![0]!.cost.appetite;
      const share = BALANCE.moveAll.perHikerAppetite;
      expect(hers).toBe(Math.max(0, share - B.melissa.d1Athlete.moveAllOff[l - 1]!));
      expect(plain).toBeGreaterThan(hers);
    }
    const s = run(trailGame([['melissa', 'melissa-trekker']]), { type: 'endPhase' });
    expect(moveCost(s, 'melissa', 'L')?.appetite).toBeGreaterThan(0);
  });

  it('D1 Athlete II: after her first Morning move she can still act (level 1: not move; 3: Motivated)', () => {
    for (const l of [1, 2, 3]) {
      const s = trailGame([['melissa', 'melissa-trekker']]);
      place(s, 'melissa', 'T', { energy: 8, appetite: 8 });
      learn(s, 'melissa', 'melissa-trekker-t2');
      toLevel(s, 'melissa', 'melissa-trekker-t2', l);
      const after = run(s, { type: 'move', hikerId: 'melissa', toTileId: 'L' });
      expect(hiker(after, 'melissa').acted, `${l}`).toBe(false);
      const again = validateAction(after, { type: 'move', hikerId: 'melissa', toTileId: 'M' });
      if (l === 1) expect(again).toMatch(/anything but move/);
      else expect(again).toBeNull();
      expect(validateAction(after, { type: 'scavenge', hikerId: 'melissa' })).toBeNull();
      expect(!!has(after, 'melissa', 'motivated')).toBe(l === 3);
    }
    // Only the first move of the day.
    const s = trailGame([['melissa', 'melissa-trekker']]);
    place(s, 'melissa', 'T', { energy: 8, appetite: 8 });
    toLevel(learn(s, 'melissa', 'melissa-trekker-t2'), 'melissa', 'melissa-trekker-t2', 2);
    const twice = run(
      s,
      { type: 'move', hikerId: 'melissa', toTileId: 'L' },
      { type: 'move', hikerId: 'melissa', toTileId: 'M' },
    );
    expect(hiker(twice, 'melissa').acted).toBe(true);
  });

  it('D1 Athlete III: +1 / +2 Energy every Morning', () => {
    for (const l of [1, 2]) {
      const s = trailGame([['melissa', 'melissa-trekker']]);
      learn(s, 'melissa', 'melissa-trekker-t2', 'melissa-trekker-t3');
      toLevel(s, 'melissa', 'melissa-trekker-t3', l);
      place(s, 'melissa', 'T', { energy: 4 });
      firePhaseStart(s);
      expect(hiker(s, 'melissa').stats.energy).toBe(4 + B.melissa.d1AthleteIII.energy[l - 1]!);
      s.phase = 'afternoon';
      firePhaseStart(s);
      expect(hiker(s, 'melissa').stats.energy).toBe(4 + B.melissa.d1AthleteIII.energy[l - 1]!);
    }
  });
});

// ── Jackson ─────────────────────────────────────────────────────────────────

describe('Jackson', () => {
  const at = (path: string, ...steps: string[]) => {
    const s = trailGame([['jackson', path], 'wyatt']);
    place(s, 'jackson', 'L', { energy: 8 });
    place(s, 'wyatt', 'R', { energy: 8 });
    return learn(s, 'jackson', ...steps);
  };

  it('Archeologist: items ×1.5 / ×2 / ×2.5 as likely on Mountain nodes; III: on every node', () => {
    for (const l of [1, 2, 3]) {
      const s = toLevel(at('jackson-scavenger'), 'jackson', 'jackson-scavenger-t1', l);
      const setup = scavengeSetup(s, hiker(s, 'jackson'));
      const w = B.jackson.archeologist.itemWeight[l - 1]!;
      expect(setup.nodeTypeWeight?.mountain?.toolFind).toBe(w);
      expect(setup.nodeTypeWeight?.mountain?.trinketCard).toBe(w);
      expect(setup.nodeTypeWeight?.mountain?.choiceTool).toBeUndefined();
      expect(setup.typeWeight?.toolFind).toBeUndefined();
      learn(s, 'jackson', 'jackson-scavenger-t2', 'jackson-scavenger-t3');
      const every = scavengeSetup(s, hiker(s, 'jackson'));
      expect(every.typeWeight?.foodCard).toBe(w);
      expect(every.nodeTypeWeight?.mountain).toBeUndefined();
    }
  });

  it('Archeologist II: items he scavenges +1 Quality / +1 tier / +2 Quality / +2 tiers', () => {
    for (const l of [1, 2, 3, 4]) {
      const s = at('jackson-scavenger', 'jackson-scavenger-t2');
      toLevel(s, 'jackson', 'jackson-scavenger-t2', l);
      const setup = scavengeSetup(s, hiker(s, 'jackson'));
      const plain = scavengeSetup(s, hiker(s, 'wyatt'));
      const q = B.jackson.archeologistII.quality[l - 1]!;
      const t = B.jackson.archeologistII.tiers[l - 1]!;
      expect(setup.itemQualityPlus).toBe(q);
      const tiers = (x: typeof setup.itemTier) =>
        typeof x === 'number' ? [x] : Object.keys(x ?? {}).map(Number);
      expect(tiers(setup.itemTier)).toEqual(tiers(plain.itemTier).map((n) => n + t));
      // An item card's Quality: the same deal, +q (up to 5).
      let dealt = 0;
      for (let seed = 1; seed <= 20; seed++) {
        // Unforced (a forced card skips the bonuses), with item cards made common.
        const items = { ...setup, typeWeight: { ...setup.typeWeight, toolCard: 1000 } };
        const a = dealCard(seedRng(seed), { ...items, itemQualityPlus: 0 });
        const b = dealCard(seedRng(seed), items);
        if (a.itemQuality !== undefined) {
          dealt++;
          expect(b.itemQuality).toBe(Math.min(5, a.itemQuality + q));
        }
      }
      expect(dealt).toBeGreaterThan(0);
    }
  });

  it('Paleontologist: his Tending adds 1 / 2 more; II: his scavenging takes none / adds 1', () => {
    for (const l of [1, 2]) {
      const s = toLevel(at('jackson-naturalist'), 'jackson', 'jackson-naturalist-t1', l);
      s.abundance = 8;
      const plain = run(structuredClone(s), { type: 'tend', hikerId: 'wyatt' });
      place(s, 'wyatt', 'L');
      const his = run(s, { type: 'tend', hikerId: 'jackson' });
      const wyattTend = run(structuredClone(s), { type: 'tend', hikerId: 'wyatt' });
      expect(his.abundance - 8).toBe(
        wyattTend.abundance - 8 + B.jackson.paleontologist.tend[l - 1]!,
      );
      expect(plain.abundance).toBeGreaterThanOrEqual(8);
    }
    for (const l of [1, 2]) {
      const s = at('jackson-naturalist', 'jackson-naturalist-t2');
      toLevel(s, 'jackson', 'jackson-naturalist-t2', l);
      s.abundance = 10;
      let t = run(s, { type: 'scavenge', hikerId: 'jackson' });
      const i = t.scavenge!.cards.findIndex((c) => !c.empty && c.node && !c.pick && !c.items);
      t = run(t, { type: 'scavengeFlip', cards: [i] }, { type: 'scavengeTake', card: i });
      expect(t.abundance).toBe(10 + B.jackson.paleontologistII.rise[l - 1]!);
    }
  });

  it('Mother Nature: at 75% Abundance or more, his Luck, cards and (level 4) Quality', () => {
    for (const l of [1, 2, 3, 4]) {
      const s = at('jackson-naturalist', 'jackson-naturalist-t2', 'jackson-naturalist-t3');
      toLevel(s, 'jackson', 'jackson-naturalist-t3', l);
      s.abundance = 0.75 * BALANCE.abundance.max;
      const m = sources(s, 'jackson').find((x) => x.source === 'Mother Nature');
      const c = crafts(s, 'jackson').find((x) => x.source === 'Mother Nature');
      const N = B.jackson.motherNature;
      expect(m?.luck).toBe(N.luck[l - 1]);
      expect(m?.cards ?? 0).toBe(N.cards[l - 1]);
      expect(m?.itemQualityPlus ?? 0).toBe(N.quality[l - 1]);
      expect(c?.quality ?? 0).toBe(N.quality[l - 1]);
      expect(sources(s, 'wyatt').some((x) => x.source.startsWith('Mother'))).toBe(false);
      s.abundance -= 1;
      expect(sources(s, 'jackson').some((x) => x.source === 'Mother Nature')).toBe(false);
    }
  });

  it('Mother Nature II: every hiker, at 75% / 50% / 25% or more, and Jackson only once', () => {
    for (const l of [1, 2, 3]) {
      const s = at(
        'jackson-naturalist',
        'jackson-naturalist-t2',
        'jackson-naturalist-t3',
        'jackson-naturalist-t4',
      );
      toLevel(s, 'jackson', 'jackson-naturalist-t4', l);
      s.abundance = B.jackson.motherNatureII.atLeast[l - 1]! * BALANCE.abundance.max;
      expect(sources(s, 'wyatt').filter((x) => x.source.startsWith('Mother'))).toHaveLength(1);
      expect(sources(s, 'jackson').filter((x) => x.source.startsWith('Mother'))).toHaveLength(1);
      expect(crafts(s, 'wyatt').filter((x) => x.source.startsWith('Mother'))).toHaveLength(1);
      s.abundance -= 1;
      expect(sources(s, 'wyatt').some((x) => x.source.startsWith('Mother'))).toBe(false);
    }
  });

  it('Survivalist: Meat, Mushrooms and Fish ×1.25 / ×1.5 / ×2', () => {
    for (const l of [1, 2, 3]) {
      const s = toLevel(at('jackson-survivalist'), 'jackson', 'jackson-survivalist-t1', l);
      place(s, 'wyatt', 'L');
      const mine = scavengeSetup(s, hiker(s, 'jackson')).resourceWeight ?? {};
      const theirs = scavengeSetup(s, hiker(s, 'wyatt')).resourceWeight ?? {};
      const w = B.jackson.survivalist.weight[l - 1]!;
      for (const r of ['meat', 'mushroom', 'fish']) {
        expect((mine[r] ?? 1) / (theirs[r] ?? 1)).toBeCloseTo(w);
      }
    }
  });

  it('Survivalist II: Meat on cards from nodes that aren’t Wildlife; level 3: Meat shows another card', () => {
    const s = at('jackson-survivalist', 'jackson-survivalist-t2');
    expect(scavengeSetup(s, hiker(s, 'jackson')).resourceSwap).toEqual({
      resource: 'meat',
      chance: B.jackson.survivalistII.meatChance[0],
      byNode: true,
    });
    withNumbers(B.jackson.survivalistII.meatChance, [1, 1, 1], () => {
      // A tile with Forest and Wildlife: the Forest cards become Meat too (by node, not by tile).
      s.section.tiles.L!.nodes = [
        { type: 'forest', revealed: true },
        { type: 'wildlife', revealed: true },
      ];
      const setup = scavengeSetup(s, hiker(s, 'jackson'));
      for (let seed = 1; seed <= 30; seed++) {
        // Unforced: a card the debug panel forces skips the swaps.
        const card = dealCard(seedRng(seed), setup);
        if (card.type === 'resource' && !card.empty && card.node !== 'wildlife') {
          expect(card.resources).toEqual(['meat']);
        }
      }
      toLevel(s, 'jackson', 'jackson-survivalist-t2', 3);
      const count = scavengeSetup(s, hiker(s, 'jackson')).count;
      const t = run(s, { type: 'scavenge', hikerId: 'jackson' });
      const meat = t
        .scavenge!.cards.slice(0, count)
        .filter((c) => !c.empty && c.resources?.includes('meat'));
      expect(t.scavenge!.cards.length).toBe(
        count + meat.length * B.jackson.survivalistII.draws[2]!,
      );
    });
  });

  it('Survivalist III: room for 3 / 5 / 7 more resources', () => {
    for (const l of [1, 2, 3]) {
      const s = at('jackson-survivalist', 'jackson-survivalist-t2', 'jackson-survivalist-t3');
      toLevel(s, 'jackson', 'jackson-survivalist-t3', l);
      expect(resourceLimit(s, hiker(s, 'jackson')) - resourceLimit(s, hiker(s, 'wyatt'))).toBe(
        B.jackson.survivalistIII.resources[l - 1],
      );
    }
  });
});

// ── Nosework Ellie ──────────────────────────────────────────────────────────

describe('Nosework Ellie', () => {
  const ellie = (path: string, ...steps: string[]) => {
    const s = trailGame([['noseworkEllie', path], 'wyatt']);
    for (const id of ['noseworkEllie', 'wyatt']) place(s, id, 'L', { energy: 8, appetite: 4 });
    return learn(s, 'noseworkEllie', ...steps);
  };
  /** Opens her scavenge with one card of Mushrooms face up, first. */
  function mushroomsUp(s: GameState): GameState {
    const t = run(s, { type: 'scavenge', hikerId: 'noseworkEllie' });
    t.scavenge!.cards[0] = {
      type: 'resource',
      rarity: 'common',
      node: 'forest',
      resources: ['mushroom'],
      flipped: false,
    };
    return run(t, { type: 'scavengeFlip', cards: [0] });
  }

  it('Truffle Hunter: Mushrooms on cards from nodes that aren’t Forest, 10% to 25%', () => {
    for (const l of [1, 2, 3, 4]) {
      const s = toLevel(
        ellie('noseworkEllie-scavenger'),
        'noseworkEllie',
        'noseworkEllie-scavenger-t1',
        l,
      );
      expect(scavengeSetup(s, hiker(s, 'noseworkEllie')).resourceSwap).toEqual({
        resource: 'mushroom',
        chance: B.noseworkEllie.truffleHunter.chance[l - 1],
        byNode: true,
      });
    }
    const s = ellie('noseworkEllie-scavenger');
    withNumbers(B.noseworkEllie.truffleHunter.chance, [1, 1, 1, 1], () => {
      s.section.tiles.L!.nodes = [{ type: 'river', revealed: true }];
      const setup = scavengeSetup(s, hiker(s, 'noseworkEllie'));
      for (let seed = 1; seed <= 20; seed++) {
        const card = dealCard(seedRng(seed), setup);
        if (card.type === 'resource' && !card.empty) expect(card.resources).toEqual(['mushroom']);
      }
    });
  });

  it('Truffle Hunter II: Mushrooms ×1.5 / ×2 as likely; level 3: +1 Appetite after taking them', () => {
    for (const l of [1, 2, 3]) {
      const s = ellie('noseworkEllie-scavenger', 'noseworkEllie-scavenger-t2');
      toLevel(s, 'noseworkEllie', 'noseworkEllie-scavenger-t2', l);
      const mine = scavengeSetup(s, hiker(s, 'noseworkEllie')).resourceWeight?.mushroom ?? 1;
      const theirs = scavengeSetup(s, hiker(s, 'wyatt')).resourceWeight?.mushroom ?? 1;
      expect(mine / theirs).toBeCloseTo(B.noseworkEllie.truffleHunterII.weight[l - 1]!);
      const after = run(mushroomsUp(s), { type: 'scavengeTake', card: 0 });
      expect(hiker(after, 'noseworkEllie').stats.appetite).toBe(
        4 + B.noseworkEllie.truffleHunterII.appetite[l - 1]!,
      );
    }
  });

  it('Truffle Hunter III: Mushrooms in pairs (level 3: or threes); level 2: keep 1 more card, once', () => {
    for (const l of [1, 2, 3]) {
      const s = ellie(
        'noseworkEllie-scavenger',
        'noseworkEllie-scavenger-t2',
        'noseworkEllie-scavenger-t3',
      );
      toLevel(s, 'noseworkEllie', 'noseworkEllie-scavenger-t3', l);
      const T = B.noseworkEllie.truffleHunterIII;
      expect(scavengeSetup(s, hiker(s, 'noseworkEllie')).multiply).toEqual({
        resource: 'mushroom',
        chance: T.chance[l - 1],
        x2: 1 - T.threes[l - 1]!,
      });
      const after = run(mushroomsUp(s), { type: 'scavengeTake', card: 0 });
      expect(!!after.scavenge, `${l}`).toBe(T.keep[l - 1]! > 0);
      if (after.scavenge) expect(after.scavenge.keeps).toBe(T.keep[l - 1]);
    }
    const s = ellie(
      'noseworkEllie-scavenger',
      'noseworkEllie-scavenger-t2',
      'noseworkEllie-scavenger-t3',
    );
    withNumbers(B.noseworkEllie.truffleHunterIII.chance, [1, 1, 1], () => {
      s.section.tiles.L!.nodes = [{ type: 'forest', revealed: true }];
      const setup = scavengeSetup(s, hiker(s, 'noseworkEllie'));
      const sizes = new Set<number>();
      for (let seed = 1; seed <= 40; seed++) {
        const card = dealCard(seedRng(seed), { ...setup, resourceWeight: { mushroom: 1000 } });
        if (!card.empty && card.resources?.every((r) => r === 'mushroom'))
          sizes.add(card.resources.length);
      }
      expect([...sizes]).toEqual([2]);
    });
  });

  it('Truffle Food: her recipe at each level, Tier I food, crafted with its Quality', () => {
    const want = [
      [2, 1, 1],
      [1, 2, 1],
      [1, 2, 2],
      [0, 3, 2],
    ];
    for (const l of [1, 2, 3, 4]) {
      const s = toLevel(ellie('noseworkEllie-chef'), 'noseworkEllie', 'noseworkEllie-chef-t1', l);
      const [r] = stepRecipesFor(s, hiker(s, 'noseworkEllie'));
      const [mf, m, q] = want[l - 1]!;
      expect(r).toMatchObject({ id: 'truffleFood', type: 'food', tier: 1, quality: q });
      expect(r!.recipe).toEqual([
        ...(mf ? [{ n: mf, ids: ['meat', 'fish'] }] : []),
        { n: m, ids: ['mushroom'] },
        { n: 1, ids: ['oil'] },
      ]);
    }
    const s = ellie('noseworkEllie-chef');
    Object.assign(hiker(s, 'noseworkEllie').inventory.resources, { fish: 2, mushroom: 1, oil: 1 });
    const craft: Action = {
      type: 'craft',
      hikerId: 'noseworkEllie',
      itemType: 'food',
      stepRecipe: 'truffleFood',
    };
    expect(validateAction(s, { ...craft, hikerId: 'wyatt' })).toMatch(/doesn’t know/);
    const after = run(s, craft);
    expect(after.crafting).toMatchObject({ type: 'food', tier: 1 });
    const left = hiker(after, 'noseworkEllie').inventory.resources;
    expect([left.fish ?? 0, left.mushroom ?? 0, left.oil ?? 0]).toEqual([0, 0, 0]);
  });

  it('Truffle Food II: Tier II, whatever her craft tier; III: both recipes +1 / +2 Quality', () => {
    const s = ellie('noseworkEllie-chef', 'noseworkEllie-chef-t2');
    expect(craftTier(s, hiker(s, 'noseworkEllie'), 'food')).toBe(1);
    const [, two] = stepRecipesFor(s, hiker(s, 'noseworkEllie'));
    expect(two).toMatchObject({ id: 'truffleFoodII', tier: 2, quality: 1 });
    Object.assign(hiker(s, 'noseworkEllie').inventory.resources, { meat: 3, mushroom: 2, oil: 1 });
    const after = run(s, {
      type: 'craft',
      hikerId: 'noseworkEllie',
      itemType: 'food',
      stepRecipe: 'truffleFoodII',
    });
    expect(after.crafting?.tier).toBe(2);
    for (const l of [1, 2]) {
      learn(s, 'noseworkEllie', ...(l === 1 ? ['noseworkEllie-chef-t3'] : []));
      toLevel(s, 'noseworkEllie', 'noseworkEllie-chef-t3', l);
      const extra = B.noseworkEllie.truffleFoodIII.quality[l - 1]!;
      expect(stepRecipesFor(s, hiker(s, 'noseworkEllie')).map((r) => r.quality)).toEqual([
        1 + extra,
        1 + extra,
      ]);
    }
  });

  it('Nose for Trouble: Duke’s path, around Ellie', () => {
    const s = trailGame([['noseworkEllie', 'duke-scout']]);
    expect(hiker(s, 'noseworkEllie').trails?.learned).toEqual(['duke-scout-t1']);
    place(s, 'noseworkEllie', 'L');
    for (const id of ['M', 'R']) s.section.tiles[id]!.quiet = true;
    withNumbers(B.noseForTrouble.chance, [1, 1, 1, 1], () => firePhaseStart(s));
    expect(s.section.tiles.M?.scan?.nose).toBeTruthy();
    expect(s.section.tiles.R?.scan).toBeUndefined();
  });
});

// ── Agility Finn ────────────────────────────────────────────────────────────

describe('Agility Finn', () => {
  const finn = (path: string, ...steps: string[]) => {
    const s = trailGame([['agilityFinn', path], 'wyatt']);
    for (const id of ['agilityFinn', 'wyatt']) place(s, id, 'T', { energy: 8, appetite: 8 });
    return learn(s, 'agilityFinn', ...steps);
  };

  it('Dogility: after a challenge, a chance of another move, once / twice / three times a phase', () => {
    for (const l of [1, 2, 3, 4]) {
      const s = toLevel(finn('agilityFinn-trekker'), 'agilityFinn', 'agilityFinn-trekker-t1', l);
      hiker(s, 'agilityFinn').acted = true;
      played(s, 'T', 1);
      withNumbers(B.agilityFinn.dogility.chance, [1, 1, 1, 1], () => {
        for (let i = 0; i < 4; i++) {
          fireChallengeResult(s, 'T', { passed: i % 2 === 0, hikerIds: ['agilityFinn'] });
        }
      });
      delete s.challenge;
      let t = s;
      const most = B.agilityFinn.dogility.perPhase[l - 1]!;
      for (let i = 0; i < most; i++) {
        expect(freeMoveFor(t, hiker(t, 'agilityFinn'), 'L'), `${l} ${i}`).toBeDefined();
        t = run(t, { type: 'move', hikerId: 'agilityFinn', toTileId: i % 2 ? 'T' : 'L' });
      }
      expect(freeMoveFor(t, hiker(t, 'agilityFinn'), 'T')).toBeUndefined();
    }
    // The chance, with a fixed seed, and none after an opportunity.
    const s = finn('agilityFinn-trekker');
    played(s, 'T', 1, 'opportunity');
    withNumbers(B.agilityFinn.dogility.chance, [1], () =>
      fireChallengeResult(s, 'T', { passed: true, hikerIds: ['agilityFinn'] }),
    );
    delete s.challenge;
    expect(freeMoveFor(s, hiker(s, 'agilityFinn'), 'L')).toBeUndefined();
    let earned = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const t = trailGame([['agilityFinn', 'agilityFinn-trekker']], { seed });
      played(t, 'T', 1);
      fireChallengeResult(t, 'T', { passed: true, hikerIds: ['agilityFinn'] });
      if (freeMoveFor(t, hiker(t, 'agilityFinn'), 'L')) earned++;
    }
    expect(earned).toBeGreaterThan(2);
    expect(earned).toBeLessThan(25);
  });

  it('Dogility II: that move costs no Appetite', () => {
    const s = finn('agilityFinn-trekker', 'agilityFinn-trekker-t2');
    hiker(s, 'agilityFinn').acted = true;
    played(s, 'T', 1);
    withNumbers(B.agilityFinn.dogility.chance, [1], () =>
      fireChallengeResult(s, 'T', { passed: true, hikerIds: ['agilityFinn'] }),
    );
    delete s.challenge;
    expect(moveCost(s, 'agilityFinn', 'L')?.appetite).toBe(0);
    const after = run(s, { type: 'move', hikerId: 'agilityFinn', toTileId: 'L' });
    expect(hiker(after, 'agilityFinn').stats.appetite).toBe(8);
  });

  it('Heel: once a day, for 3 / 2 / 1 Appetite and his turn, Finn goes to any human', () => {
    for (const l of [1, 2, 3]) {
      const s = finn('agilityFinn-trekker', 'agilityFinn-trekker-t2', 'agilityFinn-trekker-t3');
      toLevel(s, 'agilityFinn', 'agilityFinn-trekker-t3', l);
      place(s, 'wyatt', 'C');
      expect(validateAction(s, ability('agilityFinn', 'agilityFinnHeel', 'L'))).toMatch(/Choose/);
      const after = run(s, ability('agilityFinn', 'agilityFinnHeel', 'C'));
      const f = hiker(after, 'agilityFinn');
      expect(f.tileId).toBe('C');
      expect(f.acted).toBe(true);
      expect(f.stats.appetite).toBe(8 - B.agilityFinn.heel.appetite[l - 1]!);
    }
  });

  it('Speed Racer: Finn 10% / 20% / 30% faster in Dodge; II: those with him / everyone, always', () => {
    for (const l of [1, 2, 3]) {
      const s = toLevel(
        finn('agilityFinn-challenger'),
        'agilityFinn',
        'agilityFinn-challenger-t1',
        l,
      );
      const n = B.agilityFinn.speedRacer.faster[l - 1]!;
      expect(dodgeSpeeds(s, [hiker(s, 'agilityFinn'), hiker(s, 'wyatt')])).toEqual({
        agilityFinn: n,
      });
    }
    const s = finn('agilityFinn-challenger', 'agilityFinn-challenger-t2');
    const n = B.agilityFinn.speedRacer.faster[0]!;
    expect(dodgeSpeeds(s, [hiker(s, 'agilityFinn'), hiker(s, 'wyatt')])).toEqual({
      agilityFinn: n,
      wyatt: n,
    });
    expect(dodgeSpeeds(s, [hiker(s, 'wyatt')])).toEqual({});
    toLevel(s, 'agilityFinn', 'agilityFinn-challenger-t2', 2);
    expect(dodgeSpeeds(s, [hiker(s, 'wyatt')])).toEqual({ wyatt: n });
    // In Dodge itself: the sprite's top speed.
    const D = BALANCE.minigames.dodge;
    const calm = (x: ReturnType<typeof newDodge>) => ({ ...x, nextAttackAt: Infinity });
    const fast = calm(newDodge({ animal: 'bees', tier: 1, faster: { finn: 0.2 } }, ['finn'], 1));
    const moved = dodgeStep(fast, 1 / 60, { x: 1, y: 0 });
    expect(Math.hypot(moved.vel.x, moved.vel.y)).toBeCloseTo(D.moveSpeed * 1.2);
  });

  it('Speed Racer III: a free Prepare slot in Dodge, alone (level 2: or not)', () => {
    const s = finn(
      'agilityFinn-challenger',
      'agilityFinn-challenger-t2',
      'agilityFinn-challenger-t3',
    );
    const f = hiker(s, 'agilityFinn');
    const w = hiker(s, 'wyatt');
    expect(freePrepareSlots(s, [f], 'dodge')?.count).toBe(B.agilityFinn.speedRacerIII.slots);
    expect(freePrepareSlots(s, [f, w], 'dodge')).toBeUndefined();
    expect(freePrepareSlots(s, [f], 'traildle')).toBeUndefined();
    toLevel(s, 'agilityFinn', 'agilityFinn-challenger-t3', 2);
    expect(freePrepareSlots(s, [f, w], 'dodge')?.count).toBe(B.agilityFinn.speedRacerIII.slots);
  });

  it('Be Sexy: 3 / 2 / 1 Energy and his turn for 1 cap; II: 2 / 3 caps; III: more below 5 (level 3: at 10 too)', () => {
    const caps = (s: GameState) =>
      run(s, ability('agilityFinn', 'agilityFinnBeSexy')).caps - s.caps;
    for (const l of [1, 2, 3]) {
      const s = toLevel(
        finn('agilityFinn-moneymaker'),
        'agilityFinn',
        'agilityFinn-moneymaker-t1',
        l,
      );
      const after = run(s, ability('agilityFinn', 'agilityFinnBeSexy'));
      expect(after.caps - s.caps).toBe(B.agilityFinn.beSexy.caps);
      expect(hiker(after, 'agilityFinn').stats.energy).toBe(
        8 - B.agilityFinn.beSexy.energy[l - 1]!,
      );
      expect(hiker(after, 'agilityFinn').acted).toBe(true);
    }
    const s = finn('agilityFinn-moneymaker', 'agilityFinn-moneymaker-t2');
    expect(caps(s)).toBe(B.agilityFinn.beSexyII.caps[0]);
    toLevel(s, 'agilityFinn', 'agilityFinn-moneymaker-t2', 2);
    expect(caps(s)).toBe(B.agilityFinn.beSexyII.caps[1]);
    learn(s, 'agilityFinn', 'agilityFinn-moneymaker-t3');
    const T = B.agilityFinn.beSexyIII;
    for (const l of [1, 2, 3]) {
      toLevel(s, 'agilityFinn', 'agilityFinn-moneymaker-t3', l);
      place(s, 'agilityFinn', 'T', { energy: T.below - 1 });
      expect(caps(s)).toBe(B.agilityFinn.beSexyII.caps[1]! + T.more[l - 1]!);
      place(s, 'agilityFinn', 'T', { energy: T.atOrAbove });
      expect(caps(s)).toBe(B.agilityFinn.beSexyII.caps[1]! + (l >= T.atFrom ? T.more[l - 1]! : 0));
      place(s, 'agilityFinn', 'T', { energy: T.below });
      expect(caps(s)).toBe(B.agilityFinn.beSexyII.caps[1]);
    }
  });
});

describe('group B: CHALLENGES is in reach', () => {
  it('has a plain challenge card and an opportunity for the tests above', () => {
    expect(CHALLENGES.some((c) => c.kind === 'challenge')).toBe(true);
    expect(Object.values(CARDS).some((c) => c.kind === 'opportunity')).toBe(true);
  });
});
