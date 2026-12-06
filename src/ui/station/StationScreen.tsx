/**
 * The ranger station (Phase 9; docs/BUILD_PLAN.md "The station screen",
 * docs/mockups/Station.png and StationAhead.png): a full screen in a cozy
 * wood-and-parchment room, shown once everyone has checked in.
 *
 * - The shopkeeper talks: "What's selling?" (the market), "What's ahead?"
 *   (the next biome) and "Just looking".
 * - The Shop tab: the counter (see Counter.tsx) and every hiker's pack.
 *   Buying and selling both confirm with the price; giving between packs is
 *   free. A special (Cement Mixer, Scout Report) picks its line or tiles on
 *   Preview Next Trail, which is where it's bought.
 * - The Workbench tab (see Workbench.tsx): crafting one tier higher, free.
 * - Preview Next Trail (see PreviewTrail.tsx) and Rest & Go (with a confirm).
 * - Simple mode keeps the same room; Preview Next Trail sits in the talk.
 * - The ranger types their lines out in their own voice; a radio on the
 *   mantel and a record player by the shopkeeper play until turned off
 *   (36-phase-12b.md, sections 6, 14 and 15).
 */
import { sfx } from '../../audio/engine';
import { useOpenSound } from '../../audio/uiSounds';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ITEMS } from '../../content';
import { STATION_THEME_BY_ID } from '../../content/stations';
import {
  findOffer,
  resourceSellPrice,
  saleCaps,
  sellPrice,
  type Action,
  type GameState,
  type StationTheme,
} from '../../engine';
import { useFocusOnOpen } from '../app/useFocusOnOpen';
import { STAGE_WIDTH } from '../stage/fitStage';
import { ConfirmDialog } from '../game/ConfirmDialog';
import { Icon } from '../icons/Icon';
import type { DropTarget } from '../drag/drag';
import { buyDrop, sellDrop } from '../drag/dropRules';
import { ItemText } from '../preview/ItemText';
import { resourceName } from '../scavenge/cardLook';
import { BuyDialog } from './BuyDialog';
import { Counter } from './Counter';
import { PreviewTrail, type PreviewMode } from './PreviewTrail';
import { Workbench } from './Workbench';
import { CraftWindow } from '../craft/CraftWindow';
import { Packs, type SaleRequest } from './Packs';
import { offerName } from './stationLook';
import { KeeperArm, StationRoom } from './StationRoom';
import { Radio, RecordPlayer } from './RoomDevices';
import { bubbleBox, bubbleRight } from './rangerLayout';
import { spotlightView } from '../transition/transition';
import { useTypewriter } from './useTypewriter';
import { marketChips, talkLine, type Talk, type TalkChip } from './stationTalk';
import counterStyles from './Counter.module.css';
import styles from './StationScreen.module.css';
import { biome } from '../../content/biomes';

export function StationScreen({
  state,
  simple,
  onDispatch,
}: {
  state: GameState;
  simple: boolean;
  /** True when the action went through. */
  onDispatch(action: Action): boolean;
}) {
  // Into the station and out again (33-sound-list.md, "Ranger Station").
  // The check-in's clock wipe plays station.enter as it finishes (36-phase-12b.md, section 6).
  useOpenSound(null, 'station.leave');
  const [talk, setTalk] = useState<Talk | null>('greet');
  const [buying, setBuying] = useState<string | null>(null);
  const [selling, setSelling] = useState<SaleRequest | null>(null);
  const [resting, setResting] = useState(false);
  const [flipped, setFlipped] = useState<string | null>(null);
  const [tab, setTab] = useState<'shop' | 'workbench'>('shop');
  const [preview, setPreview] = useState<PreviewMode | null>(null);
  const [dropBuy, setDropBuy] = useState<Action | null>(null);
  /**
   * The Workbench's 3×3 deal opens in the Craft window, centered over the
   * station (50, section 3.2), and stays open through what it made, so it
   * remembers whose deal it is after the pick.
   */
  const [dealFor, setDealFor] = useState<string | null>(null);
  // Arriving moves the keyboard focus into the station.
  const screen = useFocusOnOpen<HTMLElement>();
  // The radio and record player wait for the check-in's sign and clock wipe.
  const arrived = !useSyncExternalStore(spotlightView.subscribe, spotlightActive);

  const station = state.station;
  if (!station) return null;
  const theme = STATION_THEME_BY_ID[station.themeId];
  const nextBiome = biome(station.next.biome).the;
  // A craft waiting for its pick keeps the Workbench open.
  const shown = state.crafting ? 'workbench' : tab;
  const dealHiker = state.crafting?.hikerId ?? dealFor;

  // A counter card: a special picks on the map; the rest buy here.
  const pick = (offerId: string) => {
    const special = offerId === 'special' ? station.special : undefined;
    if (special && !special.sold) setPreview(special.special);
    else setBuying(offerId);
  };

  const buy = (action: Action) => {
    if (action.type !== 'buy') return;
    const offer = findOffer(station, action.offerId);
    const wasHidden = !!offer && 'hidden' in offer && !!offer.hidden;
    if (onDispatch(action)) {
      setBuying(null);
      // A mystery card turns over.
      if (wasHidden) setFlipped(action.offerId);
    }
  };

  // The shared drag (Nov 14 update). A pack card or resource onto the sell slot
  // sells it (a whole resource stack; the menu can sell fewer), with the confirm.
  const sellTarget: DropTarget = {
    accepts: (p) => !!sellDrop(state, p),
    onDrop: (p) => {
      const sale = sellDrop(state, p);
      if (sale) setSelling(sale);
    },
  };
  // A counter card onto a hiker's pack: they buy it, after a small confirm.
  const buyTarget: DropTarget = {
    accepts: (p, hikerId) => !!hikerId && !!buyDrop(state, p, hikerId),
    onDrop: (p, hikerId) => {
      const action = hikerId ? buyDrop(state, p, hikerId) : null;
      if (action) setDropBuy(action);
    },
  };

  return (
    <section
      ref={screen}
      tabIndex={-1}
      className={styles.screen}
      data-tut="station"
      aria-label={`${theme.name}, a ranger station`}
    >
      <StationRoom theme={theme} checkpoint={station.checkpoint} />
      <Radio arrived={arrived} />
      <RecordPlayer arrived={arrived} />

      {talk ? (
        <TalkBubble
          key={talk}
          state={state}
          talk={talk}
          keeper={theme.shopkeeper}
          arrived={arrived}
          simple={simple}
          onTalk={setTalk}
          onPreview={() => setPreview('look')}
        />
      ) : (
        <button
          type="button"
          className={`${styles.option} ${styles.talkAgain}`}
          style={{ right: STAGE_WIDTH - bubbleRight(theme.shopkeeper.scale) }}
          onClick={() => setTalk('greet')}
        >
          <Icon name="sign" size={14} />
          TALK TO {theme.shopkeeper.name.toUpperCase()}
        </button>
      )}

      <button
        type="button"
        className={`${styles.restGo} ${styles.brass}`}
        onClick={() => setResting(true)}
      >
        REST & GO
        <small>Free night, then {nextBiome}</small>
      </button>
      {!simple && (
        <button
          type="button"
          className={`${styles.preview} ${styles.wood}`}
          onClick={() => setPreview('look')}
        >
          <Icon name="eye" size={18} color="#F0C76A" />
          PREVIEW NEXT TRAIL
        </button>
      )}

      <div className={styles.tabs} role="tablist" aria-label="Station">
        <button
          type="button"
          role="tab"
          aria-selected={shown === 'shop'}
          className={styles.tab}
          disabled={!!state.crafting}
          onClick={() => setTab('shop')}
        >
          <Icon name="bag" size={16} />
          SHOP
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={shown === 'workbench'}
          className={styles.tab}
          data-sound="station.workbench"
          onClick={() => setTab('workbench')}
        >
          <Icon name="hammer" size={16} />
          WORKBENCH
        </button>
      </div>

      {shown === 'shop' ? (
        <Counter
          state={state}
          flipped={flipped}
          onPick={pick}
          sellDrop={sellTarget}
          ahead={talk === 'ahead'}
        />
      ) : (
        <div className={counterStyles.counter}>
          <Workbench state={state} simple={simple} onDispatch={onDispatch} />
        </div>
      )}
      <KeeperArm theme={theme} />
      <Packs state={state} onSell={setSelling} onDispatch={onDispatch} buyDrop={buyTarget} />
      {dealHiker && (
        <CraftWindow
          key={dealHiker}
          state={state}
          hikerId={dealHiker}
          tab="craft"
          simple={simple}
          atStation
          onTab={() => {}}
          onDispatch={(action) => {
            // Keep the window open for what the pick makes.
            if (action.type === 'craftTake') setDealFor(dealHiker);
            return onDispatch(action);
          }}
          onClose={() => setDealFor(null)}
        />
      )}

      {dropBuy?.type === 'buy' && (
        <ConfirmDialog
          title={`Buy ${offerName(station, dropBuy.offerId)} for ${
            findOffer(station, dropBuy.offerId)?.price ?? 0
          } caps?`}
          message={`${state.hikers.find((h) => h.id === dropBuy.hikerId)?.name ?? 'They'} ${
            findOffer(station, dropBuy.offerId)?.kind === 'blueprint' ? 'learns it' : 'takes it'
          }.`}
          confirmLabel="Buy"
          cancelLabel="Cancel"
          onCancel={() => setDropBuy(null)}
          onConfirm={() => {
            setDropBuy(null);
            buy(dropBuy);
          }}
        />
      )}
      {buying && (
        <BuyDialog state={state} offerId={buying} onBuy={buy} onClose={() => setBuying(null)} />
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
      {preview && (
        <PreviewTrail
          state={state}
          mode={preview}
          onBuy={onDispatch}
          onClose={() => setPreview(null)}
        />
      )}
      {resting && (
        <ConfirmDialog
          title="Rest and go on?"
          message={`Everyone sleeps here for free, losing nothing, then heads into ${nextBiome} in the morning. You can’t come back to this station.`}
          confirmLabel="Rest & go"
          cancelLabel="Stay a while"
          onConfirm={() => {
            setResting(false);
            sfx('station.rest');
            onDispatch({ type: 'restAndGo' });
          }}
          onCancel={() => setResting(false)}
        />
      )}
    </section>
  );
}

const spotlightActive = () => spotlightView.get().active;

/**
 * The shopkeeper's speech bubble: the line types out in their voice (a
 * click, Space or Enter finishes it), then the three options fade in.
 */
function TalkBubble({
  state,
  talk,
  keeper,
  arrived,
  simple,
  onTalk,
  onPreview,
}: {
  state: GameState;
  talk: Talk;
  keeper: StationTheme['shopkeeper'];
  /** Typing waits for the check-in's sign and clock wipe. */
  arrived: boolean;
  simple: boolean;
  onTalk(talk: Talk | null): void;
  onPreview(): void;
}) {
  // What's ahead is on the corkboard now (43-phase-12f.md, section 3).
  const chips: TalkChip[] = talk === 'selling' ? marketChips(state) : [];
  const line = talkLine(state, talk);
  const typed = useTypewriter(arrived ? line : '', keeper);
  const done = arrived && typed.done;
  const { finish } = typed;
  // Space or Enter finishes the line.
  useEffect(() => {
    if (done || !arrived) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      finish();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [done, arrived, finish]);
  return (
    <div
      className={styles.talk}
      style={bubbleBox(keeper.scale)}
      role="group"
      aria-label={`${keeper.name} says`}
      data-done={done || undefined}
      onClick={done ? undefined : finish}
    >
      <span className={styles.talkWho}>{keeper.name.toUpperCase()}</span>
      <p className={styles.talkLine} aria-live="polite">
        {done ? (
          <ItemText text={line} />
        ) : (
          <>
            <span aria-hidden="true">
              {typed.shown}
              <span className={styles.unseen}>{arrived ? typed.rest : line}</span>
            </span>
            <span className={styles.whole}>{line}</span>
          </>
        )}
      </p>
      {chips.length > 0 && (
        <ul className={`${styles.chips} ${styles.after}`}>
          {chips.map((c) => (
            <li key={c.key} className={styles.chip} data-tone={c.tone} title={c.label}>
              {c.img ? (
                <img src={c.img} alt={c.label} />
              ) : (
                c.icon && <Icon name={c.icon} size={18} />
              )}
              {c.text}
            </li>
          ))}
        </ul>
      )}
      <div className={`${styles.options} ${styles.after}`}>
        <button
          type="button"
          className={styles.option}
          aria-pressed={talk === 'selling'}
          onClick={() => onTalk('selling')}
        >
          <Icon name="acorn" size={14} />
          WHAT’S SELLING?
        </button>
        <button
          type="button"
          className={styles.option}
          aria-pressed={talk === 'ahead'}
          data-sound="station.ask"
          onClick={() => onTalk('ahead')}
        >
          <Icon name="sign" size={14} />
          WHAT’S AHEAD?
        </button>
        <button type="button" className={styles.option} onClick={() => onTalk(null)}>
          <Icon name="x" size={14} />
          JUST LOOKING
        </button>
        {simple && talk === 'ahead' && (
          <button type="button" className={styles.option} onClick={onPreview}>
            <Icon name="eye" size={14} />
            PREVIEW THE TRAIL
          </button>
        )}
      </div>
    </div>
  );
}

/** Selling: the price first, since it can't be undone. */
function SellConfirm({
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
    const price = saleCaps(state, hiker, sellPrice(item));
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
  const base = resourceSellPrice(state, r, count);
  const price = base < 1 ? base : saleCaps(state, hiker, base);
  const name = resourceName(r);
  if (price < 1) {
    return (
      <ConfirmDialog
        title={`${name} sells for ×½ here`}
        message={`One ${name} is worth less than a cap at this station. Sell two together, or keep it.`}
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
