/**
 * Buying's confirm, anywhere in the Trading Post (55-medium-fixes-caps-and-
 * the-shop.md, section 10.4; mock-up `shop-confirm.png`):
 *
 * - One price: "Buy a Random Hiker pack for 30 golden caps?" `BUY` / `CANCEL`.
 * - Two prices: `BUY WITH 80 GOLDEN CAPS` / `BUY WITH 6 PRISMATIC CAPS` / `CANCEL`.
 * - Not enough: that button greys and can't be pressed, still showing only
 *   its price (59 §10).
 *
 * Every price shows its cap. Esc is CANCEL (the Trading Post's key handler).
 */
import { useEffect, useRef } from 'react';
import type { CapsAmount } from '../../store/goldenCaps';
import { costsOf, shortBy, type Cost } from '../../store/shop';
import { Cap } from '../parchment/Cap';
import styles from './BuyConfirm.module.css';
import type { Purchase } from './shopContext';
import { BUY, buyQuestion, buyWith, CANCEL } from './shopWords';

export function BuyConfirm({
  purchase,
  caps,
  onBuy,
  onCancel,
  className,
}: {
  purchase: Pick<Purchase, 'thing' | 'price'>;
  /** The pass's caps now. */
  caps: CapsAmount;
  onBuy(cost: Cost): void;
  onCancel(): void;
  /** Where it sits: the machine's side screen, or the middle of a pane. */
  className?: string;
}) {
  const costs = costsOf(purchase.price);
  const two = costs.length > 1;
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div
      className={className ? `${styles.confirm} ${className}` : styles.confirm}
      role="alertdialog"
      aria-modal="true"
      aria-label={buyQuestion(purchase.thing, costs)}
      data-buy-confirm=""
    >
      <p className={styles.question}>{buyQuestion(purchase.thing, costs)}</p>
      <div className={styles.buttons} data-two={two || undefined}>
        {costs.map((cost, i) => {
          const short = shortBy(caps, cost);
          return (
            <button
              key={cost.kind}
              ref={i === 0 ? first : undefined}
              type="button"
              className={styles.buy}
              data-kind={cost.kind}
              data-short={short || undefined}
              disabled={short > 0}
              // The register's clink plays as it's bought.
              data-sound="none"
              onClick={() => onBuy(cost)}
            >
              {(two || short > 0) && <Cap kind={cost.kind} size={22} />}
              {two ? buyWith(cost) : short > 0 ? cost.n : BUY}
            </button>
          );
        })}
        <button type="button" className={styles.cancel} onClick={onCancel} data-sound="ui.cancel">
          {CANCEL}
        </button>
      </div>
    </div>
  );
}
