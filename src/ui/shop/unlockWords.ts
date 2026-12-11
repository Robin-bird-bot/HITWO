/**
 * The unlocks' words (58-game-text.md, "Unlocks"; 59-60-game-text.md,
 * "Nightmare card (59 §12)" and "Flags (59 §13)"; 61-62-game-text.md, "Pass
 * covers"): `LOCKED`, what earns each, their progress, the line under them
 * all, the `NEW` tag, the Nightmare card's steps, and the pass notice. The
 * things' names come from their content files.
 */
import { BALANCE } from '../../config/balance';
import { DIFFICULTY, type DifficultyId } from '../../config/difficulty';
import { deviceOfUnlock } from '../../content/deviceColors';
import { flagOfUnlock } from '../../content/flags';
import { coverOfUnlock } from '../../content/passCovers';
import { ROSTER_BY_ID } from '../../content/roster';
import {
  cardOfUnlock,
  type CardFoil,
  type NightmareStep,
  type Progress,
  type ShopUnlockId,
  type UnlockId,
} from '../../content/unlocks';

const COVERS = BALANCE.unlocks.covers;

/** A locked item's tag. */
export const LOCKED = 'LOCKED';
/** Earned, and not looked at yet. */
export const NEW_TAG = 'NEW';
/** Under all of them, small. */
export const DONT_COUNT = 'Custom hikes and the Gallery don’t count.';

/** What earns each flag, TrailMate and cover (58-game-text.md, "What earns each"; 62's "Pass covers"). */
export const SHOP_UNLOCK_HOW: Readonly<Record<ShopUnlockId, string>> = {
  goldenFlag: 'A P on Medium or harder',
  diamondFlag: 'A P on Hard or harder',
  blackDiamondFlag: 'A hiker reaches The Embers on Black Diamond.',
  doubleBlackDiamondFlag: 'A hiker reaches The Blaze on Black Diamond.',
  nightmareConquerorFlag: 'Summit Black Diamond.',
  prismaticFlag: 'Unlock every hiker',
  prismaticDevice: 'See every minigame',
  goldenDevice: 'Summit Medium or harder without failing a minigame',
  nightmareDevice: `Beat ${BALANCE.unlocks.tierVWins.goal} Tier V minigames`,
  goldenCover: `Reach ${COVERS.summits} summits`,
  prismaticCover: 'Visit every biome',
  nightmareCover: `Summit Black Diamond ${COVERS.blackDiamondSummits} times`,
};

/** What earns a hiker's card (the Nightmare card: its first step, 59 §12). */
export function cardHow(foil: CardFoil, name: string): string {
  if (foil === 'gold') return `A P with ${name} in the party`;
  if (foil === 'prism') return `All ${BALANCE.packs.repeats} of ${name}’s repeats`;
  return `REACH THE EMBERS WITH ${name.toUpperCase()}`;
}

const NIGHTMARE_PRICE = BALANCE.cardArt.nightmarePrice;

/**
 * Under an earned Nightmare card's price, its next steps (59-60-game-text.md,
 * "Nightmare card"): `REACH THE BLAZE: 10 · SUMMIT: FREE` at The Embers,
 * `SUMMIT WITH DUKE: FREE` at The Blaze. None once given.
 */
export function nightmareNext(step: NightmareStep, name: string): string | null {
  if (step === 'embers') return `REACH THE BLAZE: ${NIGHTMARE_PRICE.blaze.prism} · SUMMIT: FREE`;
  if (step === 'blaze') return `SUMMIT WITH ${name.toUpperCase()}: FREE`;
  return null;
}

/** Under a Nightmare card a summit gave: `FREE: DUKE SUMMITED BLACK DIAMOND`. */
export const nightmareGivenLine = (name: string): string =>
  `FREE: ${name.toUpperCase()} SUMMITED BLACK DIAMOND`;

/** The progress under a locked one, where it has a count. */
export function shopProgress(id: ShopUnlockId, p: Progress): string | null {
  if (id === 'prismaticFlag') return `HIKERS ${p.n} OF ${p.of}`;
  if (id === 'prismaticDevice') return `MINIGAMES ${p.n} OF ${p.of}`;
  if (id === 'nightmareDevice') return `TIER V WINS ${p.n} OF ${p.of}`;
  if (id === 'goldenCover') return `SUMMITS ${p.n} OF ${p.of}`;
  if (id === 'prismaticCover') return `BIOMES ${p.n} OF ${p.of}`;
  if (id === 'nightmareCover') return `BLACK DIAMOND SUMMITS ${p.n} OF ${p.of}`;
  return null;
}

/** A Prismatic card's progress: `REPEATS 2 OF 3`. */
export const repeatsProgress = (p: Progress): string => `REPEATS ${p.n} OF ${p.of}`;

// ------------------------------------------------------------ the notice

const FOIL_NAME: Readonly<Record<CardFoil, string>> = {
  gold: 'Golden',
  prism: 'Prismatic',
  nightmare: 'Nightmare',
};

const nameOf = (hikerId: string): string => ROSTER_BY_ID.get(hikerId)?.name ?? hikerId;
const levelName = (level: DifficultyId | undefined, or: DifficultyId): string =>
  DIFFICULTY[level ?? or].name;

/**
 * The thing, as the notice says it: "the Golden flag", "Duke’s Nightmare
 * card", "the Golden pass cover".
 */
export function unlockThing(id: UnlockId): string {
  const card = cardOfUnlock(id);
  if (card) return `${nameOf(card.hikerId)}’s ${FOIL_NAME[card.foil]} card`;
  const flag = flagOfUnlock(id);
  if (flag) return `the ${flag.name} flag`;
  const cover = coverOfUnlock(id);
  if (cover) return `the ${cover.name} pass cover`;
  const device = deviceOfUnlock(id);
  return device ? `the ${device.name} TrailMate` : id;
}

/**
 * What earned it, as the notice says it: "a P on Medium". A Nightmare card
 * by its step (59, section 12; Claude's words).
 */
export function unlockEarnedBy(id: UnlockId, level?: DifficultyId, step?: NightmareStep): string {
  const card = cardOfUnlock(id);
  if (card) {
    const name = nameOf(card.hikerId);
    if (card.foil === 'gold') return `a P on ${levelName(level, 'easy')} with ${name}`;
    if (card.foil === 'prism') return `all ${BALANCE.packs.repeats} of ${name}’s repeats`;
    if (step === 'embers') return `reaching The Embers on Black Diamond with ${name}`;
    if (step === 'blaze') return `reaching The Blaze on Black Diamond with ${name}`;
    return `a Black Diamond summit with ${name}`;
  }
  switch (id as ShopUnlockId) {
    case 'goldenFlag':
      return `a P on ${levelName(level, 'medium')}`;
    case 'diamondFlag':
      return `a P on ${levelName(level, 'hard')}`;
    case 'blackDiamondFlag':
      return 'a hiker reaching The Embers on Black Diamond';
    case 'doubleBlackDiamondFlag':
      return 'a hiker reaching The Blaze on Black Diamond';
    case 'nightmareConquerorFlag':
      return 'a Black Diamond summit';
    case 'prismaticFlag':
      return 'every hiker unlocked';
    case 'prismaticDevice':
      return 'every minigame seen';
    case 'goldenDevice':
      return `a summit on ${levelName(level, 'medium')} without failing a minigame`;
    case 'nightmareDevice':
      return `${BALANCE.unlocks.tierVWins.goal} Tier V wins`;
    case 'goldenCover':
      return `${COVERS.summits} summits`;
    case 'prismaticCover':
      return 'every biome visited';
    case 'nightmareCover':
      return `${COVERS.blackDiamondSummits} Black Diamond summits`;
  }
}

/** The pass notice: "Unlocked in the shop: the Golden flag. You earned it: a P on Medium." */
export const unlockNotice = (id: UnlockId, level?: DifficultyId, step?: NightmareStep): string =>
  `Unlocked in the shop: ${unlockThing(id)}. You earned it: ${unlockEarnedBy(id, level, step)}.`;
