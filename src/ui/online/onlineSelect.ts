/**
 * Hiker Select online (87-online-co-op.md, section 3): what the screen needs
 * from the room, and what its tags and button say (87-89-game-text.md,
 * "Hiker Select"). The rules are the host's (src/net/selectRules.ts). Pure.
 */
import type { PlayerColorId } from '../../content/playerColors';
import {
  allReady,
  pickedAll,
  takenBy,
  waitingOn,
  type SelectOp,
  type SelectShared,
} from '../../net/selectRules';
import type { SelectPlayer } from '../coop/PlayersBar';

/** The room, as Hiker Select sees it. */
export interface OnlineSelect {
  /** This device's player. */
  seat: number;
  /** Everyone, the host first, each in their color now. Only this player's colors are known. */
  players: readonly SelectPlayer[];
  /** How it stands, with this player's changes on it already. */
  shared: SelectShared;
  /** The same, read right now (between draws). */
  now(): SelectShared | null;
  send(op: SelectOp): void;
}

const up = (name: string) => name.toUpperCase();

/** A hiker another player took. */
export const hasThem = (name: string): string => `${up(name)} HAS THEM`;
export const waitingForName = (name: string): string => `WAITING FOR ${up(name)}…`;
export const READY = 'READY';
export const START_HIKE = 'START HIKE';

/** The line after the players' chips (87, section 3.1): whose the dim spots are. */
export function dimSpotsLine(others: readonly string[]): string {
  const start = 'Drag a hiker into your spots.';
  const [only] = others;
  if (only === undefined) return start;
  return others.length === 1
    ? `${start} The dim spots are ${only}’s: they pick on their own screen.`
    : `${start} The dim spots are the other players’: they pick on their own screens.`;
}

/** The spot's player color, for a shared color id. */
export const colorsOf = (s: SelectShared): PlayerColorId[] => s.colors as PlayerColorId[];

/** Whether this player may put this hiker in this spot (their pass has them: the caller's). */
export const spotTakes = (s: SelectShared, seat: number, id: string, spot: number): boolean =>
  s.owners[spot] === seat && takenBy(s, id, seat) === null;

/**
 * Whose a spot is, when it's another player's (their name); '' when it's
 * nobody's (its box on the settings board is empty), which isn't drawn.
 */
export const theirName = (
  o: Pick<OnlineSelect, 'seat' | 'players' | 'shared'>,
  spot: number,
): string | null => {
  const owner = o.shared.owners[spot] ?? null;
  if (owner === null) return '';
  return owner === o.seat ? null : (o.players[owner]?.name ?? '');
};

/** The other player who has this hiker, or another version of them (their name). */
export function takenName(
  o: Pick<OnlineSelect, 'seat' | 'players' | 'shared'>,
  id: string,
): string | null {
  const by = takenBy(o.shared, id, o.seat);
  return by === null ? null : (o.players[by]?.name ?? '');
}

/** What another player's empty spot says. */
export const theirEmpty = (name: string): string => waitingForName(name);

/** Each hiker's path: this player's own picks, and the others' as the host has them. */
export function mergeStarts(
  s: SelectShared,
  seat: number,
  mine: Readonly<Record<string, string>>,
): Record<string, string> {
  const out = { ...mine };
  s.party.forEach((id, i) => {
    if (!id || s.owners[i] === seat) return;
    delete out[id];
    const tree = s.starts[id];
    if (tree) out[id] = tree;
  });
  return out;
}

/** This player's hikers' paths, out of all their picks. */
export function ownStarts(
  party: readonly (string | null)[],
  s: Pick<SelectShared, 'owners'>,
  seat: number,
  starts: Readonly<Record<string, string>>,
): Record<string, string> {
  const out: Record<string, string> = {};
  party.forEach((id, i) => {
    const tree = id && s.owners[i] === seat ? starts[id] : undefined;
    if (id && tree) out[id] = tree;
  });
  return out;
}

/** This player's spots as they want them, to send; null when nothing of theirs changed. */
export function mineOp(
  s: SelectShared,
  seat: number,
  party: readonly (string | null)[],
  starts: Readonly<Record<string, string>>,
): SelectOp | null {
  const next = s.party.map((id, i) => (s.owners[i] === seat ? (party[i] ?? null) : id));
  const mine = ownStarts(next, s, seat, starts);
  const was = ownStarts(s.party, s, seat, s.starts);
  const same =
    next.every((id, i) => id === s.party[i]) && JSON.stringify(mine) === JSON.stringify(was);
  return same ? null : { op: 'mine', party: next, starts: mine };
}

/** Hiker Select's main button online: READY for a joiner, GO for the host. */
export interface OnlineButton {
  label: string;
  /** What pressing it does; null: dim. */
  act: 'ready' | 'unready' | 'go' | null;
}

export function onlineButton(o: Pick<OnlineSelect, 'seat' | 'players' | 'shared'>): OnlineButton {
  const { seat, shared, players } = o;
  const picked = pickedAll(shared, seat);
  const others = waitingOn(shared).filter((p) => p !== seat);
  const name = (p: number) => players[p]?.name ?? '';
  if (seat !== 0) {
    if (!shared.ready[seat] || !picked) return { label: READY, act: picked ? 'ready' : null };
    return { label: waitingForName(name(others[0] ?? 0)), act: 'unready' };
  }
  if (!picked) return { label: START_HIKE, act: null };
  if (allReady(shared)) return { label: START_HIKE, act: 'go' };
  return { label: waitingForName(name(others[0] ?? 1)), act: null };
}
