/**
 * Packing online (87-online-co-op.md, section 3.2): the packing rules
 * (logic.ts) for 2 to 4 players at once. Pure: every device applies the same
 * actions in the host's order (`packSteps`) and gets the same packing.
 *
 * - **Items:** one machine for everyone. The party's picks are split between
 *   the players, each packs only their own hikers, and a scan waits until
 *   everyone who still has picks has pressed for it.
 * - **Resources:** a machine for each player, with a random stream of its own,
 *   so nobody waits and nobody's scan changes another's screens.
 */
import { BALANCE } from '../config/balance';
import { seedRng } from '../engine/rng';
import {
  bundlesDone,
  canSpin,
  canTake,
  finish,
  itemsDone,
  newPacking,
  nextUp,
  picksFor,
  picksLeftFor,
  roomOf,
  spin,
  startTurn,
  STREAM,
  take,
  targets,
  toResources,
  type ForceSpin,
  type NewPacking,
  type PackingState,
  type PackMachine,
  type PackOnline,
} from './logic';

/** What a player does at the machine, as it goes to the host and out to everyone. */
export type PackAction =
  /** SCAN on the items machine, and taking that back. */
  | { do: 'vote'; force?: ForceSpin }
  | { do: 'unvote' }
  /** SCAN on their own machine. */
  | { do: 'scan'; force?: ForceSpin }
  | { do: 'take'; reel: number; hiker: number }
  /** The host's: on to the resources, and START THE HIKE. */
  | { do: 'resources' }
  | { do: 'finish' }
  /** The host packs for a player who's gone; a player leaves for good, and the host packs for them. */
  | { do: 'hand'; player: number }
  | { do: 'leave' };

/** One thing an action did: what to play on the screens, and how it stands after. */
export interface PackStep {
  kind: 'vote' | 'take' | 'spin' | 'resources' | 'finish' | 'hand';
  state: PackingState;
}

/** The party's picks between the players, in party order: earlier players get the extra one. */
function split(total: number, players: readonly number[]): Map<number, number> {
  const n = players.length || 1;
  return new Map(
    players.map((p, i) => [p, Math.floor(total / n) + (i < total % n ? 1 : 0)] as const),
  );
}

/** The players at the machine, in the order their first hiker stands in the party. */
const inOrder = (playerOf: readonly number[]): number[] => [...new Set(playerOf)];

/**
 * Each player's picks. As even as can be; Packed Toolbox's go to the player
 * whose hiker brought it, unless the level has a most (Black Diamond's 3 are
 * the party's, whatever anyone brought). What a player's bags can't hold goes
 * to the next player with room; `most` (`maxPicksEach`) caps them all.
 */
export function sharesOf(
  { seats, kit }: Pick<NewPacking, 'seats' | 'kit'>,
  playerOf: readonly number[],
  players: number,
  most: number | null = BALANCE.online.maxPicksEach,
): number[] {
  const order = inOrder(playerOf);
  const extra = (p: number) =>
    seats.reduce((n, seat, i) => n + (playerOf[i] === p ? (seat.extraPicks ?? 0) : 0), 0);
  const extras = order.reduce((n, p) => n + extra(p), 0);
  const capped = kit?.max != null;
  const even = split(picksFor(seats.length, capped ? extras : 0, kit), order);
  const room = (p: number) =>
    seats.reduce((n, seat, i) => n + (playerOf[i] === p ? roomOf(seat) : 0), 0);
  const share = Array.from({ length: players }, () => 0);
  let over = 0;
  // Twice around: what the last player can't hold goes on to the first.
  for (const [at, p] of [...order, ...order].entries()) {
    const want = over + (at < order.length ? (even.get(p) ?? 0) + (capped ? 0 : extra(p)) : 0);
    const has = share[p] ?? 0;
    const got = Math.min(want, room(p) - has);
    share[p] = has + got;
    over = want - got;
  }
  return most === null ? share : share.map((n) => Math.min(n, most));
}

/** The hike's seed for a player's own machine. */
const machineSeed = (seed: number, player: number): number =>
  (seed ^ STREAM ^ Math.imul(player + 1, 0x9e3779b1)) >>> 0;

/** The machine before its first scan, for players at once: `playerOf` is each seat's. */
export function newOnlinePacking(
  start: NewPacking & { playerOf: readonly number[]; players: number },
): PackingState {
  const share = sharesOf(start, start.playerOf, start.players);
  const online: PackOnline = {
    playerOf: [...start.playerOf],
    share,
    votes: share.map(() => false),
    machines: share.map((_, p): PackMachine => ({
      rng: seedRng(machineSeed(start.seed, p)),
      reels: [],
      respins: 0,
      freeSpin: false,
      jackpotOpen: false,
      turn: -1,
      last: null,
    })),
  };
  return { ...newPacking(start), picksLeft: share.reduce((a, b) => a + b, 0), online };
}

/** The packing as a player sees it: the shared machine, or their own. */
export function seenBy(s: PackingState, player: number): PackingState {
  if (!s.online) return s;
  const own = s.step === 'resources' ? s.online.machines[player] : null;
  return { ...s, ...own, me: player };
}

/** What a player does on their own machine, back into everyone's packing. */
function onMachine(
  s: PackingState,
  player: number,
  change: (mine: PackingState) => PackingState,
): PackingState {
  if (!s.online?.machines[player]) return s;
  const was = seenBy(s, player);
  const now = change(was);
  if (now === was) return s;
  const { rng, reels, respins, freeSpin, jackpotOpen, turn, last } = now;
  const mine = { rng, reels, respins, freeSpin, jackpotOpen, turn, last };
  return {
    ...s,
    packs: now.packs,
    online: {
      ...s.online,
      machines: s.online.machines.map((m, p) => (p === player ? mine : m)),
    },
  };
}

/** The hikers a player can pack for now (by seat). */
export const targetsFor = (s: PackingState, player: number): number[] => targets(seenBy(s, player));

/** The players who still have items to take: the ones a scan waits for. */
export const stillPicking = (s: PackingState): number[] =>
  (s.online?.share ?? []).flatMap((_, p) => (picksLeftFor(s, p) > 0 ? [p] : []));

/** The players a scan is still waiting for. */
export const scanWaitsFor = (s: PackingState): number[] =>
  stillPicking(s).filter((p) => !s.online?.votes[p]);

/** Whether a player can press SCAN on the items machine. */
export const canVote = (s: PackingState, player: number): boolean =>
  s.step === 'items' && canSpin(seenBy(s, player));

const withVote = (s: PackingState, player: number, on: boolean): PackingState =>
  s.online
    ? {
        ...s,
        online: { ...s.online, votes: s.online.votes.map((v, p) => (p === player ? on : v)) },
      }
    : s;

/** SCAN pressed: ready for the next one. */
export const vote = (s: PackingState, player: number): PackingState =>
  canVote(s, player) && !s.online?.votes[player] ? withVote(s, player, true) : s;

/** Pressed again: not ready after all. */
export const unvote = (s: PackingState, player: number): PackingState =>
  s.step === 'items' && s.online?.votes[player] ? withVote(s, player, false) : s;

/** Everyone who still has picks has pressed SCAN. */
const scanDue = (s: PackingState): boolean =>
  s.step === 'items' && stillPicking(s).length > 0 && !scanWaitsFor(s).length && canSpin(s);

/** The scan everyone pressed for, if it's due; the votes start again after it. */
function scanned(s: PackingState, force?: ForceSpin): PackStep[] {
  if (!scanDue(s)) return [];
  const next = spin(s, force);
  if (!next.online) return [];
  return [
    {
      kind: 'spin',
      state: { ...next, online: { ...next.online, votes: next.online.votes.map(() => false) } },
    },
  ];
}

/** A player takes a reel's item or bundle for one of their own hikers. */
function takeBy(s: PackingState, player: number, reel: number, hiker: number): PackingState {
  if (!canTake(seenBy(s, player), reel) || !targetsFor(s, player).includes(hiker)) return s;
  return s.step === 'items'
    ? take(s, reel, hiker)
    : onMachine(s, player, (mine) => take(mine, reel, hiker));
}

/** On to the resources: every player's machine lights up for their first hiker. */
function openMachines(s: PackingState): PackingState {
  const to = toResources(s);
  if (to === s) return s;
  const players = to.online?.machines.map((_, p) => p) ?? [];
  return players.reduce(startMachine, to);
}

/** A player's machine turns to their next hiker, if there is one. */
const startMachine = (s: PackingState, player: number): PackingState =>
  onMachine(s, player, (mine) => {
    const up = nextUp(mine);
    if (up === null) return mine;
    const next = structuredClone(mine);
    startTurn(next, up);
    return next;
  });

/** The host packs for this player from now on: their hikers, and the picks they had left. */
function handToHost(s: PackingState, player: number): PackingState {
  if (!s.online || player === 0 || !s.online.playerOf.includes(player)) return s;
  const hostDone = nextUp(seenBy(s, 0)) === null;
  const { share, votes, playerOf } = s.online;
  const online: PackOnline = {
    ...s.online,
    playerOf: playerOf.map((p) => (p === player ? 0 : p)),
    share: share.map((n, p) => (p === 0 ? n + (share[player] ?? 0) : p === player ? 0 : n)),
    votes: votes.map((v, p) => (p === player ? false : v)),
  };
  const next = { ...s, online };
  return s.step === 'resources' && hostDone ? startMachine(next, 0) : next;
}

/**
 * What an action does, step by step (a take can set off the scan the others
 * were waiting for). Empty: it can't be done, and nothing changes.
 */
export function packSteps(s: PackingState, action: PackAction, by: number): PackStep[] {
  const one = (kind: PackStep['kind'], state: PackingState): PackStep[] =>
    state === s ? [] : [{ kind, state }];
  const thenScan = (steps: PackStep[]): PackStep[] => {
    const last = steps.at(-1);
    return last ? [...steps, ...scanned(last.state)] : steps;
  };
  switch (action.do) {
    case 'vote': {
      const [voted] = one('vote', vote(s, by));
      return voted ? [voted, ...scanned(voted.state, action.force)] : [];
    }
    case 'unvote':
      return one('vote', unvote(s, by));
    case 'scan':
      if (s.step !== 'resources') return [];
      return one(
        'spin',
        onMachine(s, by, (mine) => spin(mine, action.force)),
      );
    case 'take':
      return thenScan(one('take', takeBy(s, by, action.reel, action.hiker)));
    case 'resources':
      return by === 0 && itemsDone(s) ? one('resources', openMachines(s)) : [];
    case 'finish':
      return by === 0 && bundlesDone(s) ? one('finish', finish(s)) : [];
    case 'hand':
      return by === 0 ? thenScan(one('hand', handToHost(s, action.player))) : [];
    case 'leave':
      return thenScan(one('hand', handToHost(s, by)));
  }
}

/** …and just how it stands after. */
export const packApply = (s: PackingState, action: PackAction, by: number): PackingState =>
  packSteps(s, action, by).at(-1)?.state ?? s;

/** What a player still has to take in the resources: the hiker who's up, and how many of their 2. */
export function bundlesLeft(
  s: PackingState,
  player: number,
): { hiker: number; taken: number } | null {
  const up = s.step === 'resources' ? nextUp(seenBy(s, player)) : null;
  return up === null ? null : { hiker: up, taken: s.packs[up]?.bundles.length ?? 0 };
}
