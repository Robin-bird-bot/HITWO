/**
 * Crafting and teaching (docs/design/03-items.md, "Crafting"; Phase 8 step 7).
 *
 * - Craft (uses the action): pay a recipe from the hikers on the tile.
 *   A basic recipe deals cards to pick 1 from (craftTake); a known blueprint
 *   makes exactly that item. The item goes in the crafter's bag, so it needs
 *   room. Crafting an item with its own recipe teaches its blueprint.
 * - Teach (a free action): a hiker passes a blueprint to another on the same
 *   tile, for 4, 6 or 8 of the teacher's Morale by its tier (Wyatt, Nov 13).
 * - Phase 12g (44-phase-12g.md, section 7): a general recipe can be any tier
 *   from I up to the crafter's; the Energy is paid after the craft (after the
 *   take, for a deal), so Fatigued greys the deal from the Energy before it;
 *   and a trinket deal rolls each card's tier.
 */
import { dailyRule, NO_SHELTERS } from '../daily';
import { gainXp } from '../xp';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content/items';
import { countCrafted, countFoodCrafted } from '../counters';
import { countStampCraft } from '../stampCounts';
import { countCraftedTier } from '../items/learnTier';
import { foodAppetiteEstimate } from '../items/foodValue';
import { changeFoodAppetite } from '../items/foodChange';
import {
  computeCost,
  craftsAnyTier,
  fireCraft,
  fireAction,
  offTraitHas,
  queryContext,
  recipeSubs,
  stepRecipesFor,
  tiredCards,
} from '../effects';
import { shuffle } from '../rng';
import { bagSlots } from '../inventory';
import {
  autoPay,
  craftQuality,
  craftRecipe,
  craftSetup,
  atWorkbench,
  canUseBlueprint,
  craftTier,
  dealCraft,
  knowsBlueprint,
  paymentReason,
  rollSwapUp,
  rollTrinketRecipe,
  spend,
  swapsIn,
  CRAFT_TYPES,
} from '../items/craft';
import { earnFreeMove } from '../items/freeMoves';
import { noteCrafted } from '../challenges/trials';
import { makeItem, qualityOf } from '../items/make';
import type { Quality } from '../items/quality';
import { pushEvent } from '../log';
import { changeStat } from '../stats';
import { traitsOff, traitsOffReason } from '../thresholds';
import type { Action, GameState, Hiker, ItemId, NodeType, PaidSlot } from '../types';
import {
  findHiker,
  mustFindHiker,
  notActiveReason,
  payCost,
  phaseActionReason,
  spendAction,
} from './common';
import { customHelper } from '../custom';
import { flipPresentCard, presentCardReason, takePresentCard } from './presents';

type CraftAction = Extract<Action, { type: 'craft' }>;
type TakeAction = Extract<Action, { type: 'craftTake' }>;
type FlipAction = Extract<Action, { type: 'craftFlip' }>;
type TeachAction = Extract<Action, { type: 'teach' }>;

const NUMERAL = ['', 'I', 'II', 'III', 'IV', 'V'];
const TYPE_WORD = {
  tool: 'tools',
  clothes: 'clothes',
  food: 'food',
  shelter: 'shelters',
  trinket: 'trinkets',
};

/** The spaces this craft pays with: as given, or filled by the game. */
function slotsFor(state: GameState, hiker: Hiker, action: CraftAction): (PaidSlot | null)[] {
  if (action.slots) return action.slots;
  const recipe = craftRecipe(
    state,
    hiker,
    action.itemType,
    action.blueprint,
    action.tier,
    action.stepRecipe,
  );
  return recipe ? autoPay(state, hiker, recipe) : [];
}

/**
 * Why this hiker can't craft at all right now (before any recipe): acted,
 * Inept, Exhausted… At a station's Workbench crafting is free.
 */
export function craftOpenReason(state: GameState, hiker: Hiker): string | undefined {
  return craftGate(state, hiker, { type: 'craft', hikerId: hiker.id, itemType: 'tool' });
}

function craftGate(state: GameState, hiker: Hiker | undefined, action: Action) {
  if (hiker && atWorkbench(state, hiker)) return undefined;
  return phaseActionReason(state, hiker, action);
}

export function validateCraft(state: GameState, action: CraftAction): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  const reason = craftGate(state, hiker, action);
  if (reason || !hiker) return reason;
  if (!CRAFT_TYPES.includes(action.itemType)) return 'That isn’t something to craft.';
  // A daily's No Shelters (74, section 4.5).
  if (action.itemType === 'shelter' && dailyRule(state, 'noShelters')) return NO_SHELTERS;
  if (action.blueprint) {
    const def = ITEMS[action.blueprint];
    if (!def || def.type !== action.itemType) return 'That blueprint isn’t that type.';
    if (!canUseBlueprint(state, hiker, def.id)) {
      return `${hiker.name} doesn’t know that blueprint.`;
    }
    if (!def.recipe) return `The ${def.name} has no recipe of its own.`;
    const tier = craftTier(state, hiker, def.type);
    // The Weather App, or Mitchell's Wine: whatever the crafter's tier (37, section 3; 58, section 2).
    if (def.tier > tier && !craftsAnyTier(state, hiker, def)) {
      // Only their traits let them (Golden Crafter), and they're off (56, section 24).
      if (traitsOff(hiker) && def.tier <= craftTier(state, hiker, def.type, true)) {
        return traitsOffReason(hiker);
      }
      return `${hiker.name} crafts ${TYPE_WORD[def.type]} at Tier ${NUMERAL[tier]}: the ${def.name} needs Tier ${NUMERAL[def.tier]}. A ranger station’s workbench raises it.`;
    }
    if (def.madeWithNode && !action.node) return `Pick a node for the ${def.name}.`;
  }
  // A recipe a step teaches (Dec 5, Truffle Food): at its own tier, whatever the crafter's.
  if (action.stepRecipe) {
    const own = stepRecipesFor(state, hiker).find((r) => r.id === action.stepRecipe);
    // A step's recipe while the plush's traits are off (56, section 24).
    if (
      !own &&
      offTraitHas(state, hiker, (s) =>
        (s.hooks.stepRecipes?.(queryContext(state, hiker)) ?? []).some(
          (r) => r.id === action.stepRecipe,
        ),
      )
    ) {
      return traitsOffReason(hiker);
    }
    if (!own || own.type !== action.itemType || action.blueprint) {
      return `${hiker.name} doesn’t know that recipe.`;
    }
  }
  // Any tier from I up to the crafter's (44-phase-12g.md, section 7.1).
  if (
    action.tier !== undefined &&
    !action.blueprint &&
    !action.stepRecipe &&
    action.itemType !== 'trinket'
  ) {
    const top = craftTier(state, hiker, action.itemType);
    if (
      Number.isInteger(action.tier) &&
      action.tier > top &&
      traitsOff(hiker) &&
      action.tier <= craftTier(state, hiker, action.itemType, true)
    ) {
      return traitsOffReason(hiker);
    }
    if (!Number.isInteger(action.tier) || action.tier < 1 || action.tier > top) {
      return `${hiker.name} crafts ${TYPE_WORD[action.itemType]} at Tier ${NUMERAL[top]} at most.`;
    }
  }
  if (hiker.inventory.bag.length >= bagSlots(state, hiker).total) {
    return `${hiker.name}’s bag is full. Make room for what they craft first.`;
  }
  const recipe = craftRecipe(
    state,
    hiker,
    action.itemType,
    action.blueprint,
    action.tier,
    action.stepRecipe,
  );
  if (!recipe) return 'There’s no recipe for that.';
  return paymentReason(state, hiker, recipe, slotsFor(state, hiker, action));
}

export function applyCraft(state: GameState, action: CraftAction): void {
  const hiker = mustFindHiker(state, action.hikerId);
  const slots = slotsFor(state, hiker, action).filter((s): s is PaidSlot => !!s);
  const setup = craftSetup(state, hiker, action.itemType, action.blueprint);
  // Ellie's Garbage recipe (38-hiker-trees.md): food made with a stand-in shifts Quality.
  const recipe = craftRecipe(
    state,
    hiker,
    action.itemType,
    action.blueprint,
    action.tier,
    action.stepRecipe,
  );
  // A recipe a step teaches (Dec 5, Truffle Food): its tier, and its Quality on top.
  const taught = action.stepRecipe
    ? stepRecipesFor(state, hiker).find((r) => r.id === action.stepRecipe)
    : undefined;
  if (taught) setup.quality += taught.quality;
  const subs = recipeSubs(state, hiker, action.itemType);
  if (subs && recipe && swapsIn(recipe, slots) > 0) setup.quality += subs.quality;
  const biteMod = 0;
  if (!atWorkbench(state, hiker)) spendAction(state, hiker);
  spend(state, slots);
  // Work costs Energy, a workbench visit too (29-core-loop.md, section 1). It's
  // worked out now and paid after the craft (44-phase-12g.md, section 7.2).
  const energy = craftCost(state, hiker);

  // A step's recipe for one item (Mindy's First Aid; 55, section 28): that
  // item at its own tier, no deal. It's hers: its blueprint isn't learned.
  if (taught?.itemId) {
    const quality = craftQuality(state.rng, taught.itemId, setup);
    finishCraft(state, hiker, taught.itemId, quality, {
      blueprint: false,
      learns: false,
      durability: setup.durability,
      paid: slots,
      energy,
    });
    return;
  }
  if (action.blueprint) {
    const quality = craftQuality(state.rng, action.blueprint, setup);
    finishCraft(state, hiker, action.blueprint, quality, {
      blueprint: true,
      durability: setup.durability,
      paid: slots,
      energy,
      ...(action.node ? { node: action.node } : {}),
      ...(biteMod ? { biteMod } : {}),
    });
    return;
  }
  const tier = taught?.tier ?? action.tier ?? craftTier(state, hiker, action.itemType);
  const options = dealCraft(state, action.itemType, tier, setup);
  // Software Engineer II (58, section 1): one card turned over may be a tier higher.
  const swapUp = options.length
    ? rollSwapUp(state, action.itemType, tier, setup, Math.min(setup.flips, options.length))
    : undefined;
  state.crafting = {
    hikerId: hiker.id,
    type: action.itemType,
    options,
    flips: setup.flips,
    flipped: [],
    ...(setup.durability ? { durability: setup.durability } : {}),
    ...(biteMod ? { biteMod } : {}),
    paid: slots,
    ...(action.itemType === 'trinket' ? {} : { tier }),
    energyCost: energy,
    ...(swapUp ? { swapUp } : {}),
  };
  // Custom's All Crafting Revealed (56, section 9.7): every card face up from the start
  // (Software Engineer II's card among them, in its flip's place).
  if (customHelper(state, 'allCraftingRevealed')) {
    if (swapUp) {
      state.crafting.options[swapUp.flip] = swapUp.card;
      delete state.crafting.swapUp;
    }
    state.crafting.flipped = state.crafting.options.map((_, i) => i);
  }
  // Nothing at all could be dealt (no items of the type): the craft ends with nothing.
  if (!state.crafting.options.length) {
    delete state.crafting;
    payCraftEnergy(state, hiker, energy);
    return;
  }
  // Fatigued greys some of the cards, always leaving one (42-phase-12e.md, section 13).
  const n = Math.min(tiredCards(state, hiker, 'craft'), state.crafting.options.length - 1);
  if (n > 0) {
    const all = state.crafting.options.map((_, i) => i);
    state.crafting.tired = shuffle(state.rng, all)
      .slice(0, n)
      .sort((a, b) => a - b);
  }
}

/**
 * Cards face up so far, and the flips there are (an older save's deal: every
 * card). A card that started face up (Art Gallery; 77, section 2.2) counts as
 * up and brings its own flip, so it never uses one of the hiker's.
 * TODO(wyatt): 77 §13, face-up cards are kept without a flip.
 */
export function flipsOf(open: NonNullable<GameState['crafting']>): {
  flipped: number[];
  flips: number;
} {
  if (open.flips === undefined) return { flipped: open.options.map((_, i) => i), flips: 0 };
  const flipped = open.flipped ?? [];
  const started = open.options.flatMap((c, i) => (c.faceUp && !flipped.includes(i) ? [i] : []));
  if (!started.length) return { flipped, flips: open.flips };
  return { flipped: [...flipped, ...started], flips: open.flips + started.length };
}

export function validateCraftFlip(state: GameState, action: FlipAction): string | undefined {
  const open = state.crafting;
  if (!open) return 'Nobody is crafting right now.';
  if (!open.options[action.index]) return 'That card isn’t on the table.';
  // Once a card is kept from a Present, the rest is for picking the next one.
  const { flipped, flips } = flipsOf(open);
  if (flipped.includes(action.index)) return 'That card is already face up.';
  if (open.tired?.includes(action.index)) return 'Fatigued: that card is grayed out.';
  if (flipped.length >= flips) return 'No flips left. Keep one of the cards face up.';
  return undefined;
}

/** Turns one of the deal's cards face up (37-item-tiers.md, section 4). */
export function applyCraftFlip(state: GameState, action: FlipAction): void {
  const open = state.crafting;
  if (!open) return;
  // Software Engineer II: this flip turns over the card a tier higher.
  if (open.swapUp && (open.flipped ?? []).length === open.swapUp.flip) {
    open.options[action.index] = open.swapUp.card;
    delete open.swapUp;
  }
  open.flipped = [...(open.flipped ?? []), action.index];
  // A Purple Present's cards lose Quality as they're flipped (85, section 2.2).
  if (open.present) flipPresentCard(open, action.index);
  pushEvent(state, {
    kind: 'craftFlipped',
    hikerId: open.hikerId,
    itemId: open.options[action.index]?.itemId ?? '',
  });
}

export function validateCraftTake(state: GameState, action: TakeAction): string | undefined {
  const open = state.crafting;
  if (!open) return 'Nobody is crafting right now.';
  const option = open.options[action.index];
  if (!option) return 'That card isn’t on the table.';
  if (open.tired?.includes(action.index)) return 'Fatigued: that card is grayed out.';
  // KEEP works once a card is face up (37-item-tiers.md, section 4).
  if (!flipsOf(open).flipped.includes(action.index)) return 'Flip that card over first.';
  // A Present's items aren't made here: a node-made one comes with a random node.
  if (open.present) return presentCardReason(open, action.index);
  const def = ITEMS[option.itemId];
  if (def?.madeWithNode && !action.node) return `Pick a node for the ${def.name}.`;
  return undefined;
}

export function applyCraftTake(state: GameState, action: TakeAction): void {
  const open = state.crafting;
  const option = open?.options[action.index];
  if (!open || !option) throw new Error('applyCraftTake: no card');
  if (open.present) {
    takePresentCard(state, open, action.index);
    return;
  }
  const hiker = mustFindHiker(state, open.hikerId);
  delete state.crafting;
  finishCraft(state, hiker, option.itemId, option.quality, {
    blueprint: false,
    durability: open.durability ?? 0,
    paid: open.paid,
    // An older save's deal has none: it was paid already.
    ...(open.energyCost !== undefined ? { energy: open.energyCost } : {}),
    ...(action.node ? { node: action.node } : {}),
    ...(open.biteMod ? { biteMod: open.biteMod } : {}),
    ...(option.raised ? { raised: true as const } : {}),
  });
}

/** Crafting's Energy, paid once the craft is done (44-phase-12g.md, section 7.2). */
function payCraftEnergy(state: GameState, hiker: Hiker, energy: number): void {
  payCost(state, hiker, { appetite: 0, energy, morale: 0 }, 'Craft');
}

/** The item goes in the bag, its blueprint is learned, and everything that listens hears of it. */
function finishCraft(
  state: GameState,
  hiker: Hiker,
  itemId: ItemId,
  quality: Quality | undefined,
  how: {
    blueprint: boolean;
    /** False: its blueprint isn't learned (a step's own recipe). */
    learns?: false;
    durability: number;
    paid: PaidSlot[];
    /** The craft's Energy, paid at the very end (none: an older save's deal, paid already). */
    energy?: number;
    node?: NodeType;
    /** Food: Appetite added to every bite (Garbage Connoisseur's swaps). */
    biteMod?: number;
    /** A card a Magic Hammer made a tier higher. */
    raised?: true;
  },
): void {
  const def = ITEMS[itemId];
  if (!def) return;
  const item = makeItem(state, itemId, {
    prefix: 'crafted',
    ...(quality ? { quality } : {}),
    ...(how.node ? { node: how.node } : {}),
  });
  // Every crafted item remembers its maker (58, section 2: Mitchell's Wine).
  item.madeBy = hiker.id;
  // Engineering Vest: crafted clothes last longer.
  if (def.type === 'clothes' && how.durability > 0 && item.durability !== undefined) {
    item.durability += how.durability;
    item.maxDurability = item.durability;
  }
  if (def.type === 'food' && how.biteMod)
    changeFoodAppetite(item, how.biteMod, 'Garbage Connoisseur');
  hiker.inventory.bag.push(item);
  // Only items with their own recipe have a blueprint to learn (not trinkets).
  const learned = how.learns !== false && !!def.recipe && !knowsBlueprint(hiker, itemId);
  if (learned) hiker.blueprints = [...(hiker.blueprints ?? []), itemId];
  pushEvent(state, {
    kind: 'crafted',
    hikerId: hiker.id,
    itemId,
    ...(item.quality ? { quality: item.quality } : {}),
    blueprint: how.blueprint,
    ...(learned ? { learned: true as const } : {}),
    paid: how.paid,
  });
  countCrafted(state, hiker.id, def.type);
  // The stamps (74, section 3.4): its type, tier and id.
  countStampCraft(state, hiker.id, {
    type: def.type,
    ...(def.type !== 'present' ? { tier: def.tier, itemId } : {}),
  });
  // Enough of a tier teach the next (58, section 12.2): blueprints and trinkets count too.
  if (def.type !== 'present') countCraftedTier(state, hiker, def.type, def.tier);
  if (def.type === 'food') countFoodCrafted(state, foodAppetiteEstimate(def, qualityOf(item) ?? 3));
  // Crafting XP by the item's tier (action XP, under the row rule).
  const xp = BALANCE.xp.craft[Math.min(def.tier, BALANCE.xp.craft.length) - 1] ?? 0;
  gainXp(state, hiker, xp, 'craft', `Crafted ${def.name}`);
  // Rocco's Rebuilding Trial.
  noteCrafted(state, hiker, def.type);
  // A new set of trinket resources after every trinket.
  if (def.type === 'trinket') state.trinketRecipe = rollTrinketRecipe(state.rng);
  fireCraft(state, hiker, itemId, def.type, {
    item,
    paid: how.paid.map((p) => p.resource),
    ...(how.raised ? { raised: true as const } : {}),
  });
  fireAction(state, hiker, {
    kind: 'craft',
    role: 'actor',
    tileId: hiker.tileId,
    itemType: def.type,
  });
  // Work Boots: a free move after crafting.
  earnFreeMove(state, hiker, 'afterCraft');
  // The Energy last, once the item is in the bag (44-phase-12g.md, section 7.2).
  if (how.energy !== undefined) payCraftEnergy(state, hiker, how.energy);
}

/**
 * Crafting's Energy cost, paid when the craft happens (29-core-loop.md,
 * section 1; Wyatt: "let's make crafting also cost 1 energy for now").
 */
export function craftCost(state: GameState, hiker: Hiker): number {
  return computeCost(
    state,
    [hiker],
    {
      key: 'craft.energy',
      actorId: hiker.id,
      subjectId: hiker.id,
      role: 'actor',
      phase: state.phase,
    },
    BALANCE.items.craft.energy,
  );
}

/** What teaching this blueprint costs the teacher: by its tier, and half for a Teacher. */
export function teachCost(state: GameState, teacher: Hiker, itemId: ItemId): number {
  return computeCost(
    state,
    [teacher],
    {
      key: 'teach.morale',
      actorId: teacher.id,
      subjectId: teacher.id,
      role: 'actor',
      phase: state.phase,
    },
    baseTeachCost(itemId),
  );
}

/** What teaching this blueprint costs, by its tier (Wyatt, Nov 13). */
function baseTeachCost(itemId: ItemId): number {
  const tier = ITEMS[itemId]?.tier ?? 1;
  return BALANCE.items.craft.teachMorale[tier] ?? BALANCE.items.craft.teachMorale[1] ?? 3;
}

export function validateTeach(state: GameState, action: TeachAction): string | undefined {
  const teacher = findHiker(state, action.hikerId);
  // At a station, checked-in hikers can teach each other.
  const reason = teacher && atWorkbench(state, teacher) ? undefined : notActiveReason(teacher);
  if (reason || !teacher) return reason;
  const def = ITEMS[action.itemId];
  if (!def || !knowsBlueprint(teacher, action.itemId)) {
    return `${teacher.name} doesn’t know that blueprint.`;
  }
  const student = findHiker(state, action.toId);
  if (!student || student.id === teacher.id) return 'Pick someone else to teach.';
  const ready = student.status === 'active' || atWorkbench(state, student);
  if (!ready) return `${student.name} can’t learn right now.`;
  if (student.tileId !== teacher.tileId) return `${student.name} isn’t on this tile.`;
  if (knowsBlueprint(student, def.id)) return `${student.name} already knows the ${def.name}.`;
  const cost = teachCost(state, teacher, def.id);
  if (teacher.stats.morale < cost) {
    return `${teacher.name} needs ${cost} Morale to teach the ${def.name}.`;
  }
  return undefined;
}

export function applyTeach(state: GameState, action: TeachAction): void {
  const teacher = mustFindHiker(state, action.hikerId);
  const student = mustFindHiker(state, action.toId);
  const cost = teachCost(state, teacher, action.itemId);
  student.blueprints = [...(student.blueprints ?? []), action.itemId];
  pushEvent(state, {
    kind: 'taught',
    hikerId: teacher.id,
    toId: student.id,
    itemId: action.itemId,
    morale: cost,
  });
  changeStat(state, teacher, 'morale', -cost, 'Teaching');
}
