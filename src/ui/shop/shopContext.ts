/**
 * Buying anywhere in the Trading Post (55-medium-fixes-caps-and-the-shop.md,
 * section 10.4). A tab asks to buy something; the Trading Post shows the
 * confirm, and on BUY the pass store pays and hands it over in one change,
 * with the register's clink. Nothing is spent by a misclick.
 */
import { createContext, useContext } from 'react';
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
}

export interface ShopApi {
  pass: TrailPass;
  /** Asks to buy: the confirm opens. */
  buy(purchase: Purchase): void;
}

export const ShopContext = createContext<ShopApi | null>(null);

/** The Trading Post's buying, for its tabs. */
export function useShop(): ShopApi {
  const api = useContext(ShopContext);
  if (!api) throw new Error('useShop outside the Trading Post');
  return api;
}
