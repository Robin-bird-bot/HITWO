/**
 * Opening hiker packs (55-medium-fixes-caps-and-the-shop.md, sections 13 and
 * 14): what a pack draws, a bundle's packs, and what keeping a hiker does to
 * the pass. Pure: the randomness is passed in.
 *
 * - **Drawing** (13.2, 13.3): each card's rarity is rolled on the pack's odds
 *   (the Lucky Pack's lean rarer); a rarity with no one left gives its share
 *   to the next one down, then up. No hiker twice in a pack, and while the
 *   pack's pool has a hiker the pass doesn't have, it holds at least one. A
 *   pool no bigger than the draw is held whole.
 * - **Random types** are picked when the pack is drawn, among the offered
 *   ones, preferring types with a hiker the pass doesn't have.
 * - **Bundles** (13.1): 2 or 3 of the four Random packs, each picked with an
 *   equal chance among those not sold out, when the bundle is first opened.
 * - **Repeats pay as they turn** (56-custom-black-diamond-and-shop.md,
 *   section 23): turning a repeat over counts it (1 to 3 of 3) and pays its
 *   step's reward at once (`collectRepeat`), saved on the draw (`counted`)
 *   so it never pays twice.
 * - **Keeping** (13.4): the chosen new hiker is unlocked (the Mini Pack:
 *   every new one); a pack of repeats only is collected. Repeats can't be
 *   chosen, and keeping doesn't pay them.
 * - **Nothing is lost** (14): a ripped pack keeps its cards on the pass until
 *   a hiker is chosen, so closing it never draws again.
 */
import { BALANCE } from '../config/balance';
import { RARITIES, rarityOf, type Rarity } from '../content/hikerLocks';
import { PACKS, RANDOM_PACKS, type PackId } from '../content/packs';
import type { RosterHiker } from '../content/roster';
import { earnCaps } from './goldenCaps';
import { hasHiker, poolFor, soldOut, typeChoices } from './packs';
import type { SavedDraw, TrailPass, UnopenedPack } from './passes';

/** A number in [0, 1). */
export type Rand = () => number;

/** Each rarity's chance, in % (any total). */
export type Odds = Readonly<Record<Rarity, number>>;

/** What a repeat pays as it turns: golden caps, golden keys, prismatic caps (13.4). */
export interface Reward {
  gold?: number;
  keys?: number;
  prism?: number;
}

const pickOne = <T>(items: readonly T[], rand: Rand): T =>
  items[Math.min(items.length - 1, Math.floor(rand() * items.length))]!;

/** The items in a random order (Fisher–Yates). */
export function shuffled<T>(items: readonly T[], rand: Rand): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The pack's odds per card (13.2). */
export const oddsFor = (pack: PackId): Odds =>
  PACKS[pack].lucky ? BALANCE.packs.luckyOdds : BALANCE.packs.odds;

/** A rarity rolled on these odds. */
export function rollRarity(odds: Odds, rand: Rand): Rarity {
  const total = RARITIES.reduce((s, r) => s + Math.max(0, odds[r]), 0);
  let n = rand() * total;
  for (const r of RARITIES) {
    n -= Math.max(0, odds[r]);
    if (n < 0) return r;
  }
  return [...RARITIES].reverse().find((r) => odds[r] > 0) ?? 'common';
}

/** Where a rolled rarity lands: itself, or with no one left, the next one down, then up (13.2). */
export function shiftRarity(r: Rarity, has: (r: Rarity) => boolean): Rarity | null {
  const i = RARITIES.indexOf(r);
  const down = RARITIES.slice(0, i).reverse();
  const up = RARITIES.slice(i + 1);
  return [r, ...down, ...up].find(has) ?? null;
}

/** One of these hikers: a rarity rolled on the odds (moved when empty), then anyone of it. */
export function pickByRarity(
  hikers: readonly RosterHiker[],
  odds: Odds,
  rand: Rand,
): RosterHiker | null {
  if (!hikers.length) return null;
  const r = shiftRarity(rollRarity(odds, rand), (x) => hikers.some((h) => rarityOf(h.id) === x));
  return pickOne(
    hikers.filter((h) => rarityOf(h.id) === r),
    rand,
  );
}

type PassLike = Pick<TrailPass, 'record' | 'repeats'>;

/**
 * A Random typed pack's type, picked as it's drawn: one of the offered types,
 * preferring those with a hiker the pass doesn't have (13.3). Null when none
 * is offered.
 */
export function pickType(pass: PassLike, pack: PackId, rand: Rand): string | null {
  const kind = PACKS[pack].type;
  if (!kind) return null;
  const offered = typeChoices(pass, kind).filter((c) => c.offered);
  const fresh = offered.filter((c) => c.fresh > 0);
  const from = fresh.length ? fresh : offered;
  return from.length ? pickOne(from, rand).type.id : null;
}

/** The hikers a pack draws, in their places (13.1 to 13.3). */
export function drawHikers(
  pass: PassLike,
  pack: PackId,
  typeId: string | undefined,
  rand: Rand,
): string[] {
  const pool = poolFor(pass, pack, typeId);
  const n = PACKS[pack].draws;
  if (pool.length <= n) return shuffled(pool, rand).map((h) => h.id);
  const odds = oddsFor(pack);
  const left = [...pool];
  const out: RosterHiker[] = [];
  const take = (from: readonly RosterHiker[]) => {
    const h = pickByRarity(from, odds, rand);
    if (!h) return;
    out.push(h);
    left.splice(left.indexOf(h), 1);
  };
  // A new one first, while the pool has any (13.3).
  const fresh = left.filter((h) => !hasHiker(pass, h.id));
  if (fresh.length) take(fresh);
  while (out.length < n && left.length) take(left);
  return shuffled(out, rand).map((h) => h.id);
}

/**
 * A pack's draw: its type (a typed pack's is picked now, at random, unless
 * one is given) and its hikers. Null when it has no one to give.
 */
export function drawPack(
  pass: PassLike,
  pack: PackId,
  typeId: string | undefined,
  rand: Rand,
): SavedDraw | null {
  const def = PACKS[pack];
  const type = def.type ? (typeId ?? pickType(pass, pack, rand)) : null;
  if (def.type && !type) return null;
  const cards = drawHikers(pass, pack, type ?? undefined, rand);
  return cards.length ? { ...(type ? { type } : {}), cards } : null;
}

/** A bundle's packs: each one of the four Random packs not sold out, with an equal chance (13.1). */
export function pickBundle(pass: PassLike, pack: PackId, rand: Rand): PackId[] {
  const n = PACKS[pack].bundle ?? 0;
  const open = RANDOM_PACKS.filter((p) => !soldOut(pass, p));
  return open.length ? Array.from({ length: n }, () => pickOne(open, rand)) : [];
}

// ------------------------------------------------------------------ cards

/** A drawn card as the pass sees it now. */
export interface PackCard {
  id: string;
  rarity: Rarity;
  /** The pass has this hiker already: a repeat. */
  have: boolean;
  /** Repeats counted before (0 to 3). */
  counted: number;
  /** The repeat turning it counts (1 to 3); 0 for a new hiker, or one already complete. */
  step: number;
  /** What turning it pays. */
  reward: Reward | null;
  /** Its last repeat: then the hiker leaves the packs. */
  last: boolean;
  /** Already counted and paid in this pack (turned before it was closed). */
  paid?: true;
}

/** A repeat's reward for its step (1 to 3), by rarity (13.4). */
export const rewardFor = (rarity: Rarity, step: number): Reward =>
  BALANCE.packs.rewards[rarity][step - 1] ?? {};

export function cardOf(pass: PassLike, id: string): PackCard {
  const have = hasHiker(pass, id);
  const counted = pass.repeats[id] ?? 0;
  const max = BALANCE.packs.repeats;
  const step = have && counted < max ? counted + 1 : 0;
  const rarity = rarityOf(id);
  return {
    id,
    rarity,
    have,
    counted,
    step,
    reward: step ? rewardFor(rarity, step) : null,
    last: step === max,
  };
}

/**
 * A ripped pack's cards as they were drawn: a repeat already paid in it
 * (`counted`) shows the step it paid, not the next one (56, section 23.2).
 */
export function drawnCards(pass: PassLike, draw: SavedDraw): PackCard[] {
  return draw.cards.map((id) => {
    // The step it paid here (a pack from before kept none: the hiker's count now).
    const step = draw.paidSteps?.[id] ?? pass.repeats[id] ?? 0;
    if (!draw.counted?.includes(id) || step < 1) return cardOf(pass, id);
    const rarity = rarityOf(id);
    return {
      id,
      rarity,
      have: true,
      counted: step - 1,
      step,
      reward: rewardFor(rarity, step),
      last: step === BALANCE.packs.repeats,
      paid: true,
    };
  });
}

/** The rarest of these (the build's length and the rays' last color, 14.1). */
export const bestRarity = (rarities: readonly Rarity[]): Rarity =>
  rarities.reduce<Rarity>((m, r) => (RARITIES.indexOf(r) > RARITIES.indexOf(m) ? r : m), 'common');

// ------------------------------------------------------------ the pass

const withEntry = (pass: TrailPass, index: number, u: UnopenedPack): TrailPass => ({
  ...pass,
  unopened: pass.unopened.map((x, i) => (i === index ? u : x)),
});

const withoutEntry = (pass: TrailPass, index: number): TrailPass => ({
  ...pass,
  unopened: pass.unopened.filter((_, i) => i !== index),
});

/** A pack's golden price, paid back when it has no one left to give. */
const refundOf = (pack: PackId): number => BALANCE.packs.price[pack].gold ?? 0;

/** A bundle opened: its packs are picked, once (13.1). Anything else is as it was. */
export function openBundle(pass: TrailPass, index: number, rand: Rand): TrailPass {
  const u = pass.unopened[index];
  if (!u || !PACKS[u.pack].bundle || u.inside || u.done) return pass;
  return withEntry(pass, index, { ...u, inside: pickBundle(pass, u.pack, rand) });
}

export type Ripped =
  | { pass: TrailPass; draw: SavedDraw }
  /** No one left to give (other packs took them since it was bought): its golden caps back. */
  | { pass: TrailPass; refund: number };

/**
 * Rips the tray's pack at `index` (in a bundle, the one at `inner` in its
 * `inside`): its cards are drawn and kept on it. A pack ripped before gives
 * back the cards it drew. A pack with no one left to give goes, and its
 * golden caps are paid back. Null when there's no such pack.
 */
export function ripPack(pass: TrailPass, index: number, rand: Rand, inner = 0): Ripped | null {
  const u = pass.unopened[index];
  if (!u) return null;
  if (u.draw) return { pass, draw: u.draw };
  if (!PACKS[u.pack].bundle) {
    const draw = drawPack(pass, u.pack, undefined, rand);
    if (draw) return { pass: withEntry(pass, index, { ...u, draw }), draw };
    const refund = refundOf(u.pack);
    return { pass: earnCaps(withoutEntry(pass, index), { gold: refund }, 'refund'), refund };
  }
  const inside = u.inside ?? [];
  let pack = inside[inner];
  if (!pack) return null;
  // A pack sold out since the bundle opened gives way to one that isn't (13.1).
  if (soldOut(pass, pack)) {
    const open = RANDOM_PACKS.filter((p) => !soldOut(pass, p));
    if (open.length) pack = pickOne(open, rand);
  }
  const rest = inside.filter((_, i) => i !== inner);
  const drawn = drawPack(pass, pack, undefined, rand);
  if (drawn) {
    const draw = { pack, ...drawn };
    return { pass: withEntry(pass, index, { ...u, inside: rest, draw }), draw };
  }
  const refund = refundOf(pack);
  const after =
    rest.length || u.done?.length
      ? withEntry(pass, index, { ...u, inside: rest })
      : withoutEntry(pass, index);
  return { pass: earnCaps(after, { gold: refund }, 'refund'), refund };
}

export interface Collected {
  pass: TrailPass;
  /** The repeat as it was before this (its step and what it paid). */
  card: PackCard;
}

/**
 * A repeat turned over in the ripped pack at `index` (56, section 23):
 * counts it and pays its step's reward at once, and saves it on the draw's
 * `counted`. Null when it isn't a repeat with a step to pay, or it was paid
 * already (turned before the pack was closed).
 */
export function collectRepeat(pass: TrailPass, index: number, id: string): Collected | null {
  const u = pass.unopened[index];
  const draw = u?.draw;
  if (!u || !draw || !draw.cards.includes(id) || draw.counted?.includes(id)) return null;
  const card = cardOf(pass, id);
  if (!card.have || !card.step) return null;
  const r = card.reward ?? {};
  let p: TrailPass = { ...pass, repeats: { ...pass.repeats, [id]: card.step } };
  p = earnCaps(p, { gold: r.gold ?? 0, prism: r.prism ?? 0 }, 'repeat');
  if (r.keys) p = { ...p, keys: { ...p.keys, gold: p.keys.gold + r.keys } };
  p = withEntry(p, index, {
    ...u,
    draw: {
      ...draw,
      counted: [...(draw.counted ?? []), id],
      paidSteps: { ...draw.paidSteps, [id]: card.step },
    },
  });
  return { pass: p, card };
}

/** The new hikers in a draw: the ones that can be chosen (56, section 23.1). */
export const newCards = (pass: PassLike, draw: SavedDraw): string[] =>
  draw.cards.filter((id) => !hasHiker(pass, id));

export interface KeptPack {
  pass: TrailPass;
  /** The chosen new cards, as they were before keeping them. */
  kept: PackCard[];
  /** A bundle's entry after this (still shown, even once it has left the tray). */
  bundle: UnopenedPack | null;
}

/**
 * Keeps the chosen new hiker (the Mini Pack: every new one) from the ripped
 * pack at `index`: they're unlocked, and the pack leaves the tray (a
 * bundle's, once its last pack is opened). Repeats can't be chosen, and
 * keeping doesn't pay them: they paid as they turned (56, section 23). A
 * pack of repeats only is just collected. Null when a new hiker could be
 * chosen and none that was drawn is.
 */
export function keepHikers(
  pass: TrailPass,
  index: number,
  chosen: readonly string[],
): KeptPack | null {
  const u = pass.unopened[index];
  const draw = u?.draw;
  if (!u || !draw) return null;
  const pack = draw.pack ?? u.pack;
  const fresh = newCards(pass, draw);
  const ids = PACKS[pack].keepAll ? fresh : chosen.filter((id) => fresh.includes(id)).slice(0, 1);
  if (!ids.length && fresh.length && !PACKS[pack].keepAll) return null;

  let p = pass;
  const kept: PackCard[] = [];
  for (const id of ids) {
    kept.push(cardOf(p, id));
    if (!p.record.unlocked.includes(id))
      p = { ...p, record: { ...p.record, unlocked: [...p.record.unlocked, id] } };
  }
  p = { ...p, packsOpened: p.packsOpened + 1 };

  if (!PACKS[u.pack].bundle) return { pass: withoutEntry(p, index), kept, bundle: null };
  const bundle: UnopenedPack = { ...u, done: [...(u.done ?? []), { pack, kept: ids }] };
  delete bundle.draw;
  const left = bundle.inside?.length ?? 0;
  return {
    pass: left ? withEntry(p, index, bundle) : withoutEntry(p, index),
    kept,
    bundle,
  };
}
