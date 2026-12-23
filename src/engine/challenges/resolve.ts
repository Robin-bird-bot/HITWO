/**
 * Paying for a challenge, or taking its penalty (04-challenges.md, "How to
 * read a challenge"; Challenge.dc.html and ChallengeParty.dc.html).
 *
 * - A party challenge has one section, and anyone on the tile can chip in.
 * - An each-hiker challenge has a section for each hiker it judges. Other
 *   hikers on the tile can still hand things in for them (the mockup's
 *   "Finnegan or Cody can add a Fish").
 * - One resolveChallenge action carries every section: pay or not, which cost
 *   option, and each gift (who gave which resource, item, caps or stat
 *   points). It's all checked before anything is spent.
 * - Passing earns XP (passXpPerTier × the tier it played at); failing applies
 *   the penalty to that hiker, or to every hiker on the tile for a party card.
 * - On a challenge space (or an extreme one), the hikers who passed get the
 *   reward crates next (crates.ts; 49-tutorial-gallery-and-rewards.md, section 6).
 */
import { gainXp } from '../xp';
import { noteGone } from '../items/gone';
import { BALANCE } from '../../config/balance';
import { ITEMS } from '../../content';
import { CARDS } from '../../content/challenges';
import { categoriesOf, RESOURCES, type CategoryId } from '../../content/resources';
import { resourceCount } from '../inventory';
import { cardSource } from '../injuries';
import { pushEvent } from '../log';
import { changeStat } from '../stats';
import type {
  Action,
  ChallengePaid,
  EquipSlot,
  ChallengeSection,
  GameState,
  Gift,
  Hiker,
  HikerId,
  ItemInstance,
  OpenChallenge,
  ResourceId,
  StatName,
} from '../types';
import { roll } from '../rng';
import { countChallenge } from '../counters';
import { countBeaten } from '../stampCounts';
import { earnFreeMove } from '../items/freeMoves';
import { durabilityLeft, qualityOf, usesLeftOf } from '../items/make';
import { valueAt } from '../items/quality';
import { loseDurability, loseUses } from '../items/wear';
import {
  applyEffects,
  foodCarried,
  immovable,
  type EffectResult,
  type Shortfall,
} from './applyEffects';
import { pickVersion } from './pool';
import { offerCrates } from './crates';
import { openNext, revealTile } from './reveal';
import { riskReading, riskSpendFits, type RiskReading } from './risk';
import { amount, chanceOf } from './rolls';
import { openCardOf } from './woodsMonster';
import type { ChallengeDef, Effect, Requirement, ResourceFilter, Who } from './types';
import {
  challengeStays,
  fireChallengeBeaten,
  fireChallengeResult,
  hikerHas,
  challengeEase,
} from '../effects';
import { CONDITIONS } from '../../content/conditions';

type ResolveAction = Extract<Action, { type: 'resolveChallenge' }>;

const STAT_WORD: Record<StatName, string> = {
  energy: 'Energy',
  appetite: 'Appetite',
  morale: 'Morale',
};

/**
 * The open card, if it's one the pop-up resolves (not a Trial). The Woods
 * Monster's carries the punishment of the card he replaced (53-dec-7, section 17).
 */
export function openCardDef(open: OpenChallenge): ChallengeDef | undefined {
  const card = openCardOf(open);
  return card && card.kind !== 'trial' ? card : undefined;
}

/**
 * The hikers it opened for who are still on the tile. The Woods Monster's
 * are the party's active hikers, on any tile (84, section 3.1).
 */
export function challengeHikers(state: GameState, open: OpenChallenge): Hiker[] {
  // Airlift picks hikers on any tile.
  if (openCardDef(open)?.anyTile) return state.hikers.filter((h) => h.status !== 'abandoned');
  return open.hikerIds
    .map((id) => state.hikers.find((h) => h.id === id))
    .filter(
      (h): h is Hiker =>
        !!h && (h.tileId === open.tileId || !!open.replaced) && h.status !== 'abandoned',
    );
}

const wearsClothes = (h: Hiker) =>
  Object.values(h.inventory.equipped).some((i) => i && ITEMS[i.itemId]?.type === 'clothes');

function whoMatches(who: Who, h: Hiker): boolean {
  switch (who) {
    case 'all':
      return true;
    case 'noClothing':
      return !wearsClothes(h);
    case 'wearingClothes':
      return wearsClothes(h);
    case 'carryingFood':
      return foodCarried(h) > 0;
  }
}

/** The pop-up's sections: one for the party, or one per hiker it judges. */
export function challengeSections(state: GameState, open: OpenChallenge): { hikerId?: HikerId }[] {
  const card = openCardDef(open);
  if (!card) return [];
  const here = challengeHikers(state, open);
  if (card.scope === 'party') return here.length ? [{}] : [];
  if (card.scope === 'select' || card.scope === 'one') return here.map((h) => ({ hikerId: h.id }));
  return here.filter((h) => whoMatches(card.who ?? 'all', h)).map((h) => ({ hikerId: h.id }));
}

/**
 * The resources a cost is judged on (24-challenges-reset.md, section 3):
 * "your most", "your singles" and "your big stacks" are the judged hiker's
 * (a section's), or the party's on this tile for a party card.
 */
export function judgedPack(
  state: GameState,
  open: OpenChallenge,
  hikerId?: HikerId,
): Partial<Record<ResourceId, number>> {
  const here = challengeHikers(state, open);
  const who = hikerId ? here.filter((h) => h.id === hikerId) : here;
  const out: Partial<Record<ResourceId, number>> = {};
  for (const h of who) {
    for (const [id, n] of Object.entries(h.inventory.resources)) {
      if ((n ?? 0) > 0) out[id as ResourceId] = (out[id as ResourceId] ?? 0) + (n ?? 0);
    }
  }
  return out;
}

/** The resources a "most", "singles" or "big stacks" cost takes, for the judged hiker (or party). */
export function judgedIds(
  state: GameState,
  open: OpenChallenge,
  req: Extract<Requirement, { kind: 'resources' }>,
  hikerId?: HikerId,
): ResourceId[] | undefined {
  if (!req.most && !req.singles && !req.bigStacks) return undefined;
  const pack = Object.entries(judgedPack(state, open, hikerId)) as [ResourceId, number][];
  if (req.singles) return pack.filter(([, n]) => n === 1).map(([id]) => id);
  if (req.bigStacks) return pack.filter(([, n]) => n >= 3).map(([id]) => id);
  const top = Math.max(0, ...pack.map(([, n]) => n));
  return top ? pack.filter(([, n]) => n === top).map(([id]) => id) : [];
}

/** Can these resources each come from a different category (Mixed bag)? A small matching. */
export function differentCategories(ids: readonly ResourceId[]): boolean {
  const taken = new Map<CategoryId, number>();
  const place = (k: number, seen: Set<CategoryId>): boolean => {
    for (const c of categoriesOf(ids[k]!)) {
      if (seen.has(c)) continue;
      seen.add(c);
      const was = taken.get(c);
      if (was === undefined || place(was, seen)) {
        taken.set(c, k);
        return true;
      }
    }
    return false;
  };
  return ids.every((_, k) => place(k, new Set()));
}

/** How many of a requirement a section needs (a Y uses that section's hiker). */
export function requirementNeed(
  state: GameState,
  open: OpenChallenge,
  req: Requirement,
  hikerId?: HikerId,
): number {
  const here = challengeHikers(state, open);
  const hiker = hikerId ? here.find((h) => h.id === hikerId) : undefined;
  const ctx = { rolls: open.rolls, onTile: here, foodCarried, ...(hiker ? { hiker } : {}) };
  // Easy Mode: someone on the tile makes each thing it asks for cost less.
  // TODO(wyatt): 1 less of each thing a cost asks for, not 1 less overall.
  const ease = challengeEase(state, open.tileId);
  switch (req.kind) {
    case 'resources': {
      // Singles and big stacks: one of each (at least 1: with none, nothing fits it).
      const ids = req.singles || req.bigStacks ? judgedIds(state, open, req, hikerId) : undefined;
      if (ids) return Math.max(1, ids.length - ease);
      return Math.max(0, (req.fromEach ? here.length : amount(req.count, ctx)) - ease);
    }
    case 'carryLimit':
      return hiker ? Math.max(0, resourceCount(hiker) - req.max) : 0;
    default:
      return Math.max(0, amount(req.count, ctx) - ease);
  }
}

/** Does a resource fit a requirement's filter? Fox's are the ones it rolled. */
export function resourceFits(
  filter: ResourceFilter | undefined,
  id: ResourceId,
  open: Pick<OpenChallenge, 'rolls'>,
): boolean {
  if (!filter) return true;
  if (filter.randomOf) return open.rolls.options?.includes(id) ?? false;
  const def = RESOURCES.find((r) => r.id === id);
  if (filter.ids && !filter.ids.includes(id)) return false;
  if (filter.nodes && (!def || !filter.nodes.includes(def.node))) return false;
  if (filter.categories && !categoriesOf(id).some((c) => filter.categories!.includes(c)))
    return false;
  return true;
}

/** Can this gift go into this requirement at all (whatever the count)? */
export function giftFits(
  state: GameState,
  open: OpenChallenge,
  req: Requirement,
  gift: Gift,
  hikerId?: HikerId,
): boolean {
  const here = challengeHikers(state, open);
  if (gift.kind !== 'caps' && !here.some((h) => h.id === gift.from)) return false;
  switch (req.kind) {
    case 'resources': {
      if (gift.kind !== 'resource' || !resourceFits(req.filter, gift.resource, open)) return false;
      const ids = judgedIds(state, open, req, hikerId);
      return !ids || ids.includes(gift.resource);
    }
    case 'carryLimit':
      // Rocky Path: a hiker sheds their own extra resources.
      return gift.kind === 'resource' && gift.from === hikerId;
    case 'items': {
      if (gift.kind !== 'item') return false;
      const item = here
        .find((h) => h.id === gift.from)
        ?.inventory.bag.find((i) => i.uid === gift.uid);
      const type = item && ITEMS[item.itemId]?.type;
      if (req.itemIds) return !!item && req.itemIds.includes(item.itemId);
      return !!type && (!req.itemTypes || req.itemTypes.includes(type));
    }
    case 'caps':
      return gift.kind === 'caps';
    case 'stat':
      return gift.kind === 'stat' && req.stats.includes(gift.stat);
    case 'durability': {
      if (gift.kind !== 'durability') return false;
      // A hiker's own section takes durability from the clothes they're wearing.
      if (hikerId && gift.from !== hikerId) return false;
      const h = here.find((x) => x.id === gift.from);
      const slot = (Object.keys(h?.inventory.equipped ?? {}) as EquipSlot[]).find(
        (k) => h?.inventory.equipped[k]?.uid === gift.uid,
      );
      const item = slot && h?.inventory.equipped[slot];
      if (!item || ITEMS[item.itemId]?.type !== 'clothes') return false;
      return !req.slot || slot === req.slot;
    }
    case 'toolUse': {
      if (gift.kind !== 'toolUse') return false;
      const item = here
        .find((h) => h.id === gift.from)
        ?.inventory.bag.find((i) => i.uid === gift.uid);
      return !!item && ITEMS[item.itemId]?.type === 'tool';
    }
  }
}

/** A worn clothing item, by uid. */
function wornItem(h: Hiker | undefined, uid: string): ItemInstance | undefined {
  return Object.values(h?.inventory.equipped ?? {}).find((i) => i?.uid === uid);
}

export const giftCount = (g: Gift): number => (g.kind === 'item' ? 1 : g.count);

/** Why these gifts don't pay this option, or undefined when they pay it exactly. */
export function optionShortfall(
  state: GameState,
  open: OpenChallenge,
  option: number,
  gifts: readonly Gift[],
  hikerId?: HikerId,
): string | undefined {
  const reqs = openCardDef(open)?.cost[option];
  if (!reqs) return 'Pick a way to pay.';
  if (gifts.some((g) => !reqs[g.req]))
    return 'Something was handed in that this cost doesn’t ask for.';
  for (const [i, req] of reqs.entries()) {
    const mine = gifts.filter((g) => g.req === i);
    if (mine.some((g) => !giftFits(state, open, req, g, hikerId))) {
      return 'Something handed in doesn’t fit that space.';
    }
    const need = requirementNeed(state, open, req, hikerId);
    const got = mine.reduce((n, g) => n + giftCount(g), 0);
    if (got < need) return `Needs ${need - got} more.`;
    if (got > need) return 'That’s more than it asks for.';
    if (req.kind === 'resources' && (req.same || req.most)) {
      const kinds = new Set(mine.map((g) => (g.kind === 'resource' ? g.resource : '')));
      if (kinds.size > 1) return 'Those all have to be the same resource.';
    }
    if (
      req.kind === 'resources' &&
      (req.distinct || req.singles || req.bigStacks || req.mixedBag)
    ) {
      const kinds = mine.map((g) => (g.kind === 'resource' ? g.resource : ''));
      const counts = new Map<string, number>();
      for (const g of mine)
        if (g.kind === 'resource') counts.set(g.resource, (counts.get(g.resource) ?? 0) + g.count);
      if ([...counts.values()].some((n) => n > 1) || new Set(kinds).size < kinds.length)
        return 'Each one has to be a different resource.';
      if (req.mixedBag && !differentCategories([...counts.keys()] as ResourceId[]))
        return 'Each one has to come from a different category.';
    }
    if (req.kind === 'durability' && req.oneItem) {
      const items = new Set(mine.map((g) => (g.kind === 'durability' ? g.uid : '')));
      if (items.size > 1) return 'All of it has to come from one clothing item.';
    }
    if (req.kind === 'resources' && req.fromEach) {
      const givers = mine.map((g) => (g.kind === 'resource' ? g.from : ''));
      if (challengeHikers(state, open).some((h) => !givers.includes(h.id))) {
        return 'Each hiker on the tile gives one.';
      }
    }
  }
  return undefined;
}

/** Whether the givers still have everything handed in, across every section. */
function ledgerProblem(
  state: GameState,
  open: OpenChallenge,
  sections: readonly ChallengeSection[],
): string | undefined {
  const here = challengeHikers(state, open);
  const resources = new Map<string, number>();
  const stats = new Map<string, number>();
  const items = new Set<string>();
  const points = new Map<
    string,
    { from: HikerId; uid: string; n: number; kind: 'durability' | 'toolUse' }
  >();
  let caps = 0;
  for (const g of sections.flatMap((s) => s.gifts)) {
    if (g.kind !== 'item' && (!Number.isInteger(g.count) || g.count < 1)) {
      return 'Hand things in one at a time.';
    }
    switch (g.kind) {
      case 'resource': {
        const key = `${g.from}|${g.resource}`;
        resources.set(key, (resources.get(key) ?? 0) + g.count);
        break;
      }
      case 'stat': {
        const key = `${g.from}|${g.stat}`;
        stats.set(key, (stats.get(key) ?? 0) + g.count);
        break;
      }
      case 'item': {
        if (items.has(g.uid)) return 'That item was handed in twice.';
        items.add(g.uid);
        const h = here.find((x) => x.id === g.from);
        if (!h?.inventory.bag.some((i) => i.uid === g.uid)) return 'That item isn’t in their bag.';
        break;
      }
      case 'caps':
        caps += g.count;
        break;
      case 'durability':
      case 'toolUse': {
        const key = `${g.kind}|${g.uid}`;
        const was = points.get(key);
        points.set(key, { from: g.from, uid: g.uid, kind: g.kind, n: (was?.n ?? 0) + g.count });
        break;
      }
    }
  }
  for (const p of points.values()) {
    const h = here.find((x) => x.id === p.from);
    if (!h) return 'Only hikers on this tile can hand things in.';
    if (p.kind === 'durability') {
      const item = wornItem(h, p.uid);
      if (!item) return `${h.name} isn’t wearing that.`;
      if (durabilityLeft(item) < p.n)
        return `That clothing item doesn’t have ${p.n} durability left.`;
    } else {
      const item = h.inventory.bag.find((i) => i.uid === p.uid);
      if (!item) return 'That tool isn’t in their bag.';
      if (usesLeftOf(item) < p.n) return `That tool doesn’t have ${p.n} uses left.`;
    }
  }
  for (const [key, n] of resources) {
    const [from, id] = key.split('|') as [HikerId, ResourceId];
    const h = here.find((x) => x.id === from);
    if (!h) return 'Only hikers on this tile can hand things in.';
    if ((h.inventory.resources[id] ?? 0) < n) {
      const name = RESOURCES.find((r) => r.id === id)?.name ?? id;
      return `${h.name} doesn’t have ${n} ${name}.`;
    }
  }
  for (const [key, n] of stats) {
    const [from, stat] = key.split('|') as [HikerId, StatName];
    const h = here.find((x) => x.id === from);
    if (!h) return 'Only hikers on this tile can hand things in.';
    if (stat === 'morale' && h.stats.morale <= 0) return `Morale 0: ${h.name} can’t give Morale.`;
    if (h.stats[stat] < n) return `${h.name} doesn’t have ${n} ${STAT_WORD[stat]}.`;
  }
  if (caps > state.caps) return 'The party purse doesn’t have that many caps.';
  return undefined;
}

/** Cards a Harness can save: plain challenges that pass or fail. */
function harnessWorks(card: ChallengeDef): boolean {
  return (
    card.kind === 'challenge' &&
    !card.risk &&
    !card.spendAny &&
    !card.buttons &&
    card.scope !== 'select' &&
    card.scope !== 'one'
  );
}

/**
 * The Harness that could turn this section's fail into a pass: the section's
 * hiker's, or (a party section) anyone's here, with enough durability left.
 */
export function harnessFor(
  state: GameState,
  open: OpenChallenge,
  hikerId?: HikerId,
): { hiker: Hiker; item: ItemInstance; cost: number } | undefined {
  const card = openCardDef(open);
  if (!card || !harnessWorks(card)) return undefined;
  const who = challengeHikers(state, open).filter((h) => !hikerId || h.id === hikerId);
  for (const hiker of who) {
    const item = hiker.inventory.equipped.body;
    const def = item && ITEMS[item.itemId];
    if (!item || !def?.harness) continue;
    const cost = valueAt(def.values?.[def.harness], qualityOf(item));
    if (durabilityLeft(item) >= cost) return { hiker, item, cost };
  }
  return undefined;
}

export function validateResolve(state: GameState, action: ResolveAction): string | undefined {
  const open = state.challenge;
  if (!open) return 'There’s no challenge to finish.';
  const card = openCardDef(open);
  if (!card) return 'That card can’t be finished here.';
  if (open.alternative) return 'Pick one of the two challenges first.';
  const expected = challengeSections(state, open);
  const answered = (hikerId?: HikerId) =>
    action.sections.filter((s) => s.hikerId === hikerId).length === 1;
  if (action.sections.length !== expected.length || !expected.every((e) => answered(e.hikerId))) {
    return 'Every part of the challenge needs an answer.';
  }
  if (card.risk) return riskProblem(state, open, card, action.sections);
  if (card.spendAny) return spendAnyProblem(state, open, card, action.sections);
  if (card.buttons && action.sections.some((s) => s.gifts.length)) {
    return 'Nothing is handed in here: use the buttons.';
  }
  const picked = action.sections.filter((s) => s.pay);
  if (card.scope === 'one' && picked.length > 1) return 'Only one hiker can take this.';
  if (card.moves) {
    for (const s of picked) {
      const h = state.hikers.find((x) => x.id === s.hikerId);
      if (h && immovable(h)) return `${h.name} can’t be moved right now.`;
    }
  }
  const harnesses = new Set<string>();
  for (const s of action.sections) {
    if (s.harness) {
      if (s.pay || s.gifts.length) return 'A Harness passes without paying anything.';
      const h = harnessFor(state, open, s.hikerId);
      if (!h) return 'No Harness here can do that.';
      // One Harness saves one fail.
      if (harnesses.has(h.item.uid)) return `${h.hiker.name}’s Harness can only save one fail.`;
      harnesses.add(h.item.uid);
      continue;
    }
    if (!s.pay) {
      if (s.gifts.length) return 'Nothing is spent when taking the penalty.';
      continue;
    }
    if (s.option === undefined) {
      // A free card (most opportunities): nothing to hand in.
      if (card.cost.length === 0 && s.gifts.length === 0) continue;
      return 'Pick a way to pay.';
    }
    const short = optionShortfall(state, open, s.option, s.gifts, s.hikerId);
    if (short) return short;
  }
  return ledgerProblem(state, open, action.sections);
}

/** Spend any amount (Citro Tub, Hikers Exchange…): only the kind the card takes, up to its limit. */
function spendAnyProblem(
  state: GameState,
  open: OpenChallenge,
  card: ChallengeDef,
  sections: readonly ChallengeSection[],
): string | undefined {
  const spend = card.spendAny;
  if (!spend) return undefined;
  const here = challengeHikers(state, open);
  for (const s of sections) {
    for (const g of s.gifts) {
      if (g.kind === 'caps') return 'That can’t be spent on this.';
      if (s.hikerId && g.from !== s.hikerId) return 'Each hiker can only spend what they carry.';
      if (!here.some((h) => h.id === g.from)) return 'Only hikers on this tile can hand things in.';
      const what = spend.what;
      const fits =
        ('toolUses' in what && g.kind === 'toolUse') ||
        ('stat' in what && g.kind === 'stat' && g.stat === what.stat) ||
        ('resources' in what && g.kind === 'resource') ||
        ('items' in what &&
          g.kind === 'item' &&
          ITEMS[
            here.find((h) => h.id === g.from)?.inventory.bag.find((i) => i.uid === g.uid)?.itemId ??
              ''
          ]?.type === what.items);
      if (!fits) return 'That can’t be spent on this.';
    }
    const units = s.gifts.reduce((n, g) => n + giftCount(g), 0);
    if (spend.max !== undefined && units > spend.max) return `At most ${spend.max}.`;
  }
  return ledgerProblem(state, open, sections);
}

/** A Risk challenge: each hiker may spend only their own things, and only what the card allows. */
function riskProblem(
  state: GameState,
  open: OpenChallenge,
  card: ChallengeDef,
  sections: readonly ChallengeSection[],
): string | undefined {
  const here = challengeHikers(state, open);
  for (const s of sections) {
    const h = here.find((x) => x.id === s.hikerId);
    if (!h) return 'Every part of the challenge needs an answer.';
    for (const g of s.gifts) {
      if (g.kind === 'caps' || g.kind === 'stat' || g.from !== h.id) {
        return 'Each hiker can only spend what they carry.';
      }
      if (!riskSpendFits(card, h, g, open.rolls)) return 'That can’t be spent on this.';
    }
  }
  return ledgerProblem(state, open, sections);
}

function paidBy(here: readonly Hiker[], gifts: readonly Gift[]): ChallengePaid {
  const paid: ChallengePaid = { resources: [], items: [], caps: 0, stats: {} };
  for (const g of gifts) {
    if (g.kind === 'resource') for (let i = 0; i < g.count; i++) paid.resources.push(g.resource);
    if (g.kind === 'caps') paid.caps += g.count;
    if (g.kind === 'stat') paid.stats[g.stat] = (paid.stats[g.stat] ?? 0) + g.count;
    if (g.kind === 'durability') paid.durability = (paid.durability ?? 0) + g.count;
    if (g.kind === 'toolUse') paid.toolUses = (paid.toolUses ?? 0) + g.count;
    if (g.kind === 'item') {
      const item = here.find((h) => h.id === g.from)?.inventory.bag.find((i) => i.uid === g.uid);
      if (item) paid.items.push(item.itemId);
    }
  }
  return paid;
}

/** Stat costs paid for a challenge carry this cause, so the log can fold them in. */
export const paidCause = (cardName: string) => `${cardName}: paid`;

function spend(state: GameState, here: readonly Hiker[], gifts: readonly Gift[], cause: string) {
  for (const g of gifts) {
    if (g.kind === 'caps') {
      state.caps -= g.count;
      continue;
    }
    const h = here.find((x) => x.id === g.from);
    if (!h) continue;
    if (g.kind === 'resource') {
      const left = (h.inventory.resources[g.resource] ?? 0) - g.count;
      if (left > 0) h.inventory.resources[g.resource] = left;
      else delete h.inventory.resources[g.resource];
    } else if (g.kind === 'item') {
      const paid = h.inventory.bag.find((i) => i.uid === g.uid);
      h.inventory.bag = h.inventory.bag.filter((i) => i.uid !== g.uid);
      // TODO(wyatt): an item paid to a challenge counts as lost for Rocco's Boutique.
      if (paid) noteGone(state, paid.itemId);
    } else if (g.kind === 'durability') {
      const item = wornItem(h, g.uid);
      if (item) loseDurability(state, h, item, g.count, cause, { spent: true });
    } else if (g.kind === 'toolUse') {
      const item = h.inventory.bag.find((i) => i.uid === g.uid);
      if (item) loseUses(state, h, item, g.count, cause);
    } else {
      changeStat(state, h, g.stat, -g.count, cause);
    }
  }
}

export function applyResolve(state: GameState, action: ResolveAction): void {
  const open = state.challenge;
  const card = open && openCardDef(open);
  if (!open || !card) throw new Error('applyResolve: no challenge open');
  const here = challengeHikers(state, open);
  // A Harness turns a fail into a pass.
  const passes = (s: ChallengeSection) => s.pay || !!s.harness;
  // Opportunities and Risk challenges have no pass or fail, so no XP.
  const xp =
    card.kind === 'challenge' && !card.risk ? BALANCE.challenges.passXpPerTier * open.tier : 0;
  const targetsOf = (s: ChallengeSection) =>
    s.hikerId ? here.filter((h) => h.id === s.hikerId) : here;
  const shortfall = shortfallFor(card, open);
  const run = (targets: Hiker[], risk?: number) => ({
    card,
    source: cardSource(card),
    tileId: open.tileId,
    targets,
    onTile: here,
    rolls: open.rolls,
    tier: open.shownTier ?? open.tier,
    ...(shortfall ? { shortfall } : {}),
    ...(risk !== undefined ? { risk } : {}),
  });

  // Risk: work out each hiker's danger from what they'll have left, then roll.
  const readings = card.risk
    ? action.sections.map((s) => {
        const h = here.find((x) => x.id === s.hikerId);
        return h ? riskReading(card, open.rolls, h, s.gifts) : undefined;
      })
    : [];
  const outcomes = readings.map((r) => (r ? rollRisk(state, r) : undefined));
  // The reward crates' pickers (49, section 6): every hiker who passed a card that passes or fails.
  const crated =
    card.kind === 'challenge' && !card.risk && !card.spendAny && card.scope !== 'select'
      ? action.sections.filter(passes).flatMap((s) => targetsOf(s).map((h) => h.id))
      : [];

  // The log line first, so the effects that follow read in order.
  pushEvent(state, {
    kind: 'challenge',
    cardId: card.id,
    tileId: open.tileId,
    party: card.scope === 'party',
    results: action.sections.map((s, i) => {
      const reading = readings[i];
      const outcome = outcomes[i];
      return {
        ...(s.hikerId ? { hikerId: s.hikerId } : {}),
        passed: card.risk ? !outcome?.hit : passes(s),
        ...(s.harness ? { harness: true as const } : {}),
        ...((s.pay || card.risk) && s.gifts.length ? { paid: paidBy(here, s.gifts) } : {}),
        ...(passes(s) && xp ? { xp } : {}),
        ...(reading && outcome
          ? { risk: { kind: reading.kind, value: outcome.value, hit: outcome.hit } }
          : {}),
      };
    }),
  });

  for (const s of action.sections) {
    if (s.pay || card.risk) spend(state, here, s.gifts, paidCause(card.name));
    // The Harness pays with its durability.
    const h = s.harness ? harnessFor(state, open, s.hikerId) : undefined;
    if (h) loseDurability(state, h.hiker, h.item, h.cost, 'Harness');
  }

  const entered: EffectResult['entered'] = [];
  const triggers: EffectResult['triggers'] = [];
  const take = (r: EffectResult) => {
    entered.push(...r.entered);
    triggers.push(...r.triggers);
  };
  // Alpha Dog: the hiker who led the group here takes the challenge's harm (negative
  // conditions and injuries) instead of the others. TODO(wyatt): they take it once, not once
  // for each hiker it would have hit.
  const leader = here.find((h) => h.id === open.leaderId && hikerHas(state, h, 'takesGroupHarm'));
  let harmTaken = false;
  const hurt = (targets: Hiker[], effects: readonly Effect[], risk?: number) => {
    if (!leader) {
      take(applyEffects(state, run(targets, risk), effects));
      return;
    }
    const harm = effects.filter(isHarm);
    const rest = effects.filter((e) => !isHarm(e));
    if (rest.length) take(applyEffects(state, run(targets, risk), rest));
    if (!harm.length || harmTaken) return;
    harmTaken = true;
    take(applyEffects(state, run([leader], risk), harm));
  };
  // Everyone here faced a challenge today (Thrill-Seeker's "no challenge the day before").
  if (card.kind === 'challenge') for (const h of here) h.lastChallengeDay = state.day;
  // The score's challenges beaten so far: the stamps count this one if it's a first (74, section 3.4).
  const beatenBefore = state.score?.beaten ?? 0;
  // Passes and fails, for Wonder goals (not Risk challenges or opportunities).
  if (card.kind === 'challenge' && !card.risk) {
    for (const s of action.sections) {
      for (const h of targetsOf(s)) {
        countChallenge(state, h.id, passes(s));
        // Hiking Crocs: a free move after passing a challenge.
        if (passes(s)) earnFreeMove(state, h, 'afterChallenge');
      }
      // Thrill-Seeker and Soccer Mom: each section's pass or fail, once.
      fireChallengeResult(state, open.tileId, {
        passed: passes(s),
        hikerIds: targetsOf(s).map((h) => h.id),
      });
    }
  }
  // A Select card's chosen hikers act together (Secret Tunnel moves them to the same tile).
  const chosen = card.scope === 'select' ? action.sections.filter((s) => s.pay) : [];
  if (chosen.length && card.reward?.length) {
    take(applyEffects(state, run(chosen.flatMap(targetsOf)), card.reward));
  }
  action.sections.forEach((s, i) => {
    const targets = targetsOf(s);
    if (card.spendAny) {
      spendAnyOutcome(state, card, open, s, here, take);
      return;
    }
    if (card.scope === 'select') return;
    if (card.risk) {
      const outcome = outcomes[i];
      if (outcome?.hit) hurt(targets, card.risk.outcome, outcome.amount);
      return;
    }
    if (passes(s)) {
      for (const h of targets) gainXp(state, h, xp, 'challenge', card.name);
      if (card.reward?.length) take(applyEffects(state, run(targets), card.reward));
    } else {
      hurt(targets, card.penalty);
    }
  });

  if (card.kind === 'challenge' && !card.risk) {
    const passedIds = action.sections.filter(passes).flatMap((s) => targetsOf(s).map((h) => h.id));
    keepIfItStays(state, open, card, passedIds);
    // Soccer Player (58, section 2): hikers who beat it.
    const tier = open.shownTier ?? open.tier;
    fireChallengeBeaten(state, { hikerIds: passedIds, tier, tileId: open.tileId });
    if ((state.score?.beaten ?? 0) > beatenBefore) countBeaten(state, tier, passedIds);
  }
  delete state.challenge;
  // A challenge space's crates come first; tiles landed on wait for them.
  offerCrates(state, open, crated);
  // Hikers moved onto tiles nobody had landed on: those open next.
  for (const e of entered) revealTile(state, e.tileId, e.hikerIds);
  // A card that starts another challenge here (Bear Country's Wildlife one).
  for (const t of triggers) {
    const ids = here.map((h) => h.id);
    state.challengeQueue = [
      ...(state.challengeQueue ?? []),
      { tileId: t.tileId, hikerIds: ids, forced: { tier: t.tier, node: t.node } },
    ];
  }
  openNext(state);
}

/**
 * A challenge its hikers' traits keep on the tile (Shifty: one Pepper faced
 * alone; 55-medium-fixes-caps-and-the-shop.md, section 31): its card goes
 * back, face up, for whoever comes next.
 */
export function keepIfItStays(
  state: GameState,
  open: OpenChallenge,
  card: ChallengeDef,
  passedIds: readonly HikerId[],
): void {
  const tile = state.section.tiles[open.tileId];
  if (!tile || tile.revealedCard || open.replaced) return;
  if (!challengeStays(state, { tileId: open.tileId, hikerIds: open.hikerIds, passedIds })) return;
  tile.revealedCard = {
    cardId: card.id,
    tier: open.tier,
    scale: open.scale,
    ...(open.shownTier ? { shownTier: open.shownTier } : {}),
    ...(open.version !== undefined ? { version: open.version } : {}),
  };
}

/**
 * The shortfall penalty's bookkeeping for a card on the list
 * (47-opportunities-and-new-challenges.md, section 1.2; it replaced the
 * backup rule): the challenge's shown tier, who's had the penalty, and who
 * the Energy floor has hurt this challenge.
 */
export function shortfallFor(
  card: ChallengeDef,
  open: Pick<OpenChallenge, 'tier' | 'shownTier'>,
): Shortfall | undefined {
  if (!card.backup) return undefined;
  return { tier: open.shownTier ?? open.tier, hit: new Set(), injured: new Set() };
}

/** What spending any amount gets (Nov 6 update, 2): per thing spent, per N spent, or by the stat left. */
function spendAnyOutcome(
  state: GameState,
  card: ChallengeDef,
  open: OpenChallenge,
  s: ChallengeSection,
  here: Hiker[],
  take: (r: EffectResult) => void,
): void {
  const spend = card.spendAny;
  if (!spend) return;
  const run = (h: Hiker) => ({
    card,
    source: cardSource(card),
    tileId: open.tileId,
    targets: [h],
    onTile: here,
    rolls: open.rolls,
  });
  const ctx = { rolls: open.rolls, onTile: here };
  // For each one spent, whoever spent it gets these.
  for (const g of s.gifts) {
    const giver = g.kind === 'caps' ? undefined : here.find((h) => h.id === g.from);
    if (!giver || !spend.each) continue;
    for (let i = 0; i < giftCount(g); i++) take(applyEffects(state, run(giver), spend.each));
  }
  const h = here.find((x) => x.id === s.hikerId);
  if (!h) return;
  const units = s.gifts.reduce((n, g) => n + giftCount(g), 0);
  // For every N spent, a chance (Abandoned Ranger Station).
  if (spend.every && units >= spend.every.n) {
    for (let i = 0; i < Math.floor(units / spend.every.n); i++) {
      if (roll(state.rng, chanceOf(spend.every.chance, ctx))) {
        take(applyEffects(state, run(h), spend.every.effects));
      }
    }
  }
  // By the stat left afterwards (Citro Tub), only if they spent some.
  // TODO(wyatt): does a hiker already at or under the line get it without spending?
  if (spend.thresholds && 'stat' in spend.what && units > 0) {
    const left = h.stats[spend.what.stat];
    for (const t of spend.thresholds) {
      if (left <= t.atMost) take(applyEffects(state, run(h), t.effects));
    }
  }
}

/** Rolls a hiker's danger: did it happen, and how much (a loss, or steps blown). */
function rollRisk(
  state: GameState,
  r: RiskReading,
): { hit: boolean; value: number; amount?: number } {
  switch (r.kind) {
    case 'chance':
      return { hit: roll(state.rng, r.value / 100), value: r.value };
    case 'threshold':
      return { hit: r.value >= 100, value: r.value };
    case 'loss':
      return { hit: r.value > 0, value: r.value, amount: r.value };
    case 'chain': {
      let steps = 0;
      for (const c of r.steps ?? []) {
        if (!roll(state.rng, c / 100)) break;
        steps += 1;
      }
      return { hit: steps > 0, value: steps, amount: steps };
    }
  }
}

type ChooseAction = Extract<Action, { type: 'chooseChallenge' }>;

export function validateChoose(state: GameState, action: ChooseAction): string | undefined {
  const open = state.challenge;
  if (!open?.alternative) return 'There’s nothing to choose between.';
  if (action.cardId !== open.cardId && action.cardId !== open.alternative.cardId) {
    return 'Pick one of the two challenges.';
  }
  return undefined;
}

/** Choice space: keep the challenge the party picked, with its own rolls. */
export function applyChoose(state: GameState, action: ChooseAction): void {
  const open = state.challenge;
  const other = open?.alternative;
  if (!open || !other) return;
  const over = action.cardId === open.cardId ? other.cardId : open.cardId;
  if (action.cardId === other.cardId) {
    open.cardId = other.cardId;
    open.rolls = other.rolls;
    // The first card's version isn't the other's: pick the other's own (49, section 8.2).
    delete open.version;
    const def = CARDS[other.cardId];
    const tile = state.section.tiles[open.tileId];
    if (def && def.kind !== 'trial' && tile) {
      const version = pickVersion(def, state, tile, open.shownTier ?? open.tier, state.rng);
      if (version !== undefined) open.version = version;
    }
  }
  delete open.alternative;
  pushEvent(state, { kind: 'challengeChosen', cardId: action.cardId, over });
}

/** An effect that harms a hiker: an injury or a negative condition (Alpha Dog takes these). */
function isHarm(e: Effect): boolean {
  if (e.op === 'injury' || e.op === 'randomCondition') return true;
  return e.op === 'condition' && CONDITIONS[e.id]?.kind === 'negative';
}
