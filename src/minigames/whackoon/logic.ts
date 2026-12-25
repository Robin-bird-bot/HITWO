/**
 * Whackoon (docs/design/14-minigames-trail-blocks.md, section 4):
 * whack-a-mole with raccoons popping out of trash cans. Pure and seeded,
 * stepped in small steps. Everyone plays at once, in colors.
 *
 * - **One shared clock** for the party.
 * - **Raccoons** wear a bandit mask in one hiker's color, dealt out evenly
 *   (every hiker's once, shuffled, then again). Each hiker needs a number of
 *   whacks on their own color; reaching it, they're done and pass.
 * - **Done hikers' raccoons** keep popping up: whacking one does nothing,
 *   and the mallet can't swing again for a moment. Be choosy.
 * - **Several up at once:** never fewer than the tier's fewest (when one
 *   goes down, another pops up within a moment), and another every so
 *   often up to the most.
 * - **Skunks** are decoys: whacking one sprays a fog over the cans for a
 *   moment and takes time off the clock.
 * - **The end:** when everyone is done or the clock runs out. Hikers short
 *   of their whacks fail and lose energy. Whackoon isn't a passing challenge.
 * - **Pass and play** (72-pass-and-play.md, sections 7.3 and 7.4): the clock
 *   is cut into the players' parts (`coop`). A player's hikers share one
 *   color, so they count together: their number is the sum of their hikers'
 *   and they're all done on it (`teams`). In a part only that player's
 *   raccoons pop up; at its end (or once that player is done, skipping the
 *   rest of it) everything up goes back down, and the game stands still
 *   until the handoff's CONTINUE. A skunk takes time only from its player's
 *   part.
 * - **Online** (88-minigames-online.md, section 2): one board for everyone,
 *   with more raccoons up the more players there are (`seats`). Anyone can
 *   whack any of them, a player's hikers count together, and a wasted whack
 *   only rests the mallet that swung.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { cutPart, inPart, newRun, partIndexAt, teamsOf, type CoopRun, type Side } from '../coop';
import { passFailResult } from '../lineup';
import { playersIn } from '../online';
import type { SharedRules } from '../shared';
import type { MinigameResult, Pay, Tier } from '../types';

const W = BALANCE.minigames.whackoon;
const ONLINE = BALANCE.online.minigames.whackoon;

export type { Tier };

/**
 * Something up in a can: when it came up, when it ducks back down, when it
 * was whacked, and (a raccoon) whose color it wears.
 */
export interface Mole {
  kind: 'raccoon' | 'skunk';
  color?: string;
  upAt: number;
  until: number;
  bonkedAt?: number;
  /** Online: the seat of the player who whacked it. */
  by?: number;
}

export interface WhackoonState {
  tier: Tier;
  /** Prepare's SLOWER RACCOONS: they stay up and pop up this many times as long. */
  slow: number;
  order: string[];
  /** The shared clock: what it started at and what's left. */
  clockSec: number;
  timeLeft: number;
  /** The hiker colors still to deal to raccoons. */
  deck: string[];
  /** The mallet can't swing again until this time (after a wasted whack). */
  malletUntil: number;
  /** Whacks each hiker needs on their own color. */
  target: number;
  cols: number;
  rows: number;
  /** Each can, row by row: what's up in it, if anything. */
  cans: (Mole | null)[];
  whacks: Record<string, number>;
  /** When the next one pops up (the rhythm), and when one pops up to keep the fewest up. */
  nextPop: number;
  refillAt: number | null;
  /** The skunk's spray covers the cans until this time. */
  fogUntil: number;
  skunkChance: number;
  time: number;
  over: boolean;
  /**
   * Pass and play (72, section 7.3): the players' parts of the clock (in
   * seconds gone, `clockSec - timeLeft`). A new part stands still until the
   * handoff's CONTINUE.
   */
  coop?: CoopRun;
  /** Pass and play (72, section 7.4): each hiker's team, keyed by their player's first hiker. */
  teams?: Readonly<Record<string, string>>;
  /** Online: how many players are in it, and when each one's mallet can swing again. */
  players?: number;
  rests?: Readonly<Record<number, number>>;
  rng: RngState;
}

export function newWhackoon(
  options: {
    tier: Tier;
    skunks?: 'auto' | 'on' | 'off';
    /** Prepare: the share slower, and no skunks. */
    slower?: number;
    noSkunks?: boolean;
    /** Prepare SHINY BAIT: whacks fewer each (24-challenges-reset.md, section 5). */
    fewerWhacks?: number;
    /** Pass and play (72, section 7.3): each hiker's player; the clock is split between them. */
    coop?: Readonly<Record<string, Side>>;
    /** Online: each hiker's player's seat. */
    seats?: Readonly<Record<string, number>>;
  },
  order: readonly string[],
  seed: number,
): WhackoonState {
  const t = W.tiers[options.tier];
  const skunkChance =
    options.noSkunks || options.skunks === 'off'
      ? 0
      : options.skunks === 'on'
        ? t.skunks || W.skunksOn
        : t.skunks;
  const slow = 1 / (1 - Math.max(0, Math.min(0.6, options.slower ?? 0)));
  const clockSec = W.secPerHiker * order.length;
  return {
    tier: options.tier,
    slow,
    order: [...order],
    clockSec,
    timeLeft: clockSec,
    deck: [],
    malletUntil: 0,
    target: Math.max(1, t.target - Math.max(0, options.fewerWhacks ?? 0)),
    cols: t.cols,
    rows: 3,
    cans: Array.from({ length: t.cols * 3 }, () => null),
    whacks: Object.fromEntries(order.map((id) => [id, 0])),
    nextPop: t.everySec * slow,
    refillAt: W.refillSec,
    fogUntil: 0,
    skunkChance,
    time: 0,
    over: order.length === 0,
    ...(options.coop
      ? { coop: newRun(options.coop, clockSec, order), teams: teamsOf(order, options.coop) }
      : {}),
    ...(options.seats
      ? { teams: teamsOf(order, options.seats), players: playersIn(options.seats), rests: {} }
      : {}),
    rng: seedRng(seed),
  };
}

/** A hiker's team: their player's hikers in pass and play (72, section 7.4), else just them. */
export const teamOf = (s: Pick<WhackoonState, 'order' | 'teams'>, id: string): string[] =>
  s.teams ? s.order.filter((h) => s.teams![h] === s.teams![id]) : [id];

/** A hiker's team's whacks, all together. */
export const teamWhacks = (s: Pick<WhackoonState, 'order' | 'teams' | 'whacks'>, id: string) =>
  teamOf(s, id).reduce((n, h) => n + (s.whacks[h] ?? 0), 0);

/** A hiker's number: their team's, the sum of each hiker's (72, section 7.4). */
export const goalOf = (s: Pick<WhackoonState, 'order' | 'teams' | 'target'>, id: string) =>
  s.target * teamOf(s, id).length;

/** Whether a hiker (with their team, in pass and play) has reached their number. */
export const isDone = (s: WhackoonState, id: string): boolean => teamWhacks(s, id) >= goalOf(s, id);

/** How far into the clock it is (the parts' measure). */
const gone = (s: Pick<WhackoonState, 'clockSec' | 'timeLeft'>) => s.clockSec - s.timeLeft;

/**
 * Pass and play: part `at` starts. Everything up goes back down, the deck
 * starts over with the new player's colors, the fog and the mallet's rest
 * clear, and the game stands still for the handoff.
 */
function startPart(s: WhackoonState, at: number): WhackoonState {
  if (!s.coop) return s;
  return {
    ...s,
    coop: { ...s.coop, at, wait: true },
    cans: s.cans.map(() => null),
    deck: [],
    fogUntil: 0,
    malletUntil: 0,
    refillAt: null,
  };
}

/**
 * Pass and play: the part's player is done, so the rest of their part is
 * skipped (the clock is that much shorter) and the next part starts; after
 * the last part, the game ends.
 */
function partDone(s: WhackoonState): WhackoonState {
  const run = s.coop;
  if (!run || run.at >= run.parts.length - 1) return { ...s, over: true };
  const { run: cut, by } = cutPart(run, gone(s));
  return startPart(
    { ...s, coop: cut, clockSec: s.clockSec - by, timeLeft: s.timeLeft - by },
    run.at + 1,
  );
}

/** When this player's mallet can swing again. */
export const restUntil = (s: WhackoonState, seat = 0): number =>
  s.rests ? (s.rests[seat] ?? 0) : s.malletUntil;

/** Whether something in a can is still up and can be whacked. */
const live = (m: Mole | null, time: number): m is Mole =>
  !!m && m.bonkedAt === undefined && time < m.until;

/** How many are up and whackable now. */
export const upNow = (s: Pick<WhackoonState, 'cans' | 'time'>): number =>
  s.cans.filter((m) => live(m, s.time)).length;

/** Pops one up in an empty can: a skunk now and then, otherwise a raccoon in the next color. */
function popOne(s: WhackoonState, rng: RngState): WhackoonState {
  const empty = s.cans.flatMap((m, i) => (m ? [] : [i]));
  if (!empty.length) return s;
  const t = W.tiers[s.tier];
  const i = empty[int(rng, 0, empty.length - 1)]!;
  const kind = nextFloat(rng) < s.skunkChance ? 'skunk' : 'raccoon';
  let deck = s.deck;
  let color: string | undefined;
  if (kind === 'raccoon') {
    // Pass and play: only the part's player's colors.
    if (!deck.length)
      deck = shuffle(rng, s.coop ? s.order.filter((id) => inPart(s.coop, id)) : s.order);
    [color, ...deck] = deck;
  }
  const cans = [...s.cans];
  cans[i] = { kind, upAt: s.time, until: s.time + t.upSec * s.slow, ...(color ? { color } : {}) };
  return { ...s, cans, deck };
}

/** How many can be up, and how often another pops up: a tier's, and more with more players. */
function pace(s: Pick<WhackoonState, 'tier' | 'slow' | 'players' | 'cans'>) {
  const t = W.tiers[s.tier];
  const more = ((s.players ?? 1) - 1) * ONLINE.moreUp;
  return {
    minUp: t.minUp + more,
    maxUp: Math.min(s.cans.length - 1, t.maxUp + more),
    everySec: (t.everySec * s.slow) / (s.players ?? 1),
  };
}

/** Time passes: things duck down, new ones pop up (never fewer than the fewest), and the clock runs. */
export function tick(s0: WhackoonState, dt: number): WhackoonState {
  // Pass and play: still while the device passes.
  if (s0.over || s0.coop?.wait) return s0;
  const t = pace(s0);
  const rng = [...s0.rng] as RngState;
  const time = s0.time + dt;
  const timeLeft = s0.timeLeft - dt;
  if (timeLeft <= 0) return { ...s0, rng, time, timeLeft: 0, over: true };
  // Pass and play: a new part starts (and stands still for the handoff).
  if (s0.coop) {
    const at = partIndexAt(s0.coop.parts, s0.clockSec - timeLeft);
    if (at > s0.coop.at) return startPart({ ...s0, rng, time, timeLeft }, at);
  }

  // Ducking back down (or dropping after a bonk).
  const cans = s0.cans.map((m) =>
    !m
      ? null
      : m.bonkedAt !== undefined
        ? time - m.bonkedAt >= W.bonkSec
          ? null
          : m
        : time >= m.until
          ? null
          : m,
  );
  let s: WhackoonState = { ...s0, rng, time, timeLeft, cans };

  // Never fewer than the fewest: under it, one pops up within a moment (as many as it takes).
  let refillAt = s.refillAt;
  if (upNow(s) < t.minUp) {
    refillAt ??= time + W.refillSec;
    if (time >= refillAt) {
      while (upNow(s) < t.minUp && s.cans.some((m) => !m)) s = popOne(s, rng);
      refillAt = null;
    }
  } else refillAt = null;

  // The rhythm: another now and then, up to the most.
  let nextPop = s.nextPop;
  if (time >= nextPop) {
    nextPop = time + t.everySec;
    if (upNow(s) < t.maxUp) s = popOne(s, rng);
  }
  return { ...s, nextPop, refillAt };
}

/**
 * A whack at a can. A skunk sprays: a fog over the cans and less time. A
 * raccoon counts for the hiker in its color (everyone done ends it). A done
 * hiker's raccoon does nothing, and the mallet can't swing again for a
 * moment; nothing can be whacked while it's resting. `seat`: online, whose
 * mallet it is.
 */
export function whack(
  s: WhackoonState,
  can: number,
  seat = 0,
): { state: WhackoonState; outcome: 'bonk' | 'spray' | 'wasted' | 'empty' } {
  const m = s.cans[can];
  if (s.over || s.coop?.wait || s.time < restUntil(s, seat) || !live(m ?? null, s.time))
    return { state: s, outcome: 'empty' };
  const cans = [...s.cans];
  if (m!.kind === 'skunk') {
    cans[can] = null;
    // Pass and play: only from this player's part (the next tick hands over at its end).
    const part = s.coop?.parts[s.coop.at];
    const cost = part ? Math.min(W.sprayCostSec, part.to - gone(s)) : W.sprayCostSec;
    return {
      state: {
        ...s,
        cans,
        fogUntil: s.time + W.sprayFogSec,
        timeLeft: s.timeLeft - cost,
      },
      outcome: 'spray',
    };
  }
  const who = m!.color;
  if (!who) return { state: s, outcome: 'empty' };
  if (isDone(s, who)) {
    const until = s.time + W.donePauseSec;
    return {
      state: s.rests
        ? { ...s, rests: { ...s.rests, [seat]: until } }
        : { ...s, malletUntil: until },
      outcome: 'wasted',
    };
  }
  cans[can] = { ...m!, bonkedAt: s.time, ...(s.players ? { by: seat } : {}) };
  const whacks = { ...s.whacks, [who]: (s.whacks[who] ?? 0) + 1 };
  const next = { ...s, cans, whacks };
  // Pass and play: the part's player done skips the rest of their part.
  if (next.coop && s.order.every((id) => !inPart(next.coop, id) || isDone(next, id)))
    return { state: partDone(next), outcome: 'bonk' };
  return { state: { ...next, over: s.order.every((id) => isDone(next, id)) }, outcome: 'bonk' };
}

/** What a player can do on a board everyone's at (88, section 2). */
export interface WhackoonAct {
  can: number;
}
export const WHACKOON_SHARED: SharedRules<WhackoonState, WhackoonAct> = {
  sec: 1 / 120,
  over: (s) => s.over,
  step: tick,
  act: (s, a, seat) => whack(s, a.can, seat).state,
};

/**
 * Hikers who reached their number pass; the rest fail and lose energy. In
 * pass and play a player's hikers pass or fail together, each paying their
 * own energy.
 */
export function result(s: WhackoonState): MinigameResult {
  const pays: Record<string, Pay> = Object.fromEntries(
    s.order.filter((id) => !isDone(s, id)).map((id) => [id, { energy: W.failEnergy }]),
  );
  return { ...passFailResult(s.order, (id) => isDone(s, id)), pays };
}
