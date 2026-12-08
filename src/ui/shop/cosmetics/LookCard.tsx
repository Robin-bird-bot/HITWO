/**
 * A look's card in the Cosmetics tab (55-medium-fixes-caps-and-the-shop.md,
 * section 16): its picture, its name and one button: its price, `EQUIP`, or
 * `EQUIPPED` on the one that's on. A click on the card shows it in the
 * category's preview (a gold ring marks it). Buying goes through the
 * Trading Post's confirm; it doesn't put the look on.
 */
import type { ReactNode } from 'react';
import { ownLook, type Price } from '../../../store/shop';
import { PriceButton, StateButton } from '../ShopButtons';
import { useShop } from '../shopContext';
import { EQUIP, EQUIPPED } from '../shopWords';
import styles from './Looks.module.css';

export function LookCard({
  id,
  name,
  thing,
  owned,
  on,
  picked,
  price,
  onPick,
  onEquip,
  children,
}: {
  /** The cosmetic id (`ring:campfire`), or the default's own (`ring:none`). */
  id: string;
  name: string;
  /** As the confirm says it: "the Campfire ring". */
  thing: string;
  owned: boolean;
  on: boolean;
  picked: boolean;
  price: Price | undefined;
  onPick(): void;
  onEquip(): void;
  /** The picture. */
  children: ReactNode;
}) {
  const { buy } = useShop();
  return (
    <div
      className={styles.card}
      role="button"
      tabIndex={0}
      aria-pressed={picked}
      aria-label={name}
      data-look={id}
      data-picked={picked || undefined}
      data-sound="none"
      onClick={onPick}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        onPick();
      }}
    >
      {children}
      <b className={styles.name}>{name}</b>
      {on ? (
        <StateButton on>{EQUIPPED}</StateButton>
      ) : owned ? (
        <StateButton onClick={onEquip}>{EQUIP}</StateButton>
      ) : price ? (
        <PriceButton
          price={price}
          label={thing}
          onBuy={() => buy({ thing, price, give: (p) => ownLook(p, id) })}
        />
      ) : null}
    </div>
  );
}
