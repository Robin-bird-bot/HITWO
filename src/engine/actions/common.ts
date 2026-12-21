import { tollLine, tollShort } from '../daily';
import { reachArea } from '../areas';
import { rollTrailShop } from '../station/trail';
import { CONDITIONS } from '../../content/conditions';
import { payEnergy, removeCondition } from '../conditions';
import { canActReason, waivesAppetite, waivesEnergy } from '../effects';
import { pushEvent } from '../log';
import { changeStat } from '../stats';
import type { Action, GameState, Hiker, HikerId, NodeKind, StatAmounts, TileId } from '../types';

export function findHiker(state: GameState, id: HikerId): Hiker | undefined {
  return state.hikers.find((h) => h.id === id);
}

/** For apply steps, which only run after validation passed. */
export function mustFindHiker(state: GameState, id: HikerId): Hiker {
  const hiker = findHiker(state, id);
  if (!hiker) throw new Error(`No hiker ${id}`);
  return hiker;
}

/** Why this hiker can't do anything at all right now, if anything. */
export function notActiveReason(hiker: Hiker | undefined): string | undefined {
  if (!hiker) return 'That hiker isn’t in the party.';
  if (hiker.status === 'passedOut') return `${hiker.name} has passed out.`;
  if (hiker.status === 'checkedIn') return `${hiker.name} has checked in.`;
  if (hiker.status !== 'active') return `${hiker.name} has left the hike.`;
  return undefined;
}

/** Why this hiker can't take an action that uses their phase, if anything. */
export function phaseActionReason(
  state: GameState,
  hiker: Hiker | undefined,
  action: Action,
): string | undefined {
  const reason = notActiveReason(hiker);
  if (reason || !hiker) return reason;
  if (hiker.acted) return `${hiker.name} has already acted this ${state.phase}.`;
  return canActReason(state, hiker, { action, role: 'actor', phase: state.phase });
}

/**
 * Uses up the hiker's action this phase, unless a condition makes this one
 * free (Motivated), which then ends.
 */
export function spendAction(state: GameState, hiker: Hiker): void {
  const free = hiker.conditions.find((c) => CONDITIONS[c.id]?.freeAction);
  if (!free) {
    hiker.acted = true;
    return;
  }
  pushEvent(state, {
    kind: 'freeAction',
    hikerId: hiker.id,
    cause: CONDITIONS[free.id]?.name ?? free.id,
  });
  removeCondition(state, hiker, free.id, { quiet: true });
}

/** Pays a cost one stat at a time, so each change (and any injury) resolves before the next. */
export function payCost(state: GameState, hiker: Hiker, cost: StatAmounts, cause: string): void {
  // A chance that it costs no Appetite (Never Hungry), rolled as it's paid.
  const waived = cost.appetite > 0 ? waivesAppetite(state, hiker, cause) : undefined;
  if (waived) {
    pushEvent(state, {
      kind: 'trait',
      hikerId: hiker.id,
      trait: waived,
      text: `${cause} cost ${hiker.name} no Appetite.`,
    });
  }
  changeStat(state, hiker, 'appetite', waived ? 0 : -cost.appetite, cause);
  // A chance that it costs no Energy (Boss Mode II, off), rolled as it's paid.
  const noEnergy = cost.energy > 0 ? waivesEnergy(state, hiker, cause) : undefined;
  if (noEnergy) {
    pushEvent(state, {
      kind: 'trait',
      hikerId: hiker.id,
      trait: noEnergy,
      text: `${cause} cost ${hiker.name} no Energy.`,
    });
  }
  // Energized's stacks pay first (48-hikers-games-and-gallery.md, section 3).
  payEnergy(state, hiker, noEnergy ? 0 : cost.energy, cause);
  changeStat(state, hiker, 'morale', -cost.morale, cause);
}

/** A hiker at 0 Morale can't do anything that costs Morale (Wyatt, Nov 5). */
export function moraleCostReason(hiker: Hiker, moraleCost: number): string | undefined {
  if (moraleCost <= 0 || hiker.stats.morale > 0) return undefined;
  return `Morale 0: ${hiker.name} can’t do anything that costs Morale.`;
}

/** Why a hiker can't step onto a tile, whatever the line. */
export function tileEntryReason(state: GameState, tileId: TileId): string | undefined {
  const tile = state.section.tiles[tileId];
  if (!tile) return 'That tile isn’t on the map.';
  // Endless (56, section 15.2): the party spends the night at the end tile.
  if (state.endless?.waiting) return 'The next loop starts in the morning.';
  // A daily's Cap Toll (74, section 4.5): hold the caps to check in.
  const toll = tollShort(state, tileId);
  if (toll) return tollLine(toll.toll, state.caps);
  return undefined;
}

/** Entering a tile marks it visited and reveals its nodes. Returns the nodes shown for the first time. */
export function enterTile(state: GameState, tileId: TileId): NodeKind[] {
  const tile = state.section.tiles[tileId];
  if (!tile) return [];
  tile.visited = true;
  // Past an area's line, the area reached goes up (56, section 11.3).
  reachArea(state, tile);
  // A Merchant's or Trader's wares are rolled the first time someone stands here.
  rollTrailShop(state, tile);
  const revealed: NodeKind[] = [];
  for (const node of tile.nodes) {
    if (!node.revealed) {
      node.revealed = true;
      revealed.push(node.type);
    }
  }
  return revealed;
}
