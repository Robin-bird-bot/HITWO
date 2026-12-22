/**
 * Hiker Select's keys (55-game-text.md, "Hiker Select: keys"): the KEYS
 * button's counts and the unlock question.
 */
const keys = (n: number) => `${n} golden key${n === 1 ? '' : 's'}`;

/** The unlock: the padlock pops and falls, and the card flips over to the hiker (~600 ms). */
export const UNLOCK_MS = 600;

export const UNLOCK = 'UNLOCK';
export const USE_PRISM_KEY = 'USE A PRISMATIC KEY';
export const GO_TO_SHOP = 'GO TO THE SHOP';
export const CANCEL = 'CANCEL';

/** "Unlock Boss & Gracie for 3 golden keys?" ("for 1 golden key?"). */
export const unlockFor = (name: string, n: number): string => `Unlock ${name} for ${keys(n)}?`;

/** Keys are free (the tutorial): the question without a price. */
export const unlockFree = (name: string): string => `Unlock ${name}?`;

/** "You need 2 more golden keys." */
export const needKeys = (n: number): string =>
  `You need ${n} more golden key${n === 1 ? '' : 's'}.`;

/** The KEYS button for a screen reader: its counts, or infinite when keys are free. */
export const keysLabel = (wallet: { gold: number; prism: number } | null): string =>
  wallet
    ? `Keys: ${keys(wallet.gold)} and ${wallet.prism} prismatic key${wallet.prism === 1 ? '' : 's'}. Pick a locked hiker to unlock.`
    : 'Keys: infinite. Pick a locked hiker to unlock.';
