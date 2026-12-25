/**
 * The Craft window (Phase 8 step 7), as approved in #mockup-crafting:
 * - Craft: a tab per type with its basic recipe at the crafter's tier, their
 *   blueprints of that type (locked above their tier), and the spaces filled
 *   from the crafter's resources first, then the others on the tile. Tap a
 *   space to swap what goes in.
 * - The pick step: the cards a basic recipe dealt, face down; turn them over
 *   and take one. Its Quality shows.
 * - Teach: a blueprint, a hiker on the tile, and the teacher's Morale.
 * Opened from the Craft action (or the Blueprints button, on Teach). While a
 * basic craft waits for its pick, the window stays open on the pick step.
 */
import { useOpenSound } from '../../audio/uiSounds';
import { sfx } from '../../audio/engine';
import { useCraftingLook } from '../app/lookSettings';
import { CraftBench, type Target } from './CraftBench';
import { colorOfHiker } from '../app/hikerLook';
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { ASSETS } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content';
import {
  autoPay,
  bagSlots,
  craftCost,
  craftPool,
  craftTier,
  flipQuality,
  flipsOf,
  paymentReason,
  presentRecipesFor,
  spaceParts,
  stepRecipesFor,
  teachCost,
  validateAction,
  craftRecipe,
  craftsAnyTier,
  type Action,
  type GameState,
  type Hiker,
  type ItemId,
  type ItemTypeName,
  type NodeType,
  type PaidSlot,
  type Recipe,
  type RecipePart,
  type ResourceId,
} from '../../engine';
import { shownQuality } from '../../engine/items/make';
import type { PendingCraft } from '../../engine/types';
import { Icon } from '../icons/Icon';
import { usePreview, withPreview } from '../preview/preview';
import { ItemCard } from '../items/ItemCard';
import { Previewable } from '../preview/Previewable';
import { TYPE_LOOK } from '../items/itemLook';
import { NODE_IMAGE, NODE_NAME } from '../map/looks';
import { ItemBack } from '../scavenge/ItemBack';
import { dealBack } from './dealBack';
import { useDraggable } from '../windows/useDraggable';
import { useTmHum } from '../../audio/useTmHum';
import styles from './CraftWindow.module.css';
import { learnedSince, recipeWords, resName } from './craftWords';
import { keyEnough, swapInto, swapOptions } from './craftSwap';
import type { DropProps } from '../drag/drag';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { MakePresents } from '../presents/MakePresents';
import { PRESENT_LOOK, presentName } from '../../content/items/presents';
import { dealKey } from './dealKey';
import { lastKeep, revealedDeal, revealOrder } from './reveal';
import { useSkipCraftReveal } from './craftSettings';
import { useReducedMotion } from '../app/useReducedMotion';

export type CraftTab = 'craft' | 'teach' | 'presents';

interface CraftWindowProps {
  state: GameState;
  hikerId: string;
  tab: CraftTab;
  simple: boolean;
  onTab(tab: CraftTab): void;
  /** Dispatches an action; true when it went through. */
  onDispatch(action: Action): boolean;
  onClose(): void;
  /**
   * Over a ranger station's Workbench (50, section 3.2): the 3×3 deal and what
   * it made, always centered, and crafting there is free.
   */
  atStation?: boolean;
  /**
   * Cut down to one recipe (81-booklet-second-edition.md, section 7, `craft`):
   * its bench already filled, no tabs, no tray and no book. The deal, the
   * flips and the keep are as in a hike.
   */
  only?: Target;
}

const TYPE_ICON: Record<ItemTypeName, 'hammer' | 'shirt' | 'utensils' | 'tent' | 'sparkles'> = {
  tool: 'hammer',
  clothes: 'shirt',
  food: 'utensils',
  shelter: 'tent',
  trinket: 'sparkles',
};
const NODES: readonly NodeType[] = ['forest', 'river', 'wildlife', 'mountain'];
const NUMERAL = ['', 'I', 'II', 'III', 'IV', 'V'];

export function CraftWindow(props: CraftWindowProps) {
  useOpenSound();
  const { state, hikerId, tab, simple, onTab, onClose, atStation, only } = props;
  const hiker = state.hikers.find((h) => h.id === hikerId);
  const pending = state.crafting?.hikerId === hikerId ? state.crafting : undefined;
  const type: ItemTypeName = pending?.type ?? 'tool';
  // The Crafting look (35-ui-overhaul.md, section 1): Paper, or the TrailMate handheld.
  const look = useCraftingLook();
  // The TrailMate look hums (36-phase-12b.md, section 3; Claude's idea).
  useTmHum(look === 'trailmate');
  // After a craft: the log events from here on say what was made.
  const [madeFrom, setMadeFrom] = useState<number | null>(null);
  const { ref, windowProps, translate } = useDraggable<HTMLDivElement>('craft', {
    remember: !atStation,
  });

  useEffect(() => {
    ref.current?.focus();
  }, [ref]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending, onClose]);

  if (!hiker) return null;
  const made =
    madeFrom !== null
      ? state.log.find((e) => e.id >= madeFrom && e.kind === 'crafted' && e.hikerId === hikerId)
      : undefined;
  const tierLearned = madeFrom !== null ? learnedSince(state, madeFrom, hikerId) : undefined;
  const teaching = tab === 'teach' && !pending && !made;
  // The PRESENTS tab, for a hiker whose steps teach any (85, section 2.1).
  const makesPresents = presentRecipesFor(state, hiker).length > 0;
  const wrapping = tab === 'presents' && makesPresents && !pending && !made && !only;
  /** A Present being opened: its deal is crafting's own window (85, section 2.2). */
  const present = pending?.present;
  // Taking a card, or crafting from a blueprint, makes the item: show it.
  const dispatch = (action: Action) => {
    const from = state.nextEventId;
    const ok = props.onDispatch(action);
    // A step's recipe for one item makes it too (Mindy's First Aid).
    const oneItem = (id: string | undefined) =>
      !!id && !!stepRecipesFor(state, hiker).find((r) => r.id === id)?.itemId;
    // What comes out of a Present isn't crafted: nothing to show after it.
    const makes =
      (action.type === 'craftTake' && !present) ||
      (action.type === 'craft' && (!!action.blueprint || oneItem(action.stepRecipe)));
    if (ok && makes) setMadeFrom(from);
  };

  return (
    <div className={styles.overlay} data-dim-on="">
      <section
        ref={ref}
        className={styles.window}
        data-edge-window="Craft"
        style={
          {
            '--accent': present
              ? PRESENT_LOOK[present.color].color
              : TYPE_LOOK[wrapping ? 'present' : type].accent,
            translate,
          } as CSSProperties
        }
        data-look={look}
        data-only={only ? (pending ? 'deal' : 'bench') : undefined}
        role="dialog"
        aria-modal="true"
        aria-label={
          present
            ? 'Open the Present'
            : teaching
              ? 'Teach a blueprint'
              : wrapping
                ? 'Make a Present'
                : 'Craft'
        }
        tabIndex={-1}
        {...windowProps}
      >
        <header className={styles.head} data-drag-handle>
          <h2 className={styles.windowTitle}>
            {present ? 'OPEN THE PRESENT' : teaching ? 'TEACH' : 'CRAFT'}
          </h2>
          {!pending && !made && !only && (
            <div className={styles.tabs} role="tablist">
              <button
                type="button"
                role="tab"
                className={styles.tab}
                aria-selected={!teaching && !wrapping}
                onClick={() => onTab('craft')}
              >
                <Icon name="hammer" size={16} /> CRAFT
              </button>
              <button
                type="button"
                role="tab"
                className={styles.tab}
                aria-selected={teaching}
                onClick={() => onTab('teach')}
              >
                <Icon name="book" size={16} /> TEACH
              </button>
              {makesPresents && (
                <button
                  type="button"
                  role="tab"
                  className={styles.tab}
                  aria-selected={wrapping}
                  onClick={() => onTab('presents')}
                >
                  <Icon name="package" size={16} /> PRESENTS
                </button>
              )}
            </div>
          )}
          <span className={styles.crafter}>
            <Face id={hiker.id} size={34} />
            <span className={styles.crafterName}>{hiker.name.toUpperCase()}</span>
          </span>
          {!pending && (
            <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
              <Icon name="x" size={20} />
            </button>
          )}
        </header>
        {(teaching || wrapping || pending || made) && (
          <div className={styles.kindBar}>
            <span>
              {present
                ? `${presentName(present).toUpperCase()} · TIER ${NUMERAL[present.tier]} · QUALITY ${present.quality}`
                : teaching
                  ? 'BLUEPRINTS · A FREE ACTION, PAID IN MORALE'
                  : atStation
                    ? 'CRAFTING AT THE WORKBENCH · FREE HERE'
                    : wrapping
                      ? `PRESENTS · USES ${hiker.name.toUpperCase()}’S ACTION AND ${craftCost(state, hiker)} ENERGY`
                      : `CRAFTING · USES ${hiker.name.toUpperCase()}’S ACTION`}
            </span>
            <span className={styles.kindRight}>
              <Icon name="users" size={15} /> {craftPool(state, hiker).length} ON THIS TILE
            </span>
          </div>
        )}

        {made && made.kind === 'crafted' ? (
          <Made
            itemId={made.itemId}
            quality={made.quality}
            learned={!!made.learned}
            {...(tierLearned ? { tierLearned } : {})}
            hiker={hiker}
            onDone={onClose}
            fresh
          />
        ) : pending ? (
          <PickBody
            key={dealKey(state)}
            state={state}
            hiker={hiker}
            simple={simple}
            onFlip={(index) => props.onDispatch({ type: 'craftFlip', index })}
            onTake={(index, node) =>
              dispatch({ type: 'craftTake', index, ...(node ? { node } : {}) })
            }
          />
        ) : wrapping ? (
          <MakePresents
            state={state}
            hiker={hiker}
            onDispatch={props.onDispatch}
            onDone={onClose}
          />
        ) : teaching ? (
          <TeachBody state={state} hiker={hiker} simple={simple} onTeach={props.onDispatch} />
        ) : (
          <CraftBench
            state={state}
            hiker={hiker}
            onCraft={dispatch}
            onDispatch={props.onDispatch}
            only={only}
          />
        )}
      </section>
    </div>
  );
}

export function Face({ id, size }: { id: string; size: number }) {
  return (
    <HikerPortrait
      art="list"
      hikerId={id}
      className={styles.face}
      style={{ width: size, height: size, boxShadow: `0 0 0 2px ${colorOfHiker(id)}` }}
    />
  );
}

// ── Craft ───────────────────────────────────────────────────────────────────

export function PartIcons({ part }: { part: RecipePart }) {
  if (part.ids) {
    return (
      <>
        {part.ids.slice(0, 3).map((id) => (
          <img key={id} src={ASSETS.resources[id]} alt="" width={16} height={16} />
        ))}
      </>
    );
  }
  if (part.any) return <Icon name="sparkles" size={14} />;
  return (
    <>
      {(part.nodes ?? []).map((n) => (
        <img key={n} src={NODE_IMAGE[n]} alt="" width={14} height={16} />
      ))}
    </>
  );
}

export function Slot({
  filled,
  open,
  onClick,
  drop,
}: {
  filled: PaidSlot | null;
  open: boolean;
  onClick(): void;
  /** At the Workbench: a resource dragged from a pack can go here (Nov 14 update). */
  drop?: DropProps;
}) {
  return (
    <button
      type="button"
      className={`${styles.slot} ${styles.slotButton}`}
      data-empty={filled ? undefined : true}
      aria-pressed={open}
      aria-label={filled ? `${resName(filled.resource)}: tap to swap` : 'Empty: tap to fill'}
      onClick={onClick}
      {...drop}
    >
      {filled && (
        <>
          <img src={ASSETS.resources[filled.resource]} alt="" width={40} height={40} />
          <span
            className={styles.slotWho}
            style={{ background: colorOfHiker(filled.from) }}
            aria-hidden
          />
        </>
      )}
    </button>
  );
}

/**
 * What can go in one space: every resource on the tile that fits, by who has
 * it. A key part changes all its spaces at once, since they must match.
 */
export function Swap({
  state,
  hiker,
  recipe,
  slots,
  at,
  onSlots,
}: {
  state: GameState;
  hiker: Hiker;
  recipe: Recipe;
  slots: (PaidSlot | null)[];
  at: number;
  onSlots(next: (PaidSlot | null)[]): void;
}) {
  const part = recipe[spaceParts(recipe)[at] ?? 0];
  if (!part) return null;
  const key = !!part.ids && part.ids.length > 1;
  const options = swapOptions(state, hiker, recipe, slots, at);
  const choose = (from: string, resource: ResourceId) => {
    const next = swapInto(state, hiker, recipe, slots, at, from, resource);
    if (next) onSlots(next);
  };

  return (
    <div className={styles.swap}>
      <span className={styles.swapHead}>
        {key ? `ALL ${part.n} MUST MATCH · ` : ''}
        {options.length ? 'WHAT GOES IN THIS SPACE?' : 'NOTHING ON THIS TILE FITS THIS SPACE'}
      </span>
      {options.map((o) => {
        const current = slots[at];
        const on = current?.from === o.from.id && current.resource === o.resource;
        const enough = keyEnough(state, hiker, recipe, at, o.resource);
        return (
          <button
            key={`${o.from.id}:${o.resource}`}
            type="button"
            className={styles.chip}
            aria-pressed={on}
            disabled={!enough}
            title={enough ? undefined : `Not ${part.n} ${resName(o.resource)} on this tile`}
            onClick={() => choose(o.from.id, o.resource)}
          >
            <img src={ASSETS.resources[o.resource]} alt="" width={28} height={28} />
            {resName(o.resource)}
            <Face id={o.from.id} size={20} />
          </button>
        );
      })}
    </div>
  );
}

/** A blueprint, drawn on blue grid paper like the station mockup. */
function Blueprint({
  state,
  hiker,
  itemId,
  selected,
  simple,
  teach = false,
  onPick,
}: {
  state: GameState;
  hiker: Hiker;
  itemId: ItemId;
  selected: boolean;
  simple: boolean;
  /** On the Teach tab: any blueprint can be taught; it shows its Morale cost. */
  teach?: boolean;
  onPick(): void;
}) {
  const preview = usePreview({ kind: 'item', itemId, unrolled: true });
  const def = ITEMS[itemId];
  // Blueprints are for crafted items, never a Present.
  if (!def || def.type === 'present') return null;
  const locked =
    !teach && def.tier > craftTier(state, hiker, def.type) && !craftsAnyTier(state, hiker, def);
  // The recipe this crafter pays (Follows the Instructions drops its last spaces; 58, section 4).
  const recipe = teach ? def.recipe : (craftRecipe(state, hiker, def.type, itemId) ?? def.recipe);
  const missing = recipe ? autoPay(state, hiker, recipe).filter((s) => !s).length : 0;
  const payable = recipe
    ? !paymentReason(state, hiker, recipe, autoPay(state, hiker, recipe))
    : false;
  const status = teach
    ? `TIER ${NUMERAL[def.tier]} · ${teachCost(state, hiker, def.id)} MORALE`
    : locked
      ? `TIER ${NUMERAL[def.tier]} · LOCKED`
      : missing
        ? `NEEDS ${missing} MORE`
        : payable
          ? 'READY'
          : 'CAN’T PAY';
  return (
    <button
      type="button"
      className={styles.blueprint}
      aria-pressed={selected}
      disabled={locked}
      title={
        locked
          ? `${def.name}: a Tier ${NUMERAL[def.tier]} blueprint. ${hiker.name} can craft up to Tier ${NUMERAL[craftTier(state, hiker, def.type)]}.`
          : `${def.name}${recipe ? `: ${recipeWords(recipe)}` : ''}`
      }
      {...withPreview({ onClick: onPick }, preview)}
    >
      <span className={styles.bpPaper}>
        {def.art ? (
          <img src={ASSETS.itemArt(def.art)} alt="" className={styles.bpArt} />
        ) : (
          <Icon name={TYPE_ICON[def.type]} size={34} />
        )}
        <span className={styles.bpName}>{def.name.toUpperCase()}</span>
      </span>
      {!simple && !teach && recipe && (
        <span className={styles.bpRecipe}>{recipeWords(recipe)}</span>
      )}
      <span
        className={styles.bpStatus}
        data-status={teach ? 'teach' : locked ? 'locked' : missing || !payable ? 'short' : 'ready'}
      >
        {status}
      </span>
    </button>
  );
}

// ── Pick: the 3×3 deal (37-item-tiers.md, section 4; 39-phase-12c.md, section 23) ──

/** The gap between the dealt cards. */
const CARD_GAP = 16;

/** "tool", "clothing item"…: one card of a type, for the words beside the grid. */
const ONE_OF: Record<ItemTypeName, string> = {
  tool: 'tool',
  clothes: 'clothing item',
  food: 'food or drink',
  shelter: 'shelter',
  trinket: 'trinket',
};

/**
 * A general recipe's deal: 9 cards face down in a 3×3 grid. The hiker flips
 * some (3, or more with bonuses), then keeps 1 of the face-up ones. Flips not
 * used are lost; KEEP works once a card is face up (Claude's call).
 */
export function PickBody({
  state,
  hiker,
  onFlip,
  onTake,
  cardWidth = 160,
}: {
  state: GameState;
  hiker: Hiker;
  /** Simple and Informative read the same here (the words are short). */
  simple?: boolean;
  onFlip(index: number): void;
  onTake(index: number, node?: NodeType): void;
  /** The cards' width (the station's Workbench uses smaller ones). */
  cardWidth?: number;
}) {
  const open = state.crafting;
  const [chosen, setChosen] = useState<number | null>(null);
  const [node, setNode] = useState<NodeType | null>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const skipReveal = useSkipCraftReveal();
  /**
   * After KEEP (44-phase-12g.md, section 6.2): the kept card stays lit with a
   * KEPT tag, the others grey and the face-down ones turn over one by one;
   * then the kept item shows beside them with CONTINUE, and the take happens
   * on CONTINUE. Under reduced motion every card shows at once.
   */
  const [after, setAfter] = useState<{ taken: number; node?: NodeType; shown: number } | null>(
    null,
  );
  const order = open && after ? revealOrder(open) : [];
  const done = !!after && after.shown >= order.length;
  useEffect(() => {
    if (!after || after.shown >= order.length) return;
    const t = window.setTimeout(() => {
      sfx('card.flip', { volume: BALANCE.ui.craftReveal.flipVolume });
      setAfter((a) => a && { ...a, shown: a.shown + 1 });
    }, BALANCE.ui.craftReveal.gapMs);
    return () => window.clearTimeout(t);
  }, [after, order.length]);
  useEffect(() => {
    if (done) continueRef.current?.focus();
  }, [done]);
  if (!open) return null;
  // Quality Control (Custom) shows on the cards as it will be made.
  const cards = open.options.map((c) =>
    c.quality ? { ...c, quality: shownQuality(state, c.quality) } : c,
  );
  const { flipped, flips } = flipsOf(open);
  const flipsLeft = Math.max(0, flips - flipped.length);
  // The hiker's own flips: cards that started face up (Art Gallery) bring their own.
  const own = open.flips ?? flips;
  const shownAfter = after ? revealedDeal(open, after.taken, after.shown) : undefined;
  const up = (i: number) => shownAfter?.[i]?.up ?? flipped.includes(i);
  const tired = (i: number) => !!open.tired?.includes(i);
  const pick = chosen !== null && up(chosen) ? cards[chosen] : undefined;
  const pickDef = pick ? ITEMS[pick.itemId] : undefined;
  /** Opening a Present (85, section 2.2): more than one card may be kept, one at a time. */
  const present = open.present;
  const keeps = present ? present.keeps + present.taken.length : 1;
  const kept = (i: number) => !!present?.taken.includes(i);
  // A Present's item finds its own node: only a craft asks.
  const needsNode = !present && !!pickDef?.madeWithNode && !node;
  // The tier this deal is (any up to the crafter's: 44-phase-12g.md, section 7.1).
  const tier = open.tier ?? craftTier(state, hiker, open.type);
  const quality = (q?: number) => (q ? ` · Quality ${q}` : '');
  const cardHeight = Math.round((cardWidth * 7) / 5);

  return (
    <div
      className={styles.deal}
      data-after={(after && !done) || undefined}
      onClickCapture={(e) => {
        // A click during the turning finishes it at once; CONTINUE still waits.
        if (!after || done) return;
        e.stopPropagation();
        setAfter((a) => a && { ...a, shown: order.length });
      }}
    >
      <div className={styles.dealSide}>
        <span className={styles.dealTitle}>
          {present
            ? presentName(present).toUpperCase()
            : open.type === 'trinket'
              ? TYPE_LOOK[open.type].label.toUpperCase()
              : `${TYPE_LOOK[open.type].label.toUpperCase()} · TIER ${NUMERAL[tier]}`}
        </span>
        <p className={styles.words}>
          Flip {own} card{own === 1 ? '' : 's'}, then keep {keeps}.
        </p>
      </div>
      <div
        className={styles.grid}
        style={{
          gridTemplateColumns: `repeat(3, ${cardWidth}px)`,
          gridAutoRows: `${cardHeight}px`,
          gap: CARD_GAP,
        }}
      >
        {cards.map((c, i) => {
          const isUp = up(i);
          const higher = open.type !== 'trinket' && (ITEMS[c.itemId]?.tier ?? 1) > tier;
          const grey = tired(i);
          const canFlip = !isUp && flipsLeft > 0 && !grey && !after;
          const gone = !!after && after.taken !== i && !kept(i);
          const back = dealBack(c, open.type, !!present);
          // A Purple Present's next flip can be a Quality less.
          const flipsTo =
            present && c.quality ? flipQuality(present, flipped.length + 1) : c.quality;
          return (
            <button
              key={`${c.itemId}-${i}`}
              type="button"
              className={styles.card}
              data-edge-card=""
              data-sound="none"
              style={{ width: cardWidth, height: cardHeight }}
              data-up={isUp}
              data-spent={(!isUp && flipsLeft === 0) || undefined}
              data-tired={grey || undefined}
              data-gone={gone || undefined}
              title={grey && !after ? 'FATIGUED' : undefined}
              disabled={(!isUp && !canFlip) || !!after || kept(i)}
              aria-pressed={kept(i) || (after ? after.taken === i : chosen === i)}
              aria-label={
                grey && !isUp
                  ? 'Fatigued: grayed out'
                  : isUp
                    ? `${ITEMS[c.itemId]?.name ?? 'Item'}${quality(c.quality)}`
                    : canFlip
                      ? 'Face down: flip it over'
                      : 'Face down: no flips left'
              }
              onClick={() => {
                if (!isUp) {
                  if (!canFlip) return;
                  onFlip(i);
                  // A card flips; Quality 4 and 5 shimmer (Claude's idea).
                  sfx('card.flip');
                  if ((flipsTo ?? 0) >= 4) sfx('card.rare', { delay: 0.12 });
                } else {
                  setChosen(i);
                  setNode(null);
                  keepRef.current?.focus();
                }
              }}
            >
              <Previewable
                className={styles.flip}
                content={
                  isUp
                    ? {
                        kind: 'item',
                        itemId: c.itemId,
                        ...(c.quality ? { item: { quality: c.quality } } : {}),
                      }
                    : null
                }
              >
                <span className={styles.back}>
                  <ItemBack type={back.type} drink={!!back.drink} width={cardWidth} />
                  {/* A changed card shows its new type face down (47, section 15.1). */}
                  {back.ribbon && (
                    <span className={styles.chaosRibbon} style={{ background: back.ribbon.color }}>
                      {back.ribbon.text}
                    </span>
                  )}
                </span>
                <span className={styles.front}>
                  <ItemCard
                    itemId={c.itemId}
                    {...(c.quality ? { item: { quality: c.quality } } : {})}
                    width={cardWidth}
                  />
                </span>
              </Previewable>
              {isUp && higher && !gone && !after && !kept(i) && (
                <span className={styles.higher}>A TIER HIGHER!</span>
              )}
              {/* Art Gallery (77, section 2.2): it started face up, and took no flip. */}
              {c.faceUp && !gone && <span className={styles.artRibbon}>ART GALLERY</span>}
              {(after?.taken === i || kept(i)) && <span className={styles.keptTag}>KEPT</span>}
              {grey && !isUp && (
                <span className={styles.tiredMark} aria-hidden="true">
                  z
                </span>
              )}
            </button>
          );
        })}
      </div>
      {after ? (
        <div className={styles.dealSide}>
          {done ? (
            <Kept
              hiker={hiker}
              card={cards[after.taken]}
              full={hiker.inventory.bag.length >= bagSlots(state, hiker).total}
              continueRef={continueRef}
              onContinue={() => onTake(after.taken, after.node)}
            />
          ) : (
            <>
              <span className={styles.flipsWord}>The other cards</span>
              <p className={styles.words}>Turning over…</p>
            </>
          )}
        </div>
      ) : (
        <div className={styles.dealSide}>
          <span className={styles.flipsWord}>Flips left</span>
          <span className={styles.flipsLeft} aria-live="polite">
            {flipsLeft}
          </span>
          <p className={styles.words}>
            {present
              ? present.color === 'purple'
                ? 'Each card is a random item. Quality can fall with each flip.'
                : `Each card is a random Tier ${NUMERAL[tier]} item.`
              : open.type === 'trinket'
                ? 'Each card is a random trinket of any tier; the higher ones are rarer.'
                : `Each card is a random ${ONE_OF[open.type]} at Tier ${NUMERAL[tier]}.`}{' '}
            Quality shows as green lights.
          </p>
          {!present && pickDef?.madeWithNode && (
            <div className={styles.nodePick}>
              <span className={styles.label}>MADE FOR WHICH NODE?</span>
              {NODES.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={styles.chip}
                  aria-pressed={node === n}
                  onClick={() => setNode(n)}
                >
                  <img src={NODE_IMAGE[n]} alt="" width={22} height={25} />
                  {NODE_NAME[n]}
                </button>
              ))}
            </div>
          )}
          <span className={styles.dealSummary}>
            {pick
              ? `${pickDef?.name ?? 'Item'}${quality(pick.quality)}${needsNode ? ' · pick its node' : ''}`
              : present && present.taken.length > 0 && present.keeps > 0
                ? `Keep ${present.keeps} more.`
                : flipped.length
                  ? 'Pick a face-up card to keep.'
                  : 'Tap a card to flip it.'}
          </span>
          <button
            ref={keepRef}
            type="button"
            className={styles.keep}
            disabled={!pick || needsNode || !!after}
            onClick={() => {
              if (chosen === null || after) return;
              // Settings → Skip crafting's reveal: the card is taken at once. So is
              // one of a Present's while there's another to keep.
              if (skipReveal || !lastKeep(open, chosen)) {
                onTake(chosen, node ?? undefined);
                setChosen(null);
                return;
              }
              setAfter({
                taken: chosen,
                ...(node ? { node } : {}),
                shown: reduced ? revealOrder(open).length : 0,
              });
            }}
          >
            {pickDef ? `KEEP THE ${pickDef.name.toUpperCase()}` : 'KEEP'}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Beside the turned cards (44-phase-12g.md, section 6.2): what was kept, the
 * other cards to look at, and CONTINUE, which takes the card.
 */
function Kept({
  hiker,
  card,
  full,
  continueRef,
  onContinue,
}: {
  hiker: Hiker;
  card: PendingCraft['options'][number] | undefined;
  /** Their bag has no room: it waits on the tile (a Present's second item). */
  full: boolean;
  continueRef: RefObject<HTMLButtonElement>;
  onContinue(): void;
}) {
  const def = card ? ITEMS[card.itemId] : undefined;
  return (
    <div className={styles.kept}>
      <div className={styles.keptItem}>
        {def && <img src={ASSETS.itemArt(def.art ?? def.id)} alt="" />}
        <span>
          <b>{def?.name.toUpperCase() ?? 'ITEM'}</b>
          <small>
            {card?.quality ? `Quality ${card.quality} · ` : ''}
            {full ? 'waits on the tile' : `into ${hiker.name}’s bag`}
          </small>
        </span>
      </div>
      <p className={styles.words}>Here’s what the other cards were. Take your time.</p>
      <button ref={continueRef} type="button" className={styles.keep} onClick={onContinue}>
        CONTINUE ▸
      </button>
      <p className={styles.keptHint}>
        Don’t want to see the others? Settings → <b>Skip crafting’s reveal</b>.
      </p>
    </div>
  );
}

/** Just after crafting: the item, and whether a blueprint was learned. */
export function Made({
  itemId,
  quality,
  learned,
  tierLearned,
  hiker,
  onDone,
  cardWidth = 240,
  fresh = false,
}: {
  itemId: ItemId;
  quality?: number;
  learned: boolean;
  /** The banner when this craft taught the next tier. */
  tierLearned?: string;
  hiker: Hiker;
  onDone(): void;
  cardWidth?: number;
  /** Just made from a blueprint on the bench: it flips in with a NEW stamp. */
  fresh?: boolean;
}) {
  const def = ITEMS[itemId];
  const done = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    done.current?.focus();
  }, []);
  return (
    <>
      <div className={styles.made} data-fresh={fresh || undefined}>
        <div>
          <ItemCard
            itemId={itemId}
            {...(quality ? { item: { quality: quality as 1 | 2 | 3 | 4 | 5 } } : {})}
            width={cardWidth}
          />
          {fresh && <span className={styles.newStamp}>NEW</span>}
        </div>
        <p className={styles.madeWords}>
          {hiker.name} crafted a {def?.name ?? 'thing'}
          {quality ? ` (Quality ${quality})` : ''}. It’s in their bag.
        </p>
        {learned && (
          <p className={styles.learned}>
            <Icon name="book" size={16} /> {hiker.name} learned the {def?.name} blueprint.
          </p>
        )}
        {tierLearned && (
          <p className={styles.tierBanner} role="status">
            {tierLearned}
          </p>
        )}
      </div>
      <footer className={styles.foot}>
        <span className={styles.summary} />
        <button ref={done} type="button" className={styles.go} onClick={onDone}>
          DONE
        </button>
      </footer>
    </>
  );
}

// ── Teach ───────────────────────────────────────────────────────────────────

function TeachBody({
  state,
  hiker,
  simple,
  onTeach,
}: {
  state: GameState;
  hiker: Hiker;
  simple: boolean;
  onTeach(action: Action): boolean;
}) {
  const known = hiker.blueprints ?? [];
  const [bp, setBp] = useState<ItemId | null>(known[0] ?? null);
  const [to, setTo] = useState<string | null>(null);
  const def = bp ? ITEMS[bp] : undefined;
  const cost = bp ? teachCost(state, hiker, bp) : 0;
  const students = craftPool(state, hiker).filter((h) => h.id !== hiker.id);
  const action: Action | null =
    bp && to ? { type: 'teach', hikerId: hiker.id, toId: to, itemId: bp } : null;
  const reason = action ? validateAction(state, action) : null;
  const student = state.hikers.find((h) => h.id === to);

  return (
    <>
      <div className={styles.teachBody}>
        <div className={styles.teachFrom}>
          <span className={styles.label}>{hiker.name.toUpperCase()} KNOWS</span>
          <div className={styles.blueprints}>
            {known.length === 0 && (
              <p className={styles.none}>
                {simple
                  ? 'No blueprints yet.'
                  : 'No blueprints yet. Crafting an item teaches its blueprint.'}
              </p>
            )}
            {known.map((id) => (
              <Blueprint
                key={id}
                state={state}
                hiker={hiker}
                itemId={id}
                selected={id === bp}
                simple
                teach
                onPick={() => {
                  setBp(id);
                  setTo(null);
                }}
              />
            ))}
          </div>
        </div>
        <div className={styles.teachTo}>
          <span className={styles.label}>
            {def ? `TEACH THE ${def.name.toUpperCase()} TO` : 'TEACH'}
          </span>
          {!simple && (
            <p className={styles.words}>
              A hiker on this tile. Teaching costs the teacher Morale: 4 for Tier I, 6 for Tier II,
              8 for Tier III.
            </p>
          )}
          {students.length === 0 && <p className={styles.none}>Nobody else is on this tile.</p>}
          {def &&
            students.map((h) => {
              const knows = (h.blueprints ?? []).includes(def.id);
              const n = h.blueprints?.length ?? 0;
              return (
                <button
                  key={h.id}
                  type="button"
                  className={styles.student}
                  aria-pressed={to === h.id}
                  disabled={knows}
                  onClick={() => setTo(h.id)}
                >
                  <Face id={h.id} size={40} />
                  <span className={styles.studentName}>{h.name.toUpperCase()}</span>
                  <span className={styles.studentNote}>
                    {knows ? 'Already knows it' : `Knows ${n} blueprint${n === 1 ? '' : 's'}`}
                  </span>
                </button>
              );
            })}
          {def && (
            <div className={styles.cost}>
              <Icon name="heart" size={18} />
              <span>
                {hiker.name}’s Morale {hiker.stats.morale} →{' '}
                <b>{Math.max(0, hiker.stats.morale - cost)}</b>
              </span>
            </div>
          )}
          {def && (
            <div className={styles.teachCard}>
              <Previewable content={{ kind: 'item', itemId: def.id, unrolled: true }}>
                <ItemCard itemId={def.id} width={150} unrolled />
              </Previewable>
            </div>
          )}
        </div>
      </div>
      <footer className={styles.foot}>
        <span className={`${styles.summary} ${reason ? styles.reason : ''}`}>
          {reason ??
            (student && def
              ? `${student.name} learns the ${def.name} blueprint · ${hiker.name} −${cost} Morale`
              : 'Pick a blueprint and who to teach.')}
        </span>
        <button
          type="button"
          className={styles.go}
          disabled={!action || !!reason}
          onClick={() => {
            if (action && onTeach(action)) setTo(null);
          }}
        >
          TEACH · −{cost} MORALE
        </button>
      </footer>
    </>
  );
}
