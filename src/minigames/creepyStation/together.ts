/**
 * Abandoned Ranger Station with several players (88-minigames-online.md,
 * section 3; Wyatt, Dec 11): one or two search in the dark, and the others
 * watch the night-vision cameras.
 *
 * - **Searching:** the player whose hiker is up, by the one-device rules
 *   (`logic.ts`) but with only a small circle of light. With three or four
 *   players, two search at once. A caught hiker's place goes to the next one
 *   up, whoever's they are, so the searching goes round (Claude's call).
 * - **The cameras:** one in every room. Now and then one goes out; a camera
 *   player looks at it and holds to put it right.
 * - **The honey lure:** a camera player puts it in the room they're looking
 *   at. It draws the area's bears there for a while, even off a chase
 *   (Claude's call), then takes a while to come back. All the camera players
 *   share it.
 * - Someone out the back door gets everyone who wasn't caught out, as on one
 *   device. The keys are everyone's.
 * - With nobody else searching, the bears wait for the next hiker and start
 *   again, as on one device. With someone still in there they carry on, and
 *   the one that caught someone wanders off.
 *
 * Pure, seeded, and plain data (`shared.ts`).
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playersIn, roundOrder } from '../online';
import type { SharedRules } from '../shared';
import { goTo, nextRoom, type Watch } from '../station/patrol';
import { cellOf, roomAt, type Plan } from '../station/plan';
import { only, without } from '../station/parts';
import { NOWHERE, solidOf, stepTeamPatrol, type Minded } from '../station/team';
import { follow } from '../station/walk';
import type { MinigameResult } from '../types';
import { areaAtX, areaOf } from './areas';
import { creepyBot } from './bot';
import { hearStep, type Heard } from './hearing';
import {
  bearEvents,
  bearFor,
  comeAfter,
  doAct,
  doorStep,
  footsteps,
  getCaught,
  hikerStep,
  newCreepy,
  noise,
  result,
  type Bear,
  type BearStep,
  type CreepyAct,
  type CreepyState,
} from './logic';

const CS = BALANCE.minigames.creepyStation;
const N = BALANCE.online.minigames.creepyStation;

type Pt = { x: number; y: number };

/** What each searcher has of their own. */
const OWN = [
  'pos',
  'facing',
  'aimed',
  'path',
  'move',
  'running',
  'toDoor',
  'then',
  'hidden',
  'searching',
  'stage',
  'stageTime',
  'through',
] as const;
type Own = Pick<CreepyState, (typeof OWN)[number]>;
const ownOf = (s: Own): Own => only(s, ...OWN);

export interface Searcher extends Own {
  id: string;
  seat: number;
  /** Seconds until they start (`NAME, YOUR TURN`). */
  wait: number;
  /** The bears don't notice them before this (station time). */
  safeTo: number;
}

/** The cameras: what each camera player's looking at, and the ones that are out. */
export interface Cameras {
  /** By seat: the room they're looking at, and whether they're holding to fix it. */
  at: Record<number, number>;
  fixing: Record<number, boolean>;
  /** The rooms whose camera's out, and how long each has been held (s). */
  out: { room: number; held: number }[];
  /** When the next one goes out (game time). */
  next: number;
}

/** The honey: in this room, until then (game time), and the bears on their way to it. */
export interface Honey {
  room: number;
  cell: Pt;
  until: number;
  bears: number[];
}

type TeamStep = Omit<BearStep, 'heard'> & { heard: Record<string, Heard | null> };

export interface CreepyTogether {
  /** The station and everything that's everyone's: the keys, the bears, who's been caught. */
  station: Omit<CreepyState, keyof Own | 'solid' | 'turns' | 'steps'>;
  /** The bears' last steps, as each searcher hears them. */
  steps: TeamStep[];
  seats: Readonly<Record<string, number>>;
  order: string[];
  /** Who hasn't been in yet, next one first. */
  waiting: string[];
  searchers: Searcher[];
  /** The hiker each bear minds. */
  prey: (string | null)[];
  cams: Cameras;
  honey: Honey | null;
  /** When the honey can be put out (again). */
  honeyAt: number;
  over: boolean;
}

/** How many search at once. */
export const searchersFor = (players: number): number => N.searchers[players] ?? 1;

/** Whether anyone's on the cameras: then the searchers have only their small light. */
export const watched = (t: CreepyTogether): boolean => playersIn(t.seats) > 1;

const comingIn = (id: string, seat: number, start: Pt, wait: number, safeTo: number): Searcher => ({
  id,
  seat,
  wait,
  safeTo,
  pos: { ...start },
  facing: -Math.PI / 2,
  aimed: false,
  path: [],
  move: { x: 0, y: 0 },
  running: false,
  toDoor: null,
  then: null,
  hidden: null,
  searching: null,
  stage: 'search',
  stageTime: 0,
  through: null,
});

/** Where the next one comes in: at the start, beside anyone who's still there. */
function placeIn(t: CreepyTogether): Pt {
  const { start } = t.station.plan;
  if (searchersFor(playersIn(t.seats)) < 2) return start;
  const side = (k: number) => ({ x: start.x + k * (N.apart / 2), y: start.y });
  const taken = t.searchers.some((h) => distance(h.pos, side(-1)) < N.apart / 2);
  return side(taken ? 1 : -1);
}
const distance = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

const nextOut = (t: Pick<CreepyState, 'tier' | 'time'>, rng: RngState): number => {
  const [from, to] = N.out.everySec[t.tier];
  return t.time + from + nextFloat(rng) * (to - from);
};

export function newCreepyTogether(
  options: Parameters<typeof newCreepy>[0],
  order: readonly string[],
  seats: Readonly<Record<string, number>>,
  seed: number,
): CreepyTogether {
  const one = newCreepy(options, order, seed);
  const rng: RngState = [...one.rng];
  const next = nextOut(one, rng);
  const startRoom = one.plan.startRooms[0] ?? 0;
  const t: CreepyTogether = {
    station: { ...without(one, 'solid', 'turns', 'steps', ...OWN), rng },
    steps: [],
    seats,
    order: [...order],
    waiting: roundOrder(order, seats),
    searchers: [],
    prey: one.bears.map(() => null),
    cams: {
      at: Object.fromEntries(Object.values(seats).map((seat) => [seat, startRoom])),
      fixing: {},
      out: [],
      next,
    },
    honey: null,
    honeyAt: 0,
    over: one.over,
  };
  return comeInNow(t, 0);
}

/** Fills the empty places: the next hikers up, but never two of one player's at once. */
function comeInNow(t0: CreepyTogether, wait: number): CreepyTogether {
  let t = t0;
  const most = searchersFor(playersIn(t.seats));
  while (t.searchers.length < most) {
    const id = t.waiting.find((x) => !t.searchers.some((h) => h.seat === t.seats[x]));
    if (id === undefined) break;
    // The first back in after everyone was caught: the bears start again too.
    if (!t.searchers.length && t.station.time > 0)
      t = {
        ...t,
        station: {
          ...t.station,
          bears: t.station.bearStart,
          strides: t.station.bearStart.map(() => 0),
          turnTime: 0,
          follow: null,
        },
        prey: t.station.bearStart.map(() => null),
        honey: null,
      };
    const safeTo = t.searchers.length && t.station.time > 0 ? t.station.time + wait + N.safeSec : 0;
    const seat = t.seats[id]!;
    t = {
      ...t,
      waiting: t.waiting.filter((x) => x !== id),
      searchers: [...t.searchers, comingIn(id, seat, placeIn(t), wait, safeTo)],
      // Off the cameras.
      cams: { ...t.cams, fixing: { ...t.cams.fixing, [seat]: false } },
    };
  }
  return t;
}

/** This player's hiker in the station. */
export const searcherOf = (t: CreepyTogether, seat: number): Searcher | undefined =>
  t.searchers.find((h) => h.seat === seat);

/** What a player sees: their own hiker's view, or someone's who's searching. */
export const seenBy = (t: CreepyTogether, seat: number): Searcher =>
  searcherOf(t, seat) ??
  t.searchers[0] ??
  comingIn(t.order[0] ?? '', seat, t.station.plan.start, 0, 0);

/** Whether a player's on the cameras now. */
export const onCameras = (t: CreepyTogether, seat: number): boolean =>
  !searcherOf(t, seat) && Object.values(t.seats).includes(seat);

/** Everyone's done: who passed (none while it goes on). */
const doneIn = (t: CreepyTogether): Record<string, boolean> =>
  t.over
    ? Object.fromEntries(
        t.order.map((id) => [id, t.station.escaped && !t.station.caught.includes(id)]),
      )
    : Object.fromEntries(t.station.caught.map((id) => [id, false]));

/** The station as one searcher's own: what the one-device rules and their screen go by. */
export function viewFor(t: CreepyTogether, h: Searcher): CreepyState {
  return {
    ...t.station,
    ...ownOf(h),
    solid: solidOf(t.station.plan),
    steps: t.steps.map((s) => ({ ...s, heard: s.heard[h.id] ?? null })),
    turns: { order: t.order, at: t.order.indexOf(h.id), done: doneIn(t), handoff: h.wait },
    over: t.over,
  };
}

/** Puts a searcher's view back: their own things, and what they changed for everyone. */
const put = (t: CreepyTogether, id: string, v: CreepyState): CreepyTogether => ({
  ...t,
  station: { ...without(v, 'solid', 'turns', 'steps', ...OWN), over: t.over },
  searchers: t.searchers.map((h) => (h.id === id ? { ...h, ...ownOf(v) } : h)),
});

/** What a camera player does: look at a room's camera, hold to fix it, or put the honey there. */
export type CameraAct = { cam: number } | { fix: boolean } | 'honey';
export type CreepyTeamAct = CreepyAct | CameraAct;
const isCamera = (a: CreepyTeamAct): a is CameraAct =>
  a === 'honey' || (typeof a === 'object' && ('cam' in a || 'fix' in a));

function act(t: CreepyTogether, a: CreepyTeamAct, seat: number): CreepyTogether {
  if (t.over) return t;
  if (isCamera(a)) return onCameras(t, seat) ? cameraAct(t, a, seat) : t;
  const h = searcherOf(t, seat);
  if (!h || h.wait > 0 || h.stage === 'caught') return t;
  const v = viewFor(t, h);
  const next = doAct(v, a);
  return next === v ? t : put(t, h.id, next);
}

function cameraAct(t: CreepyTogether, a: CameraAct, seat: number): CreepyTogether {
  const cams = t.cams;
  if (a === 'honey') {
    const room = cams.at[seat]!;
    if (t.station.time < t.honeyAt || !t.station.plan.rooms[room]) return t;
    const cell = middleCell(t.station.plan, room);
    const area = areaAtX(cell.x);
    return {
      ...t,
      honey: {
        room,
        cell,
        until: t.station.time + N.honey.sec,
        bears: t.station.bears.flatMap((b, k) => (areaOf(t.station, b.pos) === area ? [k] : [])),
      },
      honeyAt: t.station.time + N.honey.sec + N.honey.coolSec,
    };
  }
  if ('fix' in a)
    return !!cams.fixing[seat] === a.fix
      ? t
      : { ...t, cams: { ...cams, fixing: { ...cams.fixing, [seat]: a.fix } } };
  if (!t.station.plan.rooms[a.cam] || cams.at[seat] === a.cam) return t;
  return { ...t, cams: { ...cams, at: { ...cams.at, [seat]: a.cam } } };
}

/** The free cell nearest a room's middle. */
export function middleCell(p: Plan, room: number): Pt {
  const r = p.rooms[room]!;
  const solid = solidOf(p);
  const m = { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 };
  let best: Pt = { x: Math.floor(m.x), y: Math.floor(m.y) };
  let gap = Infinity;
  for (let y = r.y0; y <= r.y1; y++)
    for (let x = r.x0; x <= r.x1; x++) {
      const d = Math.hypot(x - m.x, y - m.y);
      if (d < gap && !solid.has(y * p.cols + x)) {
        best = { x, y };
        gap = d;
      }
    }
  return best;
}

/** The cameras: one goes out now and then, and held ones come back. */
function cameras(t: CreepyTogether, dt: number): CreepyTogether {
  if (!watched(t)) return t;
  const c = t.cams;
  let { out, next } = c;
  let rng = t.station.rng;
  if (t.station.time >= next) {
    rng = [...rng];
    next = nextOut(t.station, rng);
    // One in an area someone's searching.
    const areas = new Set(t.searchers.map((h) => areaOf(t.station, h.pos)));
    const on = t.station.plan.rooms.flatMap((r, k) =>
      areas.has(areaAtX(r.x0)) && !out.some((o) => o.room === k) ? [k] : [],
    );
    if (on.length && out.length < N.out.most) out = [...out, { room: pick(rng, on), held: 0 }];
  }
  const held = new Set(
    Object.entries(c.at).flatMap(([seat, room]) =>
      c.fixing[Number(seat)] && onCameras(t, Number(seat)) ? [room] : [],
    ),
  );
  if (out.some((o) => held.has(o.room)))
    out = out
      .map((o) => (held.has(o.room) ? { ...o, held: o.held + dt } : o))
      .filter((o) => o.held < N.out.fixSec);
  if (out === c.out && next === c.next) return t;
  return { ...t, cams: { ...c, out, next }, station: { ...t.station, rng } };
}

/** A bear on its way to the honey, or at it. */
function toHoney(w: Watch, b0: Bear, honey: Honey, walk: number, dt: number): Bear {
  let b: Bear = { ...b0, mode: 'look', sawHide: false, goal: null, target: honey.cell };
  const at = { x: honey.cell.x + 0.5, y: honey.cell.y + 0.5 };
  const end = b.path.at(-1);
  const heading = end && Math.hypot(end.x - honey.cell.x, end.y - honey.cell.y) <= 1;
  if (Math.hypot(at.x - b.pos.x, at.y - b.pos.y) > 1.2 && !heading) b = goTo(w, b, honey.cell);
  if (b.path.length) {
    const f = follow(w.plan, w.solid, b.pos, b.path, walk * N.honey.speed * dt);
    return { ...b, pos: f.pos, path: f.path, ...(f.heading !== null ? { facing: f.heading } : {}) };
  }
  // Nose in it.
  const to = Math.atan2(at.y - b.pos.y, at.x - b.pos.x);
  return { ...b, facing: to + Math.sin(w.turnTime * 5) * 0.4 };
}

const finish = (t: CreepyTogether): CreepyTogether => ({
  ...t,
  over: true,
  station: { ...t.station, over: true },
});

function step(t0: CreepyTogether, dt: number): CreepyTogether {
  if (t0.over) return t0;
  const time = t0.station.time + dt;
  let t: CreepyTogether = {
    ...t0,
    station: {
      ...t0.station,
      time,
      events: t0.station.events.filter((e) => time - e.at < 2),
    },
    searchers: t0.searchers.flatMap((h) => {
      if (h.stage !== 'caught')
        return h.wait > 0 ? [{ ...h, wait: Math.max(0, h.wait - dt) }] : [h];
      const stageTime = h.stageTime + dt;
      return stageTime < t0.station.caughtSec ? [{ ...h, stageTime }] : [];
    }),
  };
  // A place that's empty: the next one up.
  if (t.searchers.length < searchersFor(playersIn(t.seats)))
    t = comeInNow(t, BALANCE.minigames.quick.handoffSec);
  if (!t.searchers.length) return finish(t);
  t = cameras(t, dt);
  const going = (h: Searcher) => h.stage !== 'caught' && h.wait <= 0;
  // Nobody in there: the bears wait.
  if (!t.searchers.some(going)) return t;
  t = { ...t, station: { ...t.station, turnTime: t.station.turnTime + dt } };
  for (const { id } of t.searchers) {
    const h = t.searchers.find((x) => x.id === id)!;
    if (!going(h)) continue;
    let v = viewFor(t, h);
    // Someone else got to it first.
    if (v.searching && v.searched.includes(v.searching.id)) v = { ...v, searching: null };
    v = v.stage === 'door' ? doorStep(v, dt) : hikerStep(v, dt);
    if (v.stage === 'search' && !v.over) v = noise(v);
    t = put(t, id, v);
    if (v.over) return finish(t);
  }
  return bears({ ...t, station: comeAfter(t.station) }, dt);
}

/** The bears: to the honey, or after whoever they mind. The one they reach is caught. */
function bears(t: CreepyTogether, dt: number): CreepyTogether {
  const s = t.station;
  const solid = solidOf(s.plan);
  const numbers = bearFor(s.tier);
  const rng: RngState = [...s.rng];
  const there: Minded[] = t.searchers
    .filter((h) => h.stage === 'search' && h.wait <= 0 && s.time >= h.safeTo)
    .map((h) => ({
      id: h.id,
      plan: s.plan,
      solid,
      pos: h.pos,
      hidden: h.hidden,
      turnTime: s.turnTime,
    }));
  const nobody: Watch = { plan: s.plan, solid, pos: NOWHERE, hidden: null, turnTime: s.turnTime };
  let honey = t.honey;
  let before = s.bears;
  if (honey && s.time >= honey.until) {
    // All gone: they look around, then wander on.
    const was = honey.bears;
    before = before.map((b, k) =>
      was.includes(k)
        ? {
            ...b,
            mode: 'search',
            until: s.turnTime + numbers.searchSec,
            path: [],
            target: null,
            stay: { ...b.pos, at: s.turnTime },
          }
        : b,
    );
    honey = null;
  }
  const lured = (k: number) => !!honey?.bears.includes(k);
  const { all, prey } = stepTeamPatrol(
    there,
    nobody,
    before,
    t.prey,
    dt,
    rng,
    numbers,
    CS.tiers[s.tier].turnAround,
    CS.wander,
    lured,
  );
  const now = honey
    ? all.map((b, k) => (lured(k) ? toHoney(nobody, b, honey, numbers.walk, dt) : b))
    : all;
  let out: CreepyTogether = {
    ...t,
    honey,
    prey,
    station: { ...s, rng, bears: now, events: [...s.events, ...bearEvents(before, now, s.time)] },
  };
  const ears = t.searchers.filter((h) => h.stage !== 'caught' && h.wait <= 0);
  const heard = (k: number) =>
    Object.fromEntries(ears.map((h) => [h.id, hearStep({ ...out.station, solid, pos: h.pos }, k)]));
  const { steps, strides, stepCount } = footsteps(
    { ...out.station, steps: out.steps },
    before,
    dt,
    heard,
  );
  out = { ...out, steps, station: { ...out.station, strides, stepCount } };
  for (const w of there) {
    if (w.hidden !== null) continue;
    const by = now.flatMap((b, k) =>
      Math.hypot(b.pos.x - w.pos.x, b.pos.y - w.pos.y) <= numbers.catchCells ? [k] : [],
    );
    if (!by.length) continue;
    const h = out.searchers.find((x) => x.id === w.id)!;
    out = put(out, h.id, getCaught(viewFor(out, h)));
    // Someone's still in there: the bears that caught this one wander off.
    if (out.searchers.some((x) => x.id !== h.id && x.stage !== 'caught')) {
      const r: RngState = [...out.station.rng];
      const all2 = out.station.bears;
      out = {
        ...out,
        station: {
          ...out.station,
          bears: all2.map((b, k) =>
            by.includes(k) && !lured(k)
              ? nextRoom(
                  nobody,
                  { ...b, mode: 'patrol', target: null, sawHide: false },
                  all2.filter((_, i) => i !== k),
                  r,
                  CS.wander,
                  { left: roomAt(s.plan, cellOf(b.pos)) },
                )
              : b,
          ),
          rng: r,
        },
      };
    }
  }
  return out;
}

export const CREEPY_RULES: SharedRules<CreepyTogether, CreepyTeamAct> = {
  step,
  act,
  sec: 1 / 60,
  over: (t) => t.over,
};

export const togetherResult = (t: CreepyTogether): MinigameResult =>
  result({ ...t.station, turns: { order: t.order } });

/** The camera a room has now: working, or out. */
export const cameraOut = (t: CreepyTogether, room: number): boolean =>
  t.cams.out.some((o) => o.room === room);

/** How long until the honey can be put out (0: now). */
export const honeyWait = (t: CreepyTogether): number => Math.max(0, t.honeyAt - t.station.time);

/**
 * The bot for a player who's gone: their hiker searches as the demo's does; on
 * the cameras it fixes the ones that are out, and puts the honey out, away
 * from the searchers, when a bear's after one.
 */
export function creepySeatBot(
  t: CreepyTogether,
  seat: number,
  mem: Record<string, unknown>,
  _rng: RngState,
  time: number,
): CreepyTeamAct | null {
  const h = searcherOf(t, seat);
  if (h) {
    if (h.wait > 0 || h.stage === 'caught') return null;
    const taken = t.searchers.flatMap((x) =>
      x.id === h.id ? [] : [x.searching?.id ?? -1, x.then?.id ?? -1],
    );
    return creepyBot(viewFor(t, h), mem, taken);
  }
  if (!onCameras(t, seat) || time < ((mem.camAt as number | undefined) ?? 0)) return null;
  const room = t.cams.at[seat]!;
  const chased = t.station.bears.find((b) => b.mode === 'chase');
  if (chased && honeyWait(t) <= 0) {
    const area = areaOf(t.station, chased.pos);
    const far = t.station.plan.rooms
      .map((r, k) => ({ k, r }))
      .filter(({ r }) => areaAtX(r.x0) === area)
      .sort((a, b) => gapTo(t, b.r) - gapTo(t, a.r))[0];
    if (far) {
      if (far.k === room) return 'honey';
      return { cam: far.k };
    }
  }
  const out = t.cams.out[0];
  mem.camAt = time + N.botSec;
  if (!out) return t.cams.fixing[seat] ? { fix: false } : null;
  if (out.room !== room) return { cam: out.room };
  return t.cams.fixing[seat] ? null : { fix: true };
}

/** How far a room's middle is from the nearest searcher (cells). */
const gapTo = (t: CreepyTogether, r: { x0: number; x1: number; y0: number; y1: number }): number =>
  Math.min(
    ...t.searchers.map((h) =>
      Math.hypot((r.x0 + r.x1 + 1) / 2 - h.pos.x, (r.y0 + r.y1 + 1) / 2 - h.pos.y),
    ),
  );
