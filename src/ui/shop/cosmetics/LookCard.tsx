/**
 * A look's card in the Cosmetics tab (55-medium-fixes-caps-and-the-shop.md,
 * section 16): its picture, its name and one button: its price, `EQUIP`, or
 * `EQUIPPED` on the one that's on. A click on the card shows it in the
 * category's preview (a gold ring marks it). Buying goes through the
 * Trading Post's confirm; it doesn't put the look on.
 *
 * One the pass must unlock first (58-hikers-unlocks-and-crafters.md, section
 * 13) is dimmed with `LOCKED` and what earns it in place of its price, unless
 * it's already owned; once earned, a `NEW` tag until it's looked at.
 */
import type { ReactNode } from 'react';
import { ownLook, type Price } from '../../../store/shop';
import { LockedBox, NewTag } from '../Locked';
import { PriceButton, StateButton } from '../ShopButtons';
import { useShop } from '../shopContext';
import { EQUIP, EQUIPPED } from '../shopWords';
import type { LockInfo } from '../unlockState';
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
  lock = null,
  isNew = false,
  children,
}: {
  /** The cosmetic id (`device:glacier`), or the default's own. */
  id: string;
  name: string;
  /** As the confirm says it: "the Glacier color". */
  thing: string;
  owned: boolean;
  on: boolean;
  picked: boolean;
  price: Price | undefined;
  onPick(): void;
  onEquip(): void;
  /** Not unlocked yet (58, section 13): what earns it. */
  lock?: LockInfo | null;
  /** Unlocked, and not looked at yet. */
  isNew?: boolean;
  /** The picture. */
  children: ReactNode;
}) {
  const { buy } = useShop();
  const locked = !owned && !!lock;
  return (
    <div
      className={styles.card}
      role="button"
      tabIndex={0}
      aria-pressed={picked}
      aria-label={name}
      data-look={id}
      data-picked={picked || undefined}
      data-locked={locked || undefined}
      data-sound="none"
      onClick={onPick}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        onPick();
      }}
    >
      {children}
      {isNew && !owned && <NewTag />}
      <b className={styles.name}>{name}</b>
      {on ? (
        <StateButton on>{EQUIPPED}</StateButton>
      ) : owned ? (
        <StateButton onClick={onEquip}>{EQUIP}</StateButton>
      ) : lock ? (
        <LockedBox lock={lock} />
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
