/**
 * The scavenge window (docs/mockups/Scavenge.png, ScavengeMods.png): a light,
 * translucent overlay over the map. Cards are dealt face down; click one to
 * flip it (or Flip all), click a flipped card to pick it, then Take. Choice
 * cards open a row of chips to pick the exact resource or item.
 *
 * Once it opens, a card has to be taken (42-phase-12e.md, section 14): there's
 * no Not now, and Esc does nothing. Enter takes the picked card. Fatigued
 * greys some cards with a "z" (section 13): they can't be flipped or taken.
 *
 * A Sack keeps more cards: after the first take the window comes back with
 * that card marked Taken, for another take or Done.
 *
 * On the phone stage (70-phone-hike.md, section 9.1) it's a full-screen
 * sheet with the same state and rules: a header band (SCAVENGE, the node
 * icons, the bonuses, the hiker and the recipe book's button), the cards in
 * a row, the choice chips under them and a footer with the message, REROLL,
 * FLIP ALL and TAKE. The recipe book opens over it as today's book, in a
 * ComputerBox.
 */
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { RESOURCES } from '../../content/resources';
import { useScavengeReveal } from '../app/lookSettings';
import { deviceLine, useIsPhone } from '../app/device';
import { useReducedMotion } from '../app/useReducedMotion';
import { PosterScene } from './PosterScene';
import { brushBits, burst, clearedShare, paintCover, seedOf, uncovers } from './brush';
import { starredRecipes, wantedRibbon } from './needed';
import { RecipeBook } from '../craft/RecipeBook';
import { shownQuality } from '../../engine/items/make';
import type { RecipePart } from '../../engine/items/recipe';
import { sfx } from '../../audio/engine';
import { revealCues } from '../../audio/reveal';
import { SCAVENGE_CARDS } from '../../content';
import { hikerColor } from '../../content/characters';
import { BALANCE } from '../../config/balance';
import { ASSETS } from '../../config/assets';
import {
  bonusTaken,
  cardGains,
  pickOptions,
  rerollsLeft,
  scavengeCost,
  validateAction,
  RARITIES,
  type Action,
  type GameState,
  type Hiker,
  type NodeType,
  type ItemId,
  type ResourceId,
  type ScavengeBonus,
  type ScavengeCard,
} from '../../engine';
import { Icon } from '../icons/Icon';
import type { IconName } from '../icons/paths';
import { NODE_IMAGE, NODE_NAME } from '../map/looks';
import { useDraggable } from '../windows/useDraggable';
import { cardItemType, itemName, resourceName, takeLabel } from './cardLook';
import { ItemCard as CardFace } from '../items/ItemCard';
import { ScavCard, type ScavCardProps } from './ScavCard';
import { PartIcon } from '../craft/PartIcon';
import { usePreview, withPreview } from '../preview/preview';
import { fitCardRow } from '../layout/fitCardRow';
import styles from './ScavengeWindow.module.css';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { fromScreen, fromScreenBox } from '../app/fromScreen';
import { usePhoneStage, useStageSize, useWindowBox } from '../stage/StageContext';
import { ComputerBox } from '../stage/ComputerBox';
import { phoneCardRow } from './phoneSheet';

type TakeAction = Extract<Action, { type: 'scavengeTake' }>;

interface ScavengeWindowProps {
  state: GameState;
  simple: boolean;
  onFlip(cards: number[]): void;
  onCancel(): void;
  /** Glasses or Gambler: reroll one flipped card. */
  onReroll(card: number): void;
  onTake(action: TakeAction): void;
  /** The scavenge just ended with a take: the cards left over fall away as the window goes. */
  leaving?: boolean;
  /** Stars from the read-only recipe book (saved with the hike). */
  onDispatch?(action: Action): void;
}

export function ScavengeWindow({
  state,
  simple,
  onFlip,
  onCancel,
  onReroll,
  onTake,
  leaving = false,
  onDispatch,
}: ScavengeWindowProps) {
  // Quality Control (Custom) shows on item cards as it will be made.
  const open = useMemo(() => {
    const o = state.scavenge;
    if (!o?.cards.some((c) => c.itemQuality)) return o;
    return {
      ...o,
      cards: o.cards.map((c) =>
        c.itemQuality ? { ...c, itemQuality: shownQuality(state, c.itemQuality) } : c,
      ),
    };
    // Only the deal and the rules change what's shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.scavenge, state.custom]);
  const [picked, setSelected] = useState<number | null>(null);
  // A card already taken (with a Sack) isn't the picked one any more.
  const selected =
    picked !== null && open?.cards[picked] && !open.cards[picked].taken ? picked : null;
  // With a Sack, after the first take: how many more can be kept.
  const keepMore = open?.took ? (open.keeps ?? 0) - open.took + 1 : 0;
  const [picks, setPicks] = useState<ResourceId[]>([]);
  const [item, setItem] = useState<ItemId | null>(null);
  const [bonusesOpen, setBonusesOpen] = useState(false);
  // Copier: take the paid bonus resources too.
  const [paidBonus, setPaidBonus] = useState(false);
  const { ref: windowRef, windowProps, translate } = useDraggable<HTMLDivElement>('scavenge');
  // The brush reveal (35-ui-overhaul.md, section 5), a setting: covers to brush away.
  const brush = useScavengeReveal() === 'brush';
  const reduced = useReducedMotion();
  const phone = useIsPhone();
  const groundRef = useRef<HTMLDivElement>(null);
  const covers = useRef(new Map<number, CoverHandle>());
  // Looking for's recipe book, read only (35-ui-overhaul.md, section 5).
  const [bookOpen, setBookOpen] = useState(false);
  // The phone stage's full-screen sheet (70-phone-hike.md, section 9.1).
  const phoneStage = usePhoneStage();
  const stage = useStageSize();
  const win = useWindowBox();

  const card = open && selected !== null ? open.cards[selected] : undefined;
  const offers = open?.bonusOffers ?? [];
  const paidCount = offers.filter((o) => o.appetiteEach > 0).reduce((n, o) => n + o.count, 0);
  const hasResources = !!card && cardGains(card, picks, item ?? undefined).resources.length > 0;
  const bonus = bonusTaken(offers, paidBonus ? paidCount : 0, hasResources);
  const reroll = rerollsLeft(state);
  const take: TakeAction | null =
    open && selected !== null
      ? {
          type: 'scavengeTake',
          card: selected,
          ...(card?.pick && !card.empty ? { picks } : {}),
          ...(item ? { item } : {}),
          ...(paidBonus && paidCount ? { bonus: paidCount } : {}),
        }
      : null;
  const takeReason = take ? validateAction(state, take) : null;
  // Only when no card can be taken at all (a full bag and only items) can it close without one.
  const stuck = !!open && !open.took && validateAction(state, { type: 'scavengeCancel' }) === null;
  const canFinish = !!open?.took;

  // Enter takes the picked card; Esc only closes a Sack's window (Done).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && canFinish) onCancel();
      if (e.key === 'Enter' && take && !takeReason) {
        e.preventDefault();
        onTake(take);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // Rebound each render, so it always sees the current card and picks.

  useEffect(() => {
    windowRef.current?.focus();
  }, [windowRef]);
  useScavengeSounds(open);

  const hiker = state.hikers.find((h) => h.id === open?.hikerId);
  const tile = open ? state.section.tiles[open.tileId] : undefined;
  const choose = (i: number) => {
    if (i === selected) return;
    setSelected(i);
    setPicks([]);
    setItem(null);
  };
  // Flip first, then pick (39-phase-12c.md, #4): flipping never picks the card.
  const flip = (i: number) => {
    onFlip([i]);
  };

  const nodes = [
    ...new Set(
      tile?.nodes.flatMap((n) => (n.type === 'caps' || !n.revealed ? [] : [n.type])) ?? [],
    ),
  ].slice(0, 2);
  const seed = seedOf(open?.tileId ?? '');
  const ground =
    nodes.length > 1
      ? `linear-gradient(100deg, ${GROUND[nodes[0]!]} 45%, ${GROUND[nodes[1]!]} 55%)`
      : GROUND[nodes[0] ?? 'forest'];
  const anyDown = !!open?.cards.some((c) => !c.flipped && !c.taken && !c.tired);
  const anyUp = !!open?.cards.some((c) => c.flipped && !c.taken);
  const message = !open
    ? ''
    : selected !== null
      ? 'Take it, or pick another card.'
      : anyUp
        ? anyDown
          ? deviceLine('Click a face-up card to pick it, or flip another.', phone)
          : deviceLine('Click a card to pick it.', phone)
        : anyDown
          ? brush
            ? 'Drag across a card to brush it clear.'
            : deviceLine('Click a card to flip it.', phone)
          : 'Pick one card to keep.';
  const flipAll = async () => {
    if (!open) return;
    const down = open.cards.flatMap((c, i) => (c.flipped || c.taken || c.tired ? [] : [i]));
    if (brush) {
      for (const i of down) {
        await covers.current.get(i)?.brushAll();
        await wait(reduced ? 0 : BALANCE.audio.flipGapSec * 1000);
      }
      return;
    }
    onFlip(down);
  };

  // What both looks share: the bonuses chip, the hiker chip and the cards on the table.
  const bonusesChip = open && open.bonuses.length > 0 && (
    <Bonuses bonuses={open.bonuses} open={bonusesOpen} onToggle={() => setBonusesOpen((o) => !o)} />
  );
  const hikerChip = hiker && open && (
    <span className={styles.hiker}>
      <HikerPortrait
        art="list"
        hikerId={hiker.id}
        className={styles.portrait}
        style={{ boxShadow: `0 0 0 2px ${hikerColor(hiker)}` }}
      />
      <span className={styles.hikerName}>{hiker.name.toUpperCase()}</span>
      {/* Work costs Energy (29-core-loop.md, section 1); Copier's bonus costs Appetite. */}
      <Icon name="zap" size={14} />
      <span className={styles.change}>
        {hiker.stats.energy} →{' '}
        <b>
          {Math.max(
            0,
            hiker.stats.energy -
              (open.took ? BALANCE.items.sackEnergy : scavengeCost(state, hiker)),
          )}
        </b>
      </span>
      {bonus.appetite > 0 && (
        <>
          <Icon name="utensils" size={14} />
          <span className={styles.change}>
            {hiker.stats.appetite} → <b>{Math.max(0, hiker.stats.appetite - bonus.appetite)}</b>
          </span>
        </>
      )}
    </span>
  );
  const dealtCards = (size: number) =>
    open?.cards.map((c, i) => {
      const ribbon =
        c.flipped && hiker && !c.empty ? wantedRibbon(state, hiker, c.resources ?? []) : null;
      return (
        <DealtCard
          key={i}
          index={i}
          seed={seed}
          reduced={reduced}
          leaving={leaving}
          picked={selected === i}
          ribbon={ribbon}
          flipped={c.flipped}
          rarity={c.rarity}
          layer={groundRef}
        >
          {c.taken ? (
            <div className={styles.taken} aria-label="Taken">
              <ScavCard
                card={c}
                size={size}
                faceUp
                caption={simple ? 'simple' : 'full'}
                selected={false}
                onClick={() => undefined}
              />
              <span className={styles.takenLabel}>TAKEN</span>
            </div>
          ) : c.tired ? (
            <div className={styles.tired} title="FATIGUED" aria-label="Fatigued">
              <ScavCard
                card={c}
                size={size}
                faceUp={false}
                caption={simple ? 'simple' : 'full'}
                backCaption="FATIGUED"
                selected={false}
                onClick={() => undefined}
              />
              <span className={styles.tiredMark} aria-hidden="true">
                z
              </span>
            </div>
          ) : brush && !c.flipped ? (
            <Covered
              ref={(h) => {
                if (h) covers.current.set(i, h);
                else covers.current.delete(i);
              }}
              card={c}
              size={size}
              layer={groundRef}
              reduced={reduced}
              onUncover={() => flip(i)}
            />
          ) : (
            <TableCard
              index={i}
              card={c}
              size={size}
              faceUp={c.flipped}
              caption={simple ? 'simple' : 'full'}
              selected={selected === i}
              dim={selected !== null && selected !== i}
              onClick={() => (c.flipped ? choose(i) : flip(i))}
            />
          )}
        </DealtCard>
      );
    });

  const paidChip = (
    <button
      type="button"
      className={styles.chip}
      aria-pressed={paidBonus}
      onClick={() => setPaidBonus((b) => !b)}
    >
      <Icon name="plus" size={16} />
      {paidCount} BONUS
      <span className={styles.chipCost}>
        −
        {offers.filter((o) => o.appetiteEach > 0).reduce((n, o) => n + o.count * o.appetiteEach, 0)}{' '}
        Appetite
      </span>
    </button>
  );
  const openBook = () => {
    sfx('book.page');
    setBookOpen(true);
  };
  const footButtons = (
    <FootButtons
      reroll={reroll}
      flipped={!!card?.flipped}
      selected={selected}
      stuck={stuck}
      canFinish={canFinish}
      anyDown={anyDown}
      brush={brush}
      take={take}
      takeReason={takeReason}
      takeText={
        card
          ? `${takeLabel(card, picks, item)}${bonus.count ? ` + ${bonus.count} BONUS` : ''}`
          : 'PICK A CARD'
      }
      onReroll={onReroll}
      onCancel={onCancel}
      onFlipAll={() => void flipAll()}
      onTake={onTake}
    />
  );

  if (phoneStage) {
    const S = BALANCE.phone.hike.scavenge;
    const row = phoneCardRow(open?.cards.length ?? 0, stage.width);
    // A scrolling row clips: it starts higher, with room in it for the NEEDED ribbon and a lifted card.
    const rowTop = row.scroll ? S.cardsTop - PHONE_ROW_HEADROOM : S.cardsTop;
    const across = { left: win.left, width: win.right - win.left };
    const choiceItem = !!card && SCAVENGE_CARDS[card.type].choiceItem;
    const chips =
      !!card &&
      !card.empty &&
      (!!card.pick || (!!card.items && choiceItem) || (paidCount > 0 && hasResources));
    return (
      <div className={styles.overlay} data-phone="" data-leaving={leaving || undefined}>
        {/* The sheet's paper and its header band bleed to the window's edges. */}
        <div
          className={styles.sheetPaper}
          style={{ ...across, top: win.top, height: win.bottom - win.top }}
          aria-hidden="true"
        />
        <div
          className={styles.sheetBand}
          style={{ ...across, top: win.top, height: S.headerHeight - win.top, background: ground }}
          aria-hidden="true"
        />
        <div
          className={styles.sheetRule}
          style={{ ...across, top: stage.height - S.footerHeight }}
          aria-hidden="true"
        />
        <div
          ref={windowRef}
          className={styles.sheet}
          data-phone=""
          data-edge-window="Scavenge"
          data-tut="scavenge-window"
          role="dialog"
          aria-modal="true"
          aria-label="Scavenge"
          tabIndex={-1}
        >
          <div ref={groundRef} className={styles.sheetTable}>
            {open && (
              <div
                className={styles.cardRow}
                data-scroll={row.scroll || undefined}
                data-count={open.cards.length}
                data-picking={selected !== null || undefined}
                style={{
                  top: rowTop,
                  gap: S.gap,
                  ...(row.scroll
                    ? { paddingTop: PHONE_ROW_HEADROOM, height: S.chipsTop - rowTop }
                    : {}),
                }}
              >
                {dealtCards(row.size)}
              </div>
            )}
            {chips && (
              <div className={styles.pickRow} style={{ top: S.chipsTop, height: S.pickHeight }}>
                {card.pick && (
                  <PickChips card={card} picks={picks} simple={simple} onPicks={setPicks} phone />
                )}
                {card.items && choiceItem && (
                  <ItemChips card={card} item={item} onItem={setItem} phone />
                )}
                {paidCount > 0 && hasResources && paidChip}
              </div>
            )}
          </div>

          <header className={styles.sheetHead} style={{ height: S.headerHeight }}>
            <h2 className={styles.sheetTitle}>SCAVENGE</h2>
            {nodes.map((n) => (
              <span key={n} className={styles.nodeIcon}>
                <img src={NODE_IMAGE[n]} alt={NODE_NAME[n]} />
              </span>
            ))}
            <span className={styles.sheetWho}>
              {bonusesChip}
              {hikerChip}
              {hiker && (
                <button
                  type="button"
                  className={styles.bookTap}
                  aria-label="Recipe book"
                  onClick={openBook}
                >
                  <Icon name="book" size={22} />
                </button>
              )}
            </span>
          </header>

          {open && (
            <footer className={styles.sheetFoot} style={{ height: S.footerHeight }}>
              <span className={styles.message} role="status">
                {take && takeReason ? (
                  takeReason
                ) : canFinish ? (
                  `Sack: keep ${keepMore} more card${keepMore === 1 ? '' : 's'}, or Done.`
                ) : card ? (
                  !simple && card.node ? (
                    <Drain state={state} card={card} />
                  ) : (
                    message
                  )
                ) : (
                  <>
                    {message}
                    {hiker && <LookingLine state={state} hiker={hiker} />}
                  </>
                )}
              </span>
              {footButtons}
            </footer>
          )}
        </div>

        {/* The recipe book over the sheet as today's (a ComputerBox); its ✕ on the phone stage. */}
        {hiker && bookOpen && (
          <>
            <ComputerBox z="5">
              <div className={styles.bookDim} />
              <div className={styles.bookBox}>
                <RecipeBook
                  state={state}
                  hiker={hiker}
                  readOnly
                  onDispatch={(a) => onDispatch?.(a)}
                />
              </div>
            </ComputerBox>
            <button
              type="button"
              className={styles.bookShut}
              data-phone=""
              aria-label="Close the recipe book"
              data-sound="ui.cancel"
              onClick={() => setBookOpen(false)}
            >
              <Icon name="x" size={22} />
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className={styles.overlay} data-leaving={leaving || undefined}>
      <div
        ref={windowRef}
        className={styles.window}
        data-edge-window="Scavenge"
        data-tut="scavenge-window"
        role="dialog"
        aria-modal="true"
        aria-label="Scavenge"
        tabIndex={-1}
        style={{ translate }}
        {...windowProps}
      >
        <header className={styles.poster} data-drag-handle>
          {nodes.map((n, i) => (
            <div key={n} className={styles.art} data-second={i > 0 || undefined}>
              <PosterScene node={n} seed={seed + i} />
            </div>
          ))}
          <div className={styles.posterTitle}>
            <small>SCAVENGE</small>
            <h2 className={styles.title}>
              {nodes.length ? nodes.map((n) => NODE_NAME[n].toUpperCase()).join(' + ') : 'TRAIL'}
            </h2>
          </div>
          <div className={styles.who}>
            {bonusesChip}
            {hikerChip}
          </div>
        </header>

        {open ? (
          <div ref={groundRef} className={styles.ground} style={{ background: ground }}>
            <div className={styles.table}>
              <div
                className={styles.cards}
                data-count={open.cards.length}
                data-picking={selected !== null || undefined}
              >
                {dealtCards(cardSize(open.cards.length))}
              </div>

              {card?.pick && !card.empty && (
                <PickChips card={card} picks={picks} simple={simple} onPicks={setPicks} />
              )}
              {card?.items && !card.empty && SCAVENGE_CARDS[card.type].choiceItem && (
                <ItemChips card={card} item={item} onItem={setItem} />
              )}
              {paidCount > 0 && hasResources && <div className={styles.chooser}>{paidChip}</div>}
            </div>

            {hiker && <LookingFor state={state} hiker={hiker} onBook={openBook} />}
            {hiker && bookOpen && (
              <div className={styles.bookOverlay}>
                <RecipeBook
                  state={state}
                  hiker={hiker}
                  readOnly
                  onDispatch={(a) => onDispatch?.(a)}
                />
                <button
                  type="button"
                  className={styles.bookClose}
                  aria-label="Close the recipe book"
                  data-sound="ui.cancel"
                  onClick={() => setBookOpen(false)}
                >
                  <Icon name="x" size={18} />
                </button>
              </div>
            )}

            <footer className={styles.footer}>
              <span className={styles.message} role="status">
                {take && takeReason ? (
                  takeReason
                ) : canFinish ? (
                  `Sack: keep ${keepMore} more card${keepMore === 1 ? '' : 's'}, or Done.`
                ) : (
                  <>
                    {message}
                    {!simple && card && <Drain state={state} card={card} />}
                  </>
                )}
              </span>
              {footButtons}
            </footer>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * The footer's buttons, on a computer and the phone alike: Reroll (the picked
 * card, once it's face up), Close (only when no card can be taken), Done (a
 * Sack's second take), Flip all or Brush all, and TAKE.
 */
export function FootButtons({
  reroll,
  flipped,
  selected,
  stuck,
  canFinish,
  anyDown,
  brush,
  take,
  takeReason,
  takeText,
  onReroll,
  onCancel,
  onFlipAll,
  onTake,
}: {
  reroll: ReturnType<typeof rerollsLeft>;
  /** The picked card is face up. */
  flipped: boolean;
  selected: number | null;
  stuck: boolean;
  canFinish: boolean;
  anyDown: boolean;
  brush: boolean;
  take: TakeAction | null;
  takeReason: string | null;
  takeText: string;
  onReroll(card: number): void;
  onCancel(): void;
  onFlipAll(): void;
  onTake(action: TakeAction): void;
}) {
  return (
    <>
      {reroll && (
        <button
          type="button"
          className={styles.secondary}
          disabled={!flipped || reroll.left <= 0}
          onClick={() => selected !== null && onReroll(selected)}
          title={`${reroll.label}: reroll the picked card`}
        >
          <Icon name="dice" size={16} /> Reroll · {reroll.left}
        </button>
      )}
      {stuck && (
        <button
          type="button"
          className={styles.secondary}
          onClick={onCancel}
          data-sound="ui.cancel"
          title="No card here can be taken."
        >
          Close
        </button>
      )}
      {canFinish && (
        <button type="button" className={styles.secondary} onClick={onCancel}>
          Done
        </button>
      )}
      {anyDown && (
        <button type="button" className={styles.secondary} onClick={onFlipAll}>
          {brush ? 'Brush all' : 'Flip all'}
        </button>
      )}
      <button
        type="button"
        className={styles.take}
        disabled={!take || !!takeReason}
        data-sound="card.take"
        onClick={() => take && !takeReason && onTake(take)}
      >
        {takeText}
      </button>
    </>
  );
}

/**
 * The scavenge's sounds (32-audio-system.md, section 6): the node's rummage
 * and a deal per card as the window opens; each card's flip with its reveal
 * chimes; and, after a take, the cards left over sliding away.
 */
function useScavengeSounds(open: GameState['scavenge']) {
  const flipped = useRef<boolean[] | null>(null);
  // Once a card is face up, the window only closes after a take: the rest slide away.
  const took = useRef(false);
  useEffect(() => {
    took.current = !!open?.took || !!open?.cards.some((c) => c.flipped);
  });
  const node = open?.cards.find((c) => c.node)?.node ?? null;
  useEffect(() => {
    const at = performance.now();
    if (node) sfx(`act.scavenge.${node}`);
    sfx('ui.windowOpen');
    return () => {
      // React's development double mount isn't a close.
      if (performance.now() - at > 100) sfx(took.current ? 'card.discard' : 'ui.windowClose');
    };
  }, [node]);
  const count = open?.cards.length ?? 0;
  useEffect(() => {
    for (let i = 0; i < count; i++) sfx('card.deal', { delay: i * BALANCE.audio.dealGapSec });
  }, [count]);
  useEffect(() => {
    const now = open?.cards.map((c) => c.flipped) ?? [];
    const was = flipped.current;
    flipped.current = now;
    if (!was || !open) return;
    let k = 0;
    open.cards.forEach((c, i) => {
      if (!c.flipped || was[i]) return;
      for (const cue of revealCues(c.rarity, k * BALANCE.audio.flipGapSec)) {
        sfx(cue.id, cue.delay ? { delay: cue.delay } : {});
      }
      k += 1;
    });
  }, [open]);
}

/** On the phone sheet, a scrolling card row's room above its cards: the NEEDED ribbon and a lifted card. */
const PHONE_ROW_HEADROOM = 24;

/** A scavenge card's normal size, the gap between cards, and the room for the row (the window's inside). */
const CARD = 176;
const CARD_GAP = 18;
const ROW_ROOM = 800;

/**
 * Cards that don't fit (a Dog, a Forager, every bonus at once) shrink evenly
 * down to 80%, then wrap onto a second row (Phase 10.6): never clipped.
 */
const cardFit = (count: number) => fitCardRow(count, CARD + 20, CARD_GAP, ROW_ROOM);
function cardSize(count: number): number {
  return Math.floor(CARD * cardFit(count).scale);
}

const TONE_ICON: Record<ScavengeBonus['tone'], IconName> = {
  luck: 'sparkles',
  bonus: 'star',
  warning: 'alert',
  info: 'sign',
};

function Bonuses({
  bonuses,
  open,
  onToggle,
}: {
  bonuses: ScavengeBonus[];
  open: boolean;
  onToggle(): void;
}) {
  return (
    <span className={styles.bonusWrap}>
      <button type="button" className={styles.pill} aria-expanded={open} onClick={onToggle}>
        <Icon name="sparkles" size={15} color="#E9B44C" />
        {bonuses.length} bonus{bonuses.length === 1 ? '' : 'es'}
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={13} />
      </button>
      {open && (
        <ul className={styles.bonuses}>
          {bonuses.map((b, i) => (
            <li key={i} className={styles.bonus} data-tone={b.tone}>
              <Icon name={b.source === 'Dog' ? 'paw' : TONE_ICON[b.tone]} size={15} />
              {b.label}
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}

/** Informative mode: what taking the picked card does to the Abundance bar. */
function Drain({ state, card }: { state: GameState; card: ScavengeCard }) {
  if (!card.node) return null;
  const def = SCAVENGE_CARDS[card.type];
  const amount = def.drain + (card.bounty ? BALANCE.abundance.bountyExtraDrain : 0);
  const from = state.abundance;
  return (
    <>
      <span className={styles.drainRow}>
        <img src={NODE_IMAGE[card.node]} alt="" width={16} height={18} />
        Abundance {from} → <b>{Math.max(0, from - amount)}</b>
      </span>
    </>
  );
}

/** Choice and "of the Wild" cards: pick the exact resources. */
export function PickChips({
  card,
  picks,
  simple,
  onPicks,
  phone = false,
}: {
  card: ScavengeCard;
  picks: ResourceId[];
  simple: boolean;
  onPicks(p: ResourceId[]): void;
  /** The phone sheet's row (70-phone-hike.md, section 9.1): `Pick one:`, then the chips. */
  phone?: boolean;
}) {
  const pick = card.pick;
  if (!pick) return null;
  const options = pickOptions(pick.from);
  const where = pick.from === 'all' ? 'any' : NODE_NAME[pick.from];
  const prompt =
    pick.count === 1
      ? `Pick ${pick.from === 'all' ? 'any' : `a ${where}`} resource${pick.each > 1 ? `, get ${pick.each}` : ''}`
      : `Pick ${pick.count} resources, the same or different`;
  const add = (r: ResourceId) => {
    if (pick.count === 1) onPicks([r]);
    else if (picks.length < pick.count) onPicks([...picks, r]);
    else onPicks([...picks.slice(0, -1), r]);
  };
  /** The − on a picked resource: take 1 back (39-phase-12c.md, #15). */
  const takeBack = (r: ResourceId) => {
    const at = picks.lastIndexOf(r);
    if (at >= 0) onPicks([...picks.slice(0, at), ...picks.slice(at + 1)]);
  };
  const chips = (
    <>
      {options.map((r) => {
        const n = picks.filter((p) => p === r).length;
        return (
          <span key={r} className={styles.chipGroup}>
            <button
              type="button"
              className={styles.chip}
              aria-pressed={n > 0}
              onClick={() => add(r)}
            >
              <img src={ASSETS.resources[r]} alt="" />
              {resourceName(r)}
              {n > 1 && <span className={styles.chipCount}>×{n}</span>}
            </button>
            {n > 0 && (
              <button
                type="button"
                className={styles.minus}
                aria-label={`Take back 1 ${resourceName(r)}`}
                title="Take 1 back"
                onClick={() => takeBack(r)}
              >
                −
              </button>
            )}
          </span>
        );
      })}
      {pick.count > 1 && picks.length > 0 && (
        <button type="button" className={styles.clear} onClick={() => onPicks([])}>
          CLEAR
        </button>
      )}
    </>
  );
  if (phone) {
    const lead = pick.count === 1 ? 'Pick one:' : simple ? null : prompt;
    return (
      <>
        {lead && <span className={styles.lead}>{lead}</span>}
        {chips}
      </>
    );
  }
  return (
    <div className={styles.chooser} data-wide={options.length > 4}>
      {!simple && <span className={styles.prompt}>{prompt}</span>}
      <div className={styles.chips}>{chips}</div>
    </div>
  );
}

/** A card on the table: once it's face up, hover or long-press shows it large. */
function TableCard(props: ScavCardProps) {
  const item = SCAVENGE_CARDS[props.card.type].itemCard ? props.card.items?.[0] : undefined;
  const q = props.card.itemQuality;
  const preview = usePreview(
    !props.faceUp
      ? null
      : item
        ? { kind: 'item', itemId: item, ...(q ? { item: { quality: q } } : {}) }
        : { kind: 'scavenge', card: props.card },
  );
  return <ScavCard {...props} preview={preview} />;
}

/** A Choice card's item: hover or long-press for the full card, Quality not rolled yet. */
function ItemChip({
  id,
  pressed,
  showFace,
  onItem,
}: {
  id: ItemId;
  pressed: boolean;
  showFace: boolean;
  onItem(id: ItemId): void;
}) {
  const preview = usePreview({ kind: 'item', itemId: id, unrolled: true });
  return (
    <button
      type="button"
      className={styles.chip}
      aria-pressed={pressed}
      {...withPreview({ onClick: () => onItem(id) }, preview)}
    >
      {showFace ? <CardFace itemId={id} width={26} compact /> : null}
      {itemName(id)}
    </button>
  );
}

/** Choice item cards: pick 1 of the items. */
export function ItemChips({
  card,
  item,
  onItem,
  phone = false,
}: {
  card: ScavengeCard;
  item: ItemId | null;
  onItem(id: ItemId): void;
  /** The phone sheet's row (70-phone-hike.md, section 9.1): `Pick one:`, then the chips. */
  phone?: boolean;
}) {
  const type = cardItemType(card);
  const chips = (card.items ?? []).map((id) => (
    <ItemChip key={id} id={id} pressed={item === id} showFace={!!type} onItem={onItem} />
  ));
  if (phone) {
    return (
      <>
        <span className={styles.lead}>Pick one:</span>
        {chips}
      </>
    );
  }
  return (
    <div className={styles.chooser}>
      <div className={styles.chips}>{chips}</div>
    </div>
  );
}

/** The table under the cards, in the node's color (the prototype's `NODE_LOOK`). */
const GROUND: Record<NodeType, string> = {
  forest: '#2f5443',
  river: '#284a66',
  wildlife: '#6c5233',
  mountain: '#55524c',
};

const RARITY_COLOR: Record<ScavengeCard['rarity'], string> = {
  common: '#9c9585',
  uncommon: '#4fa477',
  rare: '#e0a631',
  veryRare: '#a97bd8',
  legendary: '#ee7a45',
  mythic: '#4ec3dd',
};

const wait = (ms: number) => new Promise((done) => window.setTimeout(done, ms));

/**
 * A card dealt onto the table (35-ui-overhaul.md, section 5): it slides in
 * from above, one after another, and lands with a small tilt and height of
 * its own (seeded by the tile, so the table looks the same on a reload).
 * Flipping pops it, and Rare and up burst confetti in the rarity's color; a
 * card a starred recipe needs gets its NEEDED ribbon (`card.wanted`). The
 * picked card lifts; when the window goes after a take, the rest fall away.
 * On the phone sheet (70-phone-hike.md, section 9.1) the header is just above
 * the row, so the picked card only straightens and keeps the card's own rise.
 */
function DealtCard({
  index,
  seed,
  reduced,
  leaving,
  picked,
  ribbon,
  flipped,
  rarity,
  layer,
  children,
}: {
  index: number;
  seed: number;
  reduced: boolean;
  leaving: boolean;
  picked: boolean;
  ribbon: string | null;
  flipped: boolean;
  rarity: ScavengeCard['rarity'];
  layer: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const D = BALANCE.ui.overhaul.deal;
  const phoneStage = usePhoneStage();
  const ref = useRef<HTMLDivElement>(null);
  const [dealt, setDealt] = useState(reduced);
  const r = rngOf(seed + index * 7919);
  const tilt = (r() * 2 - 1) * D.tiltDeg;
  const lift = (r() * 2 - 1) * D.heightPx;
  const fall = r() * 100 - 50;
  useEffect(() => {
    if (reduced) return;
    const t = window.setTimeout(() => setDealt(true), 60 + index * BALANCE.audio.dealGapSec * 1000);
    return () => window.clearTimeout(t);
  }, [index, reduced]);
  // A flip: the pop, and confetti for Rare and up.
  const was = useRef(flipped);
  useEffect(() => {
    if (!flipped || was.current) {
      was.current = flipped;
      return;
    }
    was.current = flipped;
    const el = ref.current;
    const box = layer.current;
    if (reduced || !el || !box) return;
    el.animate([{ scale: '1' }, { scale: '1.1', offset: 0.4 }, { scale: '1' }], {
      duration: D.popMs,
      easing: 'cubic-bezier(.3,1.5,.5,1)',
    });
    const step = RARITIES.indexOf(rarity);
    if (step >= 2) {
      const a = fromScreenBox(el.getBoundingClientRect());
      const b = fromScreenBox(box.getBoundingClientRect());
      const scale = b.width / box.offsetWidth || 1;
      burst(
        box,
        (a.left + a.width / 2 - b.left) / scale,
        (a.top + a.height / 2 - b.top) / scale,
        [RARITY_COLOR[rarity], '#fff6dc', '#E9B44C'],
        10 + step * 6,
        110 + step * 15,
      );
    }
  }, [flipped, rarity, reduced, layer, D.popMs]);
  // The ribbon a moment after the flip, with its ping.
  const [ribbonOn, setRibbonOn] = useState(false);
  useEffect(() => {
    if (!ribbon) return;
    const t = window.setTimeout(
      () => {
        setRibbonOn(true);
        sfx('card.wanted');
      },
      reduced ? 0 : D.ribbonMs,
    );
    return () => window.clearTimeout(t);
  }, [ribbon, reduced, D.ribbonMs]);
  const placed =
    picked && phoneStage
      ? 'translate(0, 0) rotate(0deg) scale(1)'
      : `translate(0, ${lift - (picked ? 18 : 0)}px) rotate(${picked ? 0 : tilt}deg) scale(${picked ? 1.05 : 1})`;
  return (
    <div
      ref={ref}
      className={styles.dealt}
      data-leaving={(leaving && !picked) || undefined}
      style={{
        transform: leaving
          ? picked
            ? placed
            : `translate(0, 760px) rotate(${fall}deg)`
          : dealt
            ? placed
            : 'translate(0, -620px) rotate(-28deg) scale(0.85)',
        // The taken card flies off to the hiker (TakeFly); the rest fall away.
        opacity: leaving ? 0 : 1,
      }}
    >
      {ribbon && (
        <div className={styles.ribbon} data-on={ribbonOn || undefined}>
          ★ {ribbon}
        </div>
      )}
      {children}
    </div>
  );
}

/** Brushes a card's cover away (for Brush all). */
interface CoverHandle {
  brushAll(): Promise<void>;
}

/**
 * The brush reveal: the card under its node's cover. Drag across it to
 * brush it away (a click brushes a patch); once half of it is clear, the rest
 * blows away and the card turns face up, with its chimes.
 */
const Covered = forwardRef<
  CoverHandle,
  {
    card: ScavengeCard;
    size: number;
    layer: RefObject<HTMLDivElement | null>;
    reduced: boolean;
    onUncover(): void;
  }
>(function Covered({ card, size, layer, reduced, onUncover }, ref) {
  const B = BALANCE.ui.overhaul.brush;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const node = card.node ?? 'any';
  const sound = `scav.brush.${card.node ?? 'forest'}`;
  const [gone, setGone] = useState(false);
  const state = useRef({
    down: false,
    last: null as [number, number] | null,
    strokes: 0,
    sound: 0,
    done: false,
  });
  useEffect(() => {
    const c = canvasRef.current;
    if (c) paintCover(c, node);
  }, [node]);

  const uncover = () => {
    const s = state.current;
    if (s.done) return;
    s.done = true;
    setGone(true);
    sfx('scav.uncover');
    const c = canvasRef.current;
    const box = layer.current;
    if (c && box && !reduced) {
      const a = fromScreenBox(c.getBoundingClientRect());
      const b = fromScreenBox(box.getBoundingClientRect());
      const scale = b.width / box.offsetWidth || 1;
      burst(
        box,
        (a.left + a.width / 2 - b.left) / scale,
        (a.top + a.height / 2 - b.top) / scale,
        COVER_DUST[node] ?? COVER_DUST.any,
        22,
        120,
        160,
      );
    }
    onUncover();
  };
  const check = () => {
    const c = canvasRef.current;
    if (c && uncovers(clearedShare(c))) uncover();
  };
  const at = (e: ReactPointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = fromScreenBox(e.currentTarget.getBoundingClientRect());
    const p = fromScreen(e.clientX, e.clientY);
    return [
      ((p.x - r.left) * e.currentTarget.width) / r.width,
      ((p.y - r.top) * e.currentTarget.height) / r.height,
    ];
  };
  const erase = (p: [number, number], client: { x: number; y: number }) => {
    const c = canvasRef.current;
    const x = c?.getContext('2d');
    const s = state.current;
    if (!c || !x || s.done) return;
    x.globalCompositeOperation = 'destination-out';
    x.lineCap = 'round';
    x.lineWidth = B.brushPx;
    x.beginPath();
    x.moveTo(...(s.last ?? p));
    x.lineTo(...p);
    x.stroke();
    s.last = p;
    const now = performance.now();
    if (now - s.sound > B.soundMs) {
      s.sound = now;
      sfx(sound, { volume: 0.7 });
      const box = layer.current;
      if (box && !reduced) {
        const b = fromScreenBox(box.getBoundingClientRect());
        const scale = b.width / box.offsetWidth || 1;
        brushBits(box, (client.x - b.left) / scale, (client.y - b.top) / scale, node);
      }
    }
    s.strokes += 1;
    if (s.strokes % 5 === 0) check();
  };

  useImperativeHandle(ref, () => ({
    async brushAll() {
      const c = canvasRef.current;
      const x = c?.getContext('2d');
      if (!c || !x || state.current.done) return;
      x.globalCompositeOperation = 'destination-out';
      x.lineWidth = B.brushPx * 1.1;
      x.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        x.beginPath();
        x.moveTo(20, 30 + k * 52);
        x.lineTo(c.width - 20, 50 + k * 52);
        x.stroke();
        if (k % 2 === 0) sfx(sound, { volume: 0.6 });
        if (!reduced) await wait(40);
      }
      uncover();
    },
  }));

  return (
    <div className={styles.covered} style={{ width: size, height: size }}>
      <div aria-hidden={!gone || undefined}>
        {/* No caption under a cover: it would say what's beneath. */}
        <ScavCard card={card} size={size} faceUp caption="none" selected={false} />
      </div>
      <canvas
        ref={canvasRef}
        className={styles.cover}
        data-gone={gone || undefined}
        data-glow={RARITIES.indexOf(card.rarity) >= 2 || undefined}
        style={{ width: size, height: size, '--rarc': RARITY_COLOR[card.rarity] } as CSSProperties}
        width={B.canvasPx}
        height={B.canvasPx}
        role="button"
        aria-label={`Covered card from ${card.node ? NODE_NAME[card.node] : 'any node'}. Drag across it to brush it clear.`}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            void (ref && 'current' in ref ? ref.current?.brushAll() : undefined);
          }
        }}
        onPointerDown={(e) => {
          state.current.down = true;
          state.current.last = null;
          e.currentTarget.setPointerCapture(e.pointerId);
          erase(at(e), fromScreen(e.clientX, e.clientY));
          e.stopPropagation();
        }}
        onPointerMove={(e) => {
          if (state.current.down) erase(at(e), fromScreen(e.clientX, e.clientY));
        }}
        onPointerUp={() => {
          state.current.down = false;
          state.current.last = null;
          check();
        }}
        onPointerCancel={() => {
          state.current.down = false;
          state.current.last = null;
        }}
      />
    </div>
  );
});

/** The dust when a cover blows away, by node. */
const COVER_DUST: Record<NodeType | 'any', readonly string[]> & { any: readonly string[] } = {
  forest: ['#6b8f3e', '#c46a2c', '#d9a441'],
  any: ['#6b8f3e', '#c46a2c'],
  river: ['#bfe3f5', '#8fb4d6', '#ffffff'],
  wildlife: ['#c8a85a', '#d9c07a', '#8d7a3e'],
  mountain: ['#a3a098', '#5f5d58', '#c2bdb1'],
};

/**
 * Looking for (35-ui-overhaul.md, section 5): the party's starred recipes
 * with what each still needs (filled: have it; dashed red: missing), and the
 * starred resources.
 */
function LookingFor({ state, hiker, onBook }: { state: GameState; hiker: Hiker; onBook(): void }) {
  const recipes = starredRecipes(state, hiker);
  const resources = starredResources(state);
  return (
    <aside className={styles.looking} aria-label="Looking for">
      <h3 className={styles.lookingTitle}>LOOKING FOR</h3>
      {recipes.length === 0 && resources.length === 0 && (
        <p className={styles.hint}>Star recipes and resources when crafting to see them here.</p>
      )}
      {recipes.map((r) => (
        <div key={r.key} className={styles.lookingRow}>
          <span className={styles.lookingName}>
            {r.name}
            <span data-ready={r.missing === 0 || undefined}>
              {r.missing ? `needs ${r.missing}` : '✓ ready'}
            </span>
          </span>
          <span className={styles.tokens}>
            {r.spaces.map((sp, k) => {
              const part = r.parts[sp.part];
              return (
                <span
                  key={k}
                  className={styles.token}
                  data-missing={!sp.paid || undefined}
                  title={partWords(part)}
                >
                  <PartIcon part={part} />
                </span>
              );
            })}
          </span>
        </div>
      ))}
      {resources.length > 0 && (
        <div className={styles.lookingRow}>
          <span className={styles.lookingName}>Starred resources</span>
          <span className={styles.tokens}>
            {resources.map((id) => (
              <span key={id} className={styles.token} title={resourceName(id)}>
                <img src={ASSETS.resources[id]} alt={resourceName(id)} />
              </span>
            ))}
          </span>
        </div>
      )}
      <button type="button" className={styles.bookButton} onClick={onBook}>
        <Icon name="book" size={16} /> RECIPE BOOK
      </button>
    </aside>
  );
}

/** The starred resources (the recipe book's stars). */
function starredResources(state: GameState): ResourceId[] {
  return (state.starred?.resources ?? []).filter((id): id is ResourceId =>
    RESOURCES.some((r) => r.id === id),
  );
}

/**
 * Looking for on the phone sheet (70-phone-hike.md, section 9.1): one line in
 * the footer's message spot until a card is picked: each starred recipe with
 * what it still needs, and the starred resources' pictures. Nothing when
 * nothing's starred.
 */
function LookingLine({ state, hiker }: { state: GameState; hiker: Hiker }) {
  const recipes = starredRecipes(state, hiker);
  const resources = starredResources(state);
  if (recipes.length === 0 && resources.length === 0) return null;
  return (
    <span className={styles.lookLine} aria-label="Looking for">
      <b>LOOKING FOR</b>
      {recipes.map((r) => (
        <span key={r.key} className={styles.lookItem}>
          {r.name}{' '}
          <i data-ready={r.missing === 0 || undefined}>
            {r.missing ? `needs ${r.missing}` : '✓ ready'}
          </i>
        </span>
      ))}
      {resources.map((id) => (
        <img key={id} src={ASSETS.resources[id]} alt={resourceName(id)} title={resourceName(id)} />
      ))}
    </span>
  );
}

/** A recipe part in words, for its token's hint. */
function partWords(part: RecipePart | undefined): string {
  if (!part) return '';
  if (part.ids) return part.ids.map(resourceName).join(' or ');
  if (part.nodes?.length) return `Any ${part.nodes.map((n) => NODE_NAME[n]).join(' or ')}`;
  return 'Any resource';
}

/** The table's own small seeded random (for the cards' tilt), so a reload looks the same. */
function rngOf(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
