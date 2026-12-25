/**
 * The numbers the booklet's words quote, read from the game's own settings,
 * so the words always match the game (78-the-booklet.md, section 5.2; moved
 * from the old tutorial's src/tutorial/numbers.ts, 49 section 9.6). In the
 * words they're `{tokens}`: "Most lines cost {move.appetite} Appetite." A
 * token with `|nth` is written as an ordinal: `{passOut.easy|nth}` is "4th".
 *
 * It lives under ui/ because it reads How Hard?'s `levelFacts`.
 */
import { BALANCE } from '../../config/balance';
import { DIFFICULTY } from '../../config/difficulty';
import { moraleLuck } from '../../engine';
import { QUALITIES } from '../../engine/items/quality';
import { SLOT_INDEXES } from '../../store/passes';
import { nth } from '../app/ordinal';
import { levelFacts } from '../levels/howHard';

const B = BALANCE;

/** The Morale that gives no Luck either way: the engine's own `moraleLuck`, tried at each point. */
function evenMorale(): number {
  for (let m = B.stats.min; m <= B.stats.max; m += 1) if (moraleLuck(m) === 0) return m;
  return Math.round(B.stats.max / 2);
}

export const BOOK_NUMBERS: Readonly<Record<string, number>> = {
  'slots.count': SLOT_INDEXES.length,
  'party.size': B.party.size,
  'keys.openFromStart': B.keys.openFromStart.length,
  // The cheapest key cost a hiker has, and what a hiker without one costs.
  'keys.common': Math.min(...Object.values(B.keys.cost)),
  'keys.rare': B.keys.fallback,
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
  'pick.base': B.packing.picks.base,
  'pick.perHiker': B.packing.picks.perHiker,
  'caps.bonus': B.packing.caps.allThreeBonus,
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
  'thresholds.fatigued': B.thresholds.fatigued,
  'thresholds.exhausted': B.thresholds.exhausted,
  'thresholds.hungry': B.thresholds.hungry,
  'thresholds.famished': B.thresholds.famished,
  // Medium's limit, where the words don't name a level.
  'injuries.passOut': DIFFICULTY.medium.injuryLimit,
  // What an injury brings stats back up to, by level (95, section 1).
  'raiseTo.easy': DIFFICULTY.easy.injuryRaiseTo,
  'raiseTo.medium': DIFFICULTY.medium.injuryRaiseTo,
  'raiseTo.hard': DIFFICULTY.hard.injuryRaiseTo,
  // Each level's: the injury that passes a hiker out.
  'passOut.easy': DIFFICULTY.easy.injuryLimit,
  'passOut.medium': DIFFICULTY.medium.injuryLimit,
  'passOut.hard': DIFFICULTY.hard.injuryLimit,
  'passOut.nights': B.passOut.countdownNights,
  'challenges.easy': levelFacts('easy').challengesOf10,
  'challenges.medium': levelFacts('medium').challengesOf10,
  'challenges.hard': levelFacts('hard').challengesOf10,
  'bd.startLevel': DIFFICULTY.blackDiamond.startLevel,
  'bd.startPoints': DIFFICULTY.blackDiamond.startPoints,
  'lucky.luck': B.conditions.luck,
  'happy.extra': B.conditions.happyExtra,
  // Morale's Luck (81, section 5.2): at 0, at 10, and the Morale where it's even.
  'luck.atZero': B.luck.fromMorale.atZero,
  'luck.atTen': B.luck.fromMorale.atTen,
  'luck.evenAt': evenMorale(),
  'hungry.luck': B.thresholdEffects.hungry.luck,
  'night.lowMorale': Math.max(...B.nightEvents.chance.lowMorale.map((m) => m.atMost)),
  'night.veryLowMorale': Math.min(...B.nightEvents.chance.lowMorale.map((m) => m.atMost)),
  'wet.morale': B.conditions.moraleLoss,
  'burning.injuryAt': B.conditions.burning.injuryAt,
  'shivering.frozenAt': B.conditions.shivering.frozenAt,
  'shivering.injuryAt': B.conditions.shivering.injuryAt,
  'extreme.minTiers': B.extreme.minTiers,
  'crates.base': B.rewards.crates.base,
  'crates.perHiker': B.rewards.crates.perExtraHiker,
  'crates.extreme': B.rewards.crates.extremeBonus,
  'weather.daysMin': B.weather.schedule.days.min,
  'weather.daysMax': B.weather.schedule.days.max,
  'weather.forecast': B.weather.forecastDays,
  'xp.firstLevel': B.xp.levelAt[0]!,
  'xp.checkIn': B.station.checkInXp,
  'xp.passPerTier': B.challenges.passXpPerTier,
  'trails.tierTwo': B.trails.cost.tier2,
  'trails.tierThree': B.trails.cost.tier3,
  'trails.tierFour': B.trails.cost.tier4,
  'trails.openTree': B.trails.cost.openTree,
  'trails.levelUpOne': B.trails.cost.levelByTier[1],
  'trails.levelUpTwo': B.trails.cost.levelByTier[2],
  'trails.levelUpThree': B.trails.cost.levelByTier[3],
  'trails.levelUpFour': B.trails.cost.levelByTier[4],
  'trails.levelTierTwo': B.trails.unlockLevel[2],
  'trails.levelTierThree': B.trails.unlockLevel[3],
  'trails.levelTierFour': B.trails.unlockLevel[4],
  'singer.energy': B.trails.singer.energy[0]!,
  'singer.morale': B.trails.singer.morale[0]!,
};

/** `{token}` or `{token|nth}`. Not `{list:…}` (a live list: `bookText.ts`). */
const TOKEN = /\{([a-zA-Z.]+)(?:\|(nth))?\}/g;

/** The tokens a text uses. */
export const tokensIn = (text: string): string[] => [...text.matchAll(TOKEN)].map((m) => m[1]!);

/** Whether an unknown token should stop everything: in dev and in tests, not in a build. */
const strict = (): boolean => import.meta.env.DEV || import.meta.env.MODE === 'test';

/**
 * The text with its numbers filled in. An unknown token throws in dev and
 * tests, and stays as it is in a build (section 5.2).
 */
export const fillNumbers = (text: string): string =>
  text.replace(TOKEN, (all, key: string, format: string | undefined) => {
    const n = BOOK_NUMBERS[key];
    if (n === undefined) {
      if (strict()) throw new Error(`The booklet has no number "${key}".`);
      return all;
    }
    // A real minus sign, as the game writes one.
    return format === 'nth' ? nth(n) : n < 0 ? `−${-n}` : String(n);
  });
