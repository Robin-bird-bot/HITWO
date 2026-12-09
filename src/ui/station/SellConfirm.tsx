/**
 * Selling's confirm, at the station and at the Merchant's pop-up
 * (53-dec-7-fixes-games-and-dodge-weather.md, section 7): the price first,
 * since a sale can't be undone.
 */
import { ITEMS } from '../../content';
import {
  itemSaleCaps,
  resourceSellPrice,
  saleCaps,
  type Action,
  type GameState,
} from '../../engine';
import { ConfirmDialog } from '../game/ConfirmDialog';
import { resourceName } from '../scavenge/cardLook';
import type { SaleRequest } from './Packs';

/** Selling: the price first, since it can't be undone. */
export function SellConfirm({
  state,
  sale,
  onSell,
  onCancel,
}: {
  state: GameState;
  sale: SaleRequest;
  onSell(action: Action): void;
  onCancel(): void;
}) {
  const hiker = state.hikers.find((h) => h.id === sale.hikerId);
  if (!hiker) return null;
  if (sale.itemUid) {
    const item = hiker.inventory.bag.find((i) => i.uid === sale.itemUid);
    if (!item) return null;
    const price = itemSaleCaps(state, hiker, item);
    const name = ITEMS[item.itemId]?.name ?? 'item';
    return (
      <ConfirmDialog
        title={`Sell the ${name}?`}
        message={`The shop pays ${price} cap${price === 1 ? '' : 's'}. Once it’s sold, it’s gone.`}
        confirmLabel={`Sell for ${price}`}
        cancelLabel="Keep it"
        onConfirm={() => onSell({ type: 'sell', hikerId: hiker.id, itemUid: item.uid })}
        onCancel={onCancel}
      />
    );
  }
  const r = sale.resource;
  const count = sale.count ?? 1;
  if (!r) return null;
  const base = resourceSellPrice(state, r, count, hiker);
  const price = base < 1 ? base : saleCaps(state, hiker, base, { resource: r, count });
  const name = resourceName(r);
  if (price < 1) {
    return (
      <ConfirmDialog
        title={`${name} sells for ×½ here`}
        message={`One ${name} is worth less than a cap here. Sell two together, or keep it.`}
        confirmLabel="OK"
        cancelLabel="Keep it"
        onConfirm={onCancel}
        onCancel={onCancel}
      />
    );
  }
  return (
    <ConfirmDialog
      title={`Sell ${count} ${name}?`}
      message={`The shop pays ${price} cap${price === 1 ? '' : 's'}. Once they’re sold, they’re gone.`}
      confirmLabel={`Sell for ${price}`}
      cancelLabel="Keep them"
      onConfirm={() => onSell({ type: 'sell', hikerId: hiker.id, resource: r, count })}
      onCancel={onCancel}
    />
  );
}
