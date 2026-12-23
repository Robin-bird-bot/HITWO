/**
 * The four levels (54-difficulty-storm-and-food.md, sections 2 to 4; tests in
 * section 12): each level's dials, the hike's saved shape, two or three
 * biomes, tiers, packing, Luck, rare finds, night events, Black Diamond's
 * Appetite, prices, the Woods Monster, the score's length rules and the
 * injury limits.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import {
  DIFFICULTY_IDS,
  injuryLimit,
  kitPicksFor,
  type DifficultyId,
  type HikeLength,
} from '../config/difficulty';
import { STARTING_PARTY } from '../content/characters';
import { newPacking, picksFor } from '../packing/logic';
import { seatsFor } from '../packing/seats';
import { extremeTier, rolledTier, spaceTier, tileTier } from './challenges/pick';
import { monsterChance } from './challenges/woodsMonster';
import { hitChance, safeFrom } from './night/nightEvents';
import { createGame } from './newGame';
import { lastSectionIndex, pickRunBiomes } from './run';
import { deserialize, serialize } from './save';
import { rarityOdds } from './scavenge/rarity';
import { fullLengthBonus, scoreHike, type ScoreInputs, type ScoreOptions } from './score';
import { openStation } from './station/stock';
import { itemPrice, restockCost, shopPrice } from './station/prices';
import type { Quality } from './items/quality';
import { addInjury, cureInjuries } from './stats';
import { END, fixtureGame, hiker, place, run, toNight } from './test/fixtures';
import { levelLuckSource } from './thresholds';
import type { GameState, Tile } from './types';
import { RARITIES } from './types';

const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7919 + 13);
const [SLOT1, SLOT2, SLOT3] = BALANCE.run.slots;

const hike = (difficulty: DifficultyId, length?: HikeLength, seed = 4): GameState =>
  createGame({ seed, hikers: STARTING_PARTY, difficulty, ...(length ? { length } : {}) });

describe('levels: the hike’s saved shape (54, sections 2 and 3)', () => {
  it('middle rows: Easy 5, Medium 7, Hard 6, Black Diamond’s long trail 21', () => {
    expect(DIFFICULTY_IDS.map((id) => hike(id).sectionRows)).toEqual([5, 7, 6, 21]);
    for (const id of DIFFICULTY_IDS) {
      const s = hike(id);
      const lastRow = Math.max(...Object.values(s.section.tiles).map((t) => t.row));
      expect(lastRow - 1, id).toBe(s.sectionRows);
    }
  });

  it('a hike made without a level is today’s: 3 biomes of 5 rows, Medium’s dials, no storm', () => {
    const s = createGame({ seed: 4, hikers: STARTING_PARTY });
    expect(s.difficulty).toBeUndefined();
    expect(s).toMatchObject({ sectionRows: 5, length: 'full', rules: { storm: 'off' } });
    expect(s.runBiomes).toHaveLength(3);
    expect(injuryLimit(s)).toBe(2);
  });

  it('biome counts: Easy and Medium 2 at normal, 3 at full; Hard always 3; Black Diamond 1', () => {
    expect(hike('easy', 'normal').runBiomes).toHaveLength(2);
    expect(hike('medium', 'normal').runBiomes).toHaveLength(2);
    expect(hike('easy', 'full').runBiomes).toHaveLength(3);
    expect(hike('medium', 'full').runBiomes).toHaveLength(3);
    // Easy and Medium default to normal; Hard and Black Diamond can't be normal.
    expect(hike('medium').length).toBe('normal');
    expect(hike('hard', 'normal')).toMatchObject({ length: 'full' });
    expect(hike('blackDiamond', 'normal').runBiomes).toEqual(['nightmareLands']);
    expect(lastSectionIndex(hike('easy', 'normal'))).toBe(1);
  });

  it('a normal hike starts in slot 1 or 2 and ends on a slot-3 biome', () => {
    const firsts = new Set<string>();
    for (const seed of SEEDS) {
      const [a, b] = pickRunBiomes(seed, 'medium', 'normal');
      expect([...SLOT1!, ...SLOT2!]).toContain(a);
      expect(SLOT3).toContain(b);
      firsts.add(a!);
    }
    // Both slots turn up as Biome 1.
    expect([...firsts].some((b) => SLOT1!.includes(b as never))).toBe(true);
    expect([...firsts].some((b) => SLOT2!.includes(b as never))).toBe(true);
  });

  it('full length picks as before: one per slot, the same seed the same biomes', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      expect(pickRunBiomes(seed, 'hard')).toEqual(pickRunBiomes(seed));
    }
  });

  it('the rules: the Storm on Hard’s last biome and Black Diamond’s every biome', () => {
    expect(hike('easy').rules).toEqual({ storm: 'off' });
    expect(hike('medium').rules).toEqual({ storm: 'off' });
    expect(hike('hard').rules).toEqual({ storm: 'lastBiome' });
    expect(hike('blackDiamond').rules).toEqual({ storm: 'everyBiome', stormFastLastThird: true });
  });

  it('the next biome is made with the saved rows, and a 2-biome hike’s Biome 2 is tier 2', () => {
    const s = hike('easy', 'normal');
    const next = openStation(s).next;
    expect(Math.max(...Object.values(next.tiles).map((t) => t.row)) - 1).toBe(5);
    expect(next.tier).toBe(2);
    expect(next.biome).toBe(s.runBiomes[1]);
  });

  it('the Merchant: Hard still has one in every biome', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      expect(hike('hard', undefined, seed).section.popup, `hard ${seed}`).toBeDefined();
    }
  });
});

describe('levels: challenge tiers (54, section 2)', () => {
  const tiles = (s: GameState): Tile[] =>
    Array.from({ length: 60 }, (_, i) => ({
      ...s.section.tiles[s.section.trailheadId]!,
      id: `x${i}`,
    }));

  it('Easy is a tier lower, never below I', () => {
    const s = hike('easy');
    for (const t of tiles(s)) {
      expect(tileTier(s, t)).toBe(Math.max(1, rolledTier(s, t) - 1));
    }
  });

  it('Hard is a tier higher, never above V', () => {
    const s = hike('hard');
    for (const index of [0, 1, 2]) {
      s.sectionIndex = index;
      for (const t of tiles(s)) {
        expect(tileTier(s, t)).toBe(Math.min(5, rolledTier(s, t) + 1));
      }
    }
  });

  it('Black Diamond’s tiers are fixed by area: tier bonuses, challenge spaces and extreme spaces too', () => {
    const s = hike('blackDiamond');
    for (const [row, tier] of [
      [1, 3],
      [7, 3],
      [8, 4],
      [14, 4],
      [15, 5],
      [21, 5],
    ] as const) {
      for (const t of tiles(s).map((x) => ({ ...x, row }))) {
        expect(tileTier(s, t)).toBe(tier);
        expect(tileTier(s, { ...t, tierBonus: -2 })).toBe(tier);
        expect(spaceTier(s, { ...t, special: 'challenge' })).toBe(tier);
        expect(spaceTier(s, { ...t, special: 'extreme' })).toBe(tier);
        expect(extremeTier(s, { ...t, special: 'extreme' })).toEqual({ tier, added: 0 });
      }
    }
  });

  it('every level rolls on Normal’s table', () => {
    const medium = hike('medium');
    const bd = hike('blackDiamond');
    for (const t of tiles(medium)) expect(rolledTier(bd, t)).toBe(rolledTier(medium, t));
  });
});

describe('levels: the packing machine (54, section 2)', () => {
  it('Easy takes one more item; Black Diamond at most 3', () => {
    expect(picksFor(2, 0, kitPicksFor('easy'))).toBe(5);
    expect(picksFor(4, 0, kitPicksFor('easy'))).toBe(7);
    expect(picksFor(2, 0, kitPicksFor('medium'))).toBe(4);
    expect(picksFor(2, 0, kitPicksFor('blackDiamond'))).toBe(3);
    expect(picksFor(4, 0, kitPicksFor('blackDiamond'))).toBe(3);
    // A Packed Toolbox's picks count toward Black Diamond's most too.
    expect(picksFor(4, 2, kitPicksFor('blackDiamond'))).toBe(3);
  });

  it('the machine owes that many', () => {
    const seats = seatsFor(9, STARTING_PARTY.slice(0, 4));
    expect(newPacking({ seed: 9, seats, kit: kitPicksFor('blackDiamond') }).picksLeft).toBe(3);
    expect(newPacking({ seed: 9, seats, kit: kitPicksFor('easy') }).kit).toMatchObject({
      add: 1,
      level: 'Easy',
    });
  });
});

describe('levels: Luck, rare finds, night events and the Woods Monster (54, section 2)', () => {
  it('Easy +1 Luck and Black Diamond −1 for scavenging and crafting', () => {
    const q = { tileId: 'T', phase: 'morning' as const } as never;
    expect(levelLuckSource({ difficulty: 'easy' })?.hooks.modifyScavenge?.(q, q)).toMatchObject({
      luck: 1,
      label: 'Easy: +1 Luck',
    });
    expect(
      levelLuckSource({ difficulty: 'blackDiamond' })?.hooks.modifyCraft?.(q, q),
    ).toMatchObject({
      luck: -1,
      label: 'Black Diamond: −1 Luck',
    });
    expect(levelLuckSource({ difficulty: 'medium' })).toBeNull();
    expect(levelLuckSource({})).toBeNull();
  });

  it('rare finds scale every rarity above Common, and Common takes the rest', () => {
    for (const m of [0.8, 0.9, 1.2]) {
      const base = rarityOdds(0);
      const odds = rarityOdds(0, m);
      for (const r of RARITIES) if (r !== 'common') expect(odds[r]).toBeCloseTo(base[r] * m);
      expect(RARITIES.reduce((sum, r) => sum + odds[r], 0)).toBeCloseTo(1);
    }
  });

  it('Black Diamond: every exposed hiker is hit, and a watched tile is still safe', () => {
    let s = toNight(fixtureGame());
    s.difficulty = 'blackDiamond';
    place(s, 'ash', 'L');
    place(s, 'birch', 'L');
    place(s, 'cedar', 'M');
    place(s, 'dot', 'M');
    expect(hitChance(s, hiker(s, 'cedar'))).toBe(1);
    s = run(s, { type: 'keepWatch', hikerId: 'birch' });
    expect(safeFrom(s, hiker(s, 'ash'))).toEqual({ why: 'watch', by: 'birch' });
    expect(safeFrom(s, hiker(s, 'cedar'))).toBeUndefined();
  });

  it('Easy and Hard scale the night chance', () => {
    const s = toNight(fixtureGame());
    const medium = hitChance(s, hiker(s, 'ash'));
    s.difficulty = 'easy';
    expect(hitChance(s, hiker(s, 'ash'))).toBeCloseTo(Math.min(1, medium * 0.7));
    s.difficulty = 'hard';
    expect(hitChance(s, hiker(s, 'ash'))).toBeCloseTo(Math.min(1, medium * 1.2));
  });

  it('the Woods Monster: × the level’s, at most 50 %', () => {
    const { day, night } = BALANCE.woodsMonster.chance;
    expect(monsterChance({ phase: 'morning', difficulty: 'easy', abundance: 10 })).toBeCloseTo(
      day * 0.5,
    );
    expect(monsterChance({ phase: 'night', difficulty: 'hard', abundance: 10 })).toBeCloseTo(
      night * 1.5,
    );
    expect(
      monsterChance({ phase: 'night', difficulty: 'blackDiamond', abundance: 10 }),
    ).toBeCloseTo(night);
    expect(monsterChance({ phase: 'night', abundance: 10 })).toBeCloseTo(night);
  });
});

describe('levels: Black Diamond’s Appetite once a day (54, section 2; 59, section 18)', () => {
  it('every active hiker loses 1 once a day, at dawn after the night', () => {
    let s = fixtureGame();
    s.difficulty = 'blackDiamond';
    for (const h of s.hikers) h.stats.appetite = 10;
    // Nothing at the end of the Morning or the Afternoon.
    s = run(s, END, END);
    for (const h of s.hikers) expect(h.stats.appetite).toBe(10);
    s = run(s, END);
    expect(s.day).toBe(2);
    expect(s.phase).toBe('morning');
    for (const h of s.hikers) expect(h.stats.appetite).toBe(9);
    const drains = s.log.filter((e) => e.kind === 'stat' && e.cause === 'Black Diamond');
    expect(drains).toHaveLength(s.hikers.length);
    // Logged in the new day's Morning.
    expect(drains.every((e) => e.day === 2 && e.phase === 'morning')).toBe(true);
    // A second day: one more.
    s = run(s, END, END, END);
    for (const h of s.hikers) expect(h.stats.appetite).toBe(8);
  });

  it('reaching 0 gives an injury, as always', () => {
    let s = fixtureGame();
    s.difficulty = 'blackDiamond';
    hiker(s, 'ash').stats.appetite = 1;
    s = run(s, END, END);
    expect(hiker(s, 'ash').injuries).toBe(0);
    s = run(s, END);
    // It fills one of the party's injury slots first (59, section 3)…
    expect(s.partyInjuries?.filled).toBe(1);
    expect(hiker(s, 'ash').injuries).toBe(0);
    // …and with them full, it reaches the hiker.
    s.partyInjuries = { filled: BALANCE.injuries.party.slots };
    hiker(s, 'ash').stats.appetite = 1;
    // The next dawn (the drain is once a day, 59 section 18).
    s = run(s, END, END, END);
    expect(hiker(s, 'ash').injuries).toBe(1);
  });

  it('nothing on other levels', () => {
    let s = fixtureGame();
    s.difficulty = 'hard';
    for (const h of s.hikers) h.stats.appetite = 10;
    s = run(s, END);
    for (const h of s.hikers) expect(h.stats.appetite).toBe(10);
  });
});

describe('levels: shop prices (54, section 2)', () => {
  it('× the level’s, rounded, at least 1 cap', () => {
    expect(shopPrice({ difficulty: 'easy' }, 4)).toBe(4);
    expect(shopPrice({ difficulty: 'easy' }, 14)).toBe(13);
    expect(shopPrice({ difficulty: 'easy' }, 1)).toBe(1);
    expect(shopPrice({ difficulty: 'blackDiamond' }, 4)).toBe(5);
    expect(shopPrice({ difficulty: 'blackDiamond' }, 1)).toBe(1);
    expect(shopPrice({ difficulty: 'medium' }, 7)).toBe(7);
    expect(shopPrice({ difficulty: 'blackDiamond' }, 0)).toBe(0);
    expect(restockCost({ difficulty: 'blackDiamond' })).toEqual({ all: 3, one: 1 });
  });

  it('a Black Diamond station’s items cost × 1.15 of their usual price', () => {
    const s = hike('blackDiamond', undefined, 31);
    const { items } = openStation(s);
    expect(items.length).toBeGreaterThan(0);
    for (const o of items) {
      const usual = itemPrice(o.item.itemId, o.item.quality as Quality | undefined);
      if (o.hidden) continue;
      expect(o.price).toBe(Math.max(1, Math.round(usual * 1.15)));
    }
  });
});

describe('levels: injuries (54, section 4)', () => {
  it.each([
    ['easy', 3],
    ['medium', 2],
    ['hard', 2],
    ['blackDiamond', 1],
  ] as const)('%s: the injury that passes them out is number %i', (level, limit) => {
    const s = fixtureGame();
    s.difficulty = level;
    // Black Diamond's party slots are full, so injuries reach the hiker (59, section 3).
    if (level === 'blackDiamond') s.partyInjuries = { filled: BALANCE.injuries.party.slots };
    expect(injuryLimit(s)).toBe(limit);
    const ash = hiker(s, 'ash');
    for (let n = 1; n < limit; n++) {
      addInjury(s, ash, 'test', { source: { kind: 'other' } });
      expect(ash.status, `injury ${n}`).toBe('active');
    }
    addInjury(s, ash, 'test', { source: { kind: 'other' } });
    expect(ash.status).toBe('passedOut');
    // Injuries stop there.
    addInjury(s, ash, 'test', { source: { kind: 'other' } });
    expect(ash.injuries).toBe(limit);
    // Curing below the limit wakes them.
    cureInjuries(s, ash, 1, 'test');
    expect(ash.status).toBe('active');
  });
});

// 82-woods-monster-citro-tub-and-fixes.md, section 7.
describe('levels: a hike from before the limits came down', () => {
  it('a Medium hiker passes out at the 2nd injury', () => {
    const s = hike('medium');
    const h = s.hikers[0]!;
    addInjury(s, h, 'test', { source: { kind: 'other' } });
    expect(h.status).toBe('active');
    addInjury(s, h, 'test', { source: { kind: 'other' } });
    expect(h.status).toBe('passedOut');
  });

  it('a hiker already at the limit is up when the hike loads, and goes at the next injury', () => {
    const s = hike('medium');
    s.hikers[0]!.injuries = 2;
    const read = deserialize(serialize(s));
    if (!read.ok) throw new Error(read.reason);
    const h = read.state.hikers[0]!;
    expect(h).toMatchObject({ status: 'active', injuries: 2 });
    addInjury(read.state, h, 'test', { source: { kind: 'other' } });
    expect(h).toMatchObject({ status: 'passedOut', injuries: 2 });
  });

  it('a hiker out cold with an injury too many wakes with one cured', () => {
    const s = hike('medium');
    const h = s.hikers[0]!;
    Object.assign(h, { injuries: 3, status: 'passedOut', countdown: 2 });
    cureInjuries(s, h, 1, 'test');
    expect(h).toMatchObject({ status: 'active', injuries: 1 });
  });
});

describe('levels: the score and length (54, section 3.2)', () => {
  const OPTS: ScoreOptions = {
    trailRows: 15,
    challengeShare: 0.5,
    partySize: 4,
    reachedSummit: true,
  };
  const T: ScoreInputs = {
    attempts: 40,
    passes: 30,
    faced: 10,
    capsGained: 16,
    crafted: 12,
    partyLevel: 9,
    days: 19,
    injuries: 2,
    abandoned: 0,
  };

  it('the bonus goes to Easy and Medium at full length only', () => {
    expect(fullLengthBonus(hike('easy', 'full'))).toBe(5);
    expect(fullLengthBonus(hike('medium', 'full'))).toBe(5);
    expect(fullLengthBonus(hike('medium', 'normal'))).toBe(0);
    expect(fullLengthBonus(hike('hard'))).toBe(0);
    expect(fullLengthBonus(hike('blackDiamond'))).toBe(0);
    // An old save counts as Medium at full length.
    expect(fullLengthBonus(fixtureGame())).toBe(5);
  });

  it('it adds to the average and can lift a letter', () => {
    const plain = scoreHike(T, OPTS);
    const lifted = scoreHike(T, { ...OPTS, bonus: 5 });
    expect(lifted.average).toBeCloseTo(plain.average + 5);
    expect(lifted.bonus).toBe(5);
    expect(plain.bonus).toBeUndefined();
    const at = (avg: number) => BALANCE.score.letters.find(([, min]) => avg >= min)?.[0];
    expect(lifted.overall).toBe(at(plain.average + 5));
  });

  it('never above A+, never a P, and nothing on a hike that ended early', () => {
    const great: ScoreInputs = {
      ...T,
      passes: 40,
      faced: 15,
      capsGained: 30,
      crafted: 30,
      partyLevel: 20,
      days: 12,
      injuries: 0,
    };
    const card = scoreHike({ ...great, crafted: 8 }, { ...OPTS, bonus: 50 });
    expect(card.overall).toBe('A+');
    const ended = scoreHike(T, { ...OPTS, reachedSummit: false, bonus: 5 });
    expect(ended.bonus).toBeUndefined();
    expect(ended.average).toBeCloseTo(scoreHike(T, { ...OPTS, reachedSummit: false }).average);
  });
});
