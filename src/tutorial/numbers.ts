/**
 * The numbers the tutorial's text quotes, read from balance.ts, so the words
 * always match the game (49-tutorial-gallery-and-rewards.md, section 9.6).
 * In the script they're `{tokens}`: "Each move costs {move.appetite} Appetite."
 */
import { BALANCE } from '../config/balance';
import { DIFFICULTY } from '../config/difficulty';
import { QUALITIES } from '../engine/items/quality';
import { SLOT_INDEXES } from '../store/passes';

const B = BALANCE;

export const TUT_NUMBERS: Readonly<Record<string, number>> = {
  'slots.count': SLOT_INDEXES.length,
  'party.size': B.party.size,
  'keys.openFromStart': B.keys.openFromStart.length,
  'stats.max': B.stats.max,
  'move.appetite': B.lines.baseAppetite.normal,
  'move.paved': B.lines.baseAppetite.paved,
  'move.steepEnergy': B.lines.extra.steep.energy ?? 0,
  'move.muddyAppetite': B.lines.extra.muddy.appetite ?? 0,
  'move.roughMorale': B.lines.extra.rough.morale ?? 0,
  'move.nightAppetite': B.night.moveExtraAppetite,
  'moveAll.perHiker': B.moveAll.perHikerAppetite,
  'scavenge.energy': B.scavenge.energy,
  'scavenge.cards': B.scavenge.cards,
  'run.biomes': B.run.slots.length,
  'pack.items': B.packing.picks.base + B.packing.picks.perHiker * B.party.size,
  'pack.itemRespins': B.packing.itemRespins,
  'pack.bundles': B.packing.bundlesEach,
  'pack.bundleRespins': B.packing.bundleRespins,
  // Lesson 5, Actions.
  'tend.energy': B.abundance.tendEnergy,
  'tend.abundance': B.abundance.tend,
  'craft.energy': B.items.craft.energy,
  'craft.cards': B.items.craft.deal.cards,
  'craft.flips': B.items.craft.deal.flips,
  'quality.min': QUALITIES[0]!,
  'quality.max': QUALITIES[QUALITIES.length - 1]!,
  'abundance.max': B.abundance.max,
  'abundance.night': B.abundance.nightRecovery,
  'abundance.return': B.abundance.returnToNature,
  'bag.slots': B.inventory.bagSlots,
  'equip.slots': B.inventory.equipSlots,
  'resources.max': B.inventory.resourceLimit,
  'sleep.energy': B.sleep.energy,
  'night.noSleepEnergy': B.night.noSleepEnergy,
  'night.scavengeEnergy': B.night.scavengeExtraEnergy,
  'fire.company': B.sitByFire.company,
  'fire.morale': B.sitByFire.morale,
  // Lesson 6, Bars and Conditions.
  'thresholds.fatigued': B.thresholds.fatigued,
  'thresholds.exhausted': B.thresholds.exhausted,
  'thresholds.hungry': B.thresholds.hungry,
  'thresholds.famished': B.thresholds.famished,
  // The tutorial's hike has no level: Medium's limit.
  'injuries.passOut': DIFFICULTY.medium.injuryLimit,
  'injuries.raiseTo': B.injuries.raiseStatsBelowTo,
  'passOut.nights': B.passOut.countdownNights,
  'lucky.luck': B.conditions.luck,
  'happy.extra': B.conditions.happyExtra,
  'wet.morale': B.conditions.moraleLoss,
  'burning.injuryAt': B.conditions.burning.injuryAt,
  'shivering.frozenAt': B.conditions.shivering.frozenAt,
  'shivering.injuryAt': B.conditions.shivering.injuryAt,
  // Lesson 7, Challenges and Opportunities.
  'extreme.minTiers': B.extreme.minTiers,
  'crates.base': B.rewards.crates.base,
  'crates.perHiker': B.rewards.crates.perExtraHiker,
  'crates.extreme': B.rewards.crates.extremeBonus,
  // Lesson 8, Night and Weather.
  'weather.daysMin': B.weather.schedule.days.min,
  'weather.daysMax': B.weather.schedule.days.max,
  'weather.forecast': B.weather.forecastDays,
  // Lesson 9, Traits and Leveling Up.
  'xp.firstLevel': B.xp.levelAt[0]!,
  'xp.checkIn': B.station.checkInXp,
  'xp.passPerTier': B.challenges.passXpPerTier,
  'trails.tierTwo': B.trails.cost.tier2,
  'trails.tierThree': B.trails.cost.tier3,
  'trails.tierFour': B.trails.cost.tier4,
  'trails.openTree': B.trails.cost.openTree,
  'trails.levelTierTwo': B.trails.unlockLevel[2],
  'trails.levelTierThree': B.trails.unlockLevel[3],
  'trails.levelTierFour': B.trails.unlockLevel[4],
  'singer.energy': B.trails.singer.energy[0]!,
  'singer.morale': B.trails.singer.morale[0]!,
};

const TOKEN = /\{([a-zA-Z.]+)\}/g;

/** The tokens a text uses. */
export const tokensIn = (text: string): string[] => [...text.matchAll(TOKEN)].map((m) => m[1]!);

/** The text with its numbers filled in. An unknown token stays as it is (a test catches it). */
export const fillNumbers = (text: string): string =>
  text.replace(TOKEN, (all, key: string) =>
    TUT_NUMBERS[key] !== undefined ? String(TUT_NUMBERS[key]) : all,
  );
