/**
 * The Nov 26 evening challenge reset (docs/design/24-challenges-reset.md,
 * sections 1 to 3; 25-challenges-on-the-map.md, sections 4 and 6): the new
 * costs pay and refuse correctly, the punishments take what they say, and
 * the backup rule turns what's missing into Energy (and below 0, an injury).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { P, PX, X, listed, opt, res } from '../../content/cardBuilders';
import { CARDS } from '../../content/challenges';
import { validateAction } from '../applyAction';
import { fixtureGame, hiker, place, run } from '../test/fixtures';
import type { Action, ChallengeSection, GameState, Gift, ResourceId } from '../types';
import { applyEffects, type Shortfall } from './applyEffects';
import { rangeAt } from './rolls';
import type { CardDef, ChallengeDef, Effect } from './types';

/**
 * Test-only cards for costs no card in the list uses (Big stacks, Mixed bag,
 * and Variety: Snagged Pack's old cost, from before it became a minigame).
 */
const EXTRA: ChallengeDef[] = [
  listed({
    name: 'Test Variety',
    art: false,
    tier: 1,
    nodes: 'any',
    scope: 'each',
    rolls: { n: X(2, 2) },
    cost: [opt(res('n', undefined, { distinct: true }))],
    costText: ['Spend 1 each of {n} different resources (patch it).'],
    penalty: [P.random],
    penaltyText: ['If failed: lose {x} random resources (they fall out).'],
  }),
  listed({
    name: 'Test Big Stacks',
    art: false,
    tier: 1,
    nodes: 'any',
    scope: 'each',
    cost: [opt(res(1, undefined, { bigStacks: true }))],
    costText: ['Spend 1 of every resource you have 3 or more of.'],
    penalty: [P.energy],
    penaltyText: ['If failed: lose {x} Energy.'],
  }),
  listed({
    name: 'Test Mixed Bag',
    art: false,
    tier: 1,
    nodes: 'any',
    scope: 'each',
    cost: [opt(res(2, undefined, { mixedBag: true }))],
    costText: ['Spend 1 from each of 2 different categories.'],
    penalty: [P.energy],
    penaltyText: ['If failed: lose {x} Energy.'],
  }),
];
beforeAll(() => {
  for (const c of EXTRA) (CARDS as Record<string, CardDef>)[c.id] = c;
});
afterAll(() => {
  for (const c of EXTRA) delete (CARDS as Record<string, CardDef>)[c.id];
});

/** Ash (and Birch) on L with these packs, and a card open there. */
function opened(
  cardId: string,
  packs: { ash?: Partial<Record<ResourceId, number>>; birch?: Partial<Record<ResourceId, number>> },
  tier?: number,
): GameState {
  const s = fixtureGame({ seed: 3, challenges: true });
  place(s, 'ash', 'L');
  place(s, 'birch', 'L');
  hiker(s, 'ash').inventory.resources = { ...(packs.ash ?? {}) };
  hiker(s, 'birch').inventory.resources = { ...(packs.birch ?? {}) };
  return run(s, {
    type: 'debug',
    op: { kind: 'openChallenge', cardId, tileId: 'L', ...(tier ? { tier } : {}) },
  });
}

const gift = (from: string, resource: string, count = 1): Gift => ({
  kind: 'resource',
  req: 0,
  from,
  resource,
  count,
});
const pays = (hikerId: string, ...gifts: Gift[]): ChallengeSection => ({
  hikerId,
  pay: true,
  option: 0,
  gifts,
});
const fails = (hikerId: string): ChallengeSection => ({ hikerId, pay: false, gifts: [] });
const resolve = (...sections: ChallengeSection[]): Action => ({
  type: 'resolveChallenge',
  sections,
});
/** Why an each-hiker card's resolve is refused (Birch takes the punishment). */
const why = (s: GameState, ...gifts: Gift[]) =>
  validateAction(s, resolve(pays('ash', ...gifts), fails('birch')));

describe('the new costs (24-challenges-reset.md, section 3)', () => {
  it('your most: X of the resource the hiker has the most of', () => {
    const s = opened('blisters', { ash: { fish: 3, wood: 1 }, birch: { wood: 2 } });
    expect(why(s, gift('ash', 'wood'))).toMatch(/doesn’t fit/);
    expect(why(s, gift('ash', 'fish'))).toBeNull();
    // Others can chip in the judged hiker's most.
    expect(why(s, gift('birch', 'fish'))).toMatch(/doesn’t have/);
    const after = run(s, resolve(pays('ash', gift('ash', 'fish')), fails('birch')));
    expect(hiker(after, 'ash').inventory.resources.fish).toBe(2);
  });

  it('your most on a party card: the party’s most on this tile, 1 for each hiker here', () => {
    const s = opened('thirsty-trail', { ash: { fish: 2, wood: 1 }, birch: { fish: 1, salt: 2 } });
    const party = (...gifts: Gift[]) => validateAction(s, resolve({ pay: true, option: 0, gifts }));
    expect(party(gift('birch', 'salt', 2))).toMatch(/doesn’t fit/);
    expect(party(gift('ash', 'fish'), gift('birch', 'fish'))).toBeNull();
  });

  it('singles: every resource the hiker has exactly 1 of (at least 1)', () => {
    const s = opened('black-cat', { ash: { wood: 1, clay: 1, fish: 3 }, birch: { fish: 2 } });
    expect(why(s, gift('ash', 'wood'))).toMatch(/1 more/);
    expect(why(s, gift('ash', 'fish'))).toMatch(/doesn’t fit/);
    expect(why(s, gift('ash', 'wood'), gift('ash', 'clay'))).toBeNull();
    // Birch has no singles: nothing fits, so this way can't be paid.
    expect(validateAction(s, resolve(fails('ash'), pays('birch', gift('birch', 'fish'))))).toMatch(
      /doesn’t fit/,
    );
  });

  it('big stacks: 1 of every resource the hiker has 3 or more of', () => {
    const s = opened('test-big-stacks', { ash: { wood: 3, fish: 4, clay: 2 } });
    expect(why(s, gift('ash', 'clay'))).toMatch(/doesn’t fit/);
    expect(why(s, gift('ash', 'wood', 2))).toMatch(/different/);
    expect(why(s, gift('ash', 'wood'), gift('ash', 'fish'))).toBeNull();
  });

  it('a matching set, and variety: 1 each of X different resources', () => {
    const s = opened('test-variety', { ash: { wood: 3, clay: 1 } });
    const n = s.challenge!.rolls.x.n!;
    expect(n).toBe(2);
    expect(why(s, gift('ash', 'wood', 2))).toMatch(/different/);
    expect(why(s, gift('ash', 'wood'), gift('ash', 'clay'))).toBeNull();
  });

  it('mixed bag: 1 from each of X different categories (Wood and Metal count for either of theirs)', () => {
    const s = opened('test-mixed-bag', { ash: { wood: 1, metal: 1, stone: 1, clay: 1 } });
    // Wood (Fire) and Metal (Building): fine.
    expect(why(s, gift('ash', 'wood'), gift('ash', 'metal'))).toBeNull();
    // Stone and Clay are both only Building.
    expect(why(s, gift('ash', 'stone'), gift('ash', 'clay'))).toMatch(/different category/);
  });

  it('picked from your packs: Fox picks resources the hikers here carry', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = opened('fox-with-a-specific-taste', {
        ash: { wood: 2, shell: 1 },
        birch: { fish: 1, salt: 1 },
      });
      for (const id of s.challenge!.rolls.options ?? [])
        expect(['wood', 'shell', 'fish', 'salt']).toContain(id);
      expect(s.challenge!.rolls.options).toHaveLength(3);
      void seed;
    }
  });

  it('a category: any mix of its resources', () => {
    const s = opened('rolled-ankle', { ash: { moss: 1, fur: 1, wood: 2 } });
    expect(why(s, gift('ash', 'wood', 2))).toMatch(/doesn’t fit/);
    expect(why(s, gift('ash', 'moss'), gift('ash', 'fur'))).toBeNull();
  });
});

describe('the punishments and the shortfall penalty (24, section 2; 47, section 1.2)', () => {
  const card = { name: 'Test' };
  /** Applies a punishment to Ash at a tier, with the shortfall penalty. */
  function punish(
    effects: Effect[],
    pack: Partial<Record<ResourceId, number>>,
    {
      tier = 1,
      x = 2,
      energy = 5,
      morale = 5,
      appetite = 5,
      sf,
    }: {
      tier?: number;
      x?: number;
      energy?: number;
      morale?: number;
      appetite?: number;
      sf?: Shortfall;
    } = {},
  ) {
    const s = fixtureGame({ seed: 1 });
    const ash = hiker(s, 'ash');
    ash.inventory.resources = { ...pack };
    ash.stats.energy = energy;
    ash.stats.morale = morale;
    ash.stats.appetite = appetite;
    const shortfall = sf ?? { tier, hit: new Set<string>(), injured: new Set<string>() };
    applyEffects(
      s,
      {
        card,
        source: { kind: 'other' },
        tileId: ash.tileId,
        targets: [ash],
        onTile: [ash],
        rolls: { x: { x }, y: {}, includes: {}, luck: 0 },
        tier,
        shortfall,
      },
      effects,
    );
    const lines = s.log.filter((e) => e.kind === 'shortfall');
    return { s, ash: hiker(s, 'ash'), injured: shortfall.injured, lines };
  }

  it('the punishment table: X by tier, and Tiers IV and V scale Tier III up', () => {
    const x = PX();
    expect(rangeAt(x, 1, 1)).toEqual([1, 2]);
    expect(rangeAt(x, 1, 2)).toEqual([2, 3]);
    expect(rangeAt(x, 1, 3)).toEqual([3, 4]);
    const T = BALANCE.challenges.tierScale;
    expect(rangeAt(x, 1, 4)).toEqual([Math.round(3 * T), Math.round(4 * T)]);
    // A cost number scales from the card's "From" tier.
    expect(rangeAt({ roll: 'x', range: [2, 2] }, 2, 3)).toEqual([3, 3]);
  });

  it('a category: X of it; short, it takes what there is and adds the tier penalty', () => {
    const r = punish([P.category('food')], { fish: 1, wood: 3 });
    expect(r.ash.inventory.resources.fish).toBeUndefined();
    expect(r.ash.inventory.resources.wood).toBe(3);
    expect(r.ash.stats.energy).toBe(1);
    expect(r.lines).toEqual([
      expect.objectContaining({ what: 'Food', tier: 1, penalty: '−4 Energy', cause: 'Test' }),
    ]);
  });

  it('a hiker with none of a category gets the penalty once, not per missing one', () => {
    expect(punish([P.category('food')], { wood: 3 }, { x: 3 }).ash.stats.energy).toBe(1);
  });

  it('singles, big stacks, your most (half, rounded up; all of it from Tier III)', () => {
    expect(punish([P.singles], { wood: 1, clay: 1, fish: 3 }).ash.inventory.resources).toEqual({
      fish: 3,
    });
    expect(punish([P.bigStacks], { wood: 3, fish: 5, clay: 2 }).ash.inventory.resources).toEqual({
      wood: 2,
      fish: 4,
      clay: 2,
    });
    expect(punish([P.most], { fish: 5, wood: 2 }).ash.inventory.resources).toEqual({
      fish: 2,
      wood: 2,
    });
    expect(punish([P.most], { fish: 5, wood: 2 }, { tier: 3 }).ash.inventory.resources).toEqual({
      wood: 2,
    });
  });

  it('a punishment that takes nothing at all is a shortfall', () => {
    expect(punish([P.singles], { fish: 3 }).ash.stats.energy).toBe(1);
    expect(punish([P.most], {}).lines).toHaveLength(1);
    expect(punish([P.bigStacks], { fish: 1 }).lines).toHaveLength(1);
  });

  it('each tier’s penalty', () => {
    const at = (tier: number) => punish([P.random], {}, { tier, energy: 9 });
    expect(at(1).ash).toMatchObject({ injuries: 0, stats: { energy: 5 } });
    const two = at(2);
    expect(two.ash.stats.energy).toBe(5);
    expect(two.ash.conditions).toEqual([
      expect.objectContaining({ id: 'bleeding', remaining: 2, unit: 'phases' }),
    ]);
    expect(two.lines[0]).toMatchObject({ penalty: '−4 Energy, Bleeding 2 phases' });
    expect(at(3).ash).toMatchObject({ injuries: 1, stats: { energy: 9 } });
    expect(at(4).ash).toMatchObject({ injuries: 1, stats: { energy: 5 } });
    expect(at(4).lines[0]).toMatchObject({ penalty: '1 injury, −4 Energy' });
    expect(at(5).ash.injuries).toBe(2);
    expect(at(5).lines[0]).toMatchObject({ penalty: '2 injuries' });
  });

  it('once per hiker per challenge, across parts and sections', () => {
    const r = punish([P.random, P.category('food'), P.singles], {}, { energy: 9 });
    expect(r.ash.stats.energy).toBe(5);
    expect(r.lines).toHaveLength(1);
    // A second section of the same challenge shares the bookkeeping.
    const sf = { tier: 1, hit: new Set(['ash']), injured: new Set<string>() };
    expect(punish([P.random], {}, { energy: 9, sf }).ash.stats.energy).toBe(9);
  });

  it('not when the punishment took everything it asked', () => {
    const r = punish([P.random, P.category('food')], { wood: 2, fish: 2, salt: 1 });
    expect(r.lines).toEqual([]);
    expect(r.ash.stats.energy).toBe(5);
  });

  it('Morale counts as a shortfall; Appetite and Energy don’t', () => {
    const morale = punish(
      [{ op: 'stat', stat: 'morale', delta: 'x', lose: true }],
      {},
      {
        x: 3,
        morale: 2,
        energy: 9,
      },
    );
    expect(morale.lines[0]).toMatchObject({ what: 'Morale' });
    expect(morale.ash.stats.energy).toBe(5);
    const appetite = punish([P.appetite], {}, { x: 3, appetite: 1, energy: 9 });
    expect(appetite.lines).toEqual([]);
    expect(appetite.ash.stats.energy).toBe(9);
    expect(punish([P.energy], {}, { x: 2, energy: 9 }).lines).toEqual([]);
  });

  it('the Energy floor still turns the penalty’s Energy into one injury at 0', () => {
    // Tier I with 3 Energy: short, loses their 3, and gains the floor's injury.
    const r = punish([P.random], {}, { energy: 3 });
    expect(r.ash.injuries).toBe(1);
    expect(r.injured.has('ash')).toBe(true);
  });

  it('going below 0 Energy is 1 injury instead, once per challenge', () => {
    // Energy 1, lose 4: one injury (the game lifts their stats after it);
    // then the shortfall's 4 and 4 more: no second injury.
    const r = punish([P.energy, P.random, P.energy], {}, { x: 4, energy: 1 });
    expect(r.ash.injuries).toBe(1);
    expect(r.injured.has('ash')).toBe(true);
    expect(r.ash.stats.energy).toBeGreaterThanOrEqual(1);
  });

  it('a cost card’s punishment uses the shortfall penalty when it’s resolved', () => {
    // Variety (Snagged Pack's old card): lose X random resources; Ash has none.
    const s = opened('test-variety', { birch: { wood: 1, clay: 1 } });
    const after = run(
      s,
      resolve(fails('ash'), pays('birch', gift('birch', 'wood'), gift('birch', 'clay'))),
    );
    const line = after.log.find((e) => e.kind === 'shortfall');
    expect(line).toMatchObject({ hikerId: 'ash', what: 'resources' });
  });
});
