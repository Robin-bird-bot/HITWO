import { ownerLeft } from '../items/shelters';
import { opensOnArrival, revealTile } from '../challenges/reveal';
import { noteArrival } from '../challenges/trials';
import { moveAllCost } from '../costs';
import {
  bringReach,
  broughtWaivers,
  canActReason,
  effectSourcesFor,
  farMoveAll,
  fireMove,
  keepsActionWhenBrought,
  moveAllKeeps,
  queryContext,
  hikerHas,
  tally,
  waivesForGroup,
} from '../effects';
import { pushEvent } from '../log';
import { checkInArrivals } from '../station/checkIn';
import { tileDistance } from '../map';
import { rideRoute, routeBetween } from '../offTrail';
import { noteMove } from '../trailRecord';
import type { Action, GameState, Line } from '../types';
import { bringCarried, carryMoveReason } from './carry';
import {
  enterTile,
  findHiker,
  moraleCostReason,
  mustFindHiker,
  payCost,
  phaseActionReason,
  tileEntryReason,
  spendAction,
} from './common';

type MoveAllAction = Extract<Action, { type: 'moveAll' }>;

export function validateMoveAll(state: GameState, action: MoveAllAction): string | undefined {
  const mover = findHiker(state, action.hikerId);
  const reason = phaseActionReason(state, mover, action);
  if (reason || !mover) return reason;
  if (!state.section.tiles[action.toTileId]) return 'That tile isn’t on the map.';
  if (action.ride) {
    const far = farMoveAll(state, mover);
    if (!far) return `${mover.name} can’t take a sleigh ride.`;
    if (!far.left) return `${mover.name} already took a sleigh ride this ${far.ride.per}.`;
    if (!rideRoute(state.section, mover.tileId, action.toTileId)) {
      return `Pick a tile ${far.ride.reach} tiles away.`;
    }
  } else if (!routeBetween(state, mover, action.toTileId, 'moveAll')) {
    return 'That tile isn’t connected to this one.';
  }
  const entry = tileEntryReason(state, action.toTileId);
  if (entry) return entry;
  if (action.bring.length === 0) return 'Pick at least one hiker to bring along.';
  if (new Set(action.bring).size !== action.bring.length) return 'Each hiker can come along once.';

  for (const id of action.bring) {
    const b = findHiker(state, id);
    if (!b) return 'That hiker isn’t in the party.';
    if (b.id === mover.id) return `${mover.name} is already moving.`;
    if (b.status !== 'active') return `${b.name} can’t come along right now.`;
    // Sherpa: hikers on tiles next to the mover's can come along too.
    if (
      b.tileId !== mover.tileId &&
      tileDistance(state.section, b.tileId, mover.tileId) > bringReach(state, mover)
    ) {
      return `${b.name} isn’t on this tile.`;
    }
    // Tank Butt: the leader can bring hikers who've already acted.
    // Short II (58, section 3): this hiker can come along after acting.
    if (b.acted && !hikerHas(state, mover, 'bringsActed') && !hikerHas(state, b, 'broughtActed')) {
      return `${b.name} has already acted this ${state.phase}.`;
    }
    const blocked = canActReason(state, b, { action, role: 'brought', phase: state.phase });
    if (blocked) return `${b.name} can’t come along. ${blocked}`;
  }
  const group = [mover, ...action.bring.flatMap((id) => findHiker(state, id) ?? [])];
  const carry = carryMoveReason(state, group);
  if (carry) return carry;
  // Rough lines cost each crosser Morale; nobody at 0 Morale can pay it.
  for (const { hikerId, cost } of moveAllCost(
    state,
    mover.id,
    action.toTileId,
    action.bring,
    action.ride,
  ) ?? []) {
    const h = findHiker(state, hikerId);
    const why = h && moraleCostReason(h, cost.morale);
    if (why) return why;
  }
  return undefined;
}

export function applyMoveAll(state: GameState, action: MoveAllAction): void {
  const mover = mustFindHiker(state, action.hikerId);
  const way = action.ride ? rideRoute(state.section, mover.tileId, action.toTileId) : undefined;
  // SLEIGH RIDE: one line made for the move, of its 2 real ones.
  const line: Line | undefined = way
    ? {
        id: `ride:${mover.tileId}:${action.toTileId}`,
        a: mover.tileId,
        b: action.toTileId,
        kind: way.lines[0].kind,
        far: { lines: way.lines.map((l) => l.id) },
      }
    : routeBetween(state, mover, action.toTileId, 'moveAll');
  const costs = moveAllCost(state, mover.id, action.toTileId, action.bring, action.ride);
  if (!line || !costs) throw new Error('applyMoveAll: not adjacent');

  const from = mover.tileId;
  const target = state.section.tiles[action.toTileId];
  const firstHere = !target?.visited;
  // A card still waiting on a visited tile opens too (a Prepper went there alone).
  const opens = !!target && opensOnArrival(target);
  // A Move All paints the line in the mover's color, if nobody crossed it first (Phase 10.5).
  line.walkedBy ??= mover.id;
  for (const real of way?.lines ?? []) real.walkedBy ??= mover.id;
  const far = way ? farMoveAll(state, mover) : undefined;
  if (far) tally(state, mover, far.ride.key, 1, far.ride.per);
  const group = [mover, ...action.bring.map((id) => mustFindHiker(state, id))];
  // Lifted Boots: bringing exactly 1 hiker leaves them their action.
  const ctx = queryContext(state, mover);
  const keep = effectSourcesFor(state, mover).find((s) =>
    s.hooks.broughtKeepAction?.(action.bring.length, ctx),
  );
  // Leash Puller II and III (off), Experienced Traveler II: each brought hiker's own roll.
  const waivers = new Map(
    group
      .filter((h) => h !== mover)
      .map((h) => [h.id, broughtWaivers(state, mover, h, action.bring.length)] as const),
  );
  // Super Trooper: across a paved line, the move may use no one's turn (55, section 29).
  const kept = moveAllKeeps(state, { line, group: group.map((h) => h.id), leaderId: mover.id });
  for (const h of group) {
    h.cameFrom = h.tileId;
    h.tileId = action.toTileId;
    // Their own trait can keep their action too (Follower).
    const keeps =
      kept.get(h.id) ??
      (h === mover
        ? undefined
        : (keep?.name ??
          waivers.get(h.id)?.keepAction ??
          keepsActionWhenBrought(state, h, mover.id)?.name));
    if (keeps) {
      pushEvent(state, { kind: 'freeAction', hikerId: h.id, cause: keeps });
      continue;
    }
    spendAction(state, h);
  }
  // Whoever they carry comes along.
  const carried = bringCarried(state, group, from).map((c) => c.id);
  // Shelters any of them set up there pack themselves, if there's room (Phase 10.6).
  for (const h of group) ownerLeft(state, h, from);
  const revealed = enterTile(state, action.toTileId);
  pushEvent(state, {
    kind: 'move',
    hikerId: mover.id,
    from,
    to: action.toTileId,
    brought: [...action.bring],
    ...(carried.length ? { carried } : {}),
    ...(revealed.length ? { revealed } : {}),
  });
  noteMove(state, mover.id, from, action.toTileId, [...action.bring, ...carried], line);
  // Just Around the Next Corner: each hiker's part of the move may cost no Appetite.
  // Rolled once they've arrived, since it depends on where they are.
  let freed = 0;
  // A brought hiker whose roll came up: their part of the move costs no Appetite.
  for (const c of costs) {
    const by = waivers.get(c.hikerId)?.appetite;
    if (!by || (c.share ?? 0) + c.cost.appetite <= 0) continue;
    freed += c.share ?? 0;
    c.share = 0;
    c.cost = { ...c.cost, appetite: 0 };
    pushEvent(state, {
      kind: 'trait',
      hikerId: c.hikerId,
      trait: by,
      text: `${mustFindHiker(state, c.hikerId).name}’s part of the move cost no Appetite.`,
    });
  }
  for (const c of costs) {
    const part = (c.share ?? 0) + (c.hikerId === mover.id ? 0 : c.cost.appetite);
    if (part <= 0) continue;
    const by = waivesForGroup(state, mover, c.hikerId);
    if (!by) continue;
    freed += c.share ?? 0;
    if (c.hikerId !== mover.id) c.cost = { ...c.cost, appetite: 0 };
    const who = mustFindHiker(state, c.hikerId);
    pushEvent(state, {
      kind: 'trait',
      hikerId: mover.id,
      trait: by,
      text: `${who.name}’s part of the move cost no Appetite.`,
    });
  }
  for (const { hikerId, cost } of costs) {
    const paid =
      hikerId === mover.id ? { ...cost, appetite: Math.max(0, cost.appetite - freed) } : cost;
    payCost(
      state,
      mustFindHiker(state, hikerId),
      paid,
      hikerId === mover.id ? 'Move All' : 'Moved with the group',
    );
  }
  for (const h of group) {
    fireMove(state, h, {
      from: h.cameFrom ?? from,
      to: action.toTileId,
      role: h === mover ? 'actor' : 'brought',
      line,
      via: 'moveAll',
      firstVisit: firstHere,
      leaderId: mover.id,
      group: group.map((g) => g.id),
    });
  }
  const arrived = [...group.map((h) => h.id), ...carried];
  noteArrival(state, arrived, action.toTileId);
  checkInArrivals(state, arrived, action.toTileId);
  // The first hikers to land on a tile trigger its card.
  // The leader is remembered: Alpha Dog takes the harm of a challenge they lead the group into.
  if (opens) revealTile(state, action.toTileId, arrived, undefined, mover.id);
}
