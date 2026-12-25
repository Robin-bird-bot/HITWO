import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { DIFFICULTY, type DifficultyId } from '../config/difficulty';
import {
  CUSTOM_RULES,
  HELPERS,
  TWISTS,
  hardnessWords,
  ruleDiffers,
  type CustomRuleId,
} from '../content/customRules';
import {
  CUSTOM_MEDIUM,
  HELPER_IDS,
  TWIST_IDS,
  capsMultiplier,
  customAbandonedCaps,
  customCapsBase,
  customHardness,
  customReset,
  customSummitCaps,
  helpersMultiplier,
  readCustomRules,
  shownHardness,
  twistsMultiplier,
  type CustomBiome,
  type CustomRules,
  type TwistStep,
} from './custom';

const G = BALANCE.goldenCaps.grade;

/**
 * A level's own numbers in Custom's terms (section 4, 27). Black Diamond is
 * the new one (Part B): III → IV → V, the party at Level 3, its one
 * Nightmare Lands biome.
 */
function levelRules(id: DifficultyId): CustomRules {
  const d = DIFFICULTY[id];
  return {
    ...customReset(),
    biomes: d.trail ? [...d.trail.biomes] : ['random', 'random'],
    dials: {
      challengeShare: d.challengeShare,
      challengeTierOffset: d.challengeTierOffset,
      fixedTiers: d.fixedTiers ? [...d.fixedTiers] : null,
      opportunitiesPerSection: d.opportunitiesPerSection,
      injuryLimit: d.injuryLimit,
      injuryRaiseTo: d.injuryRaiseTo,
      practices: d.practices,
      appetitePerPhase: d.appetitePerPhase,
      appetitePerDay: d.appetitePerDay,
      luckBonus: d.luckBonus,
      rarityMultiplier: d.rarityMultiplier,
      kitPicks: { ...d.kitPicks },
      startLevel: d.startLevel,
      shopPriceMultiplier: d.shopPriceMultiplier,
      merchantEachBiome: d.merchantEachBiome,
      nightEventChanceMultiplier: d.nightEventChanceMultiplier,
      nightEventsCertain: d.nightEventsCertain,
    },
    storm: d.storm,
    stormFastLastThird: d.stormFastLastThird,
  };
}

/** Which way a rule's choices run: +1 harder along them, −1 easier, 0 no change. */
const HARDER: Readonly<Record<CustomRuleId, -1 | 0 | 1>> = {
  biomeCount: 0,
  tilesPerBiome: 0,
  challengeShare: 1,
  tier: 1,
  opportunities: -1,
  injuries: -1,
  backUpTo: -1,
  practice: 1,
  appetite: 1,
  luck: -1,
  rarity: -1,
  packing: 1,
  startLevel: -1,
  prices: 1,
  merchant: 1,
  storm: 1,
  weather: 0,
  nights: 1,
};

/** Every rule at its hardest (or easiest) choice. */
function extreme(hardest: boolean): CustomRules {
  return CUSTOM_RULES.reduce((r, rule) => {
    const dir = HARDER[rule.id];
    if (!dir) return r;
    const last = rule.choices.length - 1;
    const i = dir > 0 === hardest ? last : 0;
    return rule.pick(r, i);
  }, customReset());
}

/** Random Mode, Smog, Quality Control and the Perfection Tracker (56, section 5's example). */
const EXAMPLE: CustomRules = {
  ...customReset(),
  twists: { randomMode: 1, smog: 1, qualityControl: 1 },
  helpers: ['perfectionTracker'],
};

describe('Custom: the rules as data', () => {
  it("starts at Medium's numbers: 2 Random biomes of 7 tiles, everything on", () => {
    const r = customReset();
    expect(r.biomes).toEqual(['random', 'random']);
    expect(r.tilesPerBiome).toBe(7);
    expect(r.storm).toBe('off');
    expect(r.gamesOff).toEqual([]);
    expect(r.itemsOff).toEqual([]);
    expect(r.dials.challengeShare).toBe(0.5);
    expect(r.dials.injuryLimit).toBe(2);
    expect(r.dials).not.toHaveProperty('woodsMonsterMultiplier');
    for (const rule of CUSTOM_RULES) expect(ruleDiffers(rule, r)).toBe(false);
  });

  it('every rule is on one of its choices at Medium, and each choice reads back', () => {
    for (const rule of CUSTOM_RULES) {
      expect(rule.index(customReset()), rule.id).toBeGreaterThanOrEqual(0);
      rule.choices.forEach((_, i) => {
        expect(rule.index(rule.pick(customReset(), i)), `${rule.id} ${i}`).toBe(i);
      });
    }
  });

  it('changing the biome count keeps the places and adds Random ones', () => {
    const rule = CUSTOM_RULES.find((r) => r.id === 'biomeCount')!;
    const r = { ...customReset(), biomes: ['highDesert', 'alpine'] as CustomBiome[] };
    expect(rule.pick(r, 2).biomes).toEqual(['highDesert', 'alpine', 'random']);
    expect(rule.pick(r, 0).biomes).toEqual(['highDesert']);
  });

  it('Random Mode greys the tier, and No Night Events the night events', () => {
    expect(TWISTS.find((t) => t.id === 'randomMode')!.greys?.rule).toBe('tier');
    expect(HELPERS.find((h) => h.id === 'noNightEvents')!.greys?.rule).toBe('nights');
  });

  it('has a multiplier for every twist step and helper', () => {
    for (const t of TWISTS) {
      expect(BALANCE.custom.twists[t.id]?.length, t.id).toBe(t.steps.length);
      expect(t.stepNames.length).toBe(t.steps.length);
    }
    for (const h of HELPERS) expect(BALANCE.custom.helpers[h.id], h.id).toBeGreaterThan(0);
    expect(TWISTS.map((t) => t.id)).toEqual(TWIST_IDS);
    expect(HELPERS.map((h) => h.id)).toEqual(HELPER_IDS);
  });
});

describe('Custom: hardness (section 4)', () => {
  it("scores the four levels' own numbers on their own scale", () => {
    // Easy and Medium pass out an injury sooner than the marks were set for
    // (82, section 7), so each scores 0.13 more.
    expect(customHardness(levelRules('easy'))).toBeCloseTo(0, 0);
    expect(Math.abs(customHardness(levelRules('easy')) - 0)).toBeLessThanOrEqual(0.2);
    expect(Math.abs(customHardness(levelRules('medium')) - 1)).toBeLessThanOrEqual(0.2);
    expect(Math.abs(customHardness(levelRules('hard')) - 2)).toBeLessThanOrEqual(0.15);
    expect(customHardness(levelRules('blackDiamond'))).toBeGreaterThanOrEqual(3);
    // About 0.18, 1.17, 1.92 and 3.4 (the spec's 0.05 and 1.03, and the sooner limits). Black Diamond's
    // Appetite is once a day now (59, section 18): a third of a phase's 0.4. Then what an injury
    // brings stats back up to: Easy's 7 takes 0.1 off, Hard's and Black Diamond's 5 add it (95, 1).
    // And practices: Easy's no limit takes 0.05 off, Hard's 1 adds it, and Black Diamond's none adds 0.1 (94, 2.4).
    expect(customHardness(levelRules('easy'))).toBeCloseTo(0.18 - 0.1 - 0.05, 2);
    expect(customHardness(levelRules('medium'))).toBeCloseTo(1.17, 2);
    expect(customHardness(levelRules('hard'))).toBeCloseTo(1.92 + 0.1 + 0.05, 2);
    expect(customHardness(levelRules('blackDiamond'))).toBeCloseTo(
      3.4 - (0.4 * 2) / 3 + 0.1 + 0.1,
      2,
    );
    expect(customHardness(customReset())).toBeCloseTo(customHardness(levelRules('medium')), 9);
  });

  it('moving any dial toward harder never lowers it; a higher starting level never raises it', () => {
    const bases = [
      customReset(),
      levelRules('easy'),
      levelRules('hard'),
      extreme(true),
      extreme(false),
    ];
    for (const base of bases) {
      for (const rule of CUSTOM_RULES) {
        const dir = HARDER[rule.id];
        const hs = rule.choices.map((_, i) => customHardness(rule.pick(base, i)));
        for (let i = 1; i < hs.length; i++) {
          if (dir > 0) expect(hs[i]!, `${rule.id} ${i}`).toBeGreaterThanOrEqual(hs[i - 1]! - 1e-9);
          else if (dir < 0)
            expect(hs[i]!, `${rule.id} ${i}`).toBeLessThanOrEqual(hs[i - 1]! + 1e-9);
          else expect(hs[i]!, `${rule.id} ${i}`).toBeCloseTo(hs[0]!, 9);
        }
      }
    }
  });

  it('a Nightmare Lands biome adds to it; other biomes and tiles a biome do not', () => {
    const base = customReset();
    const nightmare = { ...base, biomes: ['nightmareLands', 'random'] as CustomBiome[] };
    const others = {
      ...base,
      biomes: ['alpine', 'meadow', 'lavaLands'] as CustomBiome[],
      tilesPerBiome: 9,
    };
    expect(customHardness(nightmare)).toBeCloseTo(customHardness(base) + 0.15, 9);
    expect(customHardness(others)).toBeCloseTo(customHardness(base), 9);
  });

  it('stays between −1 and 3.5', () => {
    expect(customHardness(extreme(true))).toBeLessThanOrEqual(3.5);
    expect(customHardness(extreme(true))).toBe(3.5);
    expect(customHardness(extreme(false))).toBeGreaterThanOrEqual(-1);
    expect(customHardness(extreme(false))).toBe(-1);
  });

  it('never changes with the twists and helpers', () => {
    const all: CustomRules = {
      ...customReset(),
      twists: Object.fromEntries(TWIST_IDS.map((id) => [id, 2 as TwistStep])),
      helpers: [...HELPER_IDS],
    };
    expect(customHardness(all)).toBe(customHardness(customReset()));
    expect(customHardness(EXAMPLE)).toBe(customHardness(customReset()));
  });

  it('has the words for each stretch of the scale', () => {
    expect(hardnessWords(-0.5)).toBe('EASIER THAN EASY');
    expect(hardnessWords(-0.2)).toBe('ABOUT EASY');
    expect(hardnessWords(0.5)).toBe('BETWEEN EASY AND MEDIUM');
    expect(hardnessWords(shownHardness(customHardness(customReset())))).toBe('ABOUT MEDIUM');
    expect(hardnessWords(1.4)).toBe('BETWEEN MEDIUM AND HARD');
    expect(hardnessWords(1.9)).toBe('ABOUT HARD');
    expect(hardnessWords(2.5)).toBe('BETWEEN HARD AND BLACK DIAMOND');
    expect(hardnessWords(2.75)).toBe('ABOUT BLACK DIAMOND');
    expect(hardnessWords(3.25)).toBe('HARDER THAN BLACK DIAMOND');
    expect(hardnessWords(3.5)).toBe('HARDER THAN BLACK DIAMOND');
  });
});

describe('Custom: golden caps (sections 2.6 and 5)', () => {
  it("pays 21 for a B, 27 for an A and 37 for a P on Medium's numbers (82, section 7)", () => {
    const r = customReset();
    expect([G.B!, G.A!, G.P!].map((g) => customSummitCaps(r, g))).toEqual([21, 27, 37]);
  });

  it('is ×1.18 with Random Mode, Smog, Quality Control and the Perfection Tracker: 25, 32, 44', () => {
    expect(twistsMultiplier(EXAMPLE).toFixed(2)).toBe('1.39');
    expect(helpersMultiplier(EXAMPLE).toFixed(2)).toBe('0.85');
    expect(capsMultiplier(EXAMPLE).toFixed(2)).toBe('1.18');
    expect([G.B!, G.A!, G.P!].map((g) => customSummitCaps(EXAMPLE, g))).toEqual([25, 32, 44]);
  });

  it('multiplies what is on, a pair at its step, kept within its limits', () => {
    expect(capsMultiplier(customReset())).toBe(1);
    expect(capsMultiplier({ twists: { smog: 2 }, helpers: [] })).toBeCloseTo(1.2, 9);
    expect(
      capsMultiplier({ twists: { smog: 1, oneLife: 1 }, helpers: ['noNightEvents'] }),
    ).toBeCloseTo(1.1 * 1.15 * 0.7, 9);
    const allTwists = Object.fromEntries(TWIST_IDS.map((id) => [id, 2 as TwistStep]));
    expect(capsMultiplier({ twists: allTwists, helpers: [] })).toBeLessThanOrEqual(3);
    expect(capsMultiplier({ twists: {}, helpers: [...HELPER_IDS] })).toBe(0.25);
  });

  it('scales with biomes and tiles a biome, kept within the tiles limits', () => {
    const r = customReset();
    const three = { ...r, biomes: ['random', 'random', 'random'] as CustomBiome[] };
    expect(customCapsBase(three)).toBeCloseTo(customCapsBase(r) * 1.5, 9);
    expect(customCapsBase({ ...r, tilesPerBiome: 4 })).toBeCloseTo(customCapsBase(r) * 0.6, 9);
    expect(customCapsBase({ ...r, tilesPerBiome: 9 })).toBeCloseTo(customCapsBase(r) * (9 / 7), 9);
  });

  it('pays nothing with one minigame or one item off', () => {
    expect(customSummitCaps({ ...customReset(), gamesOff: ['bee-attack'] }, G.P!)).toBe(0);
    expect(customSummitCaps({ ...customReset(), itemsOff: ['bandaid'] }, G.B!)).toBe(0);
    expect(customAbandonedCaps({ ...customReset(), itemsOff: ['bandaid'] }, 0.5)).toBe(0);
  });

  it("pays Standard's abandoned rule, halved, when abandoned halfway", () => {
    const r = customReset();
    const A = BALANCE.goldenCaps.abandoned;
    const full = customCapsBase(r);
    expect(customAbandonedCaps(r, 0.5)).toBe(
      Math.max(A.min, Math.round(full * A.share * 0.5 * 0.5)),
    );
    expect(customAbandonedCaps(r, 0.5)).toBe(5);
    expect(customAbandonedCaps(r, 0)).toBe(A.min);
  });

  it('reads Medium as the base for comparisons', () => {
    expect(CUSTOM_MEDIUM.tilesPerBiome).toBe(7);
  });
});

describe('Custom: Appetite lost, once a day (59, section 18)', () => {
  const appetite = CUSTOM_RULES.find((r) => r.id === 'appetite')!;
  const at = (label: string) =>
    appetite.pick(
      customReset(),
      appetite.choices.findIndex((c) => c.label === label),
    );

  it('the dial: its name, its line and 1 a day between none and 1 a phase', () => {
    expect(appetite.name).toBe('Appetite lost');
    expect(appetite.line).toBe(
      'Appetite every hiker loses at the end of each phase, or once a day.',
    );
    expect(appetite.choices.map((c) => c.label)).toEqual([
      'None',
      '1 a day',
      '1 a phase',
      '2 a phase',
    ]);
    expect(at('1 a day').dials).toMatchObject({ appetitePerDay: 1, appetitePerPhase: 0 });
    expect(at('2 a phase').dials).toMatchObject({ appetitePerDay: 0, appetitePerPhase: 2 });
    expect(appetite.index(customReset())).toBe(0);
  });

  it('a day’s drain counts as a third of a phase’s in the hardness', () => {
    const none = customHardness(at('None'));
    const phase = customHardness(at('1 a phase')) - none;
    const day = customHardness(at('1 a day')) - none;
    expect(phase).toBeCloseTo(BALANCE.custom.hardness.changes.appetite, 9);
    expect(day).toBeCloseTo(phase * BALANCE.custom.hardness.appetiteDayShare, 9);
    expect(BALANCE.custom.hardness.appetiteDayShare).toBeCloseTo(1 / 3, 9);
  });

  it('rules kept before it read as none a day, keeping their per-phase value', () => {
    const old = JSON.parse(JSON.stringify(at('2 a phase'))) as CustomRules;
    delete (old.dials as Partial<CustomRules['dials']>).appetitePerDay;
    const read = readCustomRules(old)!;
    expect(read.dials.appetitePerPhase).toBe(2);
    expect(read.dials.appetitePerDay).toBe(0);
    expect(readCustomRules(at('1 a day'))!.dials.appetitePerDay).toBe(1);
  });
});
