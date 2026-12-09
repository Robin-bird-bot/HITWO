/**
 * The phone apps' own workings (48-hikers-games-and-gallery.md, section 5).
 *
 * - Goggle Maps: every challenge and opportunity in the biome shows on the
 *   map for this phase. The cards are picked now, unseen (as a Security
 *   Camera picks them), and the map shows them while `section.goggles` lasts.
 *   They hide again after; they open as usual when someone lands there.
 * - Amazin' and Uber Treats: random items arrive in the bag. Their tier and
 *   Quality are rolled by the app's Quality (BALANCE.items.phoneApps).
 */
import { BALANCE } from '../../config/balance';
import { offeredItems } from '../../content/items';
import { CARDS } from '../../content/challenges';
import type { ItemDef, ItemType, ItemUse } from '../effects';
import { bagSlots } from '../inventory';
import { phaseIndex } from '../challenges/trials';
import { peekTile, triggers } from '../challenges/reveal';
import { pick, weightedPick } from '../rng';
import type { GameState, Hiker, ItemId, ItemInstance } from '../types';
import { fullCounters, makeItem, qualityOf, rollQuality } from './make';
import type { Quality } from './quality';

const PA = BALANCE.items.phoneApps;

/** Is Goggle Maps showing the biome's cards right now? */
export function gogglesOn(state: GameState): boolean {
  const g = state.section.goggles;
  return !!g && g.until >= phaseIndex(state);
}

/** The tiles Goggle Maps shows: unreached ones that hold a card (never a Mystery space or a Wonder). */
function cardTiles(state: GameState) {
  return Object.values(state.section.tiles).filter(
    (t) => !t.visited && !t.wonder && t.special !== 'mystery' && triggers(state, t.id),
  );
}

/**
 * Goggle Maps: picks every card in the biome, unseen, and shows them for
 * this phase. Returns how many of each kind there are.
 */
export function showAllCards(
  state: GameState,
  cause: string,
): { challenge: number; opportunity: number; trial: number } {
  const counts = { challenge: 0, opportunity: 0, trial: 0 };
  if (!state.noChallenges) {
    for (const t of cardTiles(state)) {
      const seen = peekTile(state, t.id);
      if (seen.has && seen.kind) counts[seen.kind] += 1;
    }
  }
  state.section.goggles = { until: phaseIndex(state), cause };
  return counts;
}

/** Why Goggle Maps would show nothing new, if it would. */
export function showCardsReason(state: GameState): string | undefined {
  if (gogglesOn(state)) return 'Every card here is already showing this phase.';
  if (state.noChallenges) return 'There are no cards to show.';
  const hidden = cardTiles(state).some(
    (t) => !t.revealedCard || t.revealedCard.hidden || !CARDS[t.revealedCard.cardId],
  );
  return hidden ? undefined : 'Every card here is already showing.';
}

/** Is this the tool's last use? */
export function lastUse(def: ItemDef, item: ItemInstance): boolean {
  return (item.usesLeft ?? fullCounters(def, qualityOf(item)).usesLeft ?? 1) <= 1;
}

/** How many more items fit in the hiker's bag (the app's own slot too, if this is its last use). */
export function bagRoom(state: GameState, hiker: Hiker, lastUse: boolean): number {
  return bagSlots(state, hiker).total - hiker.inventory.bag.length + (lastUse ? 1 : 0);
}

/** A delivery's tier, rolled by the app's Quality, never below `minTier`. */
function rollTier(
  state: GameState,
  quality: Quality,
  minTier: number,
  has: (t: number) => boolean,
) {
  const weights = PA.tierOdds[quality] ?? PA.tierOdds[3] ?? [1];
  const tiers = weights
    .map((weight, i) => ({ item: i + 1, weight }))
    .filter((w) => w.item >= minTier && w.weight > 0 && has(w.item));
  if (tiers.length) return weightedPick(state.rng, tiers);
  // No weight left at or above the lowest tier: the lowest tier that has anything.
  for (let t = minTier; t <= weights.length; t += 1) if (has(t)) return t;
  return undefined;
}

/** The items a delivery can bring at a tier: found ones (never a Present). */
const pool = (state: GameState, type: ItemType | undefined, tier: number): ItemDef[] =>
  offeredItems(state).filter(
    (d) => !d.notFound && d.type !== 'present' && d.tier === tier && (!type || d.type === type),
  );

/**
 * Amazin' and Uber Treats: `n` random items arrive in the hiker's bag, as
 * far as there's room. Returns the ids that arrived.
 */
export function deliver(
  state: GameState,
  hiker: Hiker,
  delivery: NonNullable<ItemUse['delivery']>,
  appQuality: Quality,
  n: number,
  room: number,
): ItemId[] {
  const got: ItemId[] = [];
  const minTier = delivery.minTier ?? 1;
  const minQuality = delivery.minQuality ?? 1;
  for (let k = 0; k < Math.min(n, room); k += 1) {
    const tier = rollTier(
      state,
      appQuality,
      minTier,
      (t) => pool(state, delivery.type, t).length > 0,
    );
    if (tier === undefined) break;
    const def = pick(state.rng, pool(state, delivery.type, tier));
    const rolled = rollQuality(state.rng, PA.qualityLuck[appQuality] ?? 0);
    const quality = Math.max(minQuality, rolled) as Quality;
    hiker.inventory.bag.push(makeItem(state, def.id, { quality, prefix: 'delivery' }));
    got.push(def.id);
  }
  return got;
}
