/**
 * Every hiker's pack below the counter (43-phase-12f.md, section 3): a
 * backpack in their party color, with straps, a flap with their portrait,
 * name and "BAG 2/4", their item slots (dashed while empty) and their
 * resources with counts. A hiker who has left the hike has no pack.
 *
 * - Hover (or long-press on a phone) a bag card: the shared card preview,
 *   with what it sells for here.
 * - Click a bag card or resource: sell it (with a confirm) or give it to
 *   someone else here (free, and easy to give back).
 * - Drag one onto the counter's sell slot to sell it, with the same confirm,
 *   or a resource onto a Workbench space (the shared drag, Nov 14 update).
 * - Drag a counter card onto a pack to buy it for that hiker.
 */
import { artOf } from '../../content/items/artOf';
import { useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { ASSETS } from '../../config/assets';
import { hikerColor } from '../../content/characters';
import { ITEMS } from '../../content';
import {
  bagSlots,
  itemSaleCaps,
  marketMult,
  resourceSellPrice,
  saleCaps,
  validateAction,
  type Action,
  type GameState,
  type Hiker,
  type ItemInstance,
  type ResourceId,
} from '../../engine';
import { Icon } from '../icons/Icon';
import { ItemCard } from '../items/ItemCard';
import { Popout } from '../panels/Popout';
import { usePreview } from '../preview/preview';
import { useIsPhone } from '../app/device';
import { mergeHandlers } from '../app/mergeHandlers';
import { dragHint, useDrag, useDrop, type DropTarget } from '../drag/drag';
import { StackHandle } from '../touch/StackHandle';
import { NO_DROP } from '../drag/itemDrops';
import { resourceName } from '../scavenge/cardLook';
import styles from './Counter.module.css';
import look from './Packs.module.css';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { TradeButton } from '../trade/TradeButton';

/** What a sale would be, for the confirm. */
export interface SaleRequest {
  hikerId: string;
  itemUid?: string;
  resource?: ResourceId;
  count?: number;
}

type Open = { hikerId: string; itemUid?: string; resource?: ResourceId };

export function Packs({
  state,
  onSell,
  onDispatch,
  buyDrop,
  hikers,
  sellNote = 'You can also drag it onto the sell slot.',
}: {
  state: GameState;
  onSell(sale: SaleRequest): void;
  onDispatch(action: Action): void;
  /** A counter card dropped on a pack (its arg is the hiker's id). */
  buyDrop?: DropTarget;
  /** Whose packs show (the Merchant's pop-up: the hikers on its tile). Default: everyone's. */
  hikers?: readonly Hiker[];
  /** The bag menu's last line: where else a thing can be dragged to sell it. */
  sellNote?: string;
}) {
  const [menu, setMenu] = useState<Open | null>(null);
  const pack = useDrop('pack', buyDrop ?? NO_DROP);

  const same = (a: Open | null, b: Open) =>
    !!a && a.hikerId === b.hikerId && a.itemUid === b.itemUid && a.resource === b.resource;
  const click = (open: Open) => setMenu(same(menu, open) ? null : open);

  return (
    <ul className={look.packs} aria-label="Packs">
      {(hikers ?? state.hikers).map((h) => {
        // A hiker who has left the hike has no pack (43-phase-12f.md, section 3).
        if (h.status === 'abandoned') return null;
        const slots = bagSlots(state, h).total;
        return (
          <li
            key={h.id}
            className={look.pack}
            style={{ '--c': hikerColor(h) } as CSSProperties}
            aria-label={`${h.name}’s pack`}
            {...pack.props(h.id)}
          >
            <span className={look.strap} style={{ left: 60 }} aria-hidden="true" />
            <span className={look.strap} style={{ left: 110 }} aria-hidden="true" />
            <span className={look.body} aria-hidden="true" />
            <div className={look.flap}>
              <HikerPortrait art="list" hikerId={h.id} className={look.badge} />
              <span className={look.name} data-long={h.name.length > 10 || undefined}>
                {h.name.toUpperCase()}
              </span>
              <span className={look.bagCount}>
                BAG {h.inventory.bag.length}/{slots}
              </span>
            </div>
            <div className={look.slots} data-many={slots > 4 || undefined}>
              {Array.from({ length: slots }, (_, i) => {
                const item = h.inventory.bag[i];
                if (!item) return <span key={`empty-${i}`} className={look.slot} />;
                const open = { hikerId: h.id, itemUid: item.uid };
                return (
                  <span key={item.uid} className={look.filled}>
                    <PackItem
                      item={item}
                      price={itemSaleCaps(state, h, item)}
                      menuOpen={same(menu, open)}
                      onClick={() => click(open)}
                      hikerId={h.id}
                    />
                    {same(menu, open) && (
                      <ItemMenu
                        state={state}
                        hiker={h}
                        itemUid={item.uid}
                        note={sellNote}
                        onSell={onSell}
                        onDispatch={onDispatch}
                        onClose={() => setMenu(null)}
                      />
                    )}
                  </span>
                );
              })}
            </div>
            <div
              className={look.res}
              // Six kinds and more: smaller, so two rows stay on the pack.
              data-many={
                Object.values(h.inventory.resources).filter(Boolean).length > 5 || undefined
              }
            >
              {Object.entries(h.inventory.resources).map(([id, n]) => {
                if (!n) return null;
                const open = { hikerId: h.id, resource: id };
                return (
                  <span key={id} style={{ position: 'relative' }}>
                    <PackResource
                      hikerId={h.id}
                      resource={id}
                      stack={n}
                      open={same(menu, open)}
                      aria-label={`${n} ${resourceName(id)}: sell or give`}
                      onClick={() => click(open)}
                    >
                      <img src={ASSETS.resources[id]} alt="" draggable={false} />
                      <b>{n}</b>
                    </PackResource>
                    {same(menu, open) && (
                      <ResourceMenu
                        state={state}
                        hiker={h}
                        resource={id}
                        onSell={onSell}
                        onDispatch={onDispatch}
                        onClose={() => setMenu(null)}
                      />
                    )}
                  </span>
                );
              })}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Others here (at the station, or on the pop-up's tile) this could go to, and why not if it can't. */
function giveTargets(
  state: GameState,
  hiker: Hiker,
  thing: { itemUid?: string; resource?: string },
) {
  const here = (o: Hiker) =>
    hiker.status === 'checkedIn'
      ? o.status === 'checkedIn'
      : o.status === 'active' && o.tileId === hiker.tileId;
  return state.hikers
    .filter((o) => o.id !== hiker.id && here(o))
    .map((o) => {
      const action: Action = { type: 'give', fromId: hiker.id, toId: o.id, ...thing };
      return { hiker: o, action, reason: validateAction(state, action) };
    });
}

function ItemMenu({
  state,
  hiker,
  itemUid,
  note,
  onSell,
  onDispatch,
  onClose,
}: {
  state: GameState;
  hiker: Hiker;
  itemUid: string;
  note: string;
  onSell(sale: SaleRequest): void;
  onDispatch(action: Action): void;
  onClose(): void;
}) {
  const item = hiker.inventory.bag.find((i) => i.uid === itemUid);
  if (!item) return null;
  const name = ITEMS[item.itemId]?.name ?? 'Item';
  const price = itemSaleCaps(state, hiker, item);
  return (
    <Popout
      label={`${name}: sell or give`}
      onClose={onClose}
      focusFirst
      className={styles.menu}
      style={{ left: -100, bottom: 76 }}
    >
      <span className={styles.menuTitle}>{name.toUpperCase()}</span>
      <button
        type="button"
        className={styles.menuButton}
        data-main
        onClick={() => {
          onClose();
          onSell({ hikerId: hiker.id, itemUid });
        }}
      >
        <Icon name="acorn" size={16} />
        Sell for {price} cap{price === 1 ? '' : 's'}
      </button>
      {giveTargets(state, hiker, { itemUid }).map((t) => (
        <button
          key={t.hiker.id}
          type="button"
          className={styles.menuButton}
          disabled={!!t.reason}
          title={t.reason ?? undefined}
          onClick={() => {
            onClose();
            onDispatch(t.action);
          }}
        >
          <Icon name="user" size={16} />
          Give to {t.hiker.name}
        </button>
      ))}
      <TradeButton
        hikerId={hiker.id}
        thing={{ item: itemUid }}
        className={styles.menuButton}
        onOpen={onClose}
      />
      <p className={styles.menuNote}>{note}</p>
    </Popout>
  );
}

function ResourceMenu({
  state,
  hiker,
  resource,
  onSell,
  onDispatch,
  onClose,
}: {
  state: GameState;
  hiker: Hiker;
  resource: ResourceId;
  onSell(sale: SaleRequest): void;
  onDispatch(action: Action): void;
  onClose(): void;
}) {
  const have = hiker.inventory.resources[resource] ?? 0;
  // Start on as many as make a cap (two ×½ ones), or 1.
  const [count, setCount] = useState(() =>
    Math.min(have, Math.max(1, Math.ceil(1 / marketMult(state, resource, hiker)))),
  );
  const base = resourceSellPrice(state, resource, count, hiker);
  // Under a cap can't be sold; otherwise the seller's traits add to it.
  const price = base < 1 ? base : saleCaps(state, hiker, base, { resource, count });
  // A pop-up has no market (53-dec-7, section 7).
  const mult = marketMult(state, resource, hiker);
  const name = resourceName(resource);
  return (
    <Popout
      label={`${name}: sell or give`}
      onClose={onClose}
      focusFirst
      className={styles.menu}
      style={{ left: -110, bottom: 40 }}
    >
      <span className={styles.menuTitle}>
        {name.toUpperCase()} ×{have}
        {mult !== 1 && (mult > 1 ? ' · SELLS FOR ×2 HERE' : ' · SELLS FOR ×½ HERE')}
      </span>
      <div className={styles.stepper}>
        <button
          type="button"
          aria-label="One fewer"
          disabled={count <= 1}
          onClick={() => setCount(count - 1)}
        >
          <Icon name="minus" size={16} />
        </button>
        <span aria-live="polite">{count}</span>
        <button
          type="button"
          aria-label="One more"
          disabled={count >= have}
          onClick={() => setCount(count + 1)}
        >
          <Icon name="plus" size={16} />
        </button>
      </div>
      <button
        type="button"
        className={styles.menuButton}
        data-main
        disabled={price < 1}
        onClick={() => {
          onClose();
          onSell({ hikerId: hiker.id, resource, count });
        }}
      >
        <Icon name="acorn" size={16} />
        {price < 1
          ? 'Worth less than a cap'
          : `Sell ${count} for ${price} cap${price === 1 ? '' : 's'}`}
      </button>
      {price < 1 && <p className={styles.menuNote}>Two of these together make a cap here.</p>}
      {giveTargets(state, hiker, { resource }).map((t) => (
        <button
          key={t.hiker.id}
          type="button"
          className={styles.menuButton}
          disabled={!!t.reason}
          title={t.reason ?? undefined}
          onClick={() => {
            onClose();
            onDispatch(t.action);
          }}
        >
          <Icon name="user" size={16} />
          Give 1 to {t.hiker.name}
        </button>
      ))}
      <TradeButton
        hikerId={hiker.id}
        thing={{ resource, n: count }}
        className={styles.menuButton}
        onOpen={onClose}
      />
    </Popout>
  );
}

/** A bag card in a pack: hover or long-press for the full card and its price here. */
function PackItem({
  item,
  price,
  hikerId,
  menuOpen,
  onClick,
}: {
  item: ItemInstance;
  /** What it sells for here, with the seller's traits (Charismatic, Non-Non-Profit). */
  price: number;
  hikerId: string;
  menuOpen: boolean;
  onClick(): void;
}) {
  const def = ITEMS[item.itemId];
  const caps = `${price} cap${price === 1 ? '' : 's'}`;
  const preview = usePreview({
    kind: 'item',
    itemId: item.itemId,
    item,
    note: `Sells for ${caps} here`,
  });
  const drag = useDrag(
    { kind: 'item', hikerId, itemUid: item.uid },
    <ItemCard itemId={item.itemId} item={item} width={64} compact />,
  );
  return (
    <button
      type="button"
      className={look.item}
      data-open={menuOpen || undefined}
      aria-label={`${ITEMS[item.itemId]?.name ?? 'Item'}: sell for ${caps}, or give`}
      {...mergeHandlers({ onClick }, preview, drag)}
    >
      <img src={ASSETS.itemArt((def && artOf(def, item)) ?? '')} alt="" draggable={false} />
    </button>
  );
}

/** A resource in a pack: a menu on click, and a drag source (to sell, or for the Workbench). */
function PackResource({
  hikerId,
  resource,
  stack,
  open,
  children,
  ...rest
}: {
  hikerId: string;
  resource: ResourceId;
  /** How many: with Shift held as the drag starts, they all go (53-dec-7, section 4). */
  stack: number;
  open: boolean;
  children: ReactNode;
} & ComponentProps<'button'>) {
  const phone = useIsPhone();
  const drag = useDrag(
    { kind: 'resource', hikerId, resource, stack },
    <img src={ASSETS.resources[resource]} alt="" width={46} height={46} />,
  );
  return (
    <button
      type="button"
      className={look.resource}
      data-open={open || undefined}
      {...(stack > 1 ? { title: dragHint(phone) } : {})}
      {...mergeHandlers(rest, drag)}
    >
      {children}
      {/* Phone mode: drag from here for the whole stack (60, section 11). */}
      <StackHandle stack={stack} />
    </button>
  );
}
