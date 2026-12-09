/**
 * The unlocks' words (58-game-text.md, "Unlocks"): `LOCKED`, what earns each,
 * their progress, the line under them all, the `NEW` tag, and the pass
 * notice. The things' names come from their content files.
 */
import { BALANCE } from '../../config/balance';
import { DIFFICULTY, type DifficultyId } from '../../config/difficulty';
import { deviceOfUnlock } from '../../content/deviceColors';
import { flagOfUnlock } from '../../content/flags';
import { ROSTER_BY_ID } from '../../content/roster';
import {
  cardOfUnlock,
  type CardFoil,
  type Progress,
  type ShopUnlockId,
  type UnlockId,
} from '../../content/unlocks';

/** A locked item's tag. */
export const LOCKED = 'LOCKED';
/** Earned, and not looked at yet. */
export const NEW_TAG = 'NEW';
/** Under all of them, small. */
export const DONT_COUNT = 'Custom hikes and the Gallery don’t count.';

/** What earns each flag and TrailMate (58-game-text.md, "What earns each"). */
export const SHOP_UNLOCK_HOW: Readonly<Record<ShopUnlockId, string>> = {
  goldenFlag: 'A P on Medium or harder',
  diamondFlag: 'A P on Hard or harder',
  blackDiamondFlag: 'Summit Black Diamond',
  prismaticFlag: 'Unlock every hiker',
  prismaticDevice: 'See every minigame',
  goldenDevice: 'Summit Medium or harder without failing a minigame',
  nightmareDevice: `Beat ${BALANCE.unlocks.tierVWins.goal} Tier V minigames`,
};

/** What earns a hiker's card. */
export function cardHow(foil: CardFoil, name: string): string {
  if (foil === 'gold') return `A P with ${name} in the party`;
  if (foil === 'prism') return `All ${BALANCE.packs.repeats} of ${name}’s repeats`;
  return `Summit Black Diamond with ${name} in the party`;
}

/** The progress under a locked one, where it has a count. */
export function shopProgress(id: ShopUnlockId, p: Progress): string | null {
  if (id === 'prismaticFlag') return `HIKERS ${p.n} OF ${p.of}`;
  if (id === 'prismaticDevice') return `MINIGAMES ${p.n} OF ${p.of}`;
  if (id === 'nightmareDevice') return `TIER V WINS ${p.n} OF ${p.of}`;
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

/** The thing, as the notice says it: "the Golden flag", "Duke’s Nightmare card". */
export function unlockThing(id: UnlockId): string {
  const card = cardOfUnlock(id);
  if (card) return `${nameOf(card.hikerId)}’s ${FOIL_NAME[card.foil]} card`;
  const flag = flagOfUnlock(id);
  if (flag) return `the ${flag.name} flag`;
  const device = deviceOfUnlock(id);
  return device ? `the ${device.name} TrailMate` : id;
}

/** What earned it, as the notice says it: "a P on Medium". */
export function unlockEarnedBy(id: UnlockId, level?: DifficultyId): string {
  const card = cardOfUnlock(id);
  if (card) {
    const name = nameOf(card.hikerId);
    if (card.foil === 'gold') return `a P on ${levelName(level, 'easy')} with ${name}`;
    if (card.foil === 'prism') return `all ${BALANCE.packs.repeats} of ${name}’s repeats`;
    return `a Black Diamond summit with ${name}`;
  }
  switch (id as ShopUnlockId) {
    case 'goldenFlag':
      return `a P on ${levelName(level, 'medium')}`;
    case 'diamondFlag':
      return `a P on ${levelName(level, 'hard')}`;
    case 'blackDiamondFlag':
      return 'a Black Diamond summit';
    case 'prismaticFlag':
      return 'every hiker unlocked';
    case 'prismaticDevice':
      return 'every minigame seen';
    case 'goldenDevice':
      return `a summit on ${levelName(level, 'medium')} without failing a minigame`;
    case 'nightmareDevice':
      return `${BALANCE.unlocks.tierVWins.goal} Tier V wins`;
  }
}

/** The pass notice: "Unlocked in the shop: the Golden flag. You earned it: a P on Medium." */
export const unlockNotice = (id: UnlockId, level?: DifficultyId): string =>
  `Unlocked in the shop: ${unlockThing(id)}. You earned it: ${unlockEarnedBy(id, level)}.`;
