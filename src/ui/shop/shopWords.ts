/**
 * The Trading Post's words (55-game-text.md, "The Trading Post"): its kicker
 * and title, the tabs and their lines, YOUR HIKERS, and buying's confirm.
 */
import type { CapKind, Cost } from '../../store/shop';

export type ShopTab = 'packs' | 'art' | 'cosmetics';

export const SHOP_TITLE = 'Trading Post';
export const SHOP_EXIT = 'EXIT';
export const shopKicker = (passName: string): string => `SHOP · ${passName.toUpperCase()}`;

/** The three tabs, in the menu buttons' style (10.3). */
export const SHOP_TABS: readonly { id: ShopTab; name: string; line: string; color: string }[] = [
  { id: 'packs', name: 'Packs & Keys', line: 'PACKS, BOXES AND KEYS', color: '#7A35C9' },
  { id: 'art', name: 'Card Art', line: 'GOLDEN AND PRISMATIC CARDS', color: '#B8860B' },
  { id: 'cosmetics', name: 'Cosmetics', line: 'HATS, FLAGS, TABLES AND MORE', color: '#2E7D6B' },
];

/** The Card Art tab's line (55-game-text.md, "Card Art"). */
export const CARD_ART_LINE =
  'Golden and prismatic versions of a hiker’s card, for hikers you have. Pick which one shows in Hiker Select, the Paths window and the Gallery.';

// ------------------------------------------------------------ your hikers

export const YOUR_HIKERS = 'YOUR HIKERS';
export const hikersOf = (n: number, total: number): string => `${n} of ${total}`;
export const packsOpenedLine = (n: number): string => `Packs opened: ${n}`;
export const capsEarnedLine = (n: number): string => `Golden caps earned: ${n}`;
export const completeLine = (n: number): string => `Complete: ${n}`;

// ------------------------------------------------------------ buying

/** "golden caps", or "golden cap" for 1. */
export const capsWord = (kind: CapKind, n: number): string =>
  `${kind === 'gold' ? 'golden' : 'prismatic'} ${n === 1 ? 'cap' : 'caps'}`;

/** "Buy a Random Hiker pack for 30 golden caps?" (one price) or "Buy a Booster Box?" (two). */
export const buyQuestion = (thing: string, costs: readonly Cost[]): string => {
  const one = costs.length === 1 ? costs[0] : undefined;
  return one ? `Buy ${thing} for ${one.n} ${capsWord(one.kind, one.n)}?` : `Buy ${thing}?`;
};

export const BUY = 'BUY';
export const CANCEL = 'CANCEL';
/** A two-price thing's button: `BUY WITH 80 GOLDEN CAPS`. */
export const buyWith = (cost: Cost): string =>
  `BUY WITH ${cost.n} ${capsWord(cost.kind, cost.n).toUpperCase()}`;
/** Not enough: `NEED 12 MORE`. */
export const needMore = (n: number): string => `NEED ${n} MORE`;
