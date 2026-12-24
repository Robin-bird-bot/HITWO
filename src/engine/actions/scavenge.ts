/**
 * Scavenging: deal the cards face down, flip them, then take one.
 * - Once the window opens, a card has to be taken (42-phase-12e.md, section
 *   14): there's no Not now. The window only closes without one when no card
 *   can be taken at all.
 * - Fatigued greys some of the cards (section 13): they can't be flipped or
 *   taken.
 * - Taking a card pays the Appetite, uses the hiker's phase, gives what the
 *   card shows, and drains the biome's Abundance (Nov 14 update: one bar).
 * - An Empty card (low Abundance) gives nothing, but still costs the scavenge
 *   and drains as usual. TODO(wyatt): first guess.
 * - A Sack keeps more cards: after the first, the window stays open for
 *   another take (no more Appetite or action), or Done.
 * While a scavenge is open, every other action waits (see applyAction).
 */
import { gainXp } from '../xp';
import { makeItem, rollQuality } from '../items/make';
import type { Quality } from '../items/quality';
import { changeStat } from '../stats';
import { noteScavenged } from '../challenges/trials';
import { BALANCE } from '../../config/balance';
import { SCAVENGE_CARDS } from '../../content';
import { RESOURCES } from '../../content/resources';
import { changeAbundance, scavengeDrainOf } from '../abundance';
import { bagSlots, resourceCount, resourceLimit } from '../inventory';
import { pushEvent } from '../log';
import { roll, shuffle } from '../rng';
import {
  abilitiesFor,
  abilityPeriod,
  computeCost,
  fireScavenge,
  fireScavenged,
  gainCaps,
  fireAction,
  keepsAbundance,
  offTraitHas,
  tiredCards,
} from '../effects';
import { traitsOffReason } from '../thresholds';
import { isOnline } from '../coop';
import { spendOnceBoosts } from '../items/boosts';
import { dealCard, dealCards } from '../scavenge/deal';
import { scavengeCost, scavengeSetup, scavengeTileReason } from '../scavenge/setup';
import type {
  Action,
  GameState,
  ItemId,
  NodeType,
  ResourceId,
  RngState,
  ScavengeBonusOffer,
  ScavengeCard,
} from '../types';
import {
  findHiker,
  mustFindHiker,
  notActiveReason,
  payCost,
  phaseActionReason,
  spendAction,
} from './common';

type ScavengeAction = Extract<Action, { type: 'scavenge' }>;
type FlipAction = Extract<Action, { type: 'scavengeFlip' }>;
type TakeAction = Extract<Action, { type: 'scavengeTake' }>;
type RerollAction = Extract<Action, { type: 'scavengeReroll' }>;

const NOTHING_OPEN = 'Nobody is scavenging right now.';

export function validateScavenge(state: GameState, action: ScavengeAction): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  const reason = phaseActionReason(state, hiker, action);
  if (reason || !hiker) return reason;
  return scavengeTileReason(state, hiker);
}

export function applyScavenge(state: GameState, action: ScavengeAction): void {
  const hiker = mustFindHiker(state, action.hikerId);
  const setup = scavengeSetup(state, hiker);
  // A Supply Map's card is in this deal, so the map is used up.
  spendOnceBoosts(hiker, hiker.tileId);
  const rngBefore = [...state.rng] as RngState;
  const cards = dealCards(state.rng, {
    ...setup,
    ...(state.debugDeal?.length ? { forceTypes: state.debugDeal } : {}),
  });
  delete state.debugDeal;
  // MBA III (Phase 10.7): Caps cards are kept at once, and the hiker still takes another card.
  if (setup.autoKeep) {
    for (const card of cards) {
      if (card.type !== 'caps' || card.empty || !card.caps) continue;
      card.flipped = true;
      card.taken = true;
      const caps = gainCaps(state, card.caps);
      pushEvent(state, {
        kind: 'scavenge',
        hikerId: hiker.id,
        tileId: hiker.tileId,
        card: card.type,
        resources: [],
        caps,
        kept: true,
      });
    }
    // MBA III level 2: each Caps card kept draws more cards.
    const draws = (setup.autoKeepDraws ?? 0) * cards.filter((c) => c.taken).length;
    for (let i = 0; i < draws; i++) cards.push(dealCard(state.rng, setup));
    if (cards.every((c) => c.taken)) cards.push(dealCard(state.rng, setup));
  }
  // Survivalist II (Dec 5): each card with Meat shows another card (those don't show more).
  const find = setup.findDraws;
  if (find) {
    const found = cards.filter((c) => !c.empty && c.resources?.includes(find.resource)).length;
    for (let i = 0; i < found * find.draws; i++) cards.push(dealCard(state.rng, setup));
  }
  greyOut(state, cards, tiredCards(state, hiker, 'scavenge'));
  state.scavenge = {
    hikerId: hiker.id,
    tileId: hiker.tileId,
    cards,
    luck: setup.luck,
    bonuses: setup.bonuses,
    rngBefore,
    ...(setup.bonusOffers.length ? { bonusOffers: setup.bonusOffers } : {}),
    ...(setup.dropChance > 0 ? { dropChance: setup.dropChance } : {}),
    ...(setup.keeps > 0 ? { keeps: setup.keeps } : {}),
    ...(setup.rerolls > 0 ? { rerolls: setup.rerolls } : {}),
  };
}

/** Fatigued: this many of the cards still on the table are greyed out, at random, always leaving one. */
function greyOut(state: GameState, cards: ScavengeCard[], n: number): void {
  const open = cards.flatMap((c, i) => (c.taken ? [] : [i]));
  for (const i of shuffle(state.rng, open).slice(0, Math.min(n, open.length - 1))) {
    cards[i]!.tired = true;
  }
}

/** The scavenger's reroll ability (Gambler) and its uses left, if they have one. */
export function rerollAbility(state: GameState) {
  const open = state.scavenge;
  const hiker = open && findHiker(state, open.hikerId);
  if (!hiker) return undefined;
  return abilitiesFor(state, hiker).find((a) => a.ability.scavengeReroll);
}

/**
 * Every reroll the scavenger has: Glasses' for this scavenge first, then an
 * ability's for the day (Gambler). Undefined when they have none at all.
 */
export function rerollsLeft(state: GameState): { left: number; label: string } | undefined {
  const glasses = state.scavenge?.rerolls ?? 0;
  const ability = rerollAbility(state);
  if (!glasses && !ability) return undefined;
  const label = glasses ? 'Glasses' : (ability?.ability.label ?? 'Reroll');
  return { left: glasses + (ability?.usesLeft ?? 0), label };
}

export function validateReroll(state: GameState, action: RerollAction): string | undefined {
  const open = state.scavenge;
  if (!open) return NOTHING_OPEN;
  const card = open.cards[action.card];
  if (!card) return 'That card isn’t on the table.';
  if (!card.flipped) return 'Flip that card first.';
  if (open.rerolls) return undefined;
  const found = rerollAbility(state);
  // A plush's reroll trait at Very low Stuffing (56, section 24).
  const scavenger = findHiker(state, open.hikerId);
  if (!found && scavenger && offTraitHas(state, scavenger, (s) => !!s.ability?.scavengeReroll)) {
    return traitsOffReason(scavenger);
  }
  if (!found) return 'Nobody here can reroll a card.';
  if (found.usesLeft <= 0) return `${found.ability.label} is used up today.`;
  return undefined;
}

export function applyReroll(state: GameState, action: RerollAction): void {
  const open = state.scavenge;
  if (!open) throw new Error('applyReroll: nothing to reroll');
  const hiker = mustFindHiker(state, open.hikerId);
  if (open.rerolls) {
    // Glasses' rerolls go first.
    open.rerolls -= 1;
  } else {
    const found = rerollAbility(state);
    if (!found) throw new Error('applyReroll: nothing to reroll');
    const { ability } = found;
    const period = abilityPeriod(state, found.limit.per);
    const use = hiker.abilityUses[ability.id];
    hiker.abilityUses[ability.id] = {
      period,
      count: use && use.period === period ? use.count + 1 : 1,
    };
    pushEvent(state, { kind: 'ability', hikerId: hiker.id, abilityId: ability.id });
  }
  // A fresh card, face up, from the same tile and odds.
  const card = dealCard(state.rng, scavengeSetup(state, hiker));
  open.cards[action.card] = { ...card, flipped: true };
}

export function validateFlip(state: GameState, action: FlipAction): string | undefined {
  const open = state.scavenge;
  if (!open) return NOTHING_OPEN;
  if (action.cards.length === 0) return 'Pick a card to flip.';
  if (action.cards.some((i) => !open.cards[i])) return 'That card isn’t on the table.';
  if (action.cards.every((i) => open.cards[i]?.tired)) return 'Fatigued: that card is greyed out.';
  return undefined;
}

/** Turns cards face up; a card greyed out by Fatigued stays down (Flip all skips it). */
export function applyFlip(state: GameState, action: FlipAction): void {
  for (const i of action.cards) {
    const card = state.scavenge?.cards[i];
    if (card && !card.tired) card.flipped = true;
  }
}

/**
 * Closing the window without a card: only "Done" after a Sack's first take,
 * or when no card on the table can be taken at all (a full bag and only
 * items). Otherwise a card has to be taken (42-phase-12e.md, section 14).
 */
export function validateCancel(state: GameState): string | undefined {
  const open = state.scavenge;
  if (!open) return NOTHING_OPEN;
  if (open.took) return undefined;
  const hiker = findHiker(state, open.hikerId);
  const full = !!hiker && hiker.inventory.bag.length >= bagSlots(state, hiker).total;
  const takeable = open.cards.some(
    (c) => !c.taken && !c.tired && !(full && c.items?.length && !c.empty),
  );
  return takeable ? 'Pick a card to take.' : undefined;
}

export function applyCancel(state: GameState): void {
  const open = state.scavenge;
  if (!open) return;
  // Online, someone else may have drawn since, so the draws aren't taken back (87, section 4.2).
  if (!open.took && !isOnline(state)) state.rng = [...open.rngBefore] as RngState;
  delete state.scavenge;
}

/** The resources a player may pick on a Choice card. */
export function pickOptions(from: NodeType | 'all'): ResourceId[] {
  return RESOURCES.filter((r) => from === 'all' || r.node === from).map((r) => r.id);
}

export function validateTake(state: GameState, action: TakeAction): string | undefined {
  const open = state.scavenge;
  if (!open) return NOTHING_OPEN;
  const card = open.cards[action.card];
  if (!card) return 'That card isn’t on the table.';
  if (card.taken) return 'That card is already taken.';
  if (card.tired) return 'Fatigued: that card is greyed out.';
  if (!card.flipped) return 'Flip that card first.';
  const hiker = findHiker(state, open.hikerId);
  const reason = notActiveReason(hiker);
  if (reason || !hiker) return reason;

  if (card.pick && !card.empty) {
    const picks = action.picks ?? [];
    if (picks.length !== card.pick.count) {
      return card.pick.count === 1
        ? 'Pick a resource first.'
        : `Pick ${card.pick.count} resources first.`;
    }
    const allowed = pickOptions(card.pick.from);
    if (picks.some((r) => !allowed.includes(r))) return 'That resource isn’t on this card.';
  }
  if (card.items && !card.empty) {
    if (SCAVENGE_CARDS[card.type].choiceItem) {
      if (!action.item) return 'Pick an item first.';
      if (!card.items.includes(action.item)) return 'That item isn’t on this card.';
    }
    if (hiker.inventory.bag.length >= bagSlots(state, hiker).total) {
      return `${hiker.name}’s bag is full, so this card can’t be taken. Pick another card.`;
    }
  }
  return undefined;
}

/** What taking this card gives, before the resource limit. */
export function cardGains(
  card: NonNullable<GameState['scavenge']>['cards'][number],
  picks: readonly ResourceId[] = [],
  item?: ItemId,
): { resources: ResourceId[]; caps: number; items: ItemId[] } {
  const def = SCAVENGE_CARDS[card.type];
  if (card.empty) return { resources: [], caps: 0, items: [] };
  const resources = card.pick
    ? picks.flatMap((r) => Array.from({ length: card.pick?.each ?? 1 }, () => r))
    : (card.resources ?? []);
  const items = card.items ? (def.choiceItem ? (item ? [item] : []) : card.items) : [];
  return { resources, caps: card.caps ?? 0, items };
}

export function applyTake(state: GameState, action: TakeAction): void {
  const open = state.scavenge;
  const card = open?.cards[action.card];
  if (!open || !card) throw new Error('applyTake: no card');
  const hiker = mustFindHiker(state, open.hikerId);
  const def = SCAVENGE_CARDS[card.type];
  const gains = cardGains(card, action.picks, action.item);
  // Dec 5 (Truffle Hunter, Archeologist II, Mother Nature): read before anything changes.
  const dec5 = scavengeSetup(state, hiker);
  const bonuses = (dec5.takeBonuses ?? []).filter((b) => gains.resources.includes(b.resource));
  // The first take pays for the scavenge and uses the phase; a Sack's extra ones don't.
  const first = !open.took;
  // Truffle Hunter III: Mushrooms on the first card taken let her keep more (once, not a chain).
  const moreKeeps = first ? bonuses.reduce((n, b) => n + b.keep, 0) : 0;
  if (moreKeeps) open.keeps = (open.keeps ?? 0) + moreKeeps;
  const bonus = first
    ? bonusTaken(open.bonusOffers ?? [], action.bonus ?? 0, gains.resources.length > 0)
    : { count: 0, appetite: 0 };
  // Work costs Energy (29-core-loop.md, section 1); Copier's bonus resources still cost Appetite.
  const base = first ? scavengeCost(state, hiker) : BALANCE.items.sackEnergy;
  // With a Sack, the window stays open while there are cards left to keep.
  const more =
    (open.keeps ?? 0) > (open.took ?? 0) &&
    open.cards.some((c, i) => i !== action.card && !c.taken);
  const close = () => {
    if (more) {
      card.taken = true;
      open.took = (open.took ?? 0) + 1;
    } else {
      delete state.scavenge;
    }
  };

  if (first) {
    spendAction(state, hiker);
    // Jeans and Pajamas wear a little with each scavenge.
    fireScavenge(state, hiker, open.tileId);
  }

  // Butterfingers: the card slips away. The scavenge still costs its Energy.
  if (open.dropChance && roll(state.rng, open.dropChance)) {
    pushEvent(state, {
      kind: 'scavenge',
      hikerId: hiker.id,
      tileId: open.tileId,
      card: card.type,
      resources: [],
      dropped: true,
    });
    close();
    payCost(state, hiker, { appetite: 0, energy: base, morale: 0 }, 'Scavenge');
    // No lucky draw, but "every scavenge" XP still counts (the Textbook).
    gainXp(state, hiker, 0, 'scavenge', 'Scavenged', { repeat: !first });
    if (first) {
      fireScavenged(state, hiker, { tileId: open.tileId });
      fireAction(state, hiker, { kind: 'scavenge', role: 'actor', tileId: open.tileId });
    }
    return;
  }

  // Bonus resources are more of the first resource taken (Copier, Copydog).
  const firstResource = gains.resources[0];
  const all = firstResource
    ? [...gains.resources, ...Array.from({ length: bonus.count }, () => firstResource)]
    : gains.resources;
  const room = Math.max(0, resourceLimit(state, hiker) - resourceCount(hiker));
  const kept = all.slice(0, room);
  const bonusKept = Math.max(0, kept.length - gains.resources.length);
  for (const r of kept) hiker.inventory.resources[r] = (hiker.inventory.resources[r] ?? 0) + 1;
  const caps = gainCaps(state, gains.caps);
  for (const itemId of gains.items) {
    // An item card keeps the Quality it was dealt with (a find's rolls now, with any bonus).
    const plus = card.itemQuality === undefined ? (dec5.itemQualityPlus ?? 0) : 0;
    const quality = plus
      ? (Math.min(5, rollQuality(state.rng) + plus) as Quality)
      : card.itemQuality;
    hiker.inventory.bag.push(
      makeItem(state, itemId, { prefix: 'found', ...(quality ? { quality } : {}) }),
    );
  }
  // Truffle Hunter II (Dec 5): Appetite after taking Mushrooms.
  for (const b of bonuses)
    if (b.appetite) changeStat(state, hiker, 'appetite', b.appetite, b.source);

  const nodes: NodeType[] = [];
  if (card.node) {
    // One bar: the card's drain, a Bounty's extra, and bonus resources a hiker
    // chooses to take. A Mixed card drains once. TODO(wyatt): first guess.
    // Burned (the Nightmare Lands; 56, section 10.2): that much again, before the rest;
    // Custom's Burned Woods in every biome (9.7).
    const base =
      (def.drain + (card.bounty ? BALANCE.abundance.bountyExtraDrain : 0) + bonusKept) *
      scavengeDrainOf(state);
    // Eco-conscious: the first scavenge each day drains less.
    const drain = computeCost(
      state,
      [hiker],
      {
        key: 'scavenge.drain',
        actorId: hiker.id,
        subjectId: hiker.id,
        role: 'actor',
        phase: state.phase,
      },
      base,
    );
    // Delicate (42-phase-12e.md, section 20): a chance it doesn't drop, and (II) rises instead.
    const keep = drain > 0 ? keepsAbundance(state, hiker) : undefined;
    if (keep && (keep.chance >= 1 || roll(state.rng, keep.chance))) {
      if (keep.rise) changeAbundance(state, keep.rise);
      pushEvent(state, {
        kind: 'trait',
        hikerId: hiker.id,
        trait: keep.source,
        text: keep.rise
          ? `Abundance went up by ${keep.rise} instead of dropping.`
          : 'Abundance didn’t drop.',
      });
    } else changeAbundance(state, -drain);
    nodes.push(card.node);
  }
  if (card.node2) nodes.push(card.node2);
  state.scavengedToday.push({ hikerId: hiker.id, tileId: open.tileId, nodes, phase: state.phase });

  pushEvent(state, {
    kind: 'scavenge',
    hikerId: hiker.id,
    tileId: open.tileId,
    card: card.type,
    resources: kept,
    ...(caps ? { caps } : {}),
    ...(gains.items.length ? { items: gains.items } : {}),
    ...(kept.length < all.length ? { left: all.length - kept.length } : {}),
    ...(bonusKept ? { bonus: bonusKept } : {}),
    ...(card.empty ? { empty: true as const } : {}),
  });
  close();
  payCost(state, hiker, { appetite: bonus.appetite, energy: base, morale: 0 }, 'Scavenge');
  noteScavenged(state, hiker, kept);
  // A lucky draw (anything rarer than common) is worth XP (action XP, under the row rule).
  const lucky = card.rarity !== 'common' && !card.empty;
  gainXp(
    state,
    hiker,
    lucky ? BALANCE.xp.luckyDraw : 0,
    'scavenge',
    lucky ? 'A lucky draw' : 'Scavenged',
    {
      repeat: !first,
    },
  );
  // After scavenging: Pockets, Generous, and Dog Mom on the tile.
  if (first) {
    const node = card.node ? { node: card.node } : {};
    fireScavenged(state, hiker, { tileId: open.tileId, ...node });
    fireAction(state, hiker, { kind: 'scavenge', role: 'actor', tileId: open.tileId, ...node });
  }
}

/** How many bonus resources a take gets, and the Appetite they cost. */
export function bonusTaken(
  offers: readonly ScavengeBonusOffer[],
  paidWanted: number,
  hasResource: boolean,
): { count: number; appetite: number } {
  if (!hasResource) return { count: 0, appetite: 0 };
  let count = 0;
  let appetite = 0;
  let wanted = Math.max(0, paidWanted);
  for (const o of offers) {
    if (o.appetiteEach === 0) {
      count += o.count;
      continue;
    }
    const n = Math.min(o.count, wanted);
    wanted -= n;
    count += n;
    appetite += n * o.appetiteEach;
  }
  return { count, appetite };
}
