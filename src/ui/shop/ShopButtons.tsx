/**
 * The Trading Post's small buttons (55-medium-fixes-caps-and-the-shop.md,
 * section 10.4; shop-hats.png, shop-flags.png, shop-art.png):
 *
 * - **PriceButton:** the price with its cap, gold for golden caps and the
 *   pastel rainbow for prismatic. Without enough it greys and says
 *   `NEED {n} MORE`. Clicking it asks to buy (the confirm).
 * - **StateButton:** `OWNED`, `EQUIP`, `EQUIPPED`, `SHOWING`,
 *   `OWNED · SHOW THIS`: cream with teal letters, or teal when it's on.
 */
import type { ReactNode } from 'react';
import { costsOf, shortBy, type Price } from '../../store/shop';
import { Cap } from '../parchment/Cap';
import styles from './ShopButtons.module.css';
import { useShop } from './shopContext';
import { needMore } from './shopWords';

export function PriceButton({
  price,
  onBuy,
  label,
}: {
  price: Price;
  onBuy(): void;
  /** For a screen reader: what it buys. */
  label?: string;
}) {
  const { pass } = useShop();
  const costs = costsOf(price);
  const short = costs.map((c) => shortBy(pass.caps, c));
  const can = short.some((n) => n === 0);
  const prism = costs.length === 1 && costs[0]?.kind === 'prism';
  return (
    <button
      type="button"
      className={styles.price}
      data-prism={prism || undefined}
      data-short={can ? undefined : ''}
      disabled={!can}
      aria-label={label}
      onClick={onBuy}
    >
      {can
        ? costs.map((c) => (
            <span key={c.kind} className={styles.cost}>
              <Cap kind={c.kind} size={26} />
              {c.n}
            </span>
          ))
        : needMore(short[0] ?? 0)}
    </button>
  );
}

export function StateButton({
  on = false,
  onClick,
  children,
}: {
  /** EQUIPPED, SHOWING: filled teal, and not a button to press. */
  on?: boolean;
  onClick?(): void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={styles.state}
      data-on={on || undefined}
      disabled={!onClick}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
