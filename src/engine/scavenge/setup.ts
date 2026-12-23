/**
 * What a scavenge on this tile looks like for this hiker before any card is
 * dealt: how many cards, what Luck, which odds are shifted, and the bonuses
 * the window lists. Also the cost and why a hiker can't scavenge.
 */
import { biomeTierWeights } from '../station/stock';
import { BALANCE } from '../../config/balance';
import { difficultyOf } from '../../config/difficulty';
import { biome } from '../../content/biomes';
import { RESOURCES } from '../../content/resources';
import { WEATHERS } from '../../content/weather';
import { computeCost, scavengeModifiers } from '../effects';
import { resourceCount, resourceLimit } from '../inventory';
import type {
  GameState,
  Hiker,
  NodeType,
  ResourceId,
  ScavengeBonus,
  ScavengeBonusOffer,
  ScavengeCardType,
} from '../types';
import { phaseIndex } from '../challenges/trials';
import { canDeal, scavengeSpots, type DealInput } from './deal';
import { clampLuck } from './rarity';
import { adjacentTileIds } from '../map';

export interface ScavengeSetup extends Omit<DealInput, 'forceTypes'> {
  bonuses: ScavengeBonus[];
  bonusOffers: ScavengeBonusOffer[];
  /** Butterfingers: the chance the card taken slips away. */
  dropChance: number;
  /** Extra cards the hiker can keep from this deal (a Sack). */
  keeps: number;
  /** Cards the hiker can reroll in this scavenge (Glasses). */
  rerolls: number;
  /** Caps cards are kept at once, and the hiker still takes another (MBA III). */
  autoKeep?: true;
  /** Each Caps card kept at once draws this many more cards (MBA III level 2). */
  autoKeepDraws?: number;
  /** Dec 5 (Archeologist II, Mother Nature): Quality added to found items, up to 5. */
  itemQualityPlus?: number;
  /** Points added to a found item's chance to be a tier higher (Strong Starter II; 58, section 1). */
  findHigher?: number;
  /** Dec 5 (Survivalist II): each card dealt with this resource shows more cards. */
  findDraws?: { resource: ResourceId; draws: number };
  /** Dec 5 (Truffle Hunter II, III): taking a card with this resource keeps more, or gives Appetite. */
  takeBonuses?: { source: string; resource: ResourceId; keep: number; appetite: number }[];
}

const andList = (names: readonly string[]): string =>
  names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/**
 * The section's biome's resource weights, and the scavenge window's line for
 * the ones these nodes give ("Painted Hills: Bones more likely").
 */
export function biomeResources(
  state: GameState,
  nodes: readonly { type: string }[],
): { source: string; weights: Partial<Record<ResourceId, number>>; label?: string } | undefined {
  const weights = BALANCE.biomes.resourceWeights[state.section.biome];
  if (!weights) return undefined;
  const source = biome(state.section.biome).name;
  const types = new Set<string>(nodes.map((n) => n.type));
  const here = RESOURCES.filter((r) => types.has(r.node) && (weights[r.id] ?? 1) !== 1);
  const more = here.filter((r) => (weights[r.id] ?? 1) > 1).map((r) => r.name);
  const less = here.filter((r) => (weights[r.id] ?? 1) < 1).map((r) => r.name);
  const parts = [
    ...(more.length ? [`${andList(more)} more likely`] : []),
    ...(less.length ? [`${andList(less)} less likely`] : []),
  ];
  return { source, weights, ...(parts.length ? { label: `${source}: ${parts.join(', ')}` } : {}) };
}

export function scavengeSetup(state: GameState, hiker: Hiker): ScavengeSetup {
  const tile = state.section.tiles[hiker.tileId];
  const mods = scavengeModifiers(state, hiker, { tileId: hiker.tileId, phase: state.phase });

  let cards = BALANCE.scavenge.cards;
  let luck = 0;
  const nodeWeight: Partial<Record<NodeType, number>> = {};
  const typeWeight: Partial<Record<ScavengeCardType, number>> = {};
  let itemPoints = 0;
  let itemQuality = 0;
  const nodeTypeWeight: Partial<Record<NodeType, Partial<Record<ScavengeCardType, number>>>> = {};
  const bonusOffers: ScavengeBonusOffer[] = [];
  const resourceWeight: Partial<Record<ResourceId, number>> = {};
  const extraCards: { type: ScavengeCardType; node: NodeType }[] = [];
  const guaranteed: NonNullable<DealInput['guaranteed']>[number][] = [];
  let dropChance = 0;
  let capsBonus = 0;
  let autoKeep: true | undefined;
  let lost: DealInput['lost'];
  let capsRollTwice: true | undefined;
  let autoKeepDraws = 0;
  let resourceSwap: DealInput['resourceSwap'];
  let multiply: DealInput['multiply'];
  let choiceWild: true | undefined;
  let pickTimes: DealInput['pickTimes'];
  let keeps = 0;
  let rerolls = 0;
  let adjacent = false;
  // Dec 5: Archeologist II, Mother Nature, Survivalist II and Truffle Hunter.
  let itemQualityPlus = 0;
  let findHigher = 0;
  let itemTiers = 0;
  let findDraws: ScavengeSetup['findDraws'];
  const takeBonuses: NonNullable<ScavengeSetup['takeBonuses']> = [];
  for (const m of mods) {
    itemQualityPlus += m.itemQualityPlus ?? 0;
    findHigher += m.findHigher ?? 0;
    itemTiers = Math.max(itemTiers, m.itemTiers ?? 0);
    if (m.findDraws && m.findDraws.draws > (findDraws?.draws ?? 0)) findDraws = m.findDraws;
    if (m.takeBonus) {
      takeBonuses.push({
        source: m.source,
        resource: m.takeBonus.resource,
        keep: m.takeBonus.keep ?? 0,
        appetite: m.takeBonus.appetite ?? 0,
      });
    }
    if (m.adjacentNodes) adjacent = true;
    capsBonus += m.capsBonus ?? 0;
    if (m.autoKeep) autoKeep = true;
    if (m.lost && (!lost || m.lost.chance > lost.chance || m.lost.becomes)) lost = m.lost;
    if (m.capsRollTwice) capsRollTwice = true;
    autoKeepDraws = Math.max(autoKeepDraws, m.autoKeepDraws ?? 0);
    resourceSwap ??= m.resourceSwap;
    multiply ??= m.multiply;
    if (m.choiceWild) choiceWild = true;
    pickTimes ??= m.pickTimes;
    dropChance = Math.max(dropChance, m.dropChance ?? 0);
    keeps += m.keep ?? 0;
    rerolls += m.rerolls ?? 0;
    for (const [k, v] of Object.entries(m.resourceWeight ?? {}) as [ResourceId, number][]) {
      resourceWeight[k] = (resourceWeight[k] ?? 1) * v;
    }
    // A card from a node that can't give one (frozen, burned, at 0) isn't added.
    extraCards.push(...(m.addCards ?? []));
    if (m.guaranteed) guaranteed.push(m.guaranteed);
    for (const [node, weights] of Object.entries(m.nodeTypeWeight ?? {}) as [
      NodeType,
      Partial<Record<ScavengeCardType, number>>,
    ][]) {
      const into = (nodeTypeWeight[node] ??= {});
      for (const [k, v] of Object.entries(weights) as [ScavengeCardType, number][]) {
        into[k] = (into[k] ?? 1) * v;
      }
    }
    if (m.bonus && m.bonus.count > 0) bonusOffers.push({ source: m.source, ...m.bonus });
    cards += m.cards ?? 0;
    luck += m.luck ?? 0;
    for (const [k, v] of Object.entries(m.nodeWeight ?? {}) as [NodeType, number][]) {
      nodeWeight[k] = (nodeWeight[k] ?? 1) * v;
    }
    for (const [k, v] of Object.entries(m.typeWeight ?? {}) as [ScavengeCardType, number][]) {
      typeWeight[k] = (typeWeight[k] ?? 1) * v;
    }
    itemPoints += m.itemPoints ?? 0;
    if (m.itemQuality) itemQuality = Math.max(itemQuality, m.itemQuality);
  }

  const bonuses: ScavengeBonus[] = mods.map(({ source, label, tone }) => ({ source, label, tone }));
  // The biome's resources (43-phase-12f.md, section 5): one more source, through
  // the same weights as items and weather, labelled for the resources this tile gives.
  const here = biomeResources(state, tile?.nodes ?? []);
  if (here) {
    for (const [k, v] of Object.entries(here.weights) as [ResourceId, number][]) {
      resourceWeight[k] = (resourceWeight[k] ?? 1) * v;
    }
    if (here.label) bonuses.push({ source: here.source, label: here.label, tone: 'info' });
  }
  // A Luck bonus left on this tile (Hungry Animals), until it runs out.
  const tileLuck = tile?.luckBonus;
  if (tileLuck && tileLuck.until >= phaseIndex(state)) {
    luck += tileLuck.amount;
    bonuses.push({
      source: tileLuck.cause,
      label: `+${tileLuck.amount} Luck scavenging here until morning`,
      tone: 'luck',
    });
  }
  // Eagle Eye: the revealed nodes of the tiles next to this one too.
  const near = adjacent
    ? adjacentTileIds(state.section, hiker.tileId).flatMap(
        (id) => state.section.tiles[id]?.nodes.filter((n) => n.revealed) ?? [],
      )
    : [];
  const giving = [...(tile?.nodes ?? []), ...near];
  const canGive = new Set(scavengeSpots({ nodes: giving }).map((s) => s.node));
  // The level's rarer finds (54-difficulty-storm-and-food.md, section 2).
  const rarityMultiplier = difficultyOf(state).rarityMultiplier;
  return {
    nodes: giving,
    abundance: state.abundance,
    itemTier: higherTiers(biomeTierWeights(state), itemTiers),
    ...(rarityMultiplier !== 1 ? { rarityMultiplier } : {}),
    // A Custom hike's items switched off are never found (56, section 9.6).
    ...(state.custom?.itemsOff.length ? { itemsOff: state.custom.itemsOff } : {}),
    ...(itemQualityPlus ? { itemQualityPlus } : {}),
    ...(findHigher ? { findHigher } : {}),
    ...(findDraws ? { findDraws } : {}),
    ...(takeBonuses.length ? { takeBonuses } : {}),
    ...(itemPoints ? { itemPoints } : {}),
    ...(itemQuality ? { itemQuality } : {}),
    resourceWeight,
    extraCards: extraCards.filter((c) => canGive.has(c.node)),
    ...(guaranteed.length ? { guaranteed } : {}),
    keeps,
    rerolls,
    luck: clampLuck(luck),
    count: Math.max(1, cards),
    nodeWeight,
    typeWeight,
    nodeTypeWeight,
    ...weatherSwapFor(state),
    ...(capsBonus ? { capsBonus } : {}),
    ...(resourceSwap ? { resourceSwap } : {}),
    ...(multiply ? { multiply } : {}),
    ...(choiceWild ? { choiceWild } : {}),
    ...(pickTimes ? { pickTimes } : {}),
    ...(autoKeep ? { autoKeep } : {}),
    ...(autoKeepDraws ? { autoKeepDraws } : {}),
    ...(lost ? { lost } : {}),
    ...(capsRollTwice ? { capsRollTwice } : {}),
    bonuses,
    bonusOffers,
    dropChance,
  };
}

/** Found items' tiers, this many higher (Archeologist II, Dec 5). */
function higherTiers(
  weights: number | Readonly<Record<number, number>>,
  up: number,
): number | Readonly<Record<number, number>> {
  if (!up) return weights;
  if (typeof weights === 'number') return weights + up;
  return Object.fromEntries(Object.entries(weights).map(([t, w]) => [Number(t) + up, w]));
}

/** The weather's chance to turn a card into its node's resources (Phase 10.6). */
function weatherSwapFor(state: GameState): Pick<DealInput, 'weatherSwap'> {
  const weather = WEATHERS[state.weather?.today ?? 'clear'];
  if (!weather?.node) return {};
  return {
    weatherSwap: { weather: weather.id, node: weather.node, chance: BALANCE.weather.swapChance },
  };
}

/** The Energy a scavenge costs, paid when the card is taken (29-core-loop.md, section 1). */
export function scavengeCost(state: GameState, hiker: Hiker): number {
  const base =
    BALANCE.scavenge.energy + (state.phase === 'night' ? BALANCE.night.scavengeExtraEnergy : 0);
  return computeCost(
    state,
    [hiker],
    {
      key: 'scavenge.energy',
      actorId: hiker.id,
      subjectId: hiker.id,
      role: 'actor',
      phase: state.phase,
    },
    base,
  );
}

/** Why this tile or this hiker's pack stops a scavenge, if anything. */
export function scavengeTileReason(state: GameState, hiker: Hiker): string | undefined {
  const tile = state.section.tiles[hiker.tileId];
  if (tile?.wonder) return 'Nobody can scavenge at a Wonder: it has no nodes.';
  if (!tile || tile.nodes.length === 0) return 'There’s nothing to scavenge on this tile.';
  if (!canDeal({ nodes: tile.nodes })) return 'There’s nothing to scavenge on this tile.';
  if (resourceCount(hiker) >= resourceLimit(state, hiker)) {
    return `${hiker.name}’s resources are full (${resourceLimit(state, hiker)}/${resourceLimit(state, hiker)}). Give some away or return them to nature first.`;
  }
  return undefined;
}
