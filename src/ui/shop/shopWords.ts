/**
 * The Trading Post's words (55-game-text.md, "The Trading Post"): its kicker
 * and title, the tabs and their lines, YOUR HIKERS, and buying's confirm.
 */
import type { CapKind, Cost } from '../../store/shop';

export type ShopTab = 'packs' | 'art' | 'cosmetics';

export const SHOP_TITLE = 'Trading Post';
export const SHOP_EXIT = 'EXIT';
export const shopKicker = (passName: string): string => `SHOP · ${passName.toUpperCase()}`;

export const PACKS_AND_KEYS = 'Packs & Keys';
export const CARD_ART = 'Card Art';
export const COSMETICS = 'Cosmetics';

/** The three tabs, in the menu buttons' style (10.3). */
export const SHOP_TABS: readonly { id: ShopTab; name: string; line: string; color: string }[] = [
  { id: 'packs', name: PACKS_AND_KEYS, line: 'PACKS, BOXES AND KEYS', color: '#7A35C9' },
  { id: 'art', name: CARD_ART, line: 'GOLDEN AND PRISMATIC CARDS', color: '#B8860B' },
  { id: 'cosmetics', name: COSMETICS, line: 'HATS, FLAGS, TABLES AND MORE', color: '#2E7D6B' },
];

export type CosmeticCategory = 'hats' | 'flags' | 'tables' | 'colors' | 'devices' | 'covers';

/**
 * The Cosmetics tab's chips (55-game-text.md, "Cosmetics"); `PLAYER COLORS`
 * in place of `TOKEN RINGS` (56-game-text.md, "Player colors").
 */
export const COSMETIC_CATEGORIES: readonly { id: CosmeticCategory; label: string }[] = [
  { id: 'hats', label: 'HATS' },
  { id: 'flags', label: 'FLAGS' },
  { id: 'tables', label: 'TABLE SKINS' },
  { id: 'colors', label: 'PLAYER COLORS' },
  { id: 'devices', label: 'DEVICE COLORS' },
  { id: 'covers', label: 'PASS COVERS' },
];

/** The looks' states (55-game-text.md, "Cosmetics" and "Card Art"). */
export const OWNED = 'OWNED';
export const EQUIP = 'EQUIP';
export const EQUIPPED = 'EQUIPPED';
export const SHOWING = 'SHOWING';
export const SHOW_THIS = 'OWNED · SHOW THIS';
/** On a player color's or a flag's card (56-game-text.md, "Player colors"). */
export const ANIMATED = 'ANIMATED';
export const SHINE = 'SHINE';

/** The Card Art tab's line (55-game-text.md, "Card Art"). */
export const CARD_ART_LINE =
  'Golden and prismatic versions of a hiker’s card, for hikers you have. Pick which one shows in Hiker Select, the Paths window and the Gallery.';

// ------------------------------------------------------------ notices

/**
 * Said once, on the Trading Post's next visit, when the pass's token rings
 * were paid back (56-game-text.md, "Player colors"). Both kinds of caps when
 * both came back (Claude's: "… +40 golden caps and +5 prismatic caps.").
 */
export function ringRefundLine(gold: number, prism: number): string {
  const parts = [
    ...(gold > 0 ? [`+${gold} ${capsWord('gold', gold)}`] : []),
    ...(prism > 0 ? [`+${prism} ${capsWord('prism', prism)}`] : []),
  ];
  return `Token rings are gone, so their caps are back in your wallet: ${parts.join(' and ')}.`;
}

/**
 * Said once, on the Trading Post's next visit, when the pass's unopened
 * Choice packs were paid back (56-game-text.md, "The vending machine").
 */
export const choicePacksLine = (gold: number): string =>
  `Choice packs are gone, so your unopened ones were paid back: +${gold} golden caps.`;

/** The notice's button. */
export const NOTICE_OK = 'OK';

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
