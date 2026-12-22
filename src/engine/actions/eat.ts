/**
 * Eating (a free action): an active hiker eats one bite of a food in their
 * bag. TODO(wyatt): eating is a free action.
 *
 * - The food's Appetite comes with any change recorded on the card (a
 *   challenge's −1, Meatball Soup's +1), less Food Poisoning's 2. Jerky never
 *   loses Appetite value, so a recorded loss doesn't count for it. The
 *   eater's bonuses (Food Fiend) join the first bite's Appetite, and the last
 *   bite's join the last bite's, before Food Poisoning and the like: all
 *   through `biteAppetiteFor` (items/effective.ts), which the card reads too
 *   (59, section 16).
 * - Then the food's own effect (ItemDef.onEat): conditions, Morale, rolls.
 * - A bite is used up (Costco Sample can keep it). The last bite finishes it.
 * - Advent Calendar: only 1 bite a day.
 * - A camp meal (Rotisserie Chicken, Phase 10.6): another hiker on the
 *   owner's tile can eat a bite of it straight from the owner's pack, with
 *   no trade first. It stays in the owner's pack.
 */
import { ITEMS } from '../../content/items';
import { addCondition, addRandomConditions, removeCondition } from '../conditions';
import {
  canActReason,
  computeGain,
  effectContext,
  fireFoodFinished,
  fireMadeEaten,
  madeEat,
  effectSourcesFor,
  fireTileEat,
  fireAction,
  hikerHas,
  bitesAtOnce,
  eatBonusParts,
  lastBiteParts,
} from '../effects';
import { biteAppetiteFor, type NumberWhy } from '../items/effective';
import type { EatContext } from '../effects';
import { hikersOnTile } from '../map';
import { pushEvent } from '../log';
import { qualityOf } from '../items/make';
import { valueAt } from '../items/quality';
import { removeItem } from '../items/wear';
import { noteGone } from '../items/gone';
import { int, pick, roll } from '../rng';
import { changeStat } from '../stats';
import type { Action, GameState, Hiker, ItemInstance, StatName } from '../types';
import { findHiker, mustFindHiker, notActiveReason } from './common';
import { negativeConditions } from './useItem';
import { noteEat } from '../challenges/trials';
import { CONDITIONS } from '../../content/conditions';

type EatAction = Extract<Action, { type: 'eat' }>;

/** Whose pack the bite comes from: the eater's own, or a camp meal's owner on their tile. */
function ownerOf(state: GameState, action: EatAction): Hiker | undefined {
  return findHiker(state, action.fromHikerId ?? action.hikerId);
}

export function validateEat(state: GameState, action: EatAction): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  const reason = notActiveReason(hiker);
  if (reason || !hiker) return reason;
  const owner = ownerOf(state, action);
  if (!owner) return 'Nobody has that.';
  const item = owner.inventory.bag.find((i) => i.uid === action.itemUid);
  if (!item) return `${owner.name} doesn’t have that.`;
  const def = ITEMS[item.itemId];
  if (!def || def.type !== 'food') return `${def?.name ?? 'That'} isn’t food.`;
  if (owner.id !== hiker.id) {
    if (!def.campMeal) return `${def.name} isn’t a camp meal: trade for it first.`;
    if (owner.tileId !== hiker.tileId) return `${hiker.name} isn’t on ${owner.name}’s tile.`;
  }
  if (def.oneBiteADay && item.lastBiteDay === state.day) {
    return `${hiker.name} already had today’s bite of the ${def.name}.`;
  }
  return canActReason(state, hiker, { action, role: 'actor', phase: state.phase });
}

/** The Appetite a bite of this food gives, before Food Poisoning and other sources. */
export function biteAppetite(item: ItemInstance, base: number): number {
  const def = ITEMS[item.itemId];
  const mod = item.appetiteMod ?? 0;
  return base + (def?.keepsValue ? Math.max(0, mod) : mod);
}

export function applyEat(state: GameState, action: EatAction): void {
  const hiker = mustFindHiker(state, action.hikerId);
  const owner = ownerOf(state, action) ?? hiker;
  const item = owner.inventory.bag.find((i) => i.uid === action.itemUid);
  const def = item && ITEMS[item.itemId];
  if (!item || !def) return;
  const quality = qualityOf(item);
  const fullBites = Math.max(1, valueAt(def.bites ?? 1, quality));
  const bitesLeft = Math.max(1, item.bitesLeft ?? fullBites);
  // Garbage Gut: Quality 1 food gives this hiker no bad condition.
  const toughGut = quality === 1 && hikerHas(state, hiker, 'ignoresBadFood');
  const bad = (id: string) => toughGut && CONDITIONS[id]?.kind === 'negative';
  let keep = false;
  let ateAppetite = false;
  // The Appetite the food itself gives for each bite eaten now, with what's on
  // its card, before the eater's own sources (Food Finished hears of it).
  const biteAppetites: number[] = [];
  let counting = false;
  // The eater's bonuses, each added once to the next Appetite this eat gives:
  // Food Fiend's each time, and the last bite's (59, section 16).
  let extras: NumberWhy[] = eatBonusParts(state, hiker);
  const takeExtras = () => {
    const now = extras;
    extras = [];
    return now;
  };

  pushEvent(state, {
    kind: 'ate',
    hikerId: hiker.id,
    itemId: item.itemId,
    bitesLeft: bitesLeft - 1,
    ...(owner.id !== hiker.id ? { fromHikerId: owner.id } : {}),
  });

  const eaters = item.eatenBy ?? [];
  // What it gave the eater before their max (We’ll Split It III; 77, section 1.2).
  const gave = { appetite: 0, energy: 0 };
  // What its maker's steps change (Wine Tasting II; 58, section 2): values, and stats each bite.
  const made = madeEat(state, hiker, item);
  const madeValue = (key: string) => made.find((m) => m.values?.[key] !== undefined)?.values?.[key];
  const e: EatContext = {
    hiker,
    v: (key) => madeValue(key) ?? valueAt(def.values?.[key], quality),
    bitesLeft,
    firstBite: bitesLeft >= fullBites,
    firstOfCard: eaters.length === 0,
    firstForHiker: !eaters.includes(hiker.id),
    night: state.phase === 'night',
    appetite: (n) => {
      ateAppetite = true;
      const bite = biteAppetiteFor(state, hiker, item, n, takeExtras());
      const at = biteAppetites.length - 1;
      if (counting && at >= 0) biteAppetites[at] = (biteAppetites[at] ?? 0) + bite.own;
      gave.appetite += Math.max(0, bite.value);
      changeStat(state, hiker, 'appetite', bite.value, def.name);
    },
    stat: (stat, n) => {
      if (stat === 'energy') gave.energy += Math.max(0, n);
      changeStat(state, hiker, stat, n, def.name);
    },
    condition: (id, n, unit, extra = {}) => {
      if (n <= 0 || bad(id)) return;
      addCondition(state, hiker, id, n, unit, def.name, {
        ...(extra.stacks ? { stacks: extra.stacks } : {}),
        ...(extra.thisPhase ? { thisPhase: true as const } : {}),
        ...(extra.then
          ? { then: { id: extra.then.id, remaining: extra.then.n, unit: extra.then.unit } }
          : {}),
      });
    },
    chance: (pct) => pct > 0 && roll(state.rng, pct / 100),
    rollY: (lo, hi) => int(state.rng, lo, Math.max(lo, hi)),
    randomPositive: (count, n, unit) =>
      addRandomConditions(state, hiker, 'positive', count, n, unit, def.name),
    randomNegative: (n, unit) => {
      if (!toughGut) addRandomConditions(state, hiker, 'negative', 1, n, unit, def.name);
    },
    cureRandomNegative: (count) => {
      for (let i = 0; i < count; i++) {
        const bad = negativeConditions(hiker);
        if (!bad.length) return;
        removeCondition(state, hiker, pick(state.rng, bad).id);
      }
    },
    otherFood: (scope) => {
      const owners = scope === 'tile' ? hikersOnTile(state, hiker.tileId) : [hiker];
      return owners
        .flatMap((h) => h.inventory.bag)
        .filter((i) => i !== item && ITEMS[i.itemId]?.type === 'food');
    },
    keepBite: () => {
      keep = true;
    },
    everyoneHere: () => [
      hiker,
      ...hikersOnTile(state, hiker.tileId).filter((h) => h.id !== hiker.id),
    ],
    statFor: (h, stat, n) => changeStat(state, h, stat, n, def.name),
    appetiteFor: (h, n) => {
      if (h === hiker) {
        e.appetite(n);
        return;
      }
      const gain = computeGain(
        state,
        [h],
        { key: 'eat.appetite', actorId: h.id, subjectId: h.id, role: 'actor', phase: state.phase },
        Math.max(0, n),
      );
      changeStat(state, h, 'appetite', gain, def.name);
    },
    later: (stat, n) => {
      if (n) hiker.later = [...(hiker.later ?? []), { stat, n, cause: def.name }];
    },
  };
  /** A bite: the food's own effect, with the Appetite it gives counted. */
  const eatBite = (bite: EatContext) => {
    // Food Fiend level 3: more from a food's last bite.
    if (bite.bitesLeft <= 1) extras = [...extras, ...lastBiteParts(state, hiker)];
    biteAppetites.push(0);
    counting = true;
    def.onEat?.(bite);
    counting = false;
    for (const m of made) {
      for (const [stat, n] of Object.entries(m.stats ?? {}) as [StatName, number][]) {
        if (stat === 'energy') gave.energy += Math.max(0, n);
        if (n) changeStat(state, hiker, stat, n, m.source);
      }
    }
  };
  eatBite(e);
  // Food Fiend (Cody): 2 bites at once, both bites' Appetite, and a bonus each time he eats.
  const extra = bitesAtOnce(state, hiker) >= 2 && bitesLeft >= 2 && !def.oneBiteADay ? 1 : 0;
  if (extra) {
    eatBite({
      ...e,
      bitesLeft: bitesLeft - 1,
      firstBite: false,
      firstOfCard: false,
      firstForHiker: false,
    });
  }
  // The card remembers who has eaten from it (54, section 1).
  if (def.remembersEaters && !eaters.includes(hiker.id)) item.eatenBy = [...eaters, hiker.id];
  // Food with no Appetite of its own still gives what's been added to the
  // card, and the eater's bonuses no bite took (a drink).
  const raised = !ateAppetite && (item.appetiteMod ?? 0) > 0;
  if (raised || extras.length) {
    counting = raised;
    e.appetite(0);
    counting = false;
  }
  if (def.oneBiteADay) item.lastBiteDay = state.day;

  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker))
    source.hooks.onEat?.({ itemId: item.itemId, drink: !!def.drink, gave }, ctx);
  // Which bites these were: a kept bite (Costco Sample) isn't used up, so it's never the last.
  const finished = !keep && bitesLeft - 1 - extra <= 0;
  fireTileEat(
    state,
    hiker,
    item.itemId,
    biteAppetites.map((appetite, i) => ({
      first: i === 0 && bitesLeft >= fullBites,
      last: finished && i === biteAppetites.length - 1,
      appetite,
    })),
  );
  // Puked Nuggets someone else made (Nugget Puker III).
  fireMadeEaten(state, hiker, item);
  fireAction(state, hiker, { kind: 'eat', role: 'actor', tileId: hiker.tileId });
  // Mold Invasion: eating on its tile brings its penalty.
  noteEat(state, hiker);

  if (keep) {
    pushEvent(state, { kind: 'biteKept', hikerId: hiker.id, itemId: item.itemId });
    return;
  }
  item.bitesLeft = bitesLeft - 1 - extra;
  if (item.bitesLeft <= 0) {
    finishFood(state, owner, item);
    // The last bite is gone (Nugget Puker: a fresh bag of Puked Nuggets).
    fireFoodFinished(state, hiker, item);
  }
}

function finishFood(state: GameState, hiker: Hiker, item: ItemInstance): void {
  removeItem(hiker, item.uid);
  noteGone(state, item.itemId);
  pushEvent(state, {
    kind: 'itemGone',
    hikerId: hiker.id,
    itemId: item.itemId,
    why: 'eaten',
    cause: '',
  });
}
