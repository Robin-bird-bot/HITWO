/**
 * Buying anywhere in the Trading Post (55-medium-fixes-caps-and-the-shop.md,
 * section 10.4). A tab asks to buy something; the Trading Post shows the
 * confirm, and on BUY the pass store pays and hands it over in one change,
 * with the register's clink. Nothing is spent by a misclick.
 */
import { createContext, useContext } from 'react';
import type { KeyKind } from '../../content/packs';
import type { TrailPass } from '../../store/passes';
import type { Cost, Price } from '../../store/shop';

export interface Purchase {
  /** As the question says it: "a Random Hiker pack", "a golden card for Finn". */
  thing: string;
  price: Price;
  /** What buying it gives the pass, after paying (`now` dates card art's postmark). */
  give?(p: TrailPass, now: string): TrailPass;
  /** After it's bought (the machine's coil turns, a card shines). */
  onBought?(cost: Cost): void;
  /** The tab asks on its own screen (the machine's, 11.3), not over the whole Trading Post. */
  inPlace?: boolean;
  /** A key bought: the wallet's chip holds it back until it lands (`flyKey`). */
  key?: KeyKind;
}

/** The wallet's four chips (10.3). */
export type WalletChip = 'gold-caps' | 'prism-caps' | 'gold-keys' | 'prism-keys';

export interface ShopApi {
  pass: TrailPass;
  /** Asks to buy: the confirm opens. */
  buy(purchase: Purchase): void;
  /** What's being asked about, for a tab that asks in place. */
  asking: Purchase | null;
  /** BUY with this cost, or CANCEL (null). */
  answer(cost: Cost | null): void;
  /** A bought key flies from this element to its wallet chip, which counts it as it lands. */
  flyKey(kind: KeyKind, from: Element): void;
  /** The wallet holds back this much of a chip until it lands (`fly`): a repeat's reward (14). */
  hold(chip: WalletChip, n: number): void;
  /** `n` of a chip's things fly from this element to the chip, which counts them as they land. */
  fly(chip: WalletChip, n: number, from: Element): void;
  /** The tray's pack (`pass.unopened[index]`) being opened over the Trading Post (14), or null. */
  opening: number | null;
  /** Opens the tray's pack at `index` (14). */
  openPack(index: number): void;
}

export const ShopContext = createContext<ShopApi | null>(null);

/** The Trading Post's buying, for its tabs. */
export function useShop(): ShopApi {
  const api = useContext(ShopContext);
  if (!api) throw new Error('useShop outside the Trading Post');
  return api;
}
