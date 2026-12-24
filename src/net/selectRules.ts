/**
 * Hiker Select online (87-online-co-op.md, section 3): four spots, each a
 * player's, on every device at once. The host keeps it (`SelectShared`);
 * each player sends what they change (`SelectOp`), and `applySelect` says
 * how it stands. Pure.
 *
 * - A player puts hikers only in their own spots, and only hikers their own
 *   pass has (`Locks`).
 * - Two players can't have the same hiker (or two versions of one): the
 *   first to reach the host keeps them.
 * - With 3 players the host gives the second hiker to anyone.
 * - Everyone presses READY; changing your hikers takes it back.
 */
import { BALANCE } from '../config/balance';
import { isPlayerColorId } from '../content/playerColors';
import { lockOf } from '../content/hikerLocks';
import { blockedBy, ROSTER_BY_ID } from '../content/roster';
import { TREES_BY_HIKER } from '../content/trails/trees';

export const SELECT_SPOTS = 4;

/** Where the setup is: picking hikers, the host picking how hard, or the host getting the hike ready. */
export type SelectStage = 'hikers' | 'level' | 'going';

export interface SelectShared {
  stage: SelectStage;
  /** Each spot's hiker, or null. */
  party: (string | null)[];
  /** Each picked hiker's starting path (a tree id). */
  starts: Record<string, string>;
  /** Each spot's player (their seat). */
  owners: number[];
  /** Each player's color. */
  colors: string[];
  /** Who has pressed READY. */
  ready: boolean[];
  /** The last change heard from each player, so theirs can stop waiting for it. */
  heard: number[];
}

export type SelectOp =
  /** The player's own spots as they want them (others' are ignored), and those hikers' paths. */
  | { op: 'mine'; party: (string | null)[]; starts: Record<string, string> }
  | { op: 'color'; colorId: string }
  | { op: 'ready'; on: boolean }
  /** A hiker unlocked with a key on their pass, just now. */
  | { op: 'unlocked'; ids: string[] }
  /** The host's: with 3 players, who takes two hikers. */
  | { op: 'owner'; spot: number; player: number }
  /** The host's: on to How Hard? and the hike, and back. */
  | { op: 'stage'; stage: SelectStage };

/** What the host knows of each player's pass: the Locked hikers it has opened. */
export type Locks = readonly (readonly string[])[];

/** Hiker Select opens: the spots shared out by how many play, everyone in their own color. */
export function newSelect(colors: readonly string[]): SelectShared {
  const n = Math.min(4, Math.max(2, colors.length)) as 2 | 3 | 4;
  return {
    stage: 'hikers',
    party: Array.from({ length: SELECT_SPOTS }, () => null),
    starts: {},
    owners: [...BALANCE.online.spots[n]],
    colors: [...colors],
    ready: colors.map(() => false),
    heard: colors.map(() => 0),
  };
}

/** The spots a player has. */
export const spotsOf = (s: Pick<SelectShared, 'owners'>, seat: number): number[] =>
  s.owners.flatMap((o, i) => (o === seat ? [i] : []));

/** The other player who has this hiker (or another version of them), or null. */
export function takenBy(s: SelectShared, id: string, seat: number): number | null {
  for (let i = 0; i < s.party.length; i++) {
    const other = s.party[i];
    if (!other || s.owners[i] === seat) continue;
    if (other === id || blockedBy([other], id)) return s.owners[i] ?? null;
  }
  return null;
}

/** Whether the host may give this spot to this player: only with 3, only the second hiker's spots. */
export function canGive(s: SelectShared, spot: number, player: number): boolean {
  if (s.colors.length !== 3) return false;
  const from = s.owners[spot];
  return (
    from !== undefined &&
    from !== player &&
    player >= 0 &&
    player < s.colors.length &&
    spotsOf(s, from).length > 1
  );
}

/** Their hiker is ready to go: one at least, and each with a path picked. */
export function pickedAll(s: SelectShared, seat: number): boolean {
  const mine = spotsOf(s, seat).flatMap((i) => s.party[i] ?? []);
  return mine.length > 0 && mine.every((id) => !TREES_BY_HIKER.has(id) || !!s.starts[id]);
}

/** Every player has a hiker and has pressed READY (the host's GO is theirs). */
export const allReady = (s: SelectShared): boolean =>
  s.colors.every((_, seat) => pickedAll(s, seat) && (seat === 0 || !!s.ready[seat]));

/** Who the host waits for, by seat. */
export const waitingOn = (s: SelectShared): number[] =>
  s.colors.flatMap((_, seat) => (seat > 0 && !(s.ready[seat] && pickedAll(s, seat)) ? [seat] : []));

/** Only the paths of hikers still in the party. */
function trimStarts(s: SelectShared): SelectShared {
  const starts = Object.fromEntries(
    Object.entries(s.starts).filter(([id, tree]) => tree && s.party.includes(id)),
  );
  return { ...s, starts };
}

const unready = (s: SelectShared, seat: number): boolean[] =>
  s.ready.map((r, i) => (i === seat ? false : r));

/** The player's spots as they asked, leaving out any hiker they can't have. */
function putMine(
  s: SelectShared,
  seat: number,
  op: Extract<SelectOp, { op: 'mine' }>,
  unlocked: readonly string[],
): SelectShared {
  const party = s.party.map((id, i) => (s.owners[i] === seat ? null : id));
  const starts = { ...s.starts };
  for (const i of spotsOf(s, seat)) {
    const id = op.party[i];
    if (!id || lockOf(id, unlocked, false) !== 'open') continue;
    const others = party.filter((x): x is string => !!x);
    if (others.includes(id) || blockedBy(others, id)) continue;
    party[i] = id;
    delete starts[id];
    const tree = op.starts[id];
    if (tree && TREES_BY_HIKER.get(id)?.trees.some((t) => t.id === tree)) starts[id] = tree;
  }
  return trimStarts({ ...s, party, starts, ready: unready(s, seat) });
}

/**
 * A player's change (`seat` 0 is the host). What isn't theirs to change, or
 * can't be, leaves it as it was.
 */
export function applySelect(
  s: SelectShared,
  seat: number,
  op: SelectOp,
  locks: Locks,
): SelectShared {
  if (seat < 0 || seat >= s.colors.length) return s;
  if (op.op === 'stage') {
    if (seat !== 0 || (op.stage !== 'hikers' && !allReady(s))) return s;
    // How Hard? comes before the hike.
    if (op.stage === 'going' && s.stage !== 'level') return s;
    return { ...s, stage: op.stage };
  }
  // The hikers are settled while the host picks how hard.
  if (s.stage !== 'hikers') return s;
  switch (op.op) {
    case 'mine':
      return putMine(s, seat, op, locks[seat] ?? []);
    case 'color':
      if (!isPlayerColorId(op.colorId) || s.colors.includes(op.colorId)) return s;
      return { ...s, colors: s.colors.map((c, i) => (i === seat ? op.colorId : c)) };
    case 'ready':
      if (op.on && !pickedAll(s, seat)) return s;
      return { ...s, ready: s.ready.map((r, i) => (i === seat ? op.on : r)) };
    case 'unlocked':
      // The host keeps each player's list (session.ts); nothing on the screen changes.
      return s;
    case 'owner': {
      if (seat !== 0 || !canGive(s, op.spot, op.player)) return s;
      const from = s.owners[op.spot]!;
      // The spot's hiker was the other player's pick: it comes out.
      return trimStarts({
        ...s,
        owners: s.owners.map((o, i) => (i === op.spot ? op.player : o)),
        party: s.party.map((id, i) => (i === op.spot ? null : id)),
        ready: s.ready.map((r, i) => (i === from || i === op.player ? false : r)),
      });
    }
  }
}

/** A player's change, marked heard (`n` counts their changes up). */
export function hearSelect(
  s: SelectShared,
  seat: number,
  n: number,
  op: SelectOp,
  locks: Locks,
): SelectShared {
  const next = applySelect(s, seat, op, locks);
  return { ...next, heard: next.heard.map((h, i) => (i === seat ? Math.max(h, n) : h)) };
}

// ---------------------------------------------------------------- off the wire

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** Four spots of hikers the game knows, or null. */
function readParty(v: unknown): (string | null)[] | null {
  if (!Array.isArray(v) || v.length !== SELECT_SPOTS) return null;
  const ok = v.every((x) => x === null || (isStr(x) && ROSTER_BY_ID.has(x)));
  return ok ? [...(v as (string | null)[])] : null;
}

function readStarts(v: unknown): Record<string, string> | null {
  if (!isObj(v)) return null;
  const out: Record<string, string> = {};
  for (const [id, tree] of Object.entries(v)) {
    if (!isStr(tree) || !ROSTER_BY_ID.has(id)) return null;
    out[id] = tree;
  }
  return out;
}

const isStage = (v: unknown): v is SelectStage => v === 'hikers' || v === 'level' || v === 'going';

export function parseSelectOp(v: unknown): SelectOp | null {
  if (!isObj(v)) return null;
  switch (v.op) {
    case 'mine': {
      const party = readParty(v.party);
      const starts = readStarts(v.starts);
      return party && starts ? { op: 'mine', party, starts } : null;
    }
    case 'color':
      return isStr(v.colorId) ? { op: 'color', colorId: v.colorId } : null;
    case 'ready':
      return typeof v.on === 'boolean' ? { op: 'ready', on: v.on } : null;
    case 'unlocked':
      return Array.isArray(v.ids) && v.ids.every(isStr)
        ? { op: 'unlocked', ids: [...(v.ids as string[])] }
        : null;
    case 'owner':
      return isCount(v.spot) && isCount(v.player)
        ? { op: 'owner', spot: v.spot, player: v.player }
        : null;
    case 'stage':
      return isStage(v.stage) ? { op: 'stage', stage: v.stage } : null;
    default:
      return null;
  }
}

export function parseSelect(v: unknown): SelectShared | null {
  if (!isObj(v) || !isStage(v.stage)) return null;
  const party = readParty(v.party);
  const starts = readStarts(v.starts);
  const { owners, colors, ready, heard } = v;
  if (!party || !starts || !Array.isArray(colors) || !colors.every(isStr)) return null;
  const n = colors.length;
  if (n < 2 || n > 4) return null;
  if (!Array.isArray(owners) || owners.length !== SELECT_SPOTS) return null;
  if (!owners.every((o) => isCount(o) && o < n)) return null;
  if (!Array.isArray(ready) || ready.length !== n) return null;
  if (!ready.every((r) => typeof r === 'boolean')) return null;
  if (!Array.isArray(heard) || heard.length !== n || !heard.every(isCount)) return null;
  return {
    stage: v.stage,
    party,
    starts,
    owners: [...(owners as number[])],
    colors: [...(colors as string[])],
    ready: [...(ready as boolean[])],
    heard: [...(heard as number[])],
  };
}
