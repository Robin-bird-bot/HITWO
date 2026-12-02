/**
 * The station's counter, Shop tab (43-phase-12f.md, section 3; the prototype
 * is docs/mockups/phase-12f/station/station.html):
 * - the sell box on the left: "DRAG HERE TO SELL", nothing else;
 * - one shelf with tabs (ALL, ITEMS, RESOURCES, BLUEPRINTS, with counts): each
 *   good is its icon on a plank with a paper tag hanging a little crooked;
 *   hovering or long-pressing one shows its full card. [6] across and [2]
 *   high, scrolling sideways when there's more, with the dark-wood bar;
 * - What's ahead swaps the shelf for the corkboard (Corkboard.tsx);
 * - the glass jar of Party Caps on the right.
 * Mystery goods (Rocco's Random Resale) show "?" until bought, then turn over.
 */
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { ASSETS } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import type { GameState, ItemOffer, StationSpecialId } from '../../engine';
import { mergeHandlers } from '../app/mergeHandlers';
import { useDrag, useDrop, type DropTarget } from '../drag/drag';
import { canPickUpOffer } from '../drag/dropRules';
import { Icon } from '../icons/Icon';
import { Previewable } from '../preview/Previewable';
import type { PreviewContent } from '../preview/preview';
import { Corkboard } from './Corkboard';
import styles from './Counter.module.css';
import {
  goodsIn,
  pips,
  SHELF_TABS,
  shelfColumns,
  shelfGoods,
  TAB_NAME,
  tabCounts,
  tagTilt,
  type Good,
  type ShelfTab,
} from './shelf';
import shelf from './Shelf.module.css';
import { SPECIAL_LOOK } from './stationLook';

const NUMERAL = ['', 'I', 'II', 'III', 'IV'];
const SH = BALANCE.ui.overhaul.station.shelf;

export function Counter({
  state,
  flipped,
  onPick,
  sellDrop,
  ahead = false,
}: {
  state: GameState;
  /** The offer that was just bought face-down: it turns over. */
  flipped: string | null;
  onPick(offerId: string): void;
  /** The sell slot: a pack card dragged onto it (Nov 14 update). */
  sellDrop: DropTarget;
  /** What's ahead: the corkboard instead of the shelf. */
  ahead?: boolean;
}) {
  const station = state.station;
  const scroller = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState({ left: 0, width: 1 });
  const [tab, setTab] = useState<ShelfTab>('all');
  const goods = station ? shelfGoods(station) : [];
  const shown = goodsIn(goods, tab);

  // The wooden bar mirrors the shelf's scroll.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const sync = () => {
      const width = el.clientWidth / Math.max(el.scrollWidth, 1);
      const room = Math.max(el.scrollWidth - el.clientWidth, 1);
      setThumb({
        width: Math.min(1, width),
        left: (el.scrollLeft / room) * (1 - Math.min(1, width)),
      });
    };
    sync();
    el.addEventListener('scroll', sync);
    window.addEventListener('resize', sync);
    return () => {
      el.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, [shown.length, ahead]);

  if (!station) return null;
  const caps = state.caps;
  const counts = tabCounts(goods);
  const cols = shelfColumns(shown.length, SH.across);

  // A mouse wheel scrolls the shelf sideways.
  const onWheel = (e: React.WheelEvent) => {
    const el = scroller.current;
    if (!el || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    el.scrollLeft += e.deltaY;
  };
  // Click or drag along the bar.
  const onBar = (e: PointerEvent<HTMLDivElement>) => {
    const el = scroller.current;
    if (!el) return;
    const bar = e.currentTarget.getBoundingClientRect();
    const go = (x: number) => {
      const t = Math.min(1, Math.max(0, (x - bar.left) / bar.width));
      el.scrollLeft = t * (el.scrollWidth - el.clientWidth);
    };
    go(e.clientX);
    e.currentTarget.setPointerCapture(e.pointerId);
    const move = (ev: globalThis.PointerEvent) => go(ev.clientX);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const pickTab = (t: ShelfTab) => {
    setTab(t);
    if (scroller.current) scroller.current.scrollLeft = 0;
  };

  return (
    <div className={styles.counter}>
      <SellSlot target={sellDrop} />
      {ahead ? (
        <Corkboard state={state} />
      ) : (
        <>
          <div className={shelf.tabs} role="tablist" aria-label="What's for sale">
            {SHELF_TABS.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                className={shelf.tab}
                data-sound="select.sort"
                onClick={() => pickTab(t)}
              >
                {TAB_NAME[t]}
                <small>{counts[t]}</small>
              </button>
            ))}
          </div>
          <div ref={scroller} id="station-shelf" className={shelf.scroller} onWheel={onWheel}>
            <ul
              className={shelf.goods}
              aria-label="For sale"
              style={{ gridTemplateColumns: `repeat(${cols}, ${SH.columnPx}px)` }}
            >
              {shown.map((g, slot) => (
                <GoodSlot
                  key={g.id}
                  state={state}
                  good={g}
                  slot={slot}
                  flipped={flipped === g.id}
                  onPick={() => onPick(g.id)}
                />
              ))}
            </ul>
            {shown.length === 0 && <p className={shelf.empty}>Nothing here this visit.</p>}
          </div>
          {thumb.width < 1 && (
            <div
              className={shelf.bar}
              role="scrollbar"
              aria-controls="station-shelf"
              aria-orientation="horizontal"
              aria-valuenow={Math.round(thumb.left * 100)}
              onPointerDown={onBar}
            >
              <div
                className={styles.thumb}
                style={{ left: `${thumb.left * 100}%`, width: `${thumb.width * 100}%` }}
              />
            </div>
          )}
        </>
      )}
      <CapsJar caps={caps} />
    </div>
  );
}

/** A good on the shelf: its icon on a plank, its tag hanging under it. */
function GoodSlot({
  state,
  good,
  slot,
  flipped,
  onPick,
}: {
  state: GameState;
  good: Good;
  slot: number;
  flipped: boolean;
  onPick(): void;
}) {
  const t = tagTilt(slot);
  const short = state.caps < good.price && !good.sold;
  const content: PreviewContent | null =
    good.hidden || !good.itemId
      ? null
      : good.kind === 'blueprint'
        ? { kind: 'item', itemId: good.itemId, unrolled: true }
        : { kind: 'item', itemId: good.itemId, ...itemOf(state, good) };
  return (
    <li
      className={shelf.good}
      data-sold={good.sold || undefined}
      data-short={short || undefined}
      style={{ '--rt': `${t.tilt}deg`, '--ox': `${t.x}px`, '--oy': `${t.y}px` } as CSSProperties}
    >
      <span className={shelf.plank} aria-hidden="true" />
      <OfferButton
        state={state}
        offerId={good.id}
        ghost={<GoodIcon good={good} />}
        className={shelf.goodButton}
        disabled={good.sold}
        onPick={onPick}
        aria-label={goodLabel(good)}
        {...(good.kind === 'special' ? { title: SPECIAL_LOOK.scoutReport.desc } : {})}
      >
        <Previewable className={flipped ? styles.flipIn : shelf.icon} content={content}>
          <GoodIcon good={good} />
        </Previewable>
        <span className={shelf.tag}>
          <span className={shelf.kind}>{good.label}</span>
          <b className={shelf.name}>{good.name.toUpperCase()}</b>
          <span className={shelf.row}>
            <span className={shelf.q}>{good.quality ? pips(good.quality) : (good.note ?? '')}</span>
            <span className={shelf.price}>
              {good.sold ? (
                'SOLD'
              ) : good.price === 0 ? (
                'FREE'
              ) : (
                <>
                  <Icon name="acorn" size={13} />
                  {good.price}
                </>
              )}
            </span>
          </span>
        </span>
      </OfferButton>
    </li>
  );
}

/** The item a good is, with its Quality and what's left (for its full card). */
function itemOf(state: GameState, good: Good): { item?: ItemOffer['item'] } {
  const station = state.station;
  const offer =
    station?.items.find((o) => o.id === good.id) ?? station?.bundles.find((b) => b.id === good.id);
  return offer?.item ? { item: offer.item } : {};
}

/** A good's icon: the item, a blueprint card, a resource with ×3, the special, or "?". */
function GoodIcon({ good }: { good: Good }) {
  if (good.hidden) {
    return (
      <span className={shelf.mysteryIcon} aria-hidden="true">
        ?
      </span>
    );
  }
  if (good.kind === 'special') {
    return (
      <span className={shelf.specialIcon} aria-hidden="true">
        <span className={styles.goldShift} />
        <Icon name={SPECIAL_LOOK.scoutReport.icon} size={40} color="#FFF3DA" strokeWidth={1.9} />
      </span>
    );
  }
  if (good.kind === 'blueprint') {
    return (
      <span className={shelf.blueprintIcon} aria-hidden="true">
        {good.art && <img src={good.art} alt="" draggable={false} />}
      </span>
    );
  }
  return (
    <span className={shelf.art} aria-hidden="true">
      {good.art && <img src={good.art} alt="" draggable={false} />}
      {good.count !== undefined && <span className={shelf.count}>×{good.count}</span>}
    </span>
  );
}

function goodLabel(g: Good): string {
  if (g.hidden) return `${g.label.toLowerCase()}, ${g.sold ? 'sold' : `${g.price} caps`}`;
  const what = g.kind === 'blueprint' ? `${g.name} blueprint` : g.name;
  const q = g.quality ? `, Quality ${g.quality}` : '';
  return `${what}${q}, ${g.sold ? 'sold' : `${g.price} caps`}`;
}

/** Party Caps: a glass jar of caps, with the number under it. */
function CapsJar({ caps }: { caps: number }) {
  return (
    <div className={shelf.caps} aria-live="polite" aria-label={`Party caps: ${caps}`}>
      <b className={shelf.capsLabel}>PARTY CAPS</b>
      <span className={shelf.jar} data-empty={caps <= 0 || undefined} aria-hidden="true" />
      <span className={shelf.capsValue}>{caps}</span>
    </div>
  );
}

/** A parchment price tag (the Merchant's cards use it too). */
export function PriceTag({ price, sold, short }: { price: number; sold: boolean; short?: true }) {
  return (
    <span className={styles.tag} data-short={sold ? true : short}>
      {sold ? (
        'SOLD'
      ) : price === 0 ? (
        // Thrifty's free item.
        'FREE'
      ) : (
        <>
          <Icon name="acorn" size={13} />
          {price}
        </>
      )}
    </span>
  );
}

/** A face-down card: only its tier shows (Rocco's Random Resale). */
export function MysteryBack({ tier, what }: { tier: number; what: string }) {
  return (
    <div className={styles.mystery}>
      <div
        className={styles.mysteryTexture}
        style={{ backgroundImage: `url(${ASSETS.textures.halftone})` }}
      />
      <span className={styles.mysteryMark}>?</span>
      <span className={styles.mysteryTier}>
        MYSTERY {what} · TIER {NUMERAL[tier]}
      </span>
    </div>
  );
}

/** The station special (the Scout Report), with its animated gold border. */
export function SpecialCard({
  kind,
  sold,
  onPick,
}: {
  kind: StationSpecialId;
  sold: boolean;
  onPick?(): void;
}) {
  const look = SPECIAL_LOOK[kind];
  const face = (
    <div className={styles.special}>
      <div className={styles.goldShift} />
      <img className={styles.specialFront} src={ASSETS.itemCards.front} alt="" draggable={false} />
      <div className={styles.specialIcon}>
        <Icon name={look.icon} size={54} color="#FFF3DA" strokeWidth={1.75} />
      </div>
      <div className={styles.specialText}>
        <span className={styles.specialName}>{look.name}</span>
        <span className={styles.specialKind}>STATION SPECIAL</span>
        <span className={styles.specialDesc}>{look.desc}</span>
      </div>
    </div>
  );
  if (!onPick) return face;
  return (
    <button
      type="button"
      className={styles.cardButton}
      disabled={sold}
      onClick={onPick}
      aria-label={`${look.name}: ${look.desc}${sold ? ' (used)' : ''}`}
    >
      {face}
      {sold && <span className={styles.sold}>SOLD</span>}
    </button>
  );
}

/**
 * The sell box: drop a pack card or resource here to sell it (the price shows
 * first). It says only "DRAG HERE TO SELL" (43-phase-12f.md, section 3).
 */
export function SellSlot({ target }: { target: DropTarget }) {
  const drop = useDrop('sell', target);
  return (
    <div className={shelf.sellBox} {...drop.props()}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4.5 9.5c0-3 3.4-5 7.5-5s7.5 2 7.5 5z" />
        <path d="M6 9.5h12c0 5.5-2.8 10-6 10s-6-4.5-6-10z" />
        <path d="M12 4.5V2.5" />
      </svg>
      <b>DRAG HERE TO SELL</b>
    </div>
  );
}

/**
 * A counter card, a button that's also a drag source (Nov 14 update): drag
 * it onto a hiker's pack to buy it. One the party can't afford won't lift,
 * and shakes a little instead.
 */
function OfferButton({
  state,
  offerId,
  ghost,
  onPick,
  children,
  ...rest
}: {
  state: GameState;
  offerId: string;
  ghost: ReactNode;
  onPick(): void;
  children: ReactNode;
} & ComponentProps<'button'>) {
  const [shake, setShake] = useState(false);
  const can = canPickUpOffer(state, offerId);
  const drag = useDrag(can ? { kind: 'offer', offerId } : null, ghost);
  const nudge = () => {
    if (can || rest.disabled) return;
    setShake(true);
    window.setTimeout(() => setShake(false), 450);
  };
  return (
    <button
      type="button"
      {...rest}
      data-shake={shake || undefined}
      {...mergeHandlers({ onClick: onPick, onPointerDown: nudge }, drag)}
    >
      {children}
    </button>
  );
}
