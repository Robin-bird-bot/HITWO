/**
 * What the trail shows of an online hike (87-online-co-op.md, section 6), pure
 * so it can be tested without a page: each player's chip, the DONE button, the
 * planned moves on the map, and what waits for this player.
 */
import { playerColor, type PlayerColorId } from '../../content/playerColors';
import { hikerColor } from '../../content/characters';
import type { GameState, Hiker, HikerId, TileId } from '../../engine';
import {
  ableHikers,
  isOnline,
  ownerOf,
  playerAt,
  type MovePlan,
  type PlayerIndex,
} from '../../engine/coop';
import { isHikeOver } from '../../engine/health';
import {
  answerFirst,
  partyOpen,
  partyWindow,
  playersHere,
  playersPlanning,
  requestsFor,
  waitingFor as waitingPlayers,
} from '../../engine/online';
import { STAT_META } from '../panels/hikerInfo';
import { canStillAct, doneButton, REQUEST, waitingFor, type ChipState } from './onlineWords';
import { meOf } from './translate';

export { meOf };

export const nameOfPlayer = (state: GameState, p: PlayerIndex): string =>
  state.coop ? playerAt(state.coop, p).name : '';

/** Everyone still on the hike, in the lobby's order. */
export function playersOn(state: GameState): PlayerIndex[] {
  const c = state.coop;
  if (!c) return [];
  return c.players.map((_, i) => i as PlayerIndex).filter((p) => !c.left?.includes(p));
}

/** The party's window that's waiting for everyone's CONTINUE, or null. */
export function openWindow(state: GameState): string | null {
  const c = state.coop;
  if (!c) return null;
  const waiting = c.readyFor && c.readyFor !== c.closed ? c.readyFor : undefined;
  return partyWindow(state) ?? waiting ?? null;
}

/** This player has pressed CONTINUE on it. */
export const hasContinued = (state: GameState, p: PlayerIndex, window: string | null): boolean =>
  !!window && state.coop?.readyFor === window && !!state.coop.ready?.includes(p);

/** Who the open window still waits for, but for `me`. */
export const stillReading = (state: GameState, window: string | null): PlayerIndex[] =>
  window ? playersHere(state).filter((p) => !hasContinued(state, p, window)) : [];

export interface PlayerChip {
  player: PlayerIndex;
  name: string;
  colorId: PlayerColorId;
  state: ChipState;
  me: boolean;
  /** They pressed END: nothing more from them this phase. */
  end: boolean;
}

/** The players bar's chips. `away`: the seats whose link is lost. */
export function playerChips(state: GameState, away: readonly number[]): PlayerChip[] {
  const c = state.coop;
  if (!c || !isOnline(state)) return [];
  const window = openWindow(state);
  const open = !!window || partyOpen(state);
  const planning = playersPlanning(state);
  return playersOn(state).map((p) => {
    const chip = (): ChipState => {
      if (away.includes(p) || c.out?.includes(p)) return 'away';
      if (open) return window && hasContinued(state, p, window) ? 'done' : 'reading';
      return c.done?.includes(p) || !planning.includes(p) ? 'done' : 'planning';
    };
    return {
      player: p,
      name: playerAt(c, p).name,
      colorId: playerAt(c, p).colorId,
      state: chip(),
      me: p === meOf(state),
      end: !!c.end?.includes(p),
    };
  });
}

/** This player's hikers who can act and have nothing planned. */
export const freeHikers = (state: GameState, p: PlayerIndex = meOf(state)): Hiker[] =>
  ableHikers(state, p).filter((h) => !h.acted && !state.coop?.plans?.[h.id]);

/** Every hiker of this player's. */
export const ownIds = (state: GameState, p: PlayerIndex = meOf(state)): HikerId[] =>
  state.hikers.filter((h) => ownerOf(state, h.id) === p).map((h) => h.id);

/** The colors of the players who tapped the Woods Monster's tome `i` (section 4.7). */
export const tapColors = (state: GameState, i: number): string[] =>
  playersOn(state)
    .filter((p) => state.coop?.gifts?.[p] === i)
    .map((p) => playerColor(playerAt(state.coop!, p).colorId).shade);

/** The DONE button (END TURN's place in pass and play). */
export interface DoneLook {
  label: string;
  /** DM Sans, under it, or none. */
  sub?: string;
  /** Pressed: pressing again takes it back. */
  pressed: boolean;
  /** Nothing to press: someone has to be answered, or the round is the others'. */
  off: boolean;
}

export function doneLook(state: GameState): DoneLook {
  const c = state.coop!;
  const me = meOf(state);
  const others = waitingPlayers(state).filter((p) => p !== me);
  const names = others.map((p) => nameOfPlayer(state, p));
  const asked = requestsFor(state, me)[0];
  const by = asked && c.requests?.[asked]?.by;
  const answer = by && answerFirst(state, me) ? nameOfPlayer(state, ownerOf(state, by)) : null;
  // An extra round that's only the others' (section 4.5): who it waits for, and why.
  if (!answer && c.round && !playersPlanning(state).includes(me) && names.length) {
    const able = others.flatMap((p) => freeHikers(state, p).map((h) => h.name));
    return {
      label: waitingFor(names),
      ...(able.length ? { sub: canStillAct(able) } : {}),
      pressed: true,
      off: true,
    };
  }
  const pressed = !!c.done?.includes(me);
  return { label: doneButton({ done: pressed, waiting: names, answer }), pressed, off: !!answer };
}

/** The planning of a round, for the timer and the notices: changes with each new one. */
export const roundKey = (state: GameState): string =>
  `${state.day}-${state.phase}-${state.coop?.round ?? 0}`;

/** This player has something to plan or press now. */
export function planningNow(state: GameState, p: PlayerIndex = meOf(state)): boolean {
  const c = state.coop;
  if (!c || isHikeOver(state) || partyOpen(state) || c.flow === 'open') return false;
  return playersPlanning(state).includes(p) && !c.done?.includes(p);
}

/**
 * What waits for this player, as one key (null when nothing does): a new one
 * plays the soft sound (section 5.4).
 */
export function yourMove(state: GameState): string | null {
  const c = state.coop;
  if (!c || isHikeOver(state)) return null;
  const me = meOf(state);
  const asked = requestsFor(state, me);
  if (asked.length) return `asked:${asked.join()}`;
  if (c.vote && !c.vote.yes.includes(me)) return `vote:${c.vote.action.type}:${c.vote.by}`;
  const window = openWindow(state);
  if (window) return hasContinued(state, me, window) ? null : `window:${window}`;
  return planningNow(state, me) ? `plan:${roundKey(state)}` : null;
}

// ------------------------------------------------- Planned moves on the map

/** One arrow on the map: the hikers going the same way together, or one who's been asked. */
export interface PlanMark {
  key: string;
  from: TileId;
  to: TileId;
  /** The mover's player color; grey while another player is asked. */
  color: string | null;
  /** The cost chip: what it takes from whoever leads. */
  cost: string;
  hikers: HikerId[];
  /** Another player's hiker, asked for: `ELLIE · REQUESTED`. */
  asked?: string;
}

const costWords = (cost: MovePlan['cost']): string => {
  const parts = (['energy', 'appetite', 'morale'] as const).flatMap((k) =>
    cost[k] ? [`−${Math.abs(cost[k])} ${STAT_META[k].label}`] : [],
  );
  return parts.length ? parts.join(' · ') : 'No cost';
};

/** Every planned move and every hiker asked for, an arrow each way from each tile. */
export function planMarks(state: GameState): PlanMark[] {
  const c = state.coop;
  if (!c?.plans) return [];
  const hiker = (id: HikerId) => state.hikers.find((h) => h.id === id);
  const marks = new Map<string, PlanMark>();
  for (const { id } of state.hikers) {
    const plan = c.plans[id];
    const h = hiker(id);
    const to = plan?.path[plan.path.length - 1];
    if (!plan || !h || !to) continue;
    // One arrow for a player's hikers going the same way.
    const key = `${ownerOf(state, id)}:${h.tileId}:${to}`;
    const had = marks.get(key);
    if (had) had.hikers.push(id);
    else {
      marks.set(key, {
        key,
        from: h.tileId,
        to,
        color: hikerColor(h),
        cost: costWords(plan.cost),
        hikers: [id],
      });
    }
  }
  for (const [id, asked] of Object.entries(c.requests ?? {})) {
    const h = hiker(id);
    const to = asked.path[asked.path.length - 1];
    if (!h || !to) continue;
    marks.set(`asked:${id}`, {
      key: `asked:${id}`,
      from: h.tileId,
      to,
      color: null,
      cost: '',
      hikers: [id],
      asked: REQUEST.requested(h.name),
    });
  }
  return [...marks.values()];
}

/** What became of the hikers this player asked for, between one look at the hike and the next. */
export function answersTo(
  before: GameState,
  after: GameState,
): { hikerId: HikerId; coming: boolean }[] {
  const me = meOf(before);
  return Object.entries(before.coop?.requests ?? {}).flatMap(([hikerId, { by }]) => {
    if (ownerOf(before, by) !== me || after.coop?.requests?.[hikerId]) return [];
    const plan = after.coop?.plans?.[hikerId];
    return [{ hikerId, coming: plan?.with === by }];
  });
}
