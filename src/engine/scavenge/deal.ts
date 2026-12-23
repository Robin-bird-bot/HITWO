/**
 * Dealing scavenge cards. Each card is made in five steps:
 * 1. the node it comes from, weighted by how many of that node the tile has;
 * 2. its rarity, from Luck;
 * 3. its type, among the types of that rarity that can happen here (stepping
 *    down a rarity when none can);
 * 4. what's inside;
 * 5. for a resource card, whether it comes up Empty, from the biome's
 *    Abundance (Nov 14 update). Caps and item cards never do.
 */
import { BALANCE } from '../../config/balance';
import { emptyChance } from '../abundance';
import { ITEMS, SCAVENGE_CARDS, findableItems, type ScavengeCardDef } from '../../content';
import { rollQuality } from '../items/make';
import { hasQuality } from '../items/quality';
import { RESOURCES } from '../../content/resources';
import { int, pick, roll, shuffle, weightedPick } from '../rng';
import type { GuaranteedCard, ItemType } from '../effects';
import { NODE_TYPES } from '../types';
import type {
  NodeType,
  Rarity,
  ResourceId,
  RngState,
  ScavengeCard,
  ScavengeCardType,
  TileNode,
  WeatherId,
} from '../types';
import { rarityOdds, rollRarity, stepDown } from './rarity';

export interface DealInput {
  /** The tile's node spots (a double node is two spots). */
  nodes: readonly TileNode[];
  /** The biome's Abundance: it sets the chance a resource card is Empty. */
  abundance: number;
  luck: number;
  /** Scales every rarity above Common (the level's; 54, section 2). Missing: 1. */
  rarityMultiplier?: number;
  count: number;
  /** Multipliers on how likely each node is (Finder, Hound). */
  nodeWeight?: Partial<Record<NodeType, number>>;
  /** Multipliers on how likely each card type is (Archaeologist…). */
  typeWeight?: Partial<Record<ScavengeCardType, number>>;
  /** Multipliers on card types for cards from one node (Hound's ×2 results). */
  nodeTypeWeight?: Partial<Record<NodeType, Partial<Record<ScavengeCardType, number>>>>;
  /** Debug only: deal these types first, in order, where they can happen. */
  forceTypes?: readonly ScavengeCardType[];
  /** Percentage points added to each card's chance to be an Item find (Pirate). */
  itemPoints?: number;
  /** Items found come at this Quality (Pirate III). */
  itemQuality?: number;
  /**
   * The biome's tier weights that item finds are rolled on (37-item-tiers.md,
   * section 2: the shops' weights), or a set tier.
   */
  itemTier?: number | Readonly<Record<number, number>>;
  /** Multipliers on single resources, on cards of one resource (Swiss Army Knife). */
  resourceWeight?: Partial<Record<ResourceId, number>>;
  /** Cards dealt on top of `count`, of a set type and node (a Supply Map's Choice card). */
  extraCards?: readonly { type: ScavengeCardType; node: NodeType }[];
  /**
   * Cards the deal is sure to have (82-woods-monster-citro-tub-and-fixes.md,
   * section 6: a Pickaxe and its cousins): each one's node, which the tile may
   * not have, and the types it can be, by their usual odds. They take the first
   * cards' places, so the deal's size doesn't change, and they're never Empty.
   */
  guaranteed?: readonly GuaranteedCard[];
  /**
   * The weather (Phase 10.6): each resource card has this chance to be the
   * weather's node's resources instead, even on a tile without that node.
   */
  weatherSwap?: { weather: WeatherId; node: NodeType; chance: number };
  /** Caps cards give this many more (MBA II; Phase 10.7). */
  capsBonus?: number;
  /**
   * Each resource card's chance to become this resource, on a tile without its node (Furrager II).
   * `byNode`: on a card from another node (Survivalist II, Truffle Hunter).
   */
  resourceSwap?: { resource: ResourceId; chance: number; byNode?: true };
  /**
   * A card of only this resource comes as ×2 (this often) or ×3 (Furrager II).
   * With `chance`, only that often (Truffle Hunter III).
   */
  multiply?: { resource: ResourceId; x2: number; chance?: number };
  /** A Custom hike's items switched off: never found (56, section 9.6). */
  itemsOff?: readonly string[];
  /** Quality added to item cards' items, up to 5 (Archeologist II, Mother Nature). */
  itemQualityPlus?: number;
  /** Points added to a found item's chance to be a tier higher (Strong Starter II). */
  findHigher?: number;
  /** Each card's chance to come from a random node, any node; and what it then becomes (Lost). */
  lost?: { chance: number; becomes?: ScavengeCardType };
  /** Each Caps card rolls its caps twice and keeps the higher (MBA). */
  capsRollTwice?: true;
  /** Choice cards pick from all 16 resources, as Pick of the Wild (Little Labourer). */
  choiceWild?: true;
  /** A Choice card's or Pick of the Wild's resource comes more times over (Little Labourer II). */
  pickTimes?: { times: number; more: number };
}

interface Spot {
  node: NodeType;
  bounty: boolean;
  weight: number;
}

/** The resource node spots that can give a card, with how likely each is. */
export function scavengeSpots(input: Pick<DealInput, 'nodes' | 'nodeWeight'>): Spot[] {
  const spots: Spot[] = [];
  for (const n of input.nodes) {
    if (n.type === 'caps') continue;
    const weight = input.nodeWeight?.[n.type] ?? 1;
    if (weight > 0) spots.push({ node: n.type, bounty: !!n.bounty, weight });
  }
  return spots;
}

/** Whether this tile can give any card at all. */
export function canDeal(input: Pick<DealInput, 'nodes' | 'nodeWeight'>): boolean {
  return scavengeSpots(input).length > 0 || input.nodes.some((n) => n.type === 'caps');
}

export function dealCards(rng: RngState, input: DealInput): ScavengeCard[] {
  const cards = (input.guaranteed ?? [])
    .slice(0, input.count)
    .map((sure) => guaranteedCard(rng, input, sure));
  const first = cards.length;
  for (let i = first; i < input.count; i++) {
    cards.push(dealCard(rng, input, input.forceTypes?.[i - first]));
  }
  for (const extra of input.extraCards ?? []) {
    const spots = scavengeSpots(input).filter((s) => s.node === extra.node);
    const others = [...new Set(scavengeSpots(input).map((s) => s.node))].filter(
      (n) => n !== extra.node,
    );
    const card = contents(
      rng,
      SCAVENGE_CARDS[extra.type],
      extra.node,
      spots.some((s) => s.bounty),
      others,
      input.itemTier,
      input.resourceWeight,
      input.itemsOff,
      input.findHigher,
    );
    cards.push(maybeEmpty(rng, labouredPick(rng, card, input), input));
  }
  return cards;
}

/**
 * Little Labourer (85, section 4.2) on a card the hiker picks a resource from:
 * a Choice card becomes a Pick of the Wild, or what's picked comes ×2 (or ×3).
 * Rolled as it's dealt, so the card says what it gives (Claude's call).
 */
function labouredPick(
  rng: RngState,
  card: ScavengeCard,
  { choiceWild, pickTimes }: Pick<DealInput, 'choiceWild' | 'pickTimes'>,
): ScavengeCard {
  const choice = card.type === 'choice' || card.type === 'choiceX2';
  if (!card.pick || !(choice || card.type === 'pickOfTheWild')) return card;
  const out = { ...card, pick: { ...card.pick } };
  if (choiceWild && choice) {
    out.type = 'pickOfTheWild';
    out.pick.from = 'all';
  }
  if (pickTimes) out.pick.each *= pickTimes.times + (roll(rng, pickTimes.more) ? 1 : 0);
  return out;
}

/**
 * A card the deal is sure to have (82, section 6): this node's, whether or not
 * the tile has it. Its type is rolled as the usual draw would, among `types`
 * only: each rarity's odds at this Luck, shared by its types' weights. The
 * weather and Furrager can't turn it into another node's, and it's never Empty.
 */
function guaranteedCard(
  rng: RngState,
  input: DealInput,
  { node, types }: GuaranteedCard,
): ScavengeCard {
  const here = scavengeSpots({ nodes: input.nodes }).filter((s) => s.node === node);
  const bounty = here.some((s) => s.bounty);
  const odds = rarityOdds(input.luck, input.rarityMultiplier);
  const weightOf = (def: ScavengeCardDef) =>
    typeWeight(def, input, bounty, false) * (input.nodeTypeWeight?.[node]?.[def.id] ?? 1);
  const share = (rarity: Rarity) =>
    Object.values(SCAVENGE_CARDS)
      .filter((d) => d.rarity === rarity)
      .reduce((sum, d) => sum + weightOf(d), 0);
  const weights = types.map((t) => {
    const def = SCAVENGE_CARDS[t];
    const all = share(def.rarity);
    return { item: def, weight: all > 0 ? (odds[def.rarity] * weightOf(def)) / all : 0 };
  });
  // Every type's weight at 0 (something rules them all out): any of them.
  const any = weights.every((w) => w.weight <= 0);
  const def = weightedPick(rng, any ? weights.map((w) => ({ ...w, weight: 1 })) : weights);
  const card = contents(
    rng,
    def,
    node,
    bounty,
    [],
    input.itemTier,
    input.resourceWeight,
    input.itemsOff,
    input.findHigher,
  );
  return multiplied(rng, labouredPick(rng, card, input), input.multiply);
}

/** Caps cards and item cards are never Empty; every other card is a resource card. */
export function isResourceCard(type: ScavengeCardType): boolean {
  const def = SCAVENGE_CARDS[type];
  return def.id !== 'caps' && !def.itemType;
}

/**
 * A resource card may come up Empty: it shows nothing and gives nothing.
 * Low Abundance makes it likelier; the scavenger's Luck, less likely.
 */
function maybeEmpty(
  rng: RngState,
  card: ScavengeCard,
  { abundance, luck }: Pick<DealInput, 'abundance' | 'luck'>,
): ScavengeCard {
  if (isResourceCard(card.type) && roll(rng, emptyChance(abundance, luck))) card.empty = true;
  return card;
}

const resourcesOf = (node: NodeType) => RESOURCES.filter((r) => r.node === node).map((r) => r.id);
const ALL = RESOURCES.map((r) => r.id);

export function dealCard(rng: RngState, input: DealInput, forced?: ScavengeCardType): ScavengeCard {
  // Lost (42-phase-12e.md, section 20): the card comes from a random node, any node.
  if (!forced && input.lost && roll(rng, input.lost.chance)) {
    const node = pick(rng, NODE_TYPES);
    const { lost, ...rest } = input;
    const card = dealCard(rng, { ...rest, nodes: [{ type: node, revealed: true }] }, lost.becomes);
    card.lost = true;
    return card;
  }
  const card = labouredPick(
    rng,
    withCapsBonus(dealContents(rng, input, forced), input.capsBonus),
    input,
  );
  // MBA: a Caps card rolls twice and keeps the higher.
  if (input.capsRollTwice && card.caps !== undefined && !forced) {
    card.caps = Math.max(
      card.caps,
      int(rng, BALANCE.scavenge.caps.min, BALANCE.scavenge.caps.max) + (input.capsBonus ?? 0),
    );
  }
  // A card the debug panel asked for is never Empty, so it can be tried.
  if (forced && card.type === forced) return card;
  const swapped = resourceSwap(rng, weatherSwap(rng, card, input.weatherSwap), input);
  return maybeEmpty(rng, multiplied(rng, swapped, input.multiply), input);
}

/** MBA II: a Caps card gives more. */
function withCapsBonus(card: ScavengeCard, bonus = 0): ScavengeCard {
  if (bonus > 0 && card.caps !== undefined) card.caps += bonus;
  return card;
}

const RESOURCE_NODE = new Map(RESOURCES.map((r) => [r.id, r.node]));

/**
 * Furrager II (Phase 10.7): on a tile without the resource's node, each
 * resource card may become one of that resource.
 */
function resourceSwap(rng: RngState, card: ScavengeCard, input: DealInput): ScavengeCard {
  const swap = input.resourceSwap;
  const node = swap && RESOURCE_NODE.get(swap.resource);
  if (!swap || !node || !isResourceCard(card.type)) return card;
  const has = swap.byNode ? card.node === node : input.nodes.some((n) => n.type === node);
  if (has || !roll(rng, swap.chance)) return card;
  const out: ScavengeCard = { ...card, type: 'resource', node, resources: [swap.resource] };
  delete out.node2;
  delete out.pick;
  return out;
}

/** Furrager II: a card of only Fur comes as ×2 or ×3. */
function multiplied(rng: RngState, card: ScavengeCard, m: DealInput['multiply']): ScavengeCard {
  const r = card.resources;
  if (!m || !r?.length || !r.every((x) => x === m.resource)) return card;
  // Truffle Hunter III: only now and then.
  if (m.chance !== undefined && !roll(rng, m.chance)) return card;
  const n = roll(rng, m.x2) ? 2 : 3;
  return {
    ...card,
    type: n === 2 ? 'x2' : 'x3',
    resources: Array.from({ length: n }, () => m.resource),
  };
}

/**
 * The weather's swap (Phase 10.6): a resource card becomes the weather's
 * node's resources, the same count, marked with the weather for its icon.
 */
export function weatherSwap(
  rng: RngState,
  card: ScavengeCard,
  swap: DealInput['weatherSwap'],
): ScavengeCard {
  if (!swap || !isResourceCard(card.type) || !roll(rng, swap.chance)) return card;
  const own = resourcesOf(swap.node);
  const out: ScavengeCard = { ...card, node: swap.node, weather: swap.weather };
  delete out.node2;
  if (card.resources) out.resources = card.resources.map(() => pick(rng, own));
  if (card.pick && card.pick.from !== 'all') out.pick = { ...card.pick, from: swap.node };
  return out;
}

function dealContents(rng: RngState, input: DealInput, forced?: ScavengeCardType): ScavengeCard {
  const spots = scavengeSpots(input);
  const hasCapNode = input.nodes.some((n) => n.type === 'caps');
  if (spots.length === 0) {
    // Only Cap nodes left: every card is acorn caps.
    if (!hasCapNode) throw new Error('dealCard(): nothing on this tile can give a card');
    return contents(
      rng,
      SCAVENGE_CARDS.caps,
      null,
      false,
      [],
      input.itemTier,
      input.resourceWeight,
      input.itemsOff,
      input.findHigher,
    );
  }

  const spot = weightedPick(
    rng,
    spots.map((s) => ({ item: s, weight: s.weight })),
  );
  const otherNodes = [...new Set(spots.map((s) => s.node))].filter((n) => n !== spot.node);
  const possible = (def: ScavengeCardDef) =>
    (!def.needsTwoNodes || otherNodes.length > 0) &&
    (!def.itemType ||
      (input.itemsOff?.length
        ? findableAt(def.itemType, BALANCE.items.maxFoundTier, input.itemsOff).length > 0
        : findableItems(def.itemType).length > 0));

  const forcedDef = forced ? SCAVENGE_CARDS[forced] : undefined;
  if (forcedDef && possible(forcedDef)) {
    return contents(
      rng,
      forcedDef,
      spot.node,
      spot.bounty,
      otherNodes,
      input.itemTier,
      input.resourceWeight,
      input.itemsOff,
      input.findHigher,
    );
  }

  // Pirate: a few points more for an Item find, before the usual draw.
  if (input.itemPoints && roll(rng, input.itemPoints / 100)) {
    const items = Object.values(SCAVENGE_CARDS).filter((d) => d.itemCard && possible(d));
    if (items.length) {
      const def = weightedPick(
        rng,
        items.map((d) => ({ item: d, weight: typeWeight(d, input, spot.bounty, hasCapNode) })),
      );
      return withItemQuality(
        contents(
          rng,
          def,
          spot.node,
          spot.bounty,
          otherNodes,
          input.itemTier,
          input.resourceWeight,
          input.itemsOff,
          input.findHigher,
        ),
        input,
      );
    }
  }
  let rarity: Rarity = rollRarity(rng, input.luck, input.rarityMultiplier);
  for (;;) {
    const candidates = Object.values(SCAVENGE_CARDS).filter(
      (def) => def.rarity === rarity && possible(def),
    );
    if (candidates.length) {
      const def = weightedPick(
        rng,
        candidates.map((d) => ({
          item: d,
          weight:
            typeWeight(d, input, spot.bounty, hasCapNode) *
            (input.nodeTypeWeight?.[spot.node]?.[d.id] ?? 1),
        })),
      );
      return withItemQuality(
        contents(
          rng,
          def,
          spot.node,
          spot.bounty,
          otherNodes,
          input.itemTier,
          input.resourceWeight,
          input.itemsOff,
          input.findHigher,
        ),
        input,
      );
    }
    if (rarity === 'common') throw new Error('dealCard(): no Common card types');
    rarity = stepDown(rarity);
  }
}

function typeWeight(
  def: ScavengeCardDef,
  input: DealInput,
  fromBounty: boolean,
  hasCapNode: boolean,
): number {
  const S = BALANCE.scavenge;
  let w = S.typeWeights[def.id] ?? 1;
  if (def.id === 'caps' && hasCapNode) w *= S.capNodeCapsWeight;
  if (def.multiple && fromBounty) w *= S.bountyMultipleWeight;
  w *= input.typeWeight?.[def.id] ?? 1;
  return w;
}

function contents(
  rng: RngState,
  def: ScavengeCardDef,
  node: NodeType | null,
  bounty: boolean,
  otherNodes: readonly NodeType[],
  itemTier: DealInput['itemTier'] = 1,
  resourceWeight: DealInput['resourceWeight'] = {},
  itemsOff?: DealInput['itemsOff'],
  findHigher = 0,
): ScavengeCard {
  const card: ScavengeCard = {
    type: def.id,
    rarity: def.rarity,
    node,
    ...(bounty ? { bounty: true as const } : {}),
    flipped: false,
  };
  const own = node ? resourcesOf(node) : [];
  // One resource, more likely when something favors it (Swiss Army Knife).
  // Without one, the plain pick, so ordinary deals stay the same.
  const weighted = own.some((r) => (resourceWeight[r] ?? 1) !== 1);
  const one = () =>
    weighted
      ? weightedPick(
          rng,
          own.map((r) => ({ item: r, weight: resourceWeight[r] ?? 1 })),
        )
      : pick(rng, own);

  switch (def.id) {
    case 'resource':
    case 'wild':
      card.resources = [one()];
      break;
    case 'x2':
    case 'wildX2': {
      const r = one();
      card.resources = [r, r];
      break;
    }
    case 'x3': {
      const r = one();
      card.resources = [r, r, r];
      break;
    }
    case 'pair':
      card.resources = shuffle(rng, own).slice(0, 2);
      break;
    case 'trio':
      card.resources = shuffle(rng, own).slice(0, 3);
      break;
    case 'mixed': {
      // On a 3-node tile: 1 resource from each of 2 random nodes (Wyatt, Nov 4).
      const node2 = pick(rng, otherNodes);
      card.node2 = node2;
      card.resources = [pick(rng, own), pick(rng, resourcesOf(node2))];
      break;
    }
    case 'varietyWild':
      card.resources = [pick(rng, ALL)];
      break;
    case 'varietyPair':
      card.resources = [pick(rng, ALL), pick(rng, ALL)];
      break;
    case 'varietyBundle':
      card.resources = [pick(rng, ALL), pick(rng, ALL), pick(rng, ALL)];
      break;
    case 'choice':
      card.pick = { count: 1, from: node ?? 'all', each: 1 };
      break;
    case 'choiceX2':
      card.pick = { count: 1, from: node ?? 'all', each: 2 };
      break;
    case 'pickOfTheWild':
      card.pick = { count: 1, from: 'all', each: 1 };
      break;
    case 'pairOfTheWild':
      card.pick = { count: 2, from: 'all', each: 1 };
      break;
    case 'bundleOfTheWild':
      card.pick = { count: 3, from: 'all', each: 1 };
      break;
    case 'caps':
      card.caps = int(rng, BALANCE.scavenge.caps.min, BALANCE.scavenge.caps.max);
      break;
    default: {
      const type = def.itemType;
      if (!type) throw new Error(`dealCard(): ${def.id} has no contents`);
      // Each item comes at the biome's tier, with a small chance of one higher.
      const count = def.choiceItem ? BALANCE.scavenge.choiceItemOptions : 1;
      const items: string[] = [];
      for (let i = 0; i < count; i++) {
        const options = findableAt(type, foundTier(rng, itemTier, findHigher), itemsOff).filter(
          (o) => !items.includes(o.id),
        );
        // A Resource Pack counts as 2 entries (37-item-tiers.md, section 7).
        if (options.length) {
          items.push(
            weightedPick(
              rng,
              options.map((o) => ({ item: o.id, weight: o.rollsNode?.entries ?? 1 })),
            ),
          );
        }
      }
      card.items = items;
      // An item card shows the real item: its Quality is rolled now (the plain curve).
      const shown = def.itemCard && items[0] ? ITEMS[items[0]] : undefined;
      if (shown && hasQuality(shown)) card.itemQuality = rollQuality(rng);
    }
  }
  return card;
}

/** Pirate III: an item card's item comes at a set Quality. */
function withItemQuality(card: ScavengeCard, input: DealInput): ScavengeCard {
  if (input.itemQuality && card.itemQuality !== undefined) {
    card.itemQuality = Math.max(1, Math.min(5, input.itemQuality)) as ScavengeCard['itemQuality'];
  }
  // Archeologist II, Mother Nature (Dec 5): more Quality on the item it shows.
  if (input.itemQualityPlus && card.itemQuality !== undefined) {
    card.itemQuality = Math.min(
      5,
      card.itemQuality + input.itemQualityPlus,
    ) as ScavengeCard['itemQuality'];
  }
  return card;
}

/**
 * A found item's tier (37-item-tiers.md, section 2): rolled on the biome's
 * weights (or a set tier), and now and then one higher (BALANCE.items.findHigher).
 * Never above Tier IV, where item tiers stop (80, section 4).
 */
export function foundTier(
  rng: RngState,
  tier: number | Readonly<Record<number, number>> = 1,
  /** Points on top of the usual chance (Strong Starter II; 58, section 1). */
  plus = 0,
): number {
  const base =
    typeof tier === 'number'
      ? tier
      : weightedPick(
          rng,
          Object.entries(tier).map(([t, weight]) => ({ item: Number(t), weight })),
        );
  const top = BALANCE.items.maxFoundTier;
  return Math.min(top, roll(rng, BALANCE.items.findHigher + plus) ? base + 1 : base);
}

/** Items of a type to find at a tier, or the nearest lower tier that has some. */
function findableAt(type: ItemType, tier: number, itemsOff?: readonly string[]) {
  const view = itemsOff?.length ? { custom: { itemsOff } } : undefined;
  for (let t = tier; t >= 1; t--) {
    const found = findableItems(type, t, view);
    if (found.length) return found;
  }
  // A Custom hike's items off (56, section 9.6): a higher tier that has some.
  for (let t = tier + 1; view && t <= BALANCE.items.maxFoundTier; t++) {
    const found = findableItems(type, t, view);
    if (found.length) return found;
  }
  return findableItems(type, 1, view);
}
