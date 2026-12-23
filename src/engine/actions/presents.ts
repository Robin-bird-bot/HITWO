/**
 * Presents (85-holiday-hikers-skill-trails.md, section 2; the rules are in
 * src/engine/items/presents.ts):
 *
 * - **Make** one (a craft: the action, its Energy after it, and free of the
 *   action at a station's Workbench): pay a recipe the hiker's steps teach,
 *   and the Present goes in their bag. It earns crafting XP for its tier, and
 *   counts for the stamps and for `hiker.crafted`, under `present`.
 * - **Open** one (the opener's action and its Energy): it leaves the bag. A
 *   Yellow or Black one gives its item at once. The rest deal cards into
 *   `state.crafting`, so `craftFlip` and `craftTake` work on them too
 *   (`takePresentCard` below): the items aren't crafted, and nothing that
 *   changes crafting touches them.
 */
import { BALANCE } from '../../config/balance';
import { insideOf, presentName, PRESENT_ID } from '../../content/items/presents';
import { addRandomConditions, payEnergy, spendableEnergy } from '../conditions';
import { countCrafted } from '../counters';
import {
  fireAction,
  fireCraft,
  firePresentOpened,
  presentOpening,
  type PresentRecipe,
} from '../effects';
import { bagSlots } from '../inventory';
import { atWorkbench, paymentReason, spend } from '../items/craft';
import { earnFreeMove } from '../items/freeMoves';
import { countCraftedPresent } from '../items/learnTier';
import { makeItem } from '../items/make';
import {
  dealPresent,
  extraItems,
  flipQuality,
  greenSources,
  isPresent,
  makePresent,
  noPicksReason,
  opensAsDeal,
  presentParts,
  presentRecipe,
  presentSlots,
  rollGifts,
  rollPresent,
  type PresentPicks,
} from '../items/presents';
import { hasQuality } from '../items/quality';
import { giveOrLeave } from '../items/waiting';
import { pushEvent } from '../log';
import { countStampCraft } from '../stampCounts';
import {
  PRESENT_TYPES,
  type Action,
  type GameState,
  type Hiker,
  type PaidSlot,
  type PresentInside,
} from '../types';
import { ITEMS } from '../../content/items';
import { gainXp } from '../xp';
import { craftCost, flipsOf } from './craft';
import { findHiker, mustFindHiker, payCost, phaseActionReason, spendAction } from './common';

type WrapAction = Extract<Action, { type: 'wrapPresent' }>;
type OpenAction = Extract<Action, { type: 'openPresent' }>;

const P = BALANCE.presents;
const D = BALANCE.items.craft.deal;

// ── Making ─────────────────────────────────────────────────────────────────

const picksOf = (action: WrapAction): PresentPicks => ({
  ...(action.node ? { node: action.node } : {}),
  ...(action.resources ? { resources: action.resources } : {}),
  ...(action.itemType ? { itemType: action.itemType } : {}),
  ...(action.presentUid ? { presentUid: action.presentUid } : {}),
});

export function validateWrap(state: GameState, action: WrapAction): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  // At a station's Workbench crafting is free, and so is this.
  const reason =
    hiker && atWorkbench(state, hiker) ? undefined : phaseActionReason(state, hiker, action);
  if (reason || !hiker) return reason;
  const recipe = presentRecipe(state, hiker, action.color, action.tier);
  if (!recipe) return `${hiker.name} doesn’t know how to make that Present.`;
  const green = recipe.cost.kind === 'green';
  // A Green one takes the place of the Present it's made from.
  if (!green && hiker.inventory.bag.length >= bagSlots(state, hiker).total) {
    return `${hiker.name}’s bag is full. Make room for the Present first.`;
  }
  if (action.itemType && !PRESENT_TYPES.includes(action.itemType)) {
    return 'A Present can’t be full of that.';
  }
  if (action.presentUid && !greenSources(hiker).some((i) => i.uid === action.presentUid)) {
    return `${hiker.name} can’t turn that into a Green Present.`;
  }
  const made = presentParts(state, hiker, recipe, picksOf(action));
  if (!made) return noPicksReason(hiker, recipe);
  return paymentReason(
    state,
    hiker,
    made.parts,
    presentSlots(state, hiker, made.parts, action.slots),
  );
}

export function applyWrap(state: GameState, action: WrapAction): void {
  const hiker = mustFindHiker(state, action.hikerId);
  const recipe = presentRecipe(state, hiker, action.color, action.tier);
  const made = recipe && presentParts(state, hiker, recipe, picksOf(action));
  if (!recipe || !made) throw new Error('applyWrap: no recipe');
  const slots = presentSlots(state, hiker, made.parts, action.slots).filter(
    (s): s is PaidSlot => !!s,
  );
  if (!atWorkbench(state, hiker)) spendAction(state, hiker);
  spend(state, slots);
  const energy = craftCost(state, hiker);

  const inside = rollPresent(state, hiker, recipe, action.tier, greenOf(hiker, recipe, made.picks));
  const present = makePresent(state, inside);
  hiker.inventory.bag.push(present);
  pushEvent(state, {
    kind: 'wrapped',
    hikerId: hiker.id,
    color: inside.color,
    tier: inside.tier,
    quality: inside.quality,
    ...(inside.type ? { itemType: inside.type } : {}),
    paid: slots,
  });
  countCrafted(state, hiker.id, 'present');
  countStampCraft(state, hiker.id, { type: 'present', tier: inside.tier });
  countCraftedPresent(hiker, inside.tier);
  gainXp(
    state,
    hiker,
    BALANCE.xp.craft[inside.tier - 1] ?? 0,
    'craft',
    `Made a ${presentName(inside)}`,
  );
  fireCraft(state, hiker, PRESENT_ID, 'present', {
    item: present,
    paid: slots.map((s) => s.resource),
  });
  fireAction(state, hiker, {
    kind: 'craft',
    role: 'actor',
    tileId: hiker.tileId,
    itemType: 'present',
  });
  // Work Boots: a free move after crafting.
  earnFreeMove(state, hiker, 'afterCraft');
  // The Energy last, as a craft's (44-phase-12g.md, section 7.2).
  payCost(state, hiker, { appetite: 0, energy, morale: 0 }, 'Craft');
}

/** The Present a Green one is made from leaves the bag; what was in it is remembered. */
function greenOf(hiker: Hiker, recipe: PresentRecipe, picks: PresentPicks) {
  if (recipe.cost.kind !== 'green' || !picks.itemType) return undefined;
  const { bag } = hiker.inventory;
  const at = bag.findIndex((i) => i.uid === picks.presentUid);
  const [source] = at >= 0 ? bag.splice(at, 1) : [];
  return source ? { source: insideOf(source), type: picks.itemType } : undefined;
}

// ── Opening ────────────────────────────────────────────────────────────────

/** What opening this Present costs this hiker in Energy (Present Peeker makes it less). */
export function openCost(state: GameState, hiker: Hiker, inside: PresentInside): number {
  const own = presentOpening(state, hiker, inside).energy;
  const base = inside.color === 'black' ? P.blackOpenEnergy : P.openEnergy;
  return own === undefined ? base : Math.min(base, own);
}

export function validateOpen(state: GameState, action: OpenAction): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  const reason = phaseActionReason(state, hiker, action);
  if (reason || !hiker) return reason;
  const item = hiker.inventory.bag.find((i) => i.uid === action.itemUid);
  if (!item) return `${hiker.name} doesn’t have that.`;
  if (!isPresent(item)) return 'That isn’t a Present.';
  const inside = insideOf(item);
  const blocked = presentOpening(state, hiker, inside).blocked;
  if (blocked) return blocked;
  const energy = openCost(state, hiker, inside);
  if (spendableEnergy(hiker) < energy) return `${hiker.name} needs ${energy} Energy to open it.`;
  return undefined;
}

export function applyOpen(state: GameState, action: OpenAction): void {
  const hiker = mustFindHiker(state, action.hikerId);
  const i = hiker.inventory.bag.findIndex((it) => it.uid === action.itemUid);
  const present = hiker.inventory.bag[i];
  if (!present) return;
  const made = insideOf(present);
  const energy = openCost(state, hiker, made);
  const how = presentOpening(state, hiker, made);
  hiker.inventory.bag.splice(i, 1);
  spendAction(state, hiker);
  payEnergy(state, hiker, energy, 'Opened a Present');

  // Slop Lover opens a Quality 1 one as if it were better.
  const inside = how.quality ? { ...made, quality: how.quality } : made;
  const opened = {
    kind: 'presentOpened' as const,
    hikerId: hiker.id,
    color: made.color,
    tier: made.tier,
    quality: made.quality,
  };
  if (opensAsDeal(inside)) {
    const options = dealPresent(state, hiker, inside);
    if (options.length) {
      const flips = Math.min(D.maxFlips, options.length, P.flips + how.flips);
      const extra = inside.color === 'yellow' ? extraItems(hiker, inside) : 0;
      state.crafting = {
        hikerId: hiker.id,
        // Only what a deal's window falls back on: the cards say their own types.
        type: inside.type ?? mainType(options),
        options,
        flips,
        flipped: [],
        paid: [],
        tier: inside.tier,
        present: {
          color: inside.color,
          tier: inside.tier,
          quality: inside.quality,
          keeps: Math.min(flips, P.keeps + how.keeps + extra),
          taken: [],
          ...(inside.kept?.steady ? { steady: [...inside.kept.steady] } : {}),
        },
      };
    }
    pushEvent(state, opened);
  } else {
    const items = rollGifts(state, hiker, inside);
    pushEvent(state, { ...opened, items });
    for (const { itemId, quality } of items) {
      giveOrLeave(
        state,
        hiker,
        makeItem(state, itemId, { prefix: 'present', ...(quality ? { quality } : {}) }),
        presentName(made),
      );
    }
  }
  // Purple Present IV: a random good condition for whoever opens it.
  const good = made.kept?.good;
  if (good) {
    addRandomConditions(state, hiker, 'positive', 1, good.n, good.unit, presentName(made));
  }
  firePresentOpened(state, hiker, made);
}

/** The deal's most common type: its own when it has one. */
function mainType(options: readonly { itemId: string }[]) {
  const type = ITEMS[options[4]?.itemId ?? options[0]?.itemId ?? '']?.type;
  return !type || type === 'present' ? 'food' : type;
}

type Open = NonNullable<GameState['crafting']>;

/** A Present's card turned over: its Quality by which flip it is (a Purple one's falls). */
export function flipPresentCard(open: Open, index: number): void {
  const card = open.options[index];
  if (!card || !open.present) return;
  const def = ITEMS[card.itemId];
  if (!def || !hasQuality(def) || def.fixedQuality) return;
  // `flipped` has this card already.
  card.quality = flipQuality(open.present, (open.flipped ?? []).length);
}

/** Why this card can't be kept from a Present, if it can't. */
export function presentCardReason(open: Open, index: number): string | undefined {
  return open.present?.taken.includes(index) ? 'That one is already kept.' : undefined;
}

/**
 * Keeps a card from a Present: it goes in the opener's bag (or waits on the
 * tile with a full one). The deal stays open while there's another to keep.
 */
export function takePresentCard(state: GameState, open: Open, index: number): void {
  const hiker = mustFindHiker(state, open.hikerId);
  const card = open.options[index];
  const present = open.present;
  if (!card || !present) return;
  present.taken = [...present.taken, index];
  present.keeps -= 1;
  const cause = presentName(present);
  const item = makeItem(state, card.itemId, {
    prefix: 'present',
    ...(card.quality ? { quality: card.quality } : {}),
  });
  if (giveOrLeave(state, hiker, item, cause)) {
    pushEvent(state, {
      kind: 'gained',
      hikerId: hiker.id,
      resources: [],
      items: [card.itemId],
      cause,
    });
  }
  const { flipped, flips } = flipsOf(open);
  const more = flipped.some((i) => !present.taken.includes(i)) || flipped.length < flips;
  if (present.keeps <= 0 || !more) delete state.crafting;
}
