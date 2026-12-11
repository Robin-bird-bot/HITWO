/**
 * Custom hikes in the engine (56-custom-black-diamond-and-shop.md, Part A,
 * section 9; tests in section 27): the rules a hike carries, how they reach
 * the game, minigames and items switched off, the twists and helpers, and
 * the save.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { DIFFICULTY, difficultyOf, kitPicksFor } from '../config/difficulty';
import { CHALLENGES } from '../content/challenges';
import { STARTING_PARTY } from '../content/characters';
import { ITEMS, findableItems, tier3Items } from '../content/items';
import { STATION_THEMES } from '../content/stations';
import { itemPool, rollItem } from '../packing/logic';
import { seatsFor } from '../packing/seats';
import { isOfferedOn } from '../content/items';
import { fixedTierAt } from './areas';
import { cardOff, playsHere, tileKeyOf } from './challenges/gamesOff';
import { notPlayableYet, tileTier } from './challenges/pick';
import { placePool } from './challenges/pool';
import { customReset, speedHikeDays, type CustomRules } from './custom';
import { endPhase, startNewDay } from './dayLoop';
import { isHikeOver, passOut } from './health';
import { bagSlots } from './inventory';
import { canUseBlueprint, craftSetup, dealCraft } from './items/craft';
import { makeItem, shownQuality } from './items/make';
import { presentPool } from './items/presents';
import { runNightEvent, hitChance } from './night/nightEvents';
import { createGame } from './newGame';
import { seedRng } from './rng';
import { customSlots, pickCustomBiomes } from './run';
import { deserialize, serialize } from './save';
import { fullLengthBonus, hikeScore } from './score';
import { perfectionTracker, trackerOn } from './perfection';
import { smogIn } from './smog';
import { stormMorning } from './storm';
import { nextSpell } from './weather';
import { openStation, poolOf } from './station/stock';
import { dealCards } from './scavenge/deal';
import { fixtureGame, hiker, run } from './test/fixtures';
import type { GameState, ItemTypeName, Tile } from './types';

const rules = (over: Partial<CustomRules> = {}): CustomRules => ({ ...customReset(), ...over });

const customGame = (over: Partial<CustomRules> = {}, seed = 7): GameState =>
  createGame({ seed, hikers: STARTING_PARTY, custom: rules(over) });

const middle = (s: GameState): Tile[] =>
  Object.values(s.section.tiles).filter((t) => t.kind === 'normal');

/** The hike's next section, as the station makes it and the party moves on to it. */
function nextSection(s: GameState): void {
  const visit = openStation(s);
  s.section = visit.next;
  s.sectionIndex += 1;
  placePool(s);
}

describe('a Custom hike carries its rules (56, section 9.1)', () => {
  it('difficultyOf returns the custom dials over Medium’s, with Medium’s Woods Monster', () => {
    const dials = { ...customReset().dials, injuryLimit: 1, luckBonus: 2, challengeShare: 0.8 };
    const s = customGame({ dials });
    expect(s.difficulty).toBe('medium');
    const d = difficultyOf(s);
    expect(d.injuryLimit).toBe(1);
    expect(d.luckBonus).toBe(2);
    expect(d.challengeShare).toBe(0.8);
    expect(d.woodsMonsterMultiplier).toBe(DIFFICULTY.medium.woodsMonsterMultiplier);
    expect(d.woodsMonsterMultiplier).toBe(1);
    expect(d.name).toBe('Custom');
    expect(d.color).toBe('#53636F');
    expect(d.mark).toBe('custom');
    expect(d.lengths).toEqual(['normal']);
  });

  it('a hike with 1 biome, Random, is a peak; Random never gives the Nightmare Lands', () => {
    const peaks = BALANCE.run.slots[BALANCE.run.slots.length - 1]!;
    expect(customSlots(1)).toEqual([peaks]);
    for (let seed = 1; seed <= 1000; seed++) {
      for (const n of [1, 2, 3]) {
        const biomes = Array.from({ length: n }, () => 'random' as const);
        const picked = pickCustomBiomes(seed, { biomes });
        expect(picked).not.toContain('nightmareLands');
        if (n === 1) expect(peaks).toContain(picked[0]);
        // Every hike still ends on a peak.
        expect(peaks).toContain(picked.at(-1));
        // A new game picks the same (a few whole games: they're slow to make).
        if (seed <= 20) expect(createGameBiomes(seed, biomes)).toEqual(picked);
      }
    }
  });

  it('picked biomes come in order, a repeat and the Nightmare Lands allowed', () => {
    const s = customGame({ biomes: ['alpine', 'alpine', 'nightmareLands'] });
    expect(s.runBiomes).toEqual(['alpine', 'alpine', 'nightmareLands']);
    expect(s.section.biome).toBe('alpine');
    expect(s.length).toBe('full');
  });

  it('Tiles a biome 9 gives 9 middle rows', () => {
    const s = customGame({ tilesPerBiome: 9 });
    expect(s.sectionRows).toBe(9);
    expect(Math.max(...middle(s).map((t) => t.row))).toBe(9);
    expect(s.section.tiles[s.section.checkpointId]!.row).toBe(10);
  });

  it('no FULL LENGTH +5 for Custom, even at 3 biomes', () => {
    const s = customGame({ biomes: ['random', 'random', 'random'] });
    expect(s.length).toBe('full');
    expect(fullLengthBonus(s)).toBe(0);
  });

  it('the packing machine takes the dials and the items off', () => {
    const r = rules({
      dials: { ...customReset().dials, kitPicks: { add: 0, max: 2 } },
      itemsOff: ['granolaBar'],
    });
    expect(kitPicksFor('medium', r)).toEqual({
      add: 0,
      max: 2,
      level: 'Custom',
      itemsOff: ['granolaBar'],
    });
  });
});

/** A Custom hike's biomes, from the engine's own pick. */
function createGameBiomes(seed: number, biomes: CustomRules['biomes']) {
  return createGame({ seed, hikers: STARTING_PARTY, custom: rules({ biomes }) }).runBiomes;
}

describe('the rules reach the game (56, section 27)', () => {
  it('Always V makes every challenge Tier V', () => {
    const s = customGame({
      dials: { ...customReset().dials, challengeTierOffset: 0, fixedTiers: [5] },
    });
    const placed = middle(s).filter((t) => t.revealedCard);
    expect(placed.length).toBeGreaterThan(0);
    for (const t of placed) expect(t.revealedCard!.shownTier).toBe(5);
  });

  it('III → IV → V on 3 biomes of 7 gives III, IV and V by biome', () => {
    const s = customGame({
      biomes: ['random', 'random', 'random'],
      dials: { ...customReset().dials, fixedTiers: [3, 4, 5] },
    });
    for (const [i, tier] of [3, 4, 5].entries()) {
      for (let row = 1; row <= 7; row++) expect(fixedTierAt(s, row, i)).toBe(tier);
    }
  });

  it('starting at Level 2 gives a party at Level 2 with 4 points', () => {
    const s = customGame({ dials: { ...customReset().dials, startLevel: 2 } });
    expect(s.party?.level).toBe(2);
    expect(s.party?.points).toBe(4);
    expect(s.party?.rolls).toEqual([]);
  });

  it('Night events: Every night hits every exposed hiker', () => {
    const s = customGame({ dials: { ...customReset().dials, nightEventsCertain: true } });
    for (const h of s.hikers) expect(hitChance(s, h)).toBe(1);
  });

  it('The Storm, every biome: it moves in Biome 1', () => {
    const s = customGame({ storm: 'everyBiome' });
    expect(s.rules.storm).toBe('everyBiome');
    expect(s.storm?.row).toBe(-1);
    stormMorning(s);
    expect(s.storm?.row).toBe(0);
  });

  it('Always snow: snow every day, with no change after day 1', () => {
    const s = customGame({ weather: 'snow' });
    expect(s.weather.today).toBe('snow');
    const from = s.nextEventId;
    for (let i = 0; i < 12; i++) startNewDay(s);
    expect(s.day).toBe(13);
    expect(s.weather.today).toBe('snow');
    expect(s.weather.ahead.every((w) => w === 'snow')).toBe(true);
    expect(s.log.filter((e) => e.id >= from && e.kind === 'weatherChanged')).toEqual([]);
  });

  it('Changes every day: each day’s weather lasts one day in the forecast', () => {
    const s = customGame({ weather: 'daily' }, 3);
    // Day 1 is Clear; after that a new weather every day from the biome's odds.
    expect(s.weather.today).toBe('clear');
    for (let i = 0; i < 30; i++) {
      expect(nextSpell(s.weather, 'alpine', 'daily').days).toBe(1);
      expect(nextSpell(s.weather, 'alpine', 'clear')).toEqual({ weather: 'clear', days: 1 });
    }
  });
});

/** Eight minigame cards that fit any tile at Tier I, from no one biome. */
const EIGHT = CHALLENGES.filter(
  (c) =>
    !!c.minigame &&
    c.nodes === 'any' &&
    c.tier === 1 &&
    !c.biomes &&
    !c.risk &&
    !notPlayableYet(c) &&
    !(c.gates ?? []).length,
)
  .slice(0, 8)
  .map((c) => c.id);

/** Every card tile key but these cards'. */
function allBut(keep: readonly string[]): string[] {
  return CHALLENGES.filter((c) => !!c.minigame && !keep.includes(c.id)).flatMap((c) =>
    c.minigame!.versions && c.minigame!.versions.length > 1
      ? c.minigame!.versions.map((_, i) => tileKeyOf(c, i))
      : [tileKeyOf(c)],
  );
}

describe('minigames switched off (56, sections 3.1 and 9.5)', () => {
  it('with only 8 on, every challenge dealt over a seeded 3-biome hike is one of them', () => {
    expect(EIGHT).toHaveLength(8);
    const gamesOff = [...new Set(allBut(EIGHT))];
    let seen = 0;
    for (const seed of [1, 2, 3]) {
      const s = customGame({ biomes: ['random', 'random', 'random'], gamesOff }, seed);
      for (let i = 0; i < 3; i++) {
        if (i) nextSection(s);
        for (const t of middle(s)) {
          const card = t.revealedCard && CHALLENGES.find((c) => c.id === t.revealedCard!.cardId);
          if (!card?.minigame) continue;
          seen += 1;
          expect(EIGHT).toContain(card.id);
        }
      }
    }
    expect(seen).toBeGreaterThan(10);
  });

  it('a version that’s off is skipped; the card stays while one of its versions is on', () => {
    const split = CHALLENGES.find((c) => (c.minigame?.versions?.length ?? 0) > 1 && c.minigame)!;
    const keys = split.minigame!.versions!.map((_, i) => tileKeyOf(split, i));
    const one = { custom: rules({ gamesOff: [keys[0]!] }) };
    expect(cardOff(one, split)).toBe(keys.length === 1);
    const all = { custom: rules({ gamesOff: keys }) };
    expect(cardOff(all, split)).toBe(true);
    expect(playsHere(all, split, { nodes: [] }, 3)).toBe(false);
  });
});

/** An offered Tier I food that scavenging finds, crafting deals and shops sell. */
const FOOD = findableItems('food', 1).find((d) => !d.notCrafted && !d.notSold)!.id;

describe('items switched off (56, sections 3.2 and 9.6)', () => {
  const off = rules({ itemsOff: [FOOD] });

  it('never in a scavenge', () => {
    const nodes = [{ type: 'forest' as const, revealed: true }];
    for (let seed = 1; seed <= 40; seed++) {
      const cards = dealCards(seedRng(seed), {
        nodes,
        abundance: 15,
        luck: 5,
        count: 200,
        itemPoints: 60,
        itemsOff: [FOOD],
      });
      for (const c of cards) expect(c.items ?? []).not.toContain(FOOD);
    }
  });

  it('never in a crafting deal, and a known blueprint for it is refused', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = fixtureGame({ seed });
      s.custom = off;
      const setup = craftSetup(s, hiker(s, 'ash'), 'food');
      for (const o of dealCraft(s, 'food', 1, setup)) expect(o.itemId).not.toBe(FOOD);
    }
    const s = fixtureGame();
    hiker(s, 'ash').blueprints = [FOOD];
    expect(canUseBlueprint(s, hiker(s, 'ash'), FOOD)).toBe(true);
    s.custom = off;
    expect(canUseBlueprint(s, hiker(s, 'ash'), FOOD)).toBe(false);
  });

  it('never in a station’s stock or the Merchant’s', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = customGame({ itemsOff: [FOOD] }, seed);
      const { items } = openStation(s);
      for (const o of items) expect(o.item.itemId).not.toBe(FOOD);
    }
    const s = customGame({ itemsOff: [FOOD] });
    for (const theme of STATION_THEMES) {
      expect(poolOf(theme, { any: true }, s).map((d) => d.id)).not.toContain(FOOD);
    }
  });

  it('never in the packing machine, a Wonder or a present', () => {
    for (const tier of [1, 2] as const) expect(itemPool('food', tier, [FOOD])).not.toContain(FOOD);
    const rng = seedRng(5);
    for (let i = 0; i < 2000; i++) expect(rollItem(rng, [FOOD]).itemId).not.toBe(FOOD);
    const s = customGame({ itemsOff: [FOOD] });
    for (let t = 1; t <= 5; t++) expect(presentPool(t, s).map((d) => d.id)).not.toContain(FOOD);
    const t3 = tier3Items()[0]!;
    expect(tier3Items({ custom: { itemsOff: [t3] } })).not.toContain(t3);
    expect(isOfferedOn(s, ITEMS[FOOD])).toBe(false);
  });
});

describe('twists and helpers (56, sections 2.6 and 9.7)', () => {
  it('Random Mode: every tier I–V turns up in Biome 1, and cards come from other biomes', () => {
    const tiers = new Set<number>();
    let otherBiome = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const s = customGame(
        { biomes: ['random', 'random', 'random'], twists: { randomMode: 1 } },
        seed,
      );
      for (const t of middle(s)) {
        if (!t.special) tiers.add(tileTier(s, t));
        const card = t.revealedCard && CHALLENGES.find((c) => c.id === t.revealedCard!.cardId);
        if (card?.biomes && !card.biomes.includes(s.section.biome)) otherBiome += 1;
      }
    }
    for (const t of [1, 2, 3, 4, 5]) expect(tiers).toContain(t);
    expect(otherBiome).toBeGreaterThan(0);
  });

  it('Random Mode decides the tiers: no offset and no fixed tiers', () => {
    const s = customGame({
      twists: { randomMode: 1 },
      dials: { ...customReset().dials, fixedTiers: [5], challengeTierOffset: 2 },
    });
    expect(difficultyOf(s).fixedTiers).toBeNull();
    expect(difficultyOf(s).challengeTierOffset).toBe(0);
  });

  it('Perma Smog has smog in the morning; Smog doesn’t', () => {
    const smog = customGame({ twists: { smog: 1 } });
    const perma = customGame({ twists: { smog: 2 } });
    const none = customGame();
    expect(smogIn(smog, 'morning')).toBe(false);
    expect(smogIn(smog, 'afternoon')).toBe(true);
    expect(smogIn(smog, 'night')).toBe(true);
    expect(smogIn(perma, 'morning')).toBe(true);
    for (const p of ['morning', 'afternoon', 'night'] as const) expect(smogIn(none, p)).toBe(false);
  });

  it('Energy Drain −1: every active hiker has 1 less Energy after each phase than without it', () => {
    const plain = fixtureGame({ seed: 4 });
    const drained = fixtureGame({ seed: 4 });
    drained.custom = rules({ twists: { energyDrain: 1 } });
    endPhase(plain);
    endPhase(drained);
    plain.hikers.forEach((h, i) => {
      expect(drained.hikers[i]!.stats.energy).toBe(h.stats.energy - 1);
    });
  });

  it('Quality Control: a Quality 4 find is 2, a 1 stays 1; Garbage Mode: everything is 1', () => {
    const s = fixtureGame();
    s.custom = rules({ twists: { qualityControl: 1 } });
    const q = (quality: 1 | 4) => makeItem(s, FOOD, { quality }).quality;
    expect(q(4)).toBe(2);
    expect(q(1)).toBe(1);
    // A card shows the Quality the item will be made at.
    expect(shownQuality(s, 4)).toBe(q(4));
    expect(shownQuality(s, undefined)).toBeUndefined();
    expect(shownQuality(fixtureGame(), 4)).toBe(4);
    s.custom = rules({ twists: { qualityControl: 2 } });
    expect(makeItem(s, FOOD, { quality: 5 }).quality).toBe(1);
    const shop = customGame({ twists: { qualityControl: 2 } });
    for (const o of openStation(shop).items) {
      if (o.item.quality !== undefined && !ITEMS[o.item.itemId]?.fixedQuality) {
        expect(o.item.quality).toBe(1);
      }
    }
  });

  it('Burned Woods and Heavy or Bigger Packs, Fragile Gear and Closed Shops', async () => {
    const { scavengeDrainOf } = await import('./abundance');
    const { bagSlots } = await import('./inventory');
    const s = fixtureGame();
    const plain = bagSlots(s, hiker(s, 'ash')).base;
    expect(scavengeDrainOf(s)).toBe(1);
    s.custom = rules({ twists: { burnedWoods: 2, heavyPacks: 1 } });
    expect(scavengeDrainOf(s)).toBe(3);
    expect(bagSlots(s, hiker(s, 'ash')).base).toBe(plain - 1);
    s.custom = rules({ helpers: ['biggerPacks'] });
    expect(bagSlots(s, hiker(s, 'ash')).base).toBe(plain + 2);
    const closed = customGame({ twists: { closedShops: 1 } });
    const visit = openStation(closed);
    expect(visit.items).toEqual([]);
    expect(visit.blueprints).toEqual([]);
    expect(visit.bundles).toEqual([]);
  });

  it('One Life: a hiker who passes out is left behind at once', () => {
    const s = fixtureGame();
    s.custom = rules({ twists: { oneLife: 1 } });
    passOut(s, hiker(s, 'ash'), { cause: 'test', source: { kind: 'other' } });
    expect(hiker(s, 'ash').status).toBe('abandoned');
    expect(s.log.at(-1)).toMatchObject({ kind: 'abandoned', hikerId: 'ash', why: 'oneLife' });
  });

  it('One Life: a hiker checked in at the injury limit leaves at the station’s night too', () => {
    let s = customGame({ biomes: ['random', 'random'], twists: { oneLife: 1 } });
    s.noNightEvents = true;
    s = run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'finn' } });
    const ash = s.hikers[0]!;
    ash.injuries = 99;
    s = run(s, { type: 'restAndGo' });
    expect(s.hikers[0]!.status).toBe('abandoned');
    expect(s.log.some((e) => e.kind === 'abandoned' && e.why === 'oneLife')).toBe(true);
  });

  it('No Tending: Tend is refused', async () => {
    const { validateAction } = await import('./applyAction');
    const s = fixtureGame();
    s.custom = rules({ twists: { noTending: 1 } });
    expect(validateAction(s, { type: 'tend', hikerId: 'ash' })).toBe(
      'Tending is off on this hike.',
    );
  });

  it('Speed Hike: on Medium’s 14 rows, the night of day 21 ends the hike', () => {
    const s = customGame({ twists: { speedHike: 1 } });
    s.noNightEvents = true;
    expect(speedHikeDays(s)).toBe(21);
    s.day = 20;
    s.phase = 'night';
    endPhase(s);
    expect(isHikeOver(s)).toBe(false);
    expect(s.day).toBe(21);
    s.phase = 'night';
    endPhase(s);
    expect(s.outOfTime).toBe(21);
    expect(isHikeOver(s)).toBe(true);
    expect(s.log.some((e) => e.kind === 'outOfTime' && e.day === 21)).toBe(true);
    expect(speedHikeDays(customGame())).toBeNull();
  });

  it('Heavy Packs reach the packing machine, and a bag never holds more than its room', () => {
    const heavy = rules({ twists: { heavyPacks: 2 } });
    const plain = seatsFor(7, STARTING_PARTY);
    const seats = seatsFor(7, STARTING_PARTY, heavy);
    seats.forEach((seat, i) => {
      expect(seat.bagSlots).toBe(Math.max(1, plain[i]!.bagSlots - 2));
    });
    const s = createGame({
      seed: 7,
      hikers: STARTING_PARTY,
      custom: heavy,
      packed: STARTING_PARTY.map(() => ({ items: Array(6).fill('trailMix'), resources: [] })),
    });
    for (const h of s.hikers) {
      expect(h.inventory.bag.length).toBeLessThanOrEqual(bagSlots(s, h).total);
    }
    expect(s.log.some((e) => e.kind === 'lost' && e.items.length > 0)).toBe(true);
  });

  it('Speed Hike: a night at a station on the last day ends the hike too', () => {
    let s = customGame({ biomes: ['random', 'random'], twists: { speedHike: 1 } });
    s.noNightEvents = true;
    s.day = 21;
    s = run(s, { type: 'debug', op: { kind: 'openStation', themeId: 'finn' } });
    s = run(s, { type: 'restAndGo' });
    expect(s.outOfTime).toBe(21);
    expect(isHikeOver(s)).toBe(true);
    expect(s.day).toBe(21);
  });

  it('No Night Events: none in 20 seeded nights', () => {
    const s = customGame({ helpers: ['noNightEvents'] }, 9);
    for (let i = 0; i < 20; i++) runNightEvent(s);
    expect(s.log.some((e) => e.kind === 'nightEvent')).toBe(false);
    // Without the helper, the same nights have some.
    const t = customGame({}, 9);
    for (let i = 0; i < 20; i++) runNightEvent(t);
    expect(t.log.some((e) => e.kind === 'nightEvent')).toBe(true);
  });

  it('All Crafting Revealed: the deal opens with 9 face up', () => {
    const s = fixtureGame();
    s.custom = rules({ helpers: ['allCraftingRevealed'] });
    hiker(s, 'ash').inventory.resources = { wood: 2, stone: 2, moss: 1 };
    const t = run(s, { type: 'craft', hikerId: 'ash', itemType: 'tool' });
    expect(t.crafting?.options).toHaveLength(BALANCE.items.craft.deal.cards);
    expect(t.crafting?.flipped).toHaveLength(BALANCE.items.craft.deal.cards);
  });

  it('Better Crafting Luck: over 1000 seeded deals, more tier-ups than without', () => {
    const ups = (helpers: CustomRules['helpers']) => {
      let n = 0;
      for (let seed = 1; seed <= 1000 / 9; seed++) {
        const s = fixtureGame({ seed });
        s.custom = rules({ helpers });
        const type: ItemTypeName = 'tool';
        for (const o of dealCraft(s, type, 1, craftSetup(s, hiker(s, 'ash'), type))) {
          if ((ITEMS[o.itemId]?.tier ?? 1) > 1) n += 1;
        }
      }
      return n;
    };
    expect(ups(['betterCraftingLuck'])).toBeGreaterThan(ups([]) * 2);
  });

  it('Map Revealed: every tile’s nodes and challenge show from the start', () => {
    const s = customGame({ helpers: ['mapRevealed'] });
    for (const t of middle(s)) {
      for (const n of t.nodes) expect(n.revealed).toBe(true);
      if (t.revealedCard) expect(t.revealedCard.hidden).toBeUndefined();
    }
    expect(middle(s).filter((t) => t.revealedCard).length).toBeGreaterThan(3);
  });
});

describe('the Perfection Tracker (56, section 2.7)', () => {
  it('its rows match the end board’s for the same state', () => {
    const s = customGame({ helpers: ['perfectionTracker'] });
    expect(trackerOn(s)).toBe(true);
    expect(trackerOn(customGame())).toBe(false);
    s.score = {
      ...s.score!,
      attempts: 14,
      passes: 12,
      faced: 9,
      crafted: 6,
      capsGained: 30,
      injuries: 1,
      passedBy: { [s.hikers[0]!.id]: 5 },
      triedBy: { [s.hikers[0]!.id]: 6 },
    };
    s.day = 12;
    s.summit = true;
    const board = hikeScore(s);
    const t = perfectionTracker(s);
    for (const row of t.rows) {
      const b = board.rows.find((r) => r.id === row.id)!;
      expect(row.name).toBe(b.name);
      if (row.id !== 'days') expect(row.onTrack).toBe(b.letter === 'P' || b.letter === 'P+');
      // The board's "x / P" shows the same P.
      const shownP = b.shown.split(' / ')[1];
      if (shownP && row.id !== 'days') expect(row.p).toBe(shownP);
    }
    expect(t.rows.find((r) => r.id === 'days')!.p).toBe(`DAY ${t.daysBy}`);
    expect(t.hikers[0]).toMatchObject({ passed: 5, faced: 6 });
  });
});

describe('saves (56, sections 9.8 and 25)', () => {
  it('a Custom hike saves its rules; an old save loads with none', () => {
    const s = customGame({ twists: { smog: 2 }, gamesOff: ['bee-attack'], itemsOff: [FOOD] });
    s.customPreset = 'Storm week';
    const back = deserialize(serialize(s));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.state.custom).toEqual(s.custom);
    expect(back.state.customPreset).toBe('Storm week');
    const plain = createGame({ seed: 3, hikers: STARTING_PARTY, difficulty: 'medium' });
    const old = JSON.parse(serialize(plain)) as Record<string, unknown>;
    // The save before Custom (Endless's, 57).
    old.saveVersion = 57;
    const read = deserialize(JSON.stringify(old));
    expect(read.ok).toBe(true);
    if (read.ok) {
      expect(read.state.custom).toBeUndefined();
      expect(difficultyOf(read.state).name).toBe('Medium');
    }
  });

  it('a save from before reads damaged rules leniently', () => {
    const s = customGame();
    const raw = JSON.parse(serialize(s)) as Record<string, unknown>;
    // From before Endless too: 56, then 57, then Custom's.
    raw.saveVersion = 56;
    raw.custom = { ...(raw.custom as object), tilesPerBiome: 99, twists: { nope: 1 } };
    const read = deserialize(JSON.stringify(raw));
    expect(read.ok).toBe(true);
    if (read.ok) {
      expect(read.state.custom?.tilesPerBiome).toBe(9);
      expect(read.state.custom?.twists).toEqual({});
    }
  });
});

describe('Appetite lost once a day (59, sections 18 and 21)', () => {
  const dials = (over: Partial<CustomRules['dials']>) => ({
    dials: { ...customReset().dials, ...over },
  });

  it('1 a day: every active hiker loses 1 at dawn, nothing at the end of a phase', () => {
    let s = customGame(dials({ appetitePerDay: 1 }));
    for (const h of s.hikers) h.stats.appetite = 10;
    expect(difficultyOf(s)).toMatchObject({ appetitePerDay: 1, appetitePerPhase: 0 });
    endPhase(s);
    endPhase(s);
    for (const h of s.hikers) expect(h.stats.appetite).toBe(10);
    endPhase(s);
    expect(s.day).toBe(2);
    for (const h of s.hikers) if (h.status === 'active') expect(h.stats.appetite).toBe(9);
    // 1 a phase still drains each phase.
    s = customGame(dials({ appetitePerPhase: 1 }));
    for (const h of s.hikers) h.stats.appetite = 10;
    endPhase(s);
    for (const h of s.hikers) if (h.status === 'active') expect(h.stats.appetite).toBe(9);
  });

  it('a Custom save round-trips its daily drain; an older one keeps its per-phase value', () => {
    const s = customGame(dials({ appetitePerDay: 1 }));
    const back = deserialize(serialize(s));
    expect(back.ok && back.state.custom?.dials.appetitePerDay).toBe(1);

    const before = customGame(dials({ appetitePerPhase: 2 }));
    const raw = JSON.parse(serialize(before)) as Record<string, unknown> & {
      custom: { dials: Record<string, unknown> };
    };
    // A save from before 59 (version 64): no appetitePerDay.
    raw.saveVersion = 64;
    delete raw.custom.dials.appetitePerDay;
    const read = deserialize(JSON.stringify(raw));
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.state.custom?.dials.appetitePerPhase).toBe(2);
    expect(read.state.custom?.dials.appetitePerDay).toBe(0);
    expect(difficultyOf(read.state)).toMatchObject({ appetitePerPhase: 2, appetitePerDay: 0 });
  });
});
