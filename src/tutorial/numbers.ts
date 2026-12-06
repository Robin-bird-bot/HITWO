/**
 * The numbers the tutorial's text quotes, read from balance.ts, so the words
 * always match the game (49-tutorial-gallery-and-rewards.md, section 9.6).
 * In the script they're `{tokens}`: "Each move costs {move.appetite} Appetite."
 */
import { BALANCE } from '../config/balance';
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
};

const TOKEN = /\{([a-zA-Z.]+)\}/g;

/** The tokens a text uses. */
export const tokensIn = (text: string): string[] => [...text.matchAll(TOKEN)].map((m) => m[1]!);

/** The text with its numbers filled in. An unknown token stays as it is (a test catches it). */
export const fillNumbers = (text: string): string =>
  text.replace(TOKEN, (all, key: string) =>
    TUT_NUMBERS[key] !== undefined ? String(TUT_NUMBERS[key]) : all,
  );
