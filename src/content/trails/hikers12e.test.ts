/** Phase 12e (42-phase-12e.md, sections 11, 12 and 20): the new trees, the catalogues, old saves. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { applyAction } from '../../engine/applyAction';
import { gainResources } from '../../engine/effects';
import { resourceLimit } from '../../engine/inventory';
import { craftSetup, craftTier, dealCraft } from '../../engine/items/craft';
import { makeItem } from '../../engine/items/make';
import { deserialize, serialize } from '../../engine/save';
import { scavengeSetup } from '../../engine/scavenge/setup';
import { dealCards } from '../../engine/scavenge/deal';
import { seedRng } from '../../engine/rng';
import { hiker, place, run, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { GameState } from '../../engine/types';
import { CHALLENGES } from '../challenges';
import { atLevel, HIKER_TREES, levelCount, STEPS } from './trees';

const B = BALANCE.trails;

function learn(s: GameState, hikerId: string, ...stepIds: string[]): GameState {
  for (const id of stepIds) learnStep(s, hiker(s, hikerId), id);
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

describe('every new step, written out (section 11 and 20)', () => {
  it('every step’s text at every level (snapshot), and its new parts are in its words', () => {
    const rows: string[] = [];
    for (const id of ['duke', 'brutus', 'mom']) {
      for (const tree of HIKER_TREES.find((h) => h.hikerId === id)!.trees) {
        for (const step of tree.steps) {
          for (let l = 1; l <= levelCount(step); l++) {
            const w = atLevel(step, l);
            const words = [w.text, w.on, w.off].filter(Boolean).join(' / ');
            rows.push(`${step.name} ${l}: ${words}`);
            for (const c of w.changed ?? []) expect(words, `${step.id} ${l}`).toContain(c);
          }
        }
      }
    }
    expect(rows).toMatchSnapshot();
  });

  it('no step reads “As …” any more; every upgrade marks what it adds', () => {
    for (const { step } of STEPS.values()) {
      for (let l = 1; l <= levelCount(step); l++) {
        const w = atLevel(step, l);
        for (const t of [w.text, w.on, w.off]) expect(t ?? '', step.id).not.toMatch(/^As /);
      }
      if (step.step === 'upgrade') expect(step.changed?.length, step.id).toBeGreaterThan(0);
    }
  });

  it('Gdog’s Tailor Path says Seamstress; Wink’s Smith Path crafts tools', () => {
    expect(STEPS.get('gdog-tailor-t3')?.step.name).toBe('Master Seamstress');
    expect(STEPS.get('wink-smith-t1')?.step.text).toBe(
      'Wink can craft Tier II tools at Quality 2 or less.',
    );
    // Since Dec 9 (58, section 8) Wink has Erin's shelter path again, in place of Packer.
    expect(STEPS.get('wink-architect-t1')?.step.text).toBe(
      'Wink can craft Tier II shelters at Quality 2 or less.',
    );
    expect(STEPS.has('mom-trekker-t1')).toBe(false);
  });
});

describe('Duke', () => {
  it('Delicate II: when Duke scavenges, Abundance can go up instead of dropping', () => {
    withNumbers(B.delicate.keep, [1, 1, 1], () => {
      let s = learn(trailGame([['duke', 'duke-naturalist']]), 'duke', 'duke-naturalist-t2');
      place(s, 'duke', 'L');
      s.abundance = 10;
      s.debugDeal = ['resource'];
      s = run(
        s,
        { type: 'scavenge', hikerId: 'duke' },
        { type: 'scavengeFlip', cards: [0] },
        { type: 'scavengeTake', card: 0 },
      );
      expect(s.abundance).toBe(10 + B.delicateII.rise[0]!);
    });
  });

  it('Nose for Trouble marks only tiles with no challenge', () => {
    withNumbers(B.noseForTrouble.chance, [1, 1, 1, 1], () => {
      const s = trailGame([['duke', 'duke-scout']]);
      delete s.noChallenges;
      const challenge = CHALLENGES.find((c) => !c.minigame && c.tier === 1)!;
      s.section.tiles.L!.revealedCard = { cardId: challenge.id, tier: 1, scale: 1, hidden: true };
      s.section.tiles.M!.quiet = true;
      const after = run(s, { type: 'endPhase' });
      expect(after.section.tiles.L!.scan).toBeUndefined();
      expect(after.section.tiles.M!.scan).toEqual({ has: false, nose: true });
    });
  });

  it('Middle Red: the room follows Cody’s tile', () => {
    const s = learn(trailGame([['duke', 'duke-packer'], 'cody']), 'duke', 'duke-packer-t2');
    place(s, 'duke', 'L');
    place(s, 'cody', 'L');
    const near = resourceLimit(s, hiker(s, 'duke'));
    place(s, 'cody', 'M');
    const apart = resourceLimit(s, hiker(s, 'duke'));
    expect(near - apart).toBe(B.middleRedII.resources[0]);
    // Leaving Cody's tile over the limit: he keeps it all, but can't take more.
    place(s, 'cody', 'L');
    hiker(s, 'duke').inventory.resources = { wood: near };
    place(s, 'cody', 'M');
    gainResources(s, hiker(s, 'duke'), ['stone'], 'test');
    expect(hiker(s, 'duke').inventory.resources).toEqual({ wood: near });
  });
});

describe('Brutus', () => {
  it('Chaotic Crafter III: cards that changed type get their bonus', () => {
    const s = learn(
      trailGame([['brutus', 'brutus-crafter']]),
      'brutus',
      'brutus-crafter-t2',
      'brutus-crafter-t3',
    );
    const setup = craftSetup(s, hiker(s, 'brutus'), 'tool');
    expect(setup.otherType).toEqual({
      chance: B.chaoticCrafterII.chance[0],
      quality: B.chaoticCrafterIII.quality[0],
      tiers: B.chaoticCrafterIII.tiers[0],
    });
    const deal = dealCraft(s, 'tool', 1, {
      ...setup,
      otherType: { chance: 1, quality: 5, tiers: 0 },
    });
    expect(deal.every((c) => c.changed)).toBe(true);
    expect(deal.some((c) => c.quality === 5)).toBe(true);
  });

  it('Lost III: switched cards become the level’s card', () => {
    const s = learn(
      trailGame([['brutus', 'brutus-scavenger']]),
      'brutus',
      'brutus-scavenger-t2',
      'brutus-scavenger-t3',
      'brutus-scavenger-t3',
    );
    place(s, 'brutus', 'L');
    const setup = scavengeSetup(s, hiker(s, 'brutus'));
    expect(setup.lost?.becomes).toBe('pickOfTheWild');
    const cards = dealCards(seedRng(3), {
      ...setup,
      lost: { chance: 1, becomes: 'pickOfTheWild' },
    });
    expect(cards.every((c) => c.lost && c.type === 'pickOfTheWild')).toBe(true);
  });

  it('Confused III shares with the hikers on his tile', () => {
    withNumbers(B.confused.chance, [1, 1, 1, 1], () => {
      const s = learn(
        trailGame([['brutus', 'brutus-jack'], 'finn', 'ellie']),
        'brutus',
        'brutus-jack-t2',
        'brutus-jack-t2',
        'brutus-jack-t3',
        'brutus-jack-t3',
      );
      for (const id of ['brutus', 'finn', 'ellie'])
        place(s, id, 'L', { energy: 5, appetite: 5, morale: 5 });
      const after = run(s, { type: 'endPhase' });
      const total = (id: string) => {
        const h = hiker(after, id).stats;
        return h.energy + h.appetite + h.morale;
      };
      const n = B.confusedII.amount[1] ?? 2;
      expect(total('brutus')).toBeGreaterThanOrEqual(15 + n);
      expect(total('finn')).toBeGreaterThanOrEqual(15 + n);
      expect(total('ellie')).toBeGreaterThanOrEqual(15 + n);
    });
  });
});

describe('Mom', () => {
  it('Dog Mom at 50%: sometimes, not always', () => {
    let got = 0;
    for (let seed = 1; seed <= 30; seed++) {
      let s = trailGame(['mom', 'finn'], { seed });
      s.rng = seedRng(seed);
      place(s, 'mom', 'L');
      place(s, 'finn', 'L');
      s.debugDeal = ['resource'];
      s = run(
        s,
        { type: 'scavenge', hikerId: 'finn' },
        { type: 'scavengeFlip', cards: [0] },
        { type: 'scavengeTake', card: 0 },
      );
      if (Object.keys(hiker(s, 'mom').inventory.resources).length) got += 1;
    }
    expect(got).toBeGreaterThan(5);
    expect(got).toBeLessThan(25);
  });

  it('Travel Planner: random resources when the party enters a new biome', () => {
    const s = trailGame([['mom', 'mom-packer']]);
    const count = Object.values(hiker(s, 'mom').inventory.resources).reduce<number>(
      (n, c) => n + (c ?? 0),
      0,
    );
    expect(count).toBe(B.travelPlanner.resources[0]);
  });
});

describe('the catalogues (section 12)', () => {
  it('the carrier crafts its type one tier higher, at Quality 2 or less, and two don’t stack', () => {
    const s = trailGame(['finn', 'ellie']);
    const finn = hiker(s, 'finn');
    expect(craftTier(s, finn, 'tool')).toBe(1);
    finn.inventory.bag.push(makeItem(s, 'homeDepotCatalogue', { quality: 3 }));
    expect(craftTier(s, finn, 'tool')).toBe(2);
    expect(craftTier(s, finn, 'food')).toBe(1);
    expect(craftSetup(s, finn, 'tool').limit(2)).toBe(BALANCE.items.catalogue.quality);
    finn.inventory.bag.push(makeItem(s, 'homeDepotCatalogue', { quality: 3 }));
    expect(craftTier(s, finn, 'tool')).toBe(2);
    // Only the hiker carrying it.
    expect(craftTier(s, hiker(s, 'ellie'), 'tool')).toBe(1);
  });

  it('Gdog with Artisan Chef and a Cook Book crafts Tier III food', () => {
    const s = trailGame([['gdog', 'gdog-chef']]);
    const gdog = hiker(s, 'gdog');
    expect(craftTier(s, gdog, 'food')).toBe(2);
    gdog.inventory.bag.push(makeItem(s, 'cookBook', { quality: 3 }));
    expect(craftTier(s, gdog, 'food')).toBe(3);
  });
});

describe('old saves (section 20)', () => {
  it('points spent on Wink’s Architect, Gdog’s Short and Mom’s paths come back, with a log line', () => {
    const s = trailGame([
      ['grandpaWink', 'wink-leader'],
      ['mom', 'mom-merchant'],
    ]);
    const old = JSON.parse(serialize(s));
    old.saveVersion = 30;
    const wink = old.hikers.find((h: { id: string }) => h.id === 'grandpaWink');
    const mom = old.hikers.find((h: { id: string }) => h.id === 'mom');
    wink.trails.learned = ['wink-leader-t1', 'wink-architect-t1'];
    mom.trails.learned = ['mom-merchant-t1', 'mom-trekker-t1'];
    old.party = { xp: 0, level: 3, points: 0 };
    const learned = (hikerId: string, stepId: string, cost: number) => ({
      kind: 'learned',
      hikerId,
      stepId,
      cost,
      id: old.nextEventId++,
      day: 1,
      phase: 'night',
    });
    old.log.push(
      learned('grandpaWink', 'wink-architect-t1', 2),
      learned('mom', 'mom-trekker-t1', 2),
    );
    const loaded = deserialize(JSON.stringify(old));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const st = loaded.state;
    expect(hiker(st, 'grandpaWink').trails?.learned).toEqual(['wink-leader-t1']);
    expect(hiker(st, 'mom').trails?.learned).toEqual(['mom-merchant-t1']);
    expect(st.party?.points).toBe(4);
    expect(st.log.filter((e) => e.kind === 'trait' && e.trait === 'Skill Trails')).toHaveLength(2);
    // It plays on.
    expect(() => applyAction(st, { type: 'endPhase' })).not.toThrow();
  });
});
