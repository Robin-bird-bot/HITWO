/**
 * A trail tile's two shops (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * sections 2 and 3; mock-ups merchant-pop-up.png and trader.png). Free for
 * any active hiker on the tile.
 *
 * - The Merchant is a ranger's pop-up: a tent with an awning in their color,
 *   a plank sign, a days tag, the ranger with their greeting typed out, and
 *   the goods on a folding table with their tags hanging from its edge.
 *   Click a tag to buy: the buy dialog asks who takes it, as at a station.
 * - The Traveling Trader: a tarp, a chalkboard and three trade cards on a
 *   blanket. PICK WHAT TO GIVE shows the items that fit (in the footer);
 *   then the button names both items, which is the confirm. Each trade
 *   happens once.
 * Esc (or the X) closes it; while picking, Esc stops picking first.
 */
import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useOpenSound } from '../../audio/uiSounds';
import { deviceLine, useIsPhone } from '../app/device';
import { ASSETS } from '../../config/assets';
import { restockCostAt } from '../../engine/station/prices';
import { ITEMS } from '../../content';
import { hikerColor } from '../../content/characters';
import { STATION_THEME_BY_ID } from '../../content/stations';
import {
  biomeTier,
  tradeable,
  validateAction,
  type Action,
  type GameState,
  type Hiker,
  type ItemInstance,
  type StationTheme,
  type TileId,
} from '../../engine';
import { useFocusOnOpen } from '../app/useFocusOnOpen';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { Icon } from '../icons/Icon';
import { Previewable } from '../preview/Previewable';
import type { PreviewContent } from '../preview/preview';
import { BuyDialog } from '../station/BuyDialog';
import { Packs, type SaleRequest } from '../station/Packs';
import { SellConfirm } from '../station/SellConfirm';
import { useDrop, type DropTarget } from '../drag/drag';
import { sellDrop } from '../drag/dropRules';
import { ABOVE_TIP, pips, tagTilt, tierCorner, type Good } from '../station/shelf';
import { useTypewriter } from '../station/useTypewriter';
import {
  POPUP_CRATE,
  POPUP_FOOT,
  POPUP_POOR,
  popupRerollTip,
  popupRestockLabel,
  popupSoldWords,
  TRADER_EMPTY,
  TRADER_GREET,
  daysTag,
  giveWords,
  goodsOn,
  popupBubbleBox,
  popupGoods,
  popupKeeperBox,
  popupOn,
  popupTabs,
  signSize,
  signSub,
  tradeItem,
  tradedWords,
  traderSign,
  tradesLeft,
  wantsWords,
  type Merchant,
  type PopupTab,
  type Trader,
} from './popupLook';
import styles from './TrailShopWindow.module.css';

export function TrailShopWindow({
  state,
  tileId,
  onDispatch,
  onClose,
}: {
  state: GameState;
  tileId: TileId;
  /** True when the action went through. */
  onDispatch(action: Action): boolean;
  onClose(): void;
}) {
  useOpenSound();
  const shop = state.section.tiles[tileId]?.shop;
  const [buying, setBuying] = useState<string | null>(null);
  /** A sale at the pop-up's crate, waiting for its confirm (53-dec-7, section 7). */
  const [selling, setSelling] = useState<SaleRequest | null>(null);
  /** The Trader: the trade whose item is being picked. */
  const [picking, setPicking] = useState<number | null>(null);
  const windowRef = useFocusOnOpen<HTMLElement>();
  const here = popupOn(state.section, tileId);

  useEffect(() => {
    // The buy and sell dialogs close themselves on Esc first.
    if (buying || selling) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (picking !== null) setPicking(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [buying, selling, picking, onClose]);

  if (!shop) return null;
  const merchant = shop.kind === 'merchant';
  // The pop-up buys from the packs of the hikers on its tile, shown below it as at a station.
  const shoppers = merchant
    ? state.hikers.filter((h) => h.tileId === tileId && h.status === 'active')
    : [];

  return (
    <div
      className={styles.overlay}
      data-dim-on=""
      data-packs={shoppers.length ? '' : undefined}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        ref={windowRef}
        tabIndex={-1}
        className={styles.window}
        role="dialog"
        aria-modal="true"
        aria-label={merchant ? (here?.theme.popup.name ?? 'Merchant') : 'Traveling Trader'}
      >
        {merchant ? (
          <PopupStall
            state={state}
            shop={shop}
            tileId={tileId}
            theme={here?.theme ?? STATION_THEME_BY_ID.finn}
            days={here ? daysTag(state.day, here.popup) : null}
            onPick={setBuying}
            onSell={setSelling}
            onDispatch={onDispatch}
          />
        ) : (
          <TraderStall
            state={state}
            shop={shop}
            tileId={tileId}
            picking={picking}
            setPicking={setPicking}
            onDispatch={onDispatch}
          />
        )}
        <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
          <Icon name="x" size={20} />
        </button>
      </section>

      {shoppers.length > 0 && (
        <Packs
          state={state}
          hikers={shoppers}
          onSell={setSelling}
          onDispatch={onDispatch}
          sellNote="You can also drag it onto the crate."
        />
      )}

      {selling && (
        <SellConfirm
          state={state}
          sale={selling}
          onSell={(action) => {
            onDispatch(action);
            setSelling(null);
          }}
          onCancel={() => setSelling(null)}
        />
      )}

      {buying && (
        <BuyDialog
          state={state}
          offerId={buying}
          tileId={tileId}
          onBuy={(action) => {
            if (onDispatch(action)) setBuying(null);
          }}
          onClose={() => setBuying(null)}
        />
      )}
    </div>
  );
}

// ── The Merchant's pop-up ────────────────────────────────────────────────

function PopupStall({
  state,
  shop,
  tileId,
  theme,
  days,
  onPick,
  onSell,
  onDispatch,
}: {
  state: GameState;
  shop: Merchant;
  tileId: TileId;
  theme: StationTheme;
  days: { big: string; small: string } | null;
  onPick(offerId: string): void;
  /** Something dropped on the crate: confirm the sale. */
  onSell(sale: SaleRequest): void;
  /** True when the action went through. */
  onDispatch(action: Action): boolean;
}) {
  const phone = useIsPhone();
  const [tab, setTab] = useState<PopupTab>('all');
  /** The ranger's line: the greeting, then their new-stock line (keyed so it types again). */
  const [said, setSaid] = useState({ line: theme.popup.greet, n: 0 });
  /** "Not enough caps." in the footer for a moment. */
  const [poor, setPoor] = useState(false);
  const poorTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(poorTimer.current), []);
  const goods = popupGoods(shop, biomeTier(state));
  const shown = goodsOn(goods, tab);
  const color = theme.popup.color;
  const cream = '#F3E2C0';
  const keeper = theme.shopkeeper;
  const cost = restockCostAt(state, tileId);
  // Room for every good on the table: the sell crate at the left end, the caps tin at the right.
  const pitch = Math.min(206, Math.floor(770 / Math.max(1, shown.length)));
  /** New stock, or why not: the purse is short. */
  const restock = (action: Action, price: number) => {
    if (state.caps < price) {
      setPoor(true);
      window.clearTimeout(poorTimer.current);
      poorTimer.current = window.setTimeout(() => setPoor(false), 2600);
      return;
    }
    if (onDispatch(action)) {
      setPoor(false);
      setSaid((s) => ({ line: theme.popup.restock, n: s.n + 1 }));
    }
  };
  return (
    <>
      <div className={styles.scene} data-shop="merchant">
        <div className={styles.sky} />
        <Pines x={-30} s={1.1} />
        <Pines x={1170} s={1.2} c="#34503a" />
        <Pines x={1060} s={0.8} c="#4a6a44" />
        <div className={styles.ground} />
        {/* The guy ropes. */}
        <div className={styles.rope} style={{ left: 104, top: 64, width: 130, rotate: '128deg' }} />
        <div className={styles.rope} style={{ left: 1196, top: 64, width: 130, rotate: '52deg' }} />
        <div className={styles.wall} />
        <div className={styles.pole} style={{ left: 96 }} />
        <div className={styles.pole} style={{ right: 96 }} />
        <div className={styles.keeper} style={popupKeeperBox(keeper.scale)}>
          <img
            src={ASSETS.shopkeeper(keeper.portrait)}
            alt={`${keeper.name}, the shopkeeper`}
            draggable={false}
          />
        </div>
        <div className={styles.awning} aria-hidden="true">
          <div
            className={styles.stripes}
            style={{
              background: `repeating-linear-gradient(90deg, ${color} 0 40px, ${cream} 40px 80px)`,
            }}
          />
          <Scallops a={color} b={cream} />
        </div>
        <div className={styles.sign}>
          <span className={styles.nail} style={{ left: 28 }} />
          <span className={styles.nail} style={{ right: 28 }} />
          <h2 className={styles.signName} data-size={signSize(theme.popup.name)}>
            {/* Each word stays whole: POP-UP never breaks at its hyphen. */}
            {theme.popup.name
              .toUpperCase()
              .split(' ')
              .map((word, i) => (
                <Fragment key={i}>
                  {i > 0 && ' '}
                  <span className={styles.word}>{word}</span>
                </Fragment>
              ))}
          </h2>
          <span className={styles.signSub}>{signSub(theme)}</span>
        </div>
        <div className={styles.lantern} aria-hidden="true">
          <div className={styles.glow} />
          <div className={styles.lanternCap} />
          <div className={styles.lanternBody} />
        </div>
        {days && (
          <div className={styles.days} data-last={days.big === 'LAST DAY HERE' || undefined}>
            <b>{days.big}</b>
            <small>{days.small}</small>
          </div>
        )}
        <Bubble key={said.n} who={keeper.name} line={said.line} keeper={keeper} />
      </div>

      <div className={styles.table}>
        <div className={styles.floor} />
        <div
          className={styles.cloth}
          style={{ background: `linear-gradient(${cream} 0 78%, ${color} 78% 100%)` }}
        />
        <div className={styles.leg} style={{ left: 96 }} />
        <div className={styles.leg} style={{ right: 96 }} />
        <div className={styles.top} />
        <SellCrate state={state} onSell={onSell} />
        <ul className={styles.goods} aria-label="For sale">
          {shown.map((g, i) => (
            <PopupGood
              key={g.id}
              state={state}
              shop={shop}
              good={g}
              slot={i}
              left={240 + i * pitch}
              rerollCost={cost.one}
              onPick={() => onPick(g.id)}
              onReroll={() => restock({ type: 'rerollPopupCard', tileId, offerId: g.id }, cost.one)}
            />
          ))}
        </ul>
        <div className={styles.tin} aria-live="polite" aria-label={`Party caps: ${state.caps}`}>
          <div className={styles.can} aria-hidden="true">
            <div className={styles.canCaps}>
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className={`${styles.tag} ${styles.capsTag}`}>
            <span className={styles.kind}>PARTY CAPS</span>
            <b className={styles.name}>{state.caps}</b>
          </div>
        </div>
      </div>

      <footer className={styles.foot}>
        <div role="tablist" aria-label="What's for sale" style={{ display: 'flex', gap: 14 }}>
          {popupTabs(goods).map((t) => (
            <button
              key={t.tab}
              type="button"
              role="tab"
              aria-selected={tab === t.tab}
              className={styles.chip}
              data-sound="select.sort"
              onClick={() => setTab(t.tab)}
            >
              {t.text}
            </button>
          ))}
        </div>
        <span className={styles.footLine} data-poor={poor || undefined} aria-live="polite">
          {poor ? POPUP_POOR : deviceLine(POPUP_FOOT, phone)}
        </span>
        <button
          type="button"
          className={styles.restock}
          data-short={state.caps < cost.all || undefined}
          onClick={() => restock({ type: 'restockPopup', tileId }, cost.all)}
        >
          <Icon name="refresh" size={18} />
          {popupRestockLabel(cost.all)}
        </button>
      </footer>
    </>
  );
}

/**
 * The wooden crate at the left end of the table (53-dec-7, section 7): drop
 * a bag item or resource from a pack on it to sell it (Shift for a stack),
 * with the station's confirm. After a sale its tag says what it sold for.
 */
function SellCrate({ state, onSell }: { state: GameState; onSell(sale: SaleRequest): void }) {
  const target: DropTarget = {
    accepts: (p) => !!sellDrop(state, p),
    onDrop: (p) => {
      const sale = sellDrop(state, p);
      if (sale) onSell(sale);
    },
  };
  const drop = useDrop('popupSell', target);
  // The last sale made while the window is up, for a moment.
  const lastSold = state.log.findLast((e) => e.kind === 'sold');
  const [doneId, setDoneId] = useState(() => lastSold?.id ?? 0);
  const showing = lastSold?.kind === 'sold' && lastSold.id > doneId ? lastSold : null;
  const showingId = showing?.id;
  useEffect(() => {
    if (showingId === undefined) return;
    const t = window.setTimeout(() => setDoneId(showingId), 2600);
    return () => window.clearTimeout(t);
  }, [showingId]);
  return (
    <div className={styles.crate} {...drop.props()}>
      <div className={styles.box} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className={`${styles.tag} ${styles.crateTag}`} aria-live="polite">
        <b className={styles.name}>{showing ? popupSoldWords(showing.caps) : POPUP_CRATE}</b>
      </div>
    </div>
  );
}

/** A good on the table: its art, its tag hanging from the edge. */
function PopupGood({
  state,
  shop,
  good,
  slot,
  left,
  rerollCost,
  onPick,
  onReroll,
}: {
  state: GameState;
  shop: Merchant;
  good: Good;
  slot: number;
  left: number;
  /** A ↻'s caps here (nothing with Knows a Guy's free one; 58, section 2). */
  rerollCost: number;
  onPick(): void;
  /** The tag's ↻: this card rolled again for a cap (53-dec-7, section 7). */
  onReroll(): void;
}) {
  const short = state.caps < good.price && !good.sold;
  const offer = shop.offers.find((o) => o.id === good.id);
  const item = offer && 'item' in offer ? offer.item : undefined;
  const content: PreviewContent | null =
    good.hidden || !good.itemId
      ? null
      : good.kind === 'blueprint'
        ? { kind: 'item', itemId: good.itemId, unrolled: true }
        : { kind: 'item', itemId: good.itemId, ...(item ? { item } : {}) };
  const learn = good.kind === 'blueprint';
  return (
    <li
      className={styles.good}
      style={{ left, '--rt': `${tagTilt(slot).tilt * 0.4}deg` } as CSSProperties}
      data-sold={good.sold || undefined}
      data-short={short || undefined}
    >
      <button
        type="button"
        className={styles.goodButton}
        disabled={good.sold}
        onClick={onPick}
        aria-label={goodLabel(good)}
      >
        <Previewable className={styles.art} content={content}>
          <GoodArt good={good} />
        </Previewable>
        <span className={styles.tag}>
          {good.tier || learn ? (
            <span
              className={styles.tier}
              data-above={good.above || undefined}
              data-learn={learn || undefined}
              {...(good.above ? { title: ABOVE_TIP } : {})}
            >
              {learn ? 'LEARN IT' : tierCorner(good.tier ?? 1, good.above)}
            </span>
          ) : null}
          <span className={styles.kind}>{good.label}</span>
          <b className={styles.name}>{good.name.toUpperCase()}</b>
          <span className={styles.row}>
            <span className={styles.q}>
              {good.quality ? pips(good.quality) : good.note === 'bundle' ? 'BUNDLE' : ''}
            </span>
            <span className={styles.price}>
              {good.sold ? (
                'SOLD'
              ) : good.price === 0 ? (
                'FREE'
              ) : (
                <>
                  <Icon name="acorn" size={14} />
                  {good.price}
                </>
              )}
            </span>
          </span>
        </span>
      </button>
      <button
        type="button"
        className={styles.reroll}
        data-short={state.caps < rerollCost || undefined}
        aria-label={`${goodLabel(good)}: ${popupRerollTip(rerollCost)}`}
        title={popupRerollTip(rerollCost)}
        onClick={onReroll}
      >
        <Icon name="refresh" size={16} />
      </button>
    </li>
  );
}

/** A good's art: the item, a blueprint's blue grid card, a resource with ×N, or "?" face-down. */
function GoodArt({ good }: { good: Good }) {
  if (good.hidden) {
    return (
      <span className={styles.mystery} aria-hidden="true">
        ?
      </span>
    );
  }
  if (good.kind === 'blueprint') {
    return (
      <span className={styles.blueprint} aria-hidden="true">
        {good.art ? (
          <img src={good.art} alt="" draggable={false} style={{ width: 44, height: 44 }} />
        ) : null}
        BLUEPRINT
      </span>
    );
  }
  return (
    <>
      {good.art && <img src={good.art} alt="" draggable={false} />}
      {good.count !== undefined && <span className={styles.count}>×{good.count}</span>}
    </>
  );
}

function goodLabel(g: Good): string {
  if (g.hidden) return `mystery ${g.kind}, ${g.sold ? 'sold' : `${g.price} caps`}`;
  const what = g.kind === 'blueprint' ? `${g.name} blueprint` : g.name;
  const q = g.quality ? `, Quality ${g.quality}` : '';
  return `${what}${q}, ${g.sold ? 'sold' : `${g.price} caps`}`;
}

// ── The Traveling Trader ─────────────────────────────────────────────────

/** Allen's voice: a raspy crow "kaw" (91, section 3.2). */
const TRADER_KEEPER = { voice: 'trader', letterMs: 34 };

function TraderStall({
  state,
  shop,
  tileId,
  picking,
  setPicking,
  onDispatch,
}: {
  state: GameState;
  shop: Trader;
  tileId: TileId;
  picking: number | null;
  setPicking(i: number | null): void;
  onDispatch(action: Action): boolean;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const here = state.hikers.filter((h) => h.status === 'active' && h.tileId === tileId);
  const fits = picking === null ? [] : fitting(state, here, picking);
  const pick = fits.find((m) => m.item.uid === chosen);
  const action: Action | null =
    pick && picking !== null
      ? { type: 'trade', hikerId: pick.hiker.id, itemUid: pick.item.uid, tradeIndex: picking }
      : null;
  const reason = action ? validateAction(state, action) : undefined;
  const sign = traderSign(shop);
  const startPicking = (i: number | null) => {
    setPicking(i);
    setChosen(null);
  };
  const left = tradesLeft(shop);

  return (
    <>
      <div className={styles.scene} data-shop="trader">
        <div className={styles.sky} />
        <Pines x={-40} s={1.3} c="#34503a" />
        <Pines x={1160} s={1.3} c="#34503a" />
        <Pines x={420} s={0.7} c="#5d7a52" />
        <Pines x={760} s={0.6} c="#6a855c" />
        <div className={styles.ground} />
        {/* The tarp, tied tree to tree on a ridge rope. */}
        <div className={styles.rope} style={{ left: 40, top: 60, width: 1220 }} />
        <div className={styles.tarp} style={{ background: 'linear-gradient(#3F7A6B, #2f6458)' }} />
        <div
          className={styles.tarp}
          style={{
            background:
              'repeating-linear-gradient(90deg, rgba(0,0,0,.10) 0 3px, transparent 3px 180px)',
          }}
        />
        <svg className={styles.grommets} width={1080} height={250} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <circle
              key={i}
              cx={30 + i * 255}
              cy={i === 2 ? 14 : 92 - Math.abs(2 - i) * 6}
              r={6}
              fill="#d8c7a0"
              stroke="#3a2112"
              strokeWidth={2}
            />
          ))}
        </svg>
        <div className={styles.chalk}>
          <b>{sign[0]}</b>
          <small>
            {sign[1]}
            <br />
            {sign[2]}
          </small>
        </div>
        <Bubble
          who="Allen"
          line={TRADER_GREET}
          keeper={TRADER_KEEPER}
          at={{ left: 460, width: 380, top: 210 }}
        />
        <img
          className={styles.trader}
          src={ASSETS.shopkeeper('trader-allen')}
          alt="Allen, the Traveling Trader"
          draggable={false}
        />
        <div className={styles.crate} style={{ left: 1150, top: 380, width: 84, height: 74 }} />
        <div className={styles.crate} style={{ left: 300, top: 380, width: 70, height: 58 }} />
      </div>

      <div className={styles.blanketArea}>
        <div className={styles.blanket} />
        <ul className={styles.trades} aria-label="Trades">
          {shop.trades.map((t, i) => {
            const theirs = tradeItem(t);
            const wants = wantsWords(t);
            const who = t.traded && state.hikers.find((h) => h.id === t.traded?.hikerId);
            const mine = picking === i ? pick : undefined;
            return (
              <li
                key={i}
                className={styles.trade}
                style={{ left: 130 + i * 360 }}
                data-done={t.traded ? true : undefined}
                data-picking={picking === i || undefined}
              >
                <span className={styles.tradeHead}>TRADE {i + 1}</span>
                <div
                  className={styles.slot + ' ' + styles.give}
                  data-filled={mine ? true : undefined}
                >
                  {mine ? (
                    <>
                      <img src={ASSETS.itemTrim(ITEMS[mine.item.itemId]?.art ?? '')} alt="" />
                      <span className={styles.slotWhat}>{itemName(mine.item)}</span>
                      <span className={styles.slotSmall}>{mine.hiker.name.toUpperCase()}</span>
                    </>
                  ) : (
                    <>
                      <span className={styles.bigQ}>?</span>
                      <span className={styles.slotWhat}>{wants.what}</span>
                      <span className={styles.slotSmall}>{wants.from}</span>
                    </>
                  )}
                </div>
                <span className={styles.arrows} aria-hidden="true">
                  <Icon name="swap" size={24} strokeWidth={2.6} />
                </span>
                <Previewable
                  className={styles.slot + ' ' + styles.get}
                  content={{ kind: 'item', itemId: t.item.itemId, item: t.item }}
                >
                  <img src={ASSETS.itemTrim(ITEMS[t.item.itemId]?.art ?? '')} alt="" />
                  <span className={styles.slotWhat}>{theirs.name.toUpperCase()}</span>
                  <span className={styles.slotSmall}>{tierCorner(theirs.tier)}</span>
                  {theirs.quality ? (
                    <span className={styles.slotPips}>{pips(theirs.quality)}</span>
                  ) : null}
                </Previewable>
                {t.traded ? (
                  <button type="button" className={styles.tradeButton} disabled>
                    {tradedWords(who ? who.name : 'Someone')}
                  </button>
                ) : mine && picking === i ? (
                  <button
                    type="button"
                    className={styles.tradeButton}
                    data-give
                    disabled={!action || !!reason}
                    onClick={() => {
                      if (action && onDispatch(action)) startPicking(null);
                    }}
                  >
                    {giveWords(itemName(mine.item), theirs.name)}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.tradeButton}
                    aria-pressed={picking === i}
                    onClick={() => startPicking(picking === i ? null : i)}
                  >
                    PICK WHAT TO GIVE
                  </button>
                )}
                {t.traded && <span className={styles.stamp}>TRADED</span>}
              </li>
            );
          })}
        </ul>
      </div>

      <footer className={styles.foot}>
        {picking !== null ? (
          fits.length === 0 ? (
            <span className={styles.footLine}>{nobody(shop.trades[picking]?.wants)}</span>
          ) : (
            <>
              <ul className={styles.fits} aria-label="Your items that fit">
                {fits.map((m) => (
                  <li key={m.item.uid}>
                    <button
                      type="button"
                      className={styles.fit}
                      aria-pressed={chosen === m.item.uid}
                      onClick={() => setChosen(m.item.uid)}
                    >
                      <img src={ASSETS.itemTrim(ITEMS[m.item.itemId]?.art ?? '')} alt="" />
                      {itemName(m.item)}
                      <span className={styles.fitOwner}>
                        <HikerPortrait
                          hikerId={m.hiker.id}
                          className={styles.face}
                          style={{ boxShadow: `0 0 0 2px ${hikerColor(m.hiker)}` }}
                        />
                        {m.hiker.name.toUpperCase()}
                        {m.worn && ' · WORN'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {reason && <span className={styles.reason}>{reason}</span>}
            </>
          )
        ) : left === 0 ? (
          <span className={styles.footLine}>{TRADER_EMPTY}</span>
        ) : (
          <span className={styles.footLine}>
            Pick a trade, then the item you’ll give. <b>Each trade happens once.</b> No caps here.
          </span>
        )}
      </footer>
    </>
  );
}

/** The items the hikers here could give for this trade: bags, and worn clothes. */
function fitting(state: GameState, here: Hiker[], tradeIndex: number) {
  return here.flatMap((h) => {
    const worn = new Set(Object.values(h.inventory.equipped).map((i) => i?.uid));
    return tradeable(state, h, tradeIndex).map((item) => ({
      hiker: h,
      item,
      worn: worn.has(item.uid),
    }));
  });
}

const nobody = (wants: string | undefined) =>
  `Nobody here has ${wants === 'clothes' ? 'any clothes' : `a ${wants ?? ''} item`} to trade. Items in bags and worn ones both count.`;

const itemName = (item: ItemInstance) => (ITEMS[item.itemId]?.name ?? '').toUpperCase();

// ── Shared pieces ────────────────────────────────────────────────────────

/** The speech bubble: the line types out in the ranger's voice; a click finishes it. */
function Bubble({
  who,
  line,
  keeper,
  at,
}: {
  who: string;
  line: string;
  keeper: Pick<StationTheme['shopkeeper'], 'voice' | 'voiceRate' | 'letterMs'> & { scale?: number };
  at?: { left: number; width: number; top: number };
}) {
  const typed = useTypewriter(line, keeper);
  const box = at ?? { ...popupBubbleBox(keeper.scale ?? 1), top: 262 };
  return (
    <div
      className={styles.bubble}
      style={box}
      role="group"
      aria-label={`${who} says`}
      onClick={typed.done ? undefined : typed.finish}
    >
      <span className={styles.bubbleWho}>{who.toUpperCase()}</span>
      <p className={styles.bubbleLine} aria-live="polite">
        <span aria-hidden="true">
          {typed.shown}
          <span className={styles.unseen}>{typed.rest}</span>
        </span>
        <span className={styles.whole}>{line}</span>
      </p>
    </div>
  );
}

function Pines({ x, s = 1, c = '#3d5a3a' }: { x: number; s?: number; c?: string }) {
  return (
    <svg
      className={styles.tree}
      style={{ left: x }}
      width={120 * s}
      height={260 * s}
      viewBox="0 0 120 260"
      aria-hidden="true"
    >
      <rect x="54" y="200" width="12" height="60" fill="#4a3424" />
      <polygon points="60,0 112,120 8,120" fill={c} />
      <polygon points="60,50 118,180 2,180" fill={c} />
      <polygon points="60,100 120,230 0,230" fill={c} />
    </svg>
  );
}

/** The awning's scalloped edge, in the ranger's color and cream. */
function Scallops({ a, b }: { a: string; b: string }) {
  const n = 29;
  return (
    <svg
      className={styles.scallops}
      width="100%"
      height="22"
      viewBox={`0 0 ${n * 40} 22`}
      preserveAspectRatio="none"
    >
      {Array.from({ length: n }, (_, i) => (
        <path
          key={i}
          d={`M${i * 40} 0 h40 v4 a20 18 0 0 1 -40 0 z`}
          fill={i % 2 ? b : a}
          stroke="#3a2112"
          strokeWidth="3"
        />
      ))}
    </svg>
  );
}
