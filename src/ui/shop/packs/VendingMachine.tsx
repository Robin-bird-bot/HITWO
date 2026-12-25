/**
 * The Packs & Keys tab's vending machine (55-medium-fixes-caps-and-the-
 * shop.md, sections 11.1 to 11.3; mock-up `shop-packs-v2.png`, built from
 * `mockups/tools/vending-v2.html`).
 *
 * - **The cabinet:** the purple-and-red swirl with gold trim, the marquee and
 *   its bulbs, the glass with its shelves, the tray, the base, and the side:
 *   the screen, BUY, the keypad and the sticker.
 * - **Picking:** click an item, type its code on the keypad (or the keyboard),
 *   or move with the arrow keys. The picked item lifts and glows, and its tag
 *   lights gold.
 * - **Buying:** BUY asks on the screen; then the coil turns, the item drops
 *   into the tray with a thunk, and a key flies on to the wallet. A pack waits
 *   in the tray (`pass.unopened`) until it's clicked.
 * - **Four columns** (56-custom-black-diamond-and-shop.md, section 22.1;
 *   `shop-packs-v3.png`): 12 items in wider slots, 2 px apart as in
 *   `vending-v3.html`, and the keypad `A B C ◀` over `1 2 3 4`.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { sfx } from '../../../audio/engine';
import { BALANCE } from '../../../config/balance';
import {
  MACHINE,
  PACKS,
  ROW_LETTERS,
  itemName,
  keyOf,
  slotCode,
  type ItemId,
  type KeyKind,
  type PackId,
} from '../../../content/packs';
import { addKey, addUnopened, machinePrice, soldOut } from '../../../store/packs';
import type { UnopenedPack } from '../../../store/passes';
import { costsOf } from '../../../store/shop';
import { deviceLine, useIsPhone } from '../../app/device';
import { useReducedMotion } from '../../app/useReducedMotion';
import { Cap } from '../../parchment/Cap';
import { Tri } from '../../icons/Tri';
import { useShop } from '../shopContext';
import { MachineScreen } from './MachineScreen';
import {
  BASE_LABEL,
  BUY,
  CLEAR_KEY,
  CLICK_TO_OPEN,
  MARQUEE,
  moreInTray,
  OR,
  PUSH,
  SOLD_OUT,
  STICKER,
  STICKER_HEAD,
  thingName,
} from './machineWords';
import { arrow, buyBlock, itemAt, press, type Keypad, type Spot } from './machineNav';
import { ItemArt, PackFront } from './PackArt';
import styles from './VendingMachine.module.css';

const M = BALANCE.ui.shop.machine;
/** The widest row's slots: the keypad's numbers (56, section 22.1: `1 2 3 4`). */
const COLS = Math.max(...MACHINE.map((row) => row.length));
const BULBS = 34;
/** Packs the tray shows before it says `+n`, and how each one tips. */
const TRAY_MAX = 9;
const TILTS = [-6, 4, -2, 7, -5, 3];

/** A bought item on its way down: the coil turns, it falls, it lands. */
interface Drop {
  item: ItemId;
  spot: Spot;
  phase: 'turn' | 'fall' | 'land';
}

export function VendingMachine({ onOpen }: { onOpen?(index: number): void }) {
  const { pass, buy, asking, flyKey, opening } = useShop();
  const reduced = useReducedMotion();
  const phone = useIsPhone();
  const [pad, setPad] = useState<Keypad>({ pick: { row: 0, col: 0 }, letter: null });
  const [drop, setDrop] = useState<Drop | null>(null);
  /** The slot that last dropped an item: its art fades back in (`n` replays it). */
  const [restock, setRestock] = useState<{ code: string; n: number } | null>(null);
  const slotRefs = useRef(new Map<string, HTMLButtonElement>());
  const scroller = useRef<HTMLDivElement>(null);
  const trayKey = useRef<HTMLSpanElement>(null);

  const item = itemAt(MACHINE, pad.pick) ?? 'randomHiker';
  const code = slotCode(pad.pick.row, pad.pick.col);
  const sold = useMemo(() => {
    const out = new Set<ItemId>();
    for (const it of MACHINE.flat()) if (soldOut(pass, it)) out.add(it);
    return out;
  }, [pass]);
  const isSoldOut = sold.has(item);

  const block = buyBlock(isSoldOut);

  const pick = (spot: Spot) => {
    setPad({ pick: spot, letter: null });
    sfx('ui.click');
  };

  // The keyboard: arrows move, a row's letter then a number picks, Backspace
  // clears the letter, Enter is BUY. Not while the confirm asks or a pack opens.
  const live = useRef({ pad, asking, opening, canBuy: !block && !drop });
  useEffect(() => {
    live.current = { pad, asking, opening, canBuy: !block && !drop };
  });
  const buyRef = useRef<() => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (live.current.asking || live.current.opening !== null) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, [role="radiogroup"], [role="tablist"]')) return;
      const cur = live.current.pad;
      if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const next = arrow(MACHINE, cur.pick, e.key);
        if (next.row !== cur.pick.row || next.col !== cur.pick.col) {
          setPad({ pick: next, letter: null });
          sfx('ui.click');
        }
        return;
      }
      if (e.key === 'Enter') {
        if (t?.closest?.('button')) return;
        e.preventDefault();
        if (live.current.canBuy) buyRef.current();
        return;
      }
      const next = press(MACHINE, cur, e.key);
      if (next.letter !== cur.letter || next.pick !== cur.pick) {
        e.preventDefault();
        setPad(next);
        sfx('ui.click');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The picked slot's row stays in view when the glass scrolls (more rows, later).
  useEffect(() => {
    const glass = scroller.current;
    if (!glass || glass.scrollHeight <= glass.clientHeight) return;
    const top = 22 + pad.pick.row * M.rowPx;
    if (top < glass.scrollTop) glass.scrollTop = top - 22;
    else if (top + M.rowPx > glass.scrollTop + glass.clientHeight)
      glass.scrollTop = top + M.rowPx - glass.clientHeight + 8;
  }, [pad.pick.row]);

  // The drop: the coil turns, the item falls, it lands in the tray.
  useEffect(() => {
    if (!drop) return;
    const next =
      drop.phase === 'turn'
        ? { after: M.coilSec, then: () => setDrop({ ...drop, phase: 'fall' }) }
        : drop.phase === 'fall'
          ? {
              after: M.fallSec,
              then: () => {
                sfx('ui.crateDrop');
                setRestock((r) => ({
                  code: slotCode(drop.spot.row, drop.spot.col),
                  n: (r?.n ?? 0) + 1,
                }));
                setDrop({ ...drop, phase: 'land' });
              },
            }
          : {
              after: keyOf(drop.item) ? M.keyWaitSec : 0,
              then: () => {
                const key = keyOf(drop.item);
                if (key && trayKey.current) flyKey(key, trayKey.current);
                setDrop(null);
              },
            };
    const timer = window.setTimeout(next.then, next.after * 1000);
    return () => window.clearTimeout(timer);
  }, [drop, flyKey]);

  const buyIt = () => {
    if (block || drop) {
      sfx('ui.error');
      return;
    }
    const key = keyOf(item);
    const spot = pad.pick;
    buy({
      thing: thingName(item),
      price: machinePrice(item),
      inPlace: true,
      ...(key ? { key } : {}),
      give: (p) => (key ? addKey(p, key) : addUnopened(p, item as PackId)),
      onBought: () => {
        if (reduced) {
          sfx('ui.crateDrop');
          return;
        }
        sfx('shop.whirr');
        setDrop({ item, spot, phase: 'turn' });
      },
    });
  };
  useEffect(() => {
    buyRef.current = buyIt;
  });

  // While a pack is still dropping, the tray doesn't show it yet.
  const falling = drop && drop.phase !== 'land' && !keyOf(drop.item);
  const inTray = falling ? pass.unopened.slice(0, -1) : pass.unopened;
  const keyInTray = drop?.phase === 'land' ? keyOf(drop.item) : null;
  const lit = pad.letter ?? pad.pick.row;
  // The letters, then ◀, fill the top row over the numbers: `A B C ◀` / `1 2 3 4`.
  const letters = ROW_LETTERS.slice(0, Math.max(MACHINE.length, COLS - 1));

  return (
    <div className={styles.machine} data-pane="packs" data-machine="">
      <div className={styles.cab}>
        <div className={styles.glass}>
          <div className={styles.win}>
            <div className={styles.tube} aria-hidden="true" />
            <div ref={scroller} className={styles.scroller} data-glass="">
              <div
                className={styles.rows}
                style={{ height: 22 + MACHINE.length * M.rowPx + 8 } as CSSProperties}
                role="listbox"
                aria-label={MARQUEE}
              >
                {MACHINE.map((row, r) => (
                  <div
                    key={r}
                    className={styles.row}
                    style={{ top: 22 + r * M.rowPx, height: M.rowPx - 2 }}
                  >
                    <span className={styles.rail} aria-hidden="true" />
                    {row.map((it, c) => {
                      const slot = slotCode(r, c);
                      const here = drop && drop.spot.row === r && drop.spot.col === c;
                      return (
                        <Slot
                          key={it}
                          slotRef={(el) => {
                            if (el) slotRefs.current.set(slot, el);
                            else slotRefs.current.delete(slot);
                          }}
                          item={it}
                          code={slot}
                          left={4 + c * (M.slotPx + 2)}
                          picked={pad.pick.row === r && pad.pick.col === c}
                          isSoldOut={sold.has(it)}
                          phase={here ? drop.phase : null}
                          restock={restock?.code === slot ? restock.n : 0}
                          onPick={() => pick({ row: r, col: c })}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
            <div className={styles.refl} aria-hidden="true" />
          </div>
        </div>

        <Tray packs={inTray} keyKind={keyInTray} keyRef={trayKey} onOpen={onOpen} />

        <div className={styles.side}>
          <MachineScreen item={item} code={code} isSoldOut={isSoldOut} />
          <button
            type="button"
            className={styles.buy}
            disabled={!!block || !!drop}
            data-block={block ?? undefined}
            data-machine-buy=""
            onClick={buyIt}
          >
            {BUY}
          </button>
          <div
            className={styles.pad}
            role="group"
            aria-label="Keypad"
            style={{ '--cols': COLS } as CSSProperties}
          >
            {letters.map((l, i) =>
              i < MACHINE.length ? (
                <button
                  key={l}
                  type="button"
                  className={styles.key}
                  data-on={lit === i || undefined}
                  data-pad={l}
                  onClick={() => setPad((p) => press(MACHINE, p, l))}
                >
                  {l}
                </button>
              ) : (
                <span key={l} className={styles.blank} aria-hidden="true" />
              ),
            )}
            <button
              type="button"
              className={styles.key}
              data-pad="clear"
              aria-label="Clear the letter"
              onClick={() => setPad((p) => press(MACHINE, p, CLEAR_KEY))}
            >
              <Tri dir="left" />
            </button>
            {Array.from({ length: COLS }, (_, i) => String(i + 1)).map((n, i) => (
              <button
                key={n}
                type="button"
                className={styles.key}
                data-on={(pad.letter === null && pad.pick.col === i) || undefined}
                data-pad={n}
                disabled={i >= (MACHINE[lit]?.length ?? 0)}
                onClick={() => setPad((p) => press(MACHINE, p, n))}
              >
                {n}
              </button>
            ))}
          </div>
          <div className={styles.sticker}>
            <b>{STICKER_HEAD}</b>
            {deviceLine(STICKER, phone)}
          </div>
        </div>

        <div className={styles.kick} aria-hidden="true">
          <span className={styles.vents}>
            {Array.from({ length: 8 }, (_, i) => (
              <i key={i} />
            ))}
          </span>
          <span className={styles.label}>{BASE_LABEL}</span>
        </div>
      </div>

      <div className={styles.marq}>
        <Bulbs where="top" />
        <h2 className={styles.marqTitle}>{MARQUEE}</h2>
        <Bulbs where="bottom" />
      </div>
    </div>
  );
}

function Bulbs({ where }: { where: 'top' | 'bottom' }) {
  return (
    <span className={styles.bulbs} data-where={where} aria-hidden="true">
      {Array.from({ length: BULBS }, (_, i) => (
        <i key={i} data-pink={(i + 1) % 3 === 0 || undefined} />
      ))}
    </span>
  );
}

/** The wire coil an item stands in (9 loops), turning while it drops. */
function Coil({ turning }: { turning: boolean }) {
  return (
    <svg
      className={styles.coil}
      viewBox="0 0 132 16"
      aria-hidden="true"
      data-turning={turning || undefined}
    >
      <g className={styles.loops}>
        {Array.from({ length: 10 }, (_, i) => (
          <g key={i}>
            <ellipse
              cx={-4 + i * 14}
              cy="8"
              rx="8"
              ry="6.2"
              fill="none"
              stroke="#6b6378"
              strokeWidth="1"
              transform="translate(0.8 1)"
            />
            <ellipse
              cx={-4 + i * 14}
              cy="8"
              rx="8"
              ry="6.2"
              fill="none"
              stroke="#d8d0e2"
              strokeWidth="2.2"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

function Slot({
  slotRef,
  item,
  code,
  left,
  picked,
  isSoldOut,
  phase,
  restock,
  onPick,
}: {
  slotRef(el: HTMLButtonElement | null): void;
  item: ItemId;
  code: string;
  left: number;
  picked: boolean;
  isSoldOut: boolean;
  phase: Drop['phase'] | null;
  restock: number;
  onPick(): void;
}) {
  const costs = costsOf(machinePrice(item));
  return (
    <button
      ref={slotRef}
      type="button"
      role="option"
      aria-selected={picked}
      aria-label={`${code} ${itemName(item)}${isSoldOut ? `, ${SOLD_OUT}` : ''}`}
      className={styles.slot}
      style={{ left, width: M.slotPx, '--lift': `${M.liftPx}px` } as CSSProperties}
      data-slot={code}
      data-item={item}
      data-picked={picked || undefined}
      data-sold-out={isSoldOut || undefined}
      data-sound="none"
      onClick={onPick}
    >
      <span
        key={restock}
        className={styles.art}
        data-phase={phase ?? undefined}
        data-restock={restock > 0 || undefined}
        style={
          {
            '--coil-sec': `${M.coilSec}s`,
            '--fall-sec': `${M.fallSec}s`,
          } as CSSProperties
        }
      >
        <ItemArt item={item} height={M.packPx} />
      </span>
      <Coil turning={phase === 'turn'} />
      <span className={styles.tag}>
        <span className={styles.code}>{code}</span>
        {isSoldOut ? (
          <b className={styles.soldOut}>{SOLD_OUT}</b>
        ) : (
          costs.map((c, i) => (
            <span key={c.kind} className={styles.tagCost}>
              {i > 0 && <span className={styles.or}>{OR}</span>}
              <Cap kind={c.kind} size={13} />
              <b>{c.n}</b>
            </span>
          ))
        )}
      </span>
    </button>
  );
}

/** The tray: `PUSH` when it's empty; packs in it and `CLICK TO OPEN` when not. */
function Tray({
  packs,
  keyKind,
  keyRef,
  onOpen,
}: {
  packs: readonly UnopenedPack[];
  keyKind: KeyKind | null;
  keyRef: RefObject<HTMLSpanElement>;
  onOpen?(index: number): void;
}) {
  const phone = useIsPhone();
  const shown = packs.slice(0, TRAY_MAX);
  const extra = packs.length - shown.length;
  const full = packs.length > 0;
  return (
    <div className={styles.tray} data-tray={packs.length} data-glow={full || undefined}>
      <div className={styles.opening}>
        {full || keyKind ? (
          <>
            <span className={styles.inTray}>
              {shown.map((u, i) => (
                <button
                  key={i}
                  type="button"
                  className={styles.trayPack}
                  data-tray-pack={u.pack}
                  disabled={!onOpen}
                  aria-label={`${deviceLine(CLICK_TO_OPEN, phone)}: ${PACKS[u.pack].name}`}
                  style={{ '--tilt': `${TILTS[i % TILTS.length]}deg` } as CSSProperties}
                  onClick={() => onOpen?.(i)}
                >
                  <TrayArt pack={u.pack} />
                </button>
              ))}
              {extra > 0 && <span className={styles.more}>{moreInTray(extra)}</span>}
              {keyKind && (
                <span ref={keyRef} className={styles.trayKey} data-tray-key={keyKind}>
                  <ItemArt item={keyKind === 'gold' ? 'goldKey' : 'prismKey'} height={60} />
                </span>
              )}
            </span>
            {full && (
              // The words and the tray beside the packs open the first one, as a click on it does.
              <button
                type="button"
                className={styles.open}
                tabIndex={-1}
                disabled={!onOpen}
                onClick={() => onOpen?.(0)}
              >
                {deviceLine(CLICK_TO_OPEN, phone)}
              </button>
            )}
          </>
        ) : (
          <span className={styles.push}>{PUSH}</span>
        )}
      </div>
    </div>
  );
}

/** A pack in the tray, its top peeking over the lip; a bundle as its own picture. */
function TrayArt({ pack }: { pack: PackId }) {
  const h = M.trayPackPx;
  return (
    <span className={styles.peek}>
      {pack === 'boosterBox' ? (
        <ItemArt item="boosterBox" height={Math.round(h * 0.62)} />
      ) : pack === 'boosterSet' ? (
        <ItemArt item="boosterSet" height={h} />
      ) : (
        <PackFront pack={pack} height={h} />
      )}
    </span>
  );
}
