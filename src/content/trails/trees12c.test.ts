/** The Phase 12c trees (38-hiker-trees.md): the doc's tests, and the new steps' effects. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { CLASS_IDS } from '../../engine/types';
import { validateAction } from '../../engine/applyAction';
import { craftQuality, craftSetup, ownCraftTier } from '../../engine/items/craft';
import { makeItem } from '../../engine/items/make';
import { seedRng } from '../../engine/rng';
import { scavengeSetup } from '../../engine/scavenge/setup';
import { deserialize, serialize } from '../../engine/save';
import { statMax } from '../../engine/stats';
import { givePoints, hiker, place, run, toNight, trailGame } from '../../engine/test/fixtures';
import { learnStep } from '../../engine/trails';
import type { GameState } from '../../engine/types';
import { isPlayable } from '../roster';
import { treeName } from '../classes';
import { makeWip } from '../wipHiker.testkit';
import { TREES_DEC22 } from './treesDec22';
import { HIKER_TREES, STEPS, stepLevelOf } from './trees';

const B = BALANCE.trails;

function learn(s: GameState, hikerId: string, ...stepIds: string[]): GameState {
  for (const id of stepIds) learnStep(s, hiker(s, hikerId), id);
  return s;
}

describe('every tree (38-hiker-trees.md)', () => {
  it('every hiker with trees: 2 or 3 Paths of 3 or 4 steps (48, section 2), valid classes, a morale type and unique ids', () => {
    // The 17 from Phase 12g, and the Dec 5 hikers after them.
    expect(
      HIKER_TREES.slice(0, 17)
        .map((h) => h.hikerId)
        .sort(),
    ).toEqual(
      [
        'anni',
        'catie',
        'erin',
        'hershal',
        'sinjon',
        'brutus',
        'cody',
        'duke',
        'ellie',
        'finn',
        'gdog',
        'grandpaSherman',
        'grandpaWink',
        'mom',
        'pearl',
        'scarlet',
        'wyatt',
      ].sort(),
    );
    const ids = new Set<string>();
    for (const [i, h] of HIKER_TREES.entries()) {
      expect(h.moraleType, h.hikerId).toBeTruthy();
      // Phase 12g's 17 have 3 Paths of 3 steps.
      if (i < 17) expect(h.trees).toHaveLength(3);
      expect([2, 3], h.hikerId).toContain(h.trees.length);
      for (const t of h.trees) {
        expect(CLASS_IDS).toContain(t.cls);
        if (i < 17) expect(t.steps).toHaveLength(3);
        expect([3, 4], t.id).toContain(t.steps.length);
        // A shared path (Nose for Trouble) is checked once.
        if (HIKER_TREES.slice(0, i).some((o) => o.trees.some((x) => x.id === t.id))) continue;
        // Every tree is a Path (rule 6).
        // The holiday hikers' two or three of one class: each named for its first step
        // (85, section 1).
        const twins = TREES_DEC22.includes(h) && h.trees.filter((o) => o.cls === t.cls).length > 1;
        expect(t.name).toBe(twins ? `${t.steps[0]?.name} Path` : treeName(t.cls));
        expect(t.name.endsWith(' Path'), t.name).toBe(true);
        for (const st of t.steps) {
          expect(ids.has(st.id), st.id).toBe(false);
          ids.add(st.id);
        }
      }
    }
    // The new hikers' morale types (Wyatt).
    const type = (id: string) => HIKER_TREES.find((h) => h.hikerId === id)?.moraleType;
    expect(['cody', 'grandpaSherman', 'pearl', 'scarlet'].map(type)).toEqual([
      'foody',
      'introvert',
      'wanderlust',
      'extrovert',
    ]);
  });

  it('the 4 Phase 12c hikers can be picked, and Duke and Brutus since Phase 12e', () => {
    for (const id of ['cody', 'grandpaSherman', 'pearl', 'scarlet', 'duke', 'brutus'])
      expect(isPlayable(id), id).toBe(true);
    // A hiker without Skill Trails can't be (Muffin got his on Dec 6, 52 section 8; everyone
    // has them since Dec 22, 85).
    expect(isPlayable('muffin')).toBe(true);
    const undo = makeWip('lelf');
    expect(isPlayable('lelf')).toBe(false);
    undo();
  });

  it('Gdog: Chef, Crafter and (since Phase 12e) Tailor', () => {
    expect(STEPS.get('gdog-crafter-t1')?.step.name).toBe('Efficient Crafter');
    expect(STEPS.get('gdog-tailor-t1')?.step.name).toBe('Artisan Seamstress');
  });
});

describe('levels (rules 1 to 3)', () => {
  it('a Tier I level press costs 1 point and raises one step; Tier 1 levels need no party level', () => {
    let s = toNight(trailGame([['finn', 'finn-leader']]));
    givePoints(s, 0, 3);
    s = run(s, { type: 'learnStep', hikerId: 'finn', stepId: 'finn-leader-t1' });
    expect(stepLevelOf(hiker(s, 'finn'), 'finn-leader-t1')).toBe(2);
    expect(s.party?.points).toBe(3 - B.cost.levelByTier[1]);
  });

  it('an upgrade keeps the earlier step’s level, and that step can still be pressed', () => {
    let s = toNight(trailGame([['finn', 'finn-leader']]));
    givePoints(s, 5, 10);
    s = run(
      s,
      { type: 'learnStep', hikerId: 'finn', stepId: 'finn-leader-t1' },
      { type: 'learnStep', hikerId: 'finn', stepId: 'finn-leader-t2' },
    );
    expect(stepLevelOf(hiker(s, 'finn'), 'finn-leader-t1')).toBe(2);
    expect(
      validateAction(s, { type: 'learnStep', hikerId: 'finn', stepId: 'finn-leader-t1' }),
    ).toBeNull();
    s = run(s, { type: 'learnStep', hikerId: 'finn', stepId: 'finn-leader-t1' });
    expect(stepLevelOf(hiker(s, 'finn'), 'finn-leader-t1')).toBe(3);
  });
});

describe('Quality limits (rule 5; 37-item-tiers.md, section 3)', () => {
  it('Gdog at Artisan Chef level 1 never crafts Tier II food above Quality 2, Efficient Crafter III or not', () => {
    const s = trailGame([['gdog', 'gdog-chef']]);
    learn(s, 'gdog', 'gdog-crafter-t1', 'gdog-crafter-t2', 'gdog-crafter-t3');
    expect(ownCraftTier(hiker(s, 'gdog'), 'food', s)).toBe(2);
    const setup = craftSetup(s, hiker(s, 'gdog'), 'food');
    expect(setup.quality).toBe(B.efficientCrafter.quality[0]);
    for (let seed = 1; seed <= 40; seed++) {
      expect(craftQuality(seedRng(seed), 'dillRolls', setup)).toBeLessThanOrEqual(2);
    }
    // Tier I food has no limit.
    const qs = new Set<number>();
    for (let seed = 1; seed <= 40; seed++)
      qs.add(craftQuality(seedRng(seed), 'pelmeni', setup) ?? 0);
    expect(Math.max(...qs)).toBe(5);
  });

  it('Experienced Chef: Tier III at its own limit, and Tier II keeps Artisan Chef’s', () => {
    const s = trailGame([['gdog', 'gdog-chef']]);
    learn(s, 'gdog', 'gdog-chef-t1', 'gdog-chef-t1', 'gdog-chef-t1', 'gdog-chef-t2');
    const setup = craftSetup(s, hiker(s, 'gdog'), 'food');
    expect(ownCraftTier(hiker(s, 'gdog'), 'food', s)).toBe(3);
    expect(setup.limit(2)).toBe(5);
    expect(setup.limit(3)).toBe(2);
  });

  it('Efficient Crafter II gives a 4th flip (Wyatt: a card is a flip)', () => {
    const s = trailGame([['gdog', 'gdog-crafter']]);
    const before = craftSetup(s, hiker(s, 'gdog'), 'tool').flips;
    learn(s, 'gdog', 'gdog-crafter-t2');
    expect(craftSetup(s, hiker(s, 'gdog'), 'tool').flips).toBe(before + 1);
  });
});

describe('the new steps', () => {
  it('Rain Lover III teaches the Weather App (was the Weather Totem)', () => {
    const s = trailGame([['wyatt', 'wyatt-naturalist']]);
    learn(s, 'wyatt', 'wyatt-naturalist-t2', 'wyatt-naturalist-t3');
    expect(hiker(s, 'wyatt').blueprints).toContain('weatherApp');
  });

  // Tinkerer went with Grandpa Wink's Packer tree on Dec 9 (58, section 8).

  it('Bigger Belly raises Cody’s maximum Appetite', () => {
    const s = trailGame([['cody', 'cody-hardy']]);
    const before = statMax(s, hiker(s, 'cody'), 'appetite');
    learn(s, 'cody', 'cody-hardy-t2');
    expect(statMax(s, hiker(s, 'cody'), 'appetite')).toBe(before + B.biggerBelly.max[0]!);
  });

  it('Food Fiend: Cody eats 2 bites at once, with a bonus', () => {
    let s = trailGame([['cody', 'cody-hardy']]);
    place(s, 'cody', 'T', { appetite: 0 });
    const food = makeItem(s, 'trailMix', { quality: 3 });
    hiker(s, 'cody').inventory.bag.push(food);
    s = run(s, { type: 'eat', hikerId: 'cody', itemUid: food.uid });
    expect(hiker(s, 'cody').stats.appetite).toBe(2 + 2 + B.foodFiend.bonus[0]!);
    expect(hiker(s, 'cody').inventory.bag[0]?.bitesLeft).toBe(1);
  });

  it('Day Napper: Sherman sleeps in the Morning for its Energy, shelter or not', () => {
    let s = trailGame([['grandpaSherman', 'sherman-hardy']]);
    place(s, 'grandpaSherman', 'L', { energy: 3 });
    expect(validateAction(s, { type: 'sleep', hikerId: 'grandpaSherman' })).toBeNull();
    s = run(s, { type: 'sleep', hikerId: 'grandpaSherman' });
    expect(hiker(s, 'grandpaSherman').stats.energy).toBe(3 + B.dayNapper.energy[0]!);
  });

  it('Fire Keeper: sitting by the fire doesn’t use Scarlet’s action; Fiery adds Morale for everyone sitting', () => {
    let s = trailGame([['scarlet', 'scarlet-entertainer'], 'finn']);
    learn(
      s,
      'scarlet',
      'scarlet-entertainer-t1',
      'scarlet-entertainer-t1',
      'scarlet-entertainer-t3',
    );
    place(s, 'scarlet', 'T', { morale: 5 });
    place(s, 'finn', 'T', { morale: 5 });
    s = run(s, { type: 'sitByFire', hikerId: 'finn' }, { type: 'sitByFire', hikerId: 'scarlet' });
    expect(hiker(s, 'scarlet').acted).toBe(false);
    // The fire's 1, and Fiery's 1 (always at level 3).
    expect(hiker(s, 'finn').stats.morale).toBe(5 + 1 + 1);
  });

  it('Fireside: Scarlet by the fire next door is company for a hiker sitting alone', () => {
    let s = trailGame([['scarlet', 'scarlet-entertainer'], 'finn']);
    learn(s, 'scarlet', 'scarlet-entertainer-t2');
    place(s, 'scarlet', 'T', { morale: 5 });
    place(s, 'finn', 'M', { morale: 5 });
    s = run(s, { type: 'sitByFire', hikerId: 'scarlet' }, { type: 'sitByFire', hikerId: 'finn' });
    expect(hiker(s, 'finn').stats.morale).toBe(6);
  });

  it('Pharaoh: Luck with company (level 4: always)', () => {
    const s = trailGame([['pearl', 'pearl-entertainer'], 'finn']);
    place(s, 'pearl', 'L');
    place(s, 'finn', 'R');
    const base = scavengeSetup(s, hiker(s, 'pearl')).luck;
    for (let i = 0; i < 3; i++) learn(s, 'pearl', 'pearl-entertainer-t1');
    expect(scavengeSetup(s, hiker(s, 'pearl')).luck).toBe(base + B.pharaoh.luck);
  });
});

describe('saves (rule 8)', () => {
  it('an older save resets every hiker’s Skill Trails and refunds their points', () => {
    let s = toNight(trailGame([['finn', 'finn-follower']]));
    givePoints(s, 5, 6);
    s = run(
      s,
      { type: 'learnStep', hikerId: 'finn', stepId: 'finn-follower-t1' },
      { type: 'learnStep', hikerId: 'finn', stepId: 'finn-follower-t2' },
    );
    const spent = 6 - (s.party?.points ?? 0);
    expect(spent).toBeGreaterThan(0);
    const old = { ...JSON.parse(serialize(s)), saveVersion: 28 };
    const loaded = deserialize(JSON.stringify(old));
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(hiker(loaded.state, 'finn').trails?.learned).toEqual(['finn-follower-t1']);
    expect(loaded.state.party?.points).toBe(6);
  });
});
