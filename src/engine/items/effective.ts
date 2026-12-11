/**
 * The numbers on an item card as its holder would really get them
 * (59-injuries-slots-and-black-diamond.md, section 16). One function for
 * both: eating uses `biteAppetiteFor` for each bite's Appetite, and the card
 * uses `effectiveNumbers` for its words, so they can't disagree.
 *
 * A food's Appetite number covers:
 * - the card's own change (`appetiteMod`: Meatball Soup's +1, a challenge's
 *   −1), with Jerky's rule (it never loses Appetite value);
 * - the holder's eat bonuses (Food Fiend's each time, the last bite's);
 * - every modifier on `eat.appetite` (Food Poisoning's −2, Glutton);
 * and any value the maker's steps put in place of the card's (Wine Tasting
 * II's Lucky chance). Claude's call: every effect on the holder counts.
 *
 * Cards with no holder (the shop, packing, the Gallery) show the plain numbers.
 */
import { ITEMS } from '../../content/items';
import {
  applyModifiers,
  bitesAtOnce,
  eatBonusParts,
  gainModifiers,
  lastBiteParts,
  madeEat,
  type ItemDef,
  type SourcedAmount,
} from '../effects';
import type { GameState, Hiker, ItemInstance } from '../types';
import { FROM_BEFORE } from './foodChange';
import { qualityOf } from './make';
import { valueAt } from './quality';

/** One reason a number changed: "+1 from Meatball Soup". */
export type NumberWhy = SourcedAmount;

/** A number on the card: what the holder gets, what the card says, and why they differ. */
export interface EffectiveNumber {
  value: number;
  base: number;
  why: readonly NumberWhy[];
}

/** The card's numbers, by its value key (`appetite`, `good`, …). */
export type EffectiveNumbers = Readonly<Record<string, EffectiveNumber>>;

/** "+1 from Meatball Soup", "−2 from Food Poisoning" (59-60-game-text.md, "Item numbers"). */
export const whyLine = (w: NumberWhy): string =>
  `${w.n < 0 ? '−' : '+'}${Math.abs(w.n)} from ${w.source}`;

/**
 * Which value on a food's card is the Appetite a bite gives this eater:
 * `appetite`, or the food's own pick (Dog Food: dogs or everyone else).
 */
export function appetiteKeyOf(def: ItemDef, eater: Pick<Hiker, 'family'>): string | undefined {
  if (def.type !== 'food') return undefined;
  const key = def.appetiteKey?.(eater) ?? 'appetite';
  return def.values?.[key] ? key : undefined;
}

/** The card's own change, as eating counts it (Jerky never loses Appetite value), and why. */
function cardChange(item: ItemInstance, def: ItemDef | undefined) {
  const mod = item.appetiteMod ?? 0;
  const keeps = !!def?.keepsValue;
  const n = keeps ? Math.max(0, mod) : mod;
  const why: NumberWhy[] = Object.entries(item.appetiteFrom ?? {})
    .filter(([, k]) => k !== 0 && (!keeps || k > 0))
    .map(([source, k]) => ({ n: k, source }));
  // A change from before it was remembered (an older save): by its sign.
  const rest = n - why.reduce((s, w) => s + w.n, 0);
  if (rest) why.push({ n: rest, source: rest < 0 ? FROM_BEFORE.loss : FROM_BEFORE.gain });
  return { n, why };
}

/**
 * The Appetite one bite gives this eater when the food's own number is
 * `printed`: the card's change (never below 0 together), the eater's
 * `extras` (eat bonuses), then every modifier on `eat.appetite`. `own` is
 * the food's part, before the eater's sources (what Food Finished hears of).
 */
export function biteAppetiteFor(
  state: GameState,
  eater: Hiker,
  item: ItemInstance,
  printed: number,
  extras: readonly NumberWhy[] = [],
): { value: number; own: number; why: NumberWhy[] } {
  const card = cardChange(item, ITEMS[item.itemId]);
  const own = Math.max(0, printed + card.n);
  const total = own + extras.reduce((s, x) => s + x.n, 0);
  const mods = gainModifiers(state, [eater], {
    key: 'eat.appetite',
    actorId: eater.id,
    subjectId: eater.id,
    role: 'actor',
    phase: state.phase,
  });
  const value = applyModifiers(total, mods, 'gain');
  const why: NumberWhy[] = [...card.why, ...extras];
  for (const m of mods) if (m.flat) why.push({ n: m.flat, source: m.source });
  // A share (none change food today): what's left after the flat amounts, on its source.
  const percent = mods.find((m) => m.percent);
  const flat = mods.reduce((s, m) => s + (m.flat ?? 0), 0);
  const rest = value - Math.max(0, total + flat);
  if (percent && rest) why.push({ n: rest, source: percent.source });
  return { value, own, why };
}

/** The holder's bonuses on their next eat of this food: each time, and the last bite's. */
export function eatExtras(state: GameState, eater: Hiker, item: ItemInstance): NumberWhy[] {
  const def = ITEMS[item.itemId];
  if (!def) return [];
  const full = Math.max(1, valueAt(def.bites ?? 1, qualityOf(item)));
  const left = Math.max(1, item.bitesLeft ?? full);
  // Food Fiend eats 2 at once: the second is the last one then.
  const twice = bitesAtOnce(state, eater) >= 2 && left >= 2 && !def.oneBiteADay ? 1 : 0;
  return [
    ...eatBonusParts(state, eater),
    ...(left - twice <= 1 ? lastBiteParts(state, eater) : []),
  ];
}

/**
 * Each number on the item for this holder: `{ value, base, why }` by value
 * key. A food's Appetite is its next bite's, with every bonus that eat gets.
 */
export function effectiveNumbers(
  state: GameState,
  holder: Hiker,
  item: ItemInstance,
): EffectiveNumbers {
  const def = ITEMS[item.itemId];
  if (!def?.values) return {};
  const quality = qualityOf(item);
  // What the maker's steps put in place of the card's values (Wine Tasting II).
  const made = def.type === 'food' ? madeEat(state, holder, item) : [];
  const out: Record<string, EffectiveNumber> = {};
  for (const key of Object.keys(def.values)) {
    const base = valueAt(def.values[key], quality);
    const by = made.find((m) => m.values?.[key] !== undefined);
    const value = by?.values?.[key] ?? base;
    out[key] = {
      value,
      base,
      why: by && value !== base ? [{ n: value - base, source: by.source }] : [],
    };
  }
  const key = appetiteKeyOf(def, holder);
  const printed = key ? out[key] : undefined;
  if (key && printed) {
    const bite = biteAppetiteFor(
      state,
      holder,
      item,
      printed.value,
      eatExtras(state, holder, item),
    );
    out[key] = { value: bite.value, base: printed.base, why: [...printed.why, ...bite.why] };
  }
  return out;
}

/** Just the changed numbers' `{ value, base }`, for `itemText`. */
export const numberChanges = (
  numbers: EffectiveNumbers,
): Readonly<Record<string, { value: number; base: number }>> =>
  Object.fromEntries(
    Object.entries(numbers)
      .filter(([, n]) => n.value !== n.base)
      .map(([k, n]) => [k, { value: n.value, base: n.base }]),
  );
