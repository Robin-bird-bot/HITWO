/**
 * Planning a move for the UI: which connected tiles the selected hiker can
 * go to, and a preview of what it costs each hiker. Pure, so it's tested.
 */
import { tollShort } from '../../engine/daily';
import { isUp, ownerOf } from '../../engine/coop';
import {
  adjacentTileIds,
  bringReach,
  tileDistance,
  atLastSection,
  checkInPreview,
  farMoveTargets,
  hikersOnTile,
  moveAllCost,
  moveCost,
  offTrailTargets,
  rideTargets,
  STAT_NAMES,
  validateAction,
  type Action,
  type GameState,
  type Hiker,
  type HikerId,
  type TileId,
} from '../../engine';
import { STAT_META, tileName, type BarStat } from '../panels/hikerInfo';

export type MoveMode =
  | { kind: 'move' }
  /** `ride`: a SLEIGH RIDE, 2 lines at once (Sleigh Puller IV; 85, section 5.1). */
  | { kind: 'moveAll'; bring: HikerId[]; ride?: true };

export interface MoveTarget {
  tileId: TileId;
  /** Null when the move is allowed; otherwise why not. */
  reason: string | null;
}

function actionFor(hiker: Hiker, mode: MoveMode, toTileId: TileId): Action {
  return mode.kind === 'move'
    ? { type: 'move', hikerId: hiker.id, toTileId }
    : {
        type: 'moveAll',
        hikerId: hiker.id,
        toTileId,
        bring: mode.bring,
        ...(mode.ride ? { ride: true } : {}),
      };
}

/**
 * Every connected tile, and whether the hiker can move there now. A hiker who
 * can cross where there's no line (Trespasser) also gets the tiles beside
 * theirs that no line joins, and one whose Move reaches farther (Shifty II)
 * the tiles up to that many lines away.
 */
export function moveTargets(state: GameState, hiker: Hiker, mode: MoveMode): MoveTarget[] {
  if (mode.kind === 'moveAll' && mode.ride) {
    return rideTargets(state.section, hiker.tileId).map((tileId) => ({
      tileId,
      reason: validateAction(state, actionFor(hiker, mode, tileId)),
    }));
  }
  const lined = adjacentTileIds(state.section, hiker.tileId);
  const off = offTrailTargets(state, hiker, mode.kind).filter((id) => !lined.includes(id));
  const far =
    mode.kind === 'move'
      ? farMoveTargets(state, hiker).filter((id) => !lined.includes(id) && !off.includes(id))
      : [];
  return [...lined, ...off, ...far].map((tileId) => ({
    tileId,
    reason: validateAction(state, actionFor(hiker, mode, tileId)),
  }));
}

export interface StatChange {
  /** A stat, or a Plush hiker's Stuffing (their Energy and Appetite costs together). */
  stat: BarStat;
  from: number;
  to: number;
}

export interface CostRow {
  hikerId: HikerId;
  name: string;
  changes: StatChange[];
  /** A stat would reach 0, giving an injury. */
  injury: boolean;
}

export interface MovePreview {
  tileId: TileId;
  action: Action;
  title: string;
  where: string;
  rows: CostRow[];
  /** Hidden nodes the move would reveal. */
  reveals: number;
  night: boolean;
  /** Passed-out hikers carried along, by name (their carriers pay extra Appetite). */
  carrying: string[];
  /** Moving onto the checkpoint checks in: whether it's the last, the summit, and who'd be left behind. */
  checkIn?: { last: boolean; summit: boolean; leftBehind: string[]; then?: 'choice' | 'loop' };
  /** Why it can't happen, if it can't. */
  reason: string | null;
  /** A daily's Cap Toll at the checkpoint (74, section 4.5): the caps still needed. */
  tollShort?: number;
}

/** What a move would do, for the confirm popover. */
export function movePreview(
  state: GameState,
  hiker: Hiker,
  mode: MoveMode,
  tileId: TileId,
): MovePreview | null {
  const from = state.section.tiles[hiker.tileId];
  const to = state.section.tiles[tileId];
  if (!from || !to) return null;
  const action = actionFor(hiker, mode, tileId);
  const reason = validateAction(state, action);
  const toll = tollShort(state, tileId);

  const costs =
    mode.kind === 'move'
      ? [{ hikerId: hiker.id, cost: moveCost(state, hiker.id, tileId) }]
      : (moveAllCost(state, hiker.id, tileId, mode.bring, mode.ride) ?? []);

  const rows: CostRow[] = costs.map(({ hikerId, cost }) => {
    const h = state.hikers.find((x) => x.id === hikerId);
    const changes: StatChange[] = [];
    const plush = h?.family === 'plush';
    if (h && plush) {
      // Stuffing takes both kinds of cost.
      const amount = (cost?.energy ?? 0) + (cost?.appetite ?? 0);
      const now = h.stats.energy;
      if (amount > 0) changes.push({ stat: 'stuffing', from: now, to: Math.max(0, now - amount) });
    }
    for (const stat of STAT_NAMES) {
      const amount = cost?.[stat] ?? 0;
      if (!h || amount <= 0 || (plush && stat !== 'morale')) continue;
      changes.push({ stat, from: h.stats[stat], to: Math.max(0, h.stats[stat] - amount) });
    }
    return {
      hikerId,
      name: h?.name ?? hikerId,
      changes,
      injury: changes.some((c) => c.to === 0),
    };
  });

  const verb = mode.kind === 'move' ? 'MOVE' : mode.ride ? 'SLEIGH RIDE' : 'MOVE ALL';
  const direction = to.row === from.row ? 'SIDEWAYS ' : to.row < from.row ? 'BACK ' : '';
  return {
    tileId,
    action,
    title:
      to.kind === 'checkpoint'
        ? 'CHECK IN'
        : mode.kind === 'moveAll'
          ? verb
          : `${direction}${verb}`,
    where: to.kind === 'checkpoint' && atLastSection(state) ? 'the Summit' : tileName(to),
    rows,
    reveals: to.nodes.filter((n) => !n.revealed).length,
    night: state.phase === 'night',
    ...(to.kind === 'checkpoint' ? { checkIn: checkInWords(state, hiker, mode) } : {}),
    ...(toll ? { tollShort: toll.short } : {}),
    carrying: (mode.kind === 'moveAll' ? [hiker.id, ...mode.bring] : [hiker.id]).flatMap((id) => {
      const carried = state.hikers.find((h) => h.id === id)?.carrying;
      const c = carried ? state.hikers.find((h) => h.id === carried) : undefined;
      return c ? [c.name] : [];
    }),
    reason,
  };
}

/**
 * What a hiker's step costs, for the chip on the tile under them as they're
 * dragged: "−1 Appetite · −1 Energy", or "No cost". The hike's map and the
 * booklet's Movement page both use it (83, section 1.1). With Move All or a
 * Sleigh Ride picked, it's what the mover pays to bring everyone who's ready
 * (85, section 5.1): their savings, and tiles with no line to them, count.
 */
export function dragCostText(
  state: GameState,
  hiker: Hiker,
  tileId: TileId,
  mode: MoveMode = { kind: 'move' },
): string {
  const row = movePreview(state, hiker, mode, tileId)?.rows[0];
  const parts = (row?.changes ?? []).map((c) => `−${c.from - c.to} ${STAT_META[c.stat].label}`);
  return parts.length ? parts.join(' · ') : 'No cost';
}

function checkInWords(state: GameState, hiker: Hiker, mode: MoveMode) {
  const ids = mode.kind === 'moveAll' ? [hiker.id, ...mode.bring] : [hiker.id];
  const p = checkInPreview(state, ids);
  return {
    last: p.last,
    summit: p.summit,
    leftBehind: p.leftBehind.map((h) => h.name),
    ...(p.then ? { then: p.then } : {}),
  };
}

export interface BringOption {
  hiker: Hiker;
  /** Null when this hiker can come along; otherwise why not. */
  reason: string | null;
}

/** Hikers on the mover's tile who could be brought along by Move All. */
export function bringOptions(state: GameState, mover: Hiker): BringOption[] {
  const targets = adjacentTileIds(state.section, mover.tileId);
  // Sherpa: hikers on the tiles next to the mover's can come too.
  const reach = bringReach(state, mover);
  return (
    state.hikers
      .filter(
        (h) =>
          h.id !== mover.id &&
          h.status === 'active' &&
          // Pass and play: the other player's hikers too, after their yes (74, section 1.2).
          tileDistance(state.section, h.tileId, mover.tileId) <= reach,
      )
      // The rules say who can come (a Tank Butt leader can bring hikers who've acted).
      .map((h) => {
        let reason: string | null = 'There’s nowhere to go from here.';
        for (const t of targets) {
          const r = validateAction(state, {
            type: 'moveAll',
            hikerId: mover.id,
            toTileId: t,
            bring: [h.id],
          });
          if (r === null) return { hiker: h, reason: null };
          // Prefer a reason about this hiker over one about the tile.
          if (reason === 'There’s nowhere to go from here.' || r.startsWith(h.name)) reason = r;
        }
        return { hiker: h, reason };
      })
  );
}

/**
 * The move pop-up's Move all list (Nov 14 update): every other active hiker
 * on the mover's tile, and whether they can come to this tile.
 */
export function bringChoices(
  state: GameState,
  mover: Hiker,
  tileId: TileId,
  ride = false,
): BringOption[] {
  return (
    hikersOnTile(state, mover.tileId)
      // Pass and play: the other player's hikers too, after their yes (74, section 1.2).
      .filter((h) => h.id !== mover.id)
      .map((h) => ({
        hiker: h,
        reason: validateAction(state, {
          type: 'moveAll',
          hikerId: mover.id,
          toTileId: tileId,
          bring: [h.id],
          ...(ride ? { ride: true } : {}),
        }),
      }))
  );
}

/** What the pop-up's button does: Move alone (no list), or Move all with the checked hikers. */
export function popupAction(
  mover: Hiker,
  tileId: TileId,
  bring: readonly HikerId[] | null,
  ride = false,
): Action {
  return bring === null && !ride
    ? { type: 'move', hikerId: mover.id, toTileId: tileId }
    : {
        type: 'moveAll',
        hikerId: mover.id,
        toTileId: tileId,
        bring: [...(bring ?? [])],
        ...(ride ? { ride: true } : {}),
      };
}

/**
 * Pass and play (74, section 1.2): the hikers in a Move all who are the other
 * player's, so they're asked first. None outside pass and play.
 */
export function theirBring(
  state: GameState,
  mover: Hiker,
  bring: readonly HikerId[] | null,
): HikerId[] {
  if (!state.coop || !bring) return [];
  const me = ownerOf(state, mover.id);
  return bring.filter((id) => ownerOf(state, id) !== me);
}

/**
 * The other player said no: the move without their hikers, or a plain Move
 * for the mover alone when nobody's left to bring.
 */
export function bringWithout(
  mover: Hiker,
  tileId: TileId,
  bring: readonly HikerId[],
  theirs: readonly HikerId[],
  ride = false,
): Action | null {
  const left = bring.filter((id) => !theirs.includes(id));
  // A sleigh ride goes 2 tiles: nobody moves alone on one.
  if (!left.length && ride) return null;
  return popupAction(mover, tileId, left.length ? left : null, ride);
}

/** The next hiker who still has their action this phase, after the given one. */
export function nextReadyHiker(state: GameState, afterId: HikerId): Hiker | undefined {
  const order = state.hikers;
  const start = order.findIndex((h) => h.id === afterId);
  for (let i = 1; i <= order.length; i++) {
    const h = order[(start + i) % order.length];
    // Pass and play: only a hiker who's up (72, section 3.1).
    // Online, a hiker with a move planned is settled for now (87, section 4.3).
    const free = h && !h.acted && !state.coop?.plans?.[h.id];
    if (free && h.status === 'active' && isUp(state, h.id)) return h;
  }
  return undefined;
}

/** "Birch has already acted this morning." → "Already acted", for the small line by a name. */
export function shortWhy(reason: string): string {
  // "Birch can’t come along. Wet: …" → "Wet: …"
  const why = reason.replace(/^.*? can[’']t come along\. /, '');
  if (/already acted/.test(why)) return 'Already acted';
  if (/^Hungry|^Famished/.test(why)) return 'Too hungry';
  if (/^Exhausted|^Fatigued/.test(why)) return 'Too tired';
  if (why.length <= 24) return why;
  // A status's own name says enough ("Frozen: can’t move." → "Frozen").
  const name = /^([A-Z][\w’' ×-]{1,20}):/.exec(why)?.[1];
  return name ?? 'Can’t come';
}
