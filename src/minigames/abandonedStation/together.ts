/**
 * Bountiful Ranger Station with everyone in it at once
 * (88-minigames-online.md, section 3): one station, and a hiker of each
 * player's searching it together, on the one clock.
 *
 * - **Rounds** (Claude's call): each player's first hikers search one station,
 *   then their second ones the next. Out of time, or everyone kicked out, ends
 *   a round. A player with no hiker left in one looks on.
 * - Everyone keeps what they found themselves. A piece two hikers search at
 *   once goes to the first one done.
 * - The rangers see every hiker (`station/team.ts`), and a haunted piece or a
 *   ghost is in the light when it's in anyone's.
 * - The station has more in it for each player after the first
 *   (`BALANCE.online.minigames.abandonedStation`).
 *
 * Each hiker goes by the one-device rules (`logic.ts`), on a view of the
 * station as theirs (`viewOf`). Pure, seeded, and plain data (`shared.ts`).
 */
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { seatsIn } from '../online';
import type { SharedRules } from '../shared';
import { caughtBy } from '../station/patrol';
import { only, without } from '../station/parts';
import { NOWHERE, solidOf, stepTeamPatrol, type Minded } from '../station/team';
import type { MinigameResult } from '../types';
import { abandonedBot } from './bot';
import {
  doAct,
  haunt,
  moveHiker,
  newStation,
  result,
  spook,
  stationCounts,
  WANDER,
  type AbandonedState,
  type StationAct,
  type StationCounts,
  type StationOptions,
} from './logic';

const AS = BALANCE.minigames.abandonedStation;
const N = BALANCE.online.minigames.abandonedStation;

/** What each hiker in the station has of their own. */
const OWN = [
  'searching',
  'pos',
  'facing',
  'aimed',
  'path',
  'then',
  'move',
  'kicked',
  'found',
] as const;
type Own = Pick<AbandonedState, (typeof OWN)[number]>;
const ownOf = (s: Own): Own => only(s, ...OWN);
export interface Searcher extends Own {
  id: string;
  seat: number;
}

export interface BountifulTogether {
  /** The station and everything that's everyone's: the clock, what's searched, the rangers and ghosts. */
  station: Omit<AbandonedState, keyof Own | 'solid' | 'turns'>;
  seats: Readonly<Record<string, number>>;
  order: string[];
  /** Who searches together, a round each. */
  rounds: string[][];
  round: number;
  /** Seconds until the round starts. */
  handoff: number;
  searchers: Searcher[];
  /** The hiker each ranger minds. */
  prey: (string | null)[];
  sec: number;
  time: number;
  over: boolean;
}

/** The hikers of a round where they start: side by side at the way in. */
function lineUp(
  ids: readonly string[],
  seats: Readonly<Record<string, number>>,
  start: { x: number; y: number },
): Searcher[] {
  return ids.map((id, k) => ({
    id,
    seat: seats[id]!,
    searching: null,
    pos: { x: start.x + (k - (ids.length - 1) / 2) * N.apart, y: start.y },
    facing: -Math.PI / 2,
    aimed: false,
    path: [],
    then: null,
    move: { x: 0, y: 0 },
    kicked: null,
    found: null,
  }));
}

/** A round's station, with more in it the more hikers search it. */
function stationFor(counts: StationCounts, rng: RngState, hikers: number) {
  const more = 1 + N.moreFurniture * (hikers - 1);
  const [least, most] = AS.furniture;
  const made = newStation(counts, rng, {
    furniture: [Math.round(least * more), Math.round(most * more)],
    footlockers: AS.tiers[counts.tier].footlockers * hikers,
  });
  return without(made, 'solid');
}

export function newBountifulTogether(
  options: StationOptions,
  order: readonly string[],
  seats: Readonly<Record<string, number>>,
  seed: number,
): BountifulTogether {
  const rng = seedRng(seed);
  const counts = stationCounts(options);
  const lines = seatsIn(seats).map((seat) => order.filter((id) => seats[id] === seat));
  const rounds = Array.from({ length: Math.max(0, ...lines.map((l) => l.length)) }, (_, k) =>
    lines.flatMap((l) => l[k] ?? []),
  );
  const first = rounds[0] ?? [];
  const sec = options.sec ?? AS.tiers[options.tier].sec;
  const made = stationFor(counts, rng, Math.max(1, first.length));
  return {
    station: {
      ...counts,
      ...made,
      searched: [],
      litFor: {},
      spotted: [],
      kickedOut: [],
      left: sec,
      turnTime: 0,
      events: [],
      wins: {},
      time: 0,
      over: !first.length,
      rng,
    },
    seats,
    order: [...order],
    rounds,
    round: 0,
    handoff: 0,
    searchers: lineUp(first, seats, made.plan.start),
    prey: made.rangers.map(() => null),
    sec,
    time: 0,
    over: !first.length,
  };
}

/** The hikers whose part is over: a round before this one's, or kicked out. */
const doneIn = (t: BountifulTogether): Record<string, boolean> =>
  Object.fromEntries(
    t.rounds.flatMap((ids, k) =>
      ids.flatMap((id) =>
        t.over || k < t.round || t.station.kickedOut.includes(id) ? [[id, true]] : [],
      ),
    ),
  );

/** The station as one of its hikers' own: what the one-device rules and the screen go by. */
export function viewFor(t: BountifulTogether, h: Searcher): AbandonedState {
  return {
    ...t.station,
    ...ownOf(h),
    solid: solidOf(t.station.plan),
    turns: { order: t.order, at: t.order.indexOf(h.id), done: doneIn(t), handoff: t.handoff },
    over: t.over,
  };
}

/** This player's hiker in the station. */
export const searcherOf = (t: BountifulTogether, seat: number): Searcher | undefined =>
  t.searchers.find((h) => h.seat === seat);

/** What a player sees: their hiker's view, or with none left in this round, another's. */
export function seenBy(t: BountifulTogether, seat: number): Searcher {
  const own = searcherOf(t, seat);
  if (own && own.kicked === null) return own;
  if (own && t.station.turnTime - own.kicked! < AS.kickedSec) return own;
  return t.searchers.find((h) => h.kicked === null) ?? own ?? t.searchers[0]!;
}

/** Puts a hiker's view back: their own things, and what they changed for everyone. */
function put(t: BountifulTogether, h: Searcher, v: AbandonedState): BountifulTogether {
  const station = { ...without(v, 'solid', 'turns', ...OWN), over: t.over };
  return {
    ...t,
    station,
    searchers: t.searchers.map((x) => (x.id === h.id ? { ...x, ...ownOf(v) } : x)),
  };
}

function act(t: BountifulTogether, a: StationAct, seat: number): BountifulTogether {
  const h = searcherOf(t, seat);
  if (!h || t.over || t.handoff > 0 || h.kicked !== null) return t;
  const v = viewFor(t, h);
  const next = doAct(v, a);
  return next === v ? t : put(t, h, next);
}

/** The next round's hikers in a station of their own, or the end. */
function nextRound(t: BountifulTogether): BountifulTogether {
  const round = t.round + 1;
  const ids = t.rounds[round];
  if (!ids)
    return {
      ...t,
      over: true,
      station: { ...t.station, left: Math.max(0, t.station.left), over: true },
    };
  const rng: RngState = [...t.station.rng];
  const made = stationFor(t.station, rng, ids.length);
  return {
    ...t,
    round,
    handoff: BALANCE.minigames.quick.handoffSec,
    station: {
      ...t.station,
      ...made,
      rng,
      searched: [],
      litFor: {},
      spotted: [],
      left: AS.tiers[t.station.tier].sec,
      turnTime: 0,
      events: [],
    },
    searchers: lineUp(ids, t.seats, made.plan.start),
    prey: made.rangers.map(() => null),
  };
}

function step(t0: BountifulTogether, dt: number): BountifulTogether {
  if (t0.over) return t0;
  const time = t0.time + dt;
  let t: BountifulTogether = { ...t0, time, station: { ...t0.station, time } };
  if (t.handoff > 0) return { ...t, handoff: Math.max(0, t.handoff - dt) };
  const turnTime = t.station.turnTime + dt;
  t = {
    ...t,
    station: {
      ...t.station,
      turnTime,
      left: t.station.left - dt,
      events: t.station.events.filter((e) => time - e.at < 2),
    },
  };
  // Everyone's kicked out: a moment to see it, then the next round.
  const last = Math.max(...t.searchers.map((h) => h.kicked ?? Infinity));
  if (turnTime - last >= AS.kickedSec) return nextRound(t);
  if (t.station.left <= 0) return nextRound({ ...t, station: { ...t.station, left: 0 } });
  for (const { id } of t.searchers) {
    const h = t.searchers.find((x) => x.id === id)!;
    if (h.kicked !== null) continue;
    // Someone else got to it first.
    const beaten = h.searching && t.station.searched.includes(h.searching.id);
    const v = viewFor(t, h);
    t = put(t, h, moveHiker(beaten ? { ...v, searching: null } : v, dt));
  }
  const inside = t.searchers.filter((h) => h.kicked === null);
  if (!inside.length) return t;
  t = { ...t, station: haunt(spook(t.station, dt, inside), dt, inside) };
  return patrol(t, inside, dt);
}

/** The rangers wander and chase; each hiker one reaches is kicked out, keeping what they found. */
function patrol(t: BountifulTogether, inside: readonly Searcher[], dt: number): BountifulTogether {
  const s = t.station;
  if (!s.rangers.length) return t;
  const rng: RngState = [...s.rng];
  const solid = solidOf(s.plan);
  const there: Minded[] = inside.map((h) => ({
    id: h.id,
    plan: s.plan,
    solid,
    pos: h.pos,
    hidden: null,
    turnTime: s.turnTime,
  }));
  const { all: rangers, prey } = stepTeamPatrol(
    there,
    { plan: s.plan, solid, pos: NOWHERE, hidden: null, turnTime: s.turnTime },
    s.rangers,
    t.prey,
    dt,
    rng,
    AS.ranger,
    AS.tiers[s.tier].turnAround,
    WANDER,
  );
  const events = [...s.events];
  rangers.forEach((r, k) => {
    if (r.mode === 'chase' && s.rangers[k]!.mode !== 'chase')
      events.push({ at: s.time, kind: 'seen', x: r.pos.x, y: r.pos.y });
  });
  const out = there.filter((w) => caughtBy(w, rangers, AS.ranger));
  for (const w of out) events.push({ at: s.time, kind: 'kicked', x: w.pos.x, y: w.pos.y });
  return {
    ...t,
    prey,
    station: {
      ...s,
      rng,
      rangers,
      events,
      kickedOut: out.length ? [...s.kickedOut, ...out.map((w) => w.id)] : s.kickedOut,
    },
    searchers: out.length
      ? t.searchers.map((h) =>
          out.some((w) => w.id === h.id)
            ? {
                ...h,
                kicked: s.turnTime,
                searching: null,
                path: [],
                then: null,
                move: { x: 0, y: 0 },
              }
            : h,
        )
      : t.searchers,
  };
}

export const BOUNTIFUL_RULES: SharedRules<BountifulTogether, StationAct> = {
  step,
  act,
  sec: 1 / 60,
  over: (t) => t.over,
};

export const togetherResult = (t: BountifulTogether): MinigameResult =>
  result(viewFor(t, t.searchers[0]!));

/** The bot for a player's hiker: the nearest piece nobody else is on their way to. */
export function bountifulSeatBot(
  t: BountifulTogether,
  seat: number,
  mem: Record<string, unknown>,
): StationAct | null {
  const h = searcherOf(t, seat);
  if (!h || h.kicked !== null || t.handoff > 0) return null;
  const v = viewFor(t, h);
  const taken = t.searchers.flatMap((x) =>
    x.id === h.id ? [] : [x.searching?.id ?? -1, x.then?.id ?? -1],
  );
  return abandonedBot({ ...v, searched: [...v.searched, ...taken] }, mem);
}
