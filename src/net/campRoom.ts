/**
 * The camp at the Trailhead, live (87-online-co-op.md, section 2.3): this
 * device's hiker, everyone else's a moment behind, the pinecone, the spots,
 * the pouch, and who's saying what. The rules are trailhead.ts's and
 * campCraft.ts's; this keeps the time and sends the messages.
 *
 * - Each device moves its own hiker at once, and sends its place [15] times a
 *   second. The host passes everyone's on.
 * - The host has the pinecone, the goals, the spots' finds and the arch. A
 *   joiner's own kick shows at once, then eases to the host's.
 * - Nothing here is saved: it goes when the hike starts.
 *
 * It needs only a `CampLink`, so the pretend player (pretend.ts) has one too.
 */
import { BALANCE } from '../config/balance';
import {
  BOARD,
  HOST_START,
  PITCH_MIDDLE,
  SPOT_BY_ID,
  SPOTS,
  WALK_IN,
  type SpotId,
} from '../content/trailheadMap';
import { ITEMS } from '../content/items';
import type { Quality } from '../engine/items/quality';
import { emptyPouch, make, putFind, withMade, without, type Pouch } from './campCraft';
import type { CampEvent, CampMsg, CampNow, LobPlace } from './campMsgs';
import type { BoardNews } from './roomSettings';
import { addPlace, emptySmooth, placeAt, type Smooth } from './smooth';
import {
  archWait,
  atTentDoor,
  castLine,
  doingText,
  findsBack,
  followersAt,
  goalOf,
  holdSec,
  kickFrom,
  layPath,
  lineAt,
  nearest,
  newCone,
  newFinds,
  offStump,
  readDoing,
  roastOf,
  rollCone,
  rollFind,
  seatOn,
  skipCount,
  takeFind,
  underArch,
  walk,
  wayTo,
  whoChanged,
  type Cone,
  type Doing,
  type Near,
  type Path,
  type Point,
  type SpotFinds,
} from './trailhead';

const T = BALANCE.online.trailhead;

/** The room as the camp needs it. */
export interface CampLink {
  now(): {
    host: boolean;
    mySeat: number;
    /** Each player by name and portrait, in seat order. */
    who: readonly string[];
    names: readonly string[];
    /** Each player's color. */
    colors: readonly string[];
    /** How many hikers each player has (the settings board's boxes). */
    hikers: readonly number[];
    /** At the Trailhead, or in another of the room's screens. */
    here: boolean;
  };
  send(seat: number, msg: CampMsg): void;
  toAll(msg: CampMsg): void;
  /** The host: everyone has stood under the arch. */
  start(): void;
}

/** What the top line tells everyone. */
export type CampToast =
  /** Their name (it may be empty), and the seat they came to or left. */
  | { k: 'joined' | 'left'; name: string; seat: number }
  | { k: 'board'; news: BoardNews }
  /** The player who has the color you asked for. */
  | { k: 'clash'; seat: number };

/** For the sounds: what happened, whose (their seat), and where. */
export type CampHeard =
  | { k: 'event'; seat: number; e: CampEvent }
  | { k: 'kick' | 'cast' | 'plop' | 'bite'; at: Point }
  | { k: 'chop'; spot: SpotId; at: Point };

export type CampWindow = 'tent' | 'board' | 'kitchen' | 'bench' | 'pouch';

/** Something over a hiker's head, and since when (s). */
interface Over<T> {
  what: T;
  at: number;
}

/** One player's hiker, as it's drawn. */
export interface CampHiker {
  seat: number;
  /** Their place has come: they're here. */
  here: boolean;
  x: number;
  y: number;
  f: 1 | -1;
  walking: boolean;
  doing: Doing;
  /** Since when they've been doing it (s). */
  since: number;
  followers: Point[];
  /** What they last said or did, in a bubble. */
  bubble: Over<CampEvent> | null;
  /** A thing they made or were given, over their head. */
  item: Over<string> | null;
  /** A find floating up. */
  find: Over<{ res: string; n: number }> | null;
}

interface Other {
  smooth: Smooth;
  last: LobPlace | null;
  seq: number;
}

const blank = (seat: number, at: Point): CampHiker => ({
  seat,
  here: false,
  x: at.x,
  y: at.y,
  f: 1,
  walking: false,
  doing: {},
  since: 0,
  followers: [],
  bubble: null,
  item: null,
  find: null,
});

/** The longest a step can be (s), and the most time made up at once (a tab in the background). */
const STEP = 0.05;
const CATCH_UP = 1.2;
/** A joiner's own kick is theirs for this long before the host's word eases in (s). */
const MY_KICK = 0.35;
/** A hiker, or the pinecone, this far off is a jump, not a drift (px). */
const JUMP = 45;
const CONE_JUMP = 20;
/** How often a kick is sent, and a hold is heard (s). */
const KICK_EVERY = 0.1;
const CHOP_EVERY = 0.34;

export interface Camp {
  /** Someone's standing where the board's label is: it fades. */
  readonly behindBoard: boolean;
  /** Everyone's hikers, by seat. */
  readonly hikers: readonly CampHiker[];
  /** Players who just left, fading out. */
  readonly leaving: readonly (CampHiker & { at: number; colorId: string })[];
  readonly cone: Cone;
  readonly score: readonly [number, number];
  readonly best: number;
  /** A goal, and when (s). */
  readonly goal: Over<number> | null;
  /** Finds left at each spot, in their order. */
  readonly left: readonly number[];
  /** How long everyone has stood under the arch (s). */
  readonly waited: number;
  readonly pouch: Pouch;
  readonly toast: Over<CampToast> | null;
  /** When the kitchen last steamed (s). */
  readonly steamAt: number;
  /** When each tent went up, and when the last one folded (s). */
  readonly tents: readonly number[];
  readonly folded: Over<number> | null;
  readonly window: CampWindow | null;
  /** What E does here. */
  readonly near: Near | null;
  /** What this player is holding E for, and since when (s). */
  readonly hold: { on: SpotId | 'roast'; since: number } | null;
  /** This player's line in the water. */
  readonly line: 'wait' | 'bite' | null;
  /** This player's skipping stone, and when it was thrown (by seat). */
  readonly stones: ReadonlyMap<number, Over<number>>;
  /** The time now (s), as everything here counts it. */
  time(): number;
  /** The keys held: which way to walk. */
  keys(dx: number, dy: number): void;
  /** A tap on the ground: walk there. */
  walkTo(p: Point): void;
  /** E, or USE: down and up. */
  press(): void;
  release(): void;
  say(i: number): void;
  open(w: CampWindow): void;
  close(): void;
  /** Makes an item; false when the pouch is short. */
  make(id: string, q: Quality): boolean;
  /** Something in MADE: eaten, shown, or handed to the player beside this one. */
  eat(at: number): void;
  show(at: number): void;
  give(at: number): void;
  /** Who stands near enough to give something (their seat), or null. */
  beside(): number | null;
  tell(t: CampToast): void;
  /** A message, from this seat. */
  hear(msg: CampMsg, seat: number): void;
  /** The room changed: someone came or left. */
  roomChanged(): void;
  /** Runs everything up to now (each drawn frame, and the clock). */
  step(): void;
  /** Starts and stops the clock that sends. */
  run(): void;
  stop(): void;
  /** Something to show again changed. */
  subscribe(fn: () => void): () => void;
  version(): number;
  onHeard(fn: (h: CampHeard) => void): () => void;
}

export function campRoom({
  link,
  now = () => Date.now(),
  random = Math.random,
}: {
  link: CampLink;
  now?: () => number;
  random?: () => number;
}): Camp {
  const time = () => now() / 1000;
  let last = time();
  const hikers: CampHiker[] = [];
  const others: Other[] = [];
  const paths: Path[] = [];
  let who: readonly string[] = [];
  let names: readonly string[] = [];
  let colors: readonly string[] = [];
  let leaving: (CampHiker & { at: number; colorId: string })[] = [];
  let mySeat = 0;
  let cone = newCone();
  /** A joiner's: where the host last had it. */
  let hostCone: Cone | null = null;
  let myKick = 0;
  let sentKick = 0;
  let score: [number, number] = [0, 0];
  let best = 0;
  let goal: Over<number> | null = null;
  let finds: SpotFinds = newFinds();
  let left: number[] = SPOTS.map(() => T.finds);
  let waited = 0;
  let pouch = emptyPouch();
  let toast: Over<CampToast> | null = null;
  let steamAt = -99;
  const tents: number[] = [];
  let folded: Over<number> | null = null;
  let win: CampWindow | null = null;
  let near: Near | null = null;
  let hold: { on: SpotId | 'roast'; since: number } | null = null;
  let biteAt: number | null = null;
  let line: 'wait' | 'bite' | null = null;
  let chopped = 0;
  const stones = new Map<number, Over<number>>();
  let sit: number | null = null;
  let dx = 0;
  let dy = 0;
  let way: Point[] = [];
  let stuck = 0;
  let seq = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let started = false;
  let ver = 0;
  let sig = '';
  const subs = new Set<() => void>();
  const ears = new Set<(h: CampHeard) => void>();

  const notify = () => {
    ver += 1;
    for (const fn of [...subs]) fn();
  };
  const heard = (h: CampHeard) => {
    for (const fn of [...ears]) fn(h);
  };
  const me = (): CampHiker | undefined => hikers[mySeat];
  const isHost = () => link.now().host;

  /** Someone's standing where the board's label is. */
  const behindBoard = () =>
    hikers.some(
      (h) =>
        h.here && Math.abs(h.x - BOARD.x) < BOARD.w && h.y > BOARD.y + 16 && h.y < BOARD.y + 54,
    );

  /** Everything the screen shows as words: when it changes, it's drawn again. */
  const look = () => {
    const t = time();
    const on = (o: Over<unknown> | null, sec: number) => (o && t - o.at < sec ? o.at : 0);
    return JSON.stringify([
      near,
      hold?.on,
      line,
      sit,
      win,
      score,
      best,
      left,
      waited > 0 ? Math.ceil(T.archSec - waited) : -1,
      on(toast, T.toastSec),
      on(goal, T.goalShowSec),
      behindBoard(),
      hikers.map((h) => [
        h.here,
        !!h.doing.tent,
        !!h.doing.roast,
        h.here && underArch(h),
        on(h.bubble, T.saySec),
        on(h.item, T.showSec),
        on(h.find, T.findSec),
      ]),
    ]);
  };
  const lookAgain = () => {
    const s = look();
    if (s === sig) return;
    sig = s;
    notify();
  };

  // ── What everyone sees a player do ──
  const see = (seat: number, e: CampEvent) => {
    const h = hikers[seat];
    if (!h) return;
    const at = time();
    if (e.k === 'find') h.find = { what: { res: e.res, n: e.n }, at };
    else if (e.k === 'show') h.item = { what: e.id, at };
    else h.bubble = { what: e, at };
    if (e.k === 'made') {
      h.item = { what: e.id, at };
      if (ITEMS[e.id]?.type === 'food') steamAt = at;
    }
    if (e.k === 'give') {
      const to = hikers[e.to];
      if (to) to.item = { what: e.id, at };
    }
    if (e.k === 'skip') {
      best = Math.max(best, e.n);
      stones.set(seat, { what: e.n, at });
    }
    heard({ k: 'event', seat, e });
  };
  /** The goal isn't a player's: it shows where it was scored. */
  const seeGoal = (side: number) => {
    goal = { what: side, at: time() };
    heard({ k: 'event', seat: -1, e: { k: 'goal', side } });
  };
  /** What this player did: here at once, then everywhere else. */
  const did = (e: CampEvent) => {
    see(mySeat, e);
    link.toAll({ t: 'lobEvent', p: mySeat, e });
    lookAgain();
  };

  const found = (id: SpotId) => {
    const { res, n } = rollFind(SPOT_BY_ID[id], random);
    const put = putFind(pouch, res, n);
    pouch = put.pouch;
    did(put.got ? { k: 'find', res, n: put.got } : { k: 'full', res });
    notify();
  };
  const take = (id: SpotId) => {
    if (!isHost()) {
      if (left[SPOTS.findIndex((s) => s.id === id)] === 0) did({ k: 'none' });
      else link.send(0, { t: 'take', spot: id });
      return;
    }
    const next = takeFind(finds, id, time());
    if (!next) {
      did({ k: 'none' });
      return;
    }
    setFinds(next);
    found(id);
  };
  const setFinds = (next: SpotFinds) => {
    finds = next;
    left = SPOTS.map((s) => next[s.id].left);
  };

  // ── This player's hiker ──
  const taken = () =>
    hikers.flatMap((h) => (h.seat !== mySeat && h.doing.sit !== undefined ? [h.doing.sit] : []));
  const lookNear = () => {
    const h = me();
    near = !h || win ? null : nearest(h, mySeat, hikers.length, sit, taken());
  };
  const setDoing = () => {
    const h = me();
    if (!h) return;
    const next: Doing = {
      ...(win === 'tent' ? { tent: true as const } : {}),
      ...(sit !== null ? { sit } : {}),
      ...(hold?.on === 'roast' ? { roast: true as const } : {}),
      ...(hold && hold.on !== 'roast' ? { hold: hold.on } : {}),
      ...(line ? { fish: line } : {}),
    };
    if (doingText(next) !== doingText(h.doing)) {
      h.doing = next;
      h.since = time();
    }
  };
  /** Walking stands you up, and lets go of whatever you were at. */
  const letGo = () => {
    const h = me();
    if (h && sit !== null) Object.assign(h, offStump(sit));
    sit = null;
    hold = null;
    biteAt = null;
    line = null;
  };
  const moveMe = (dt: number) => {
    const h = me();
    if (!h) return;
    let [mx, my] = win ? [0, 0] : [dx, dy];
    if (mx || my) way = [];
    else if (!win) {
      while (way[0] && Math.hypot(way[0].x - h.x, way[0].y - h.y) < 1.5) way.shift();
      const to = way[0];
      if (to) [mx, my] = [to.x - h.x, to.y - h.y];
    }
    h.walking = !!(mx || my);
    if (h.walking) {
      if (sit !== null || hold || biteAt !== null) letGo();
      const was = { x: h.x, y: h.y };
      // The last bit of a tapped walk doesn't step past it.
      const reach = way[0] ? Math.hypot(way[0].x - h.x, way[0].y - h.y) / T.speed : dt;
      Object.assign(h, walk(was, mx, my, Math.min(dt, reach), hikers.length));
      if (Math.abs(mx) > 0.5) h.f = mx < 0 ? -1 : 1;
      const gone = Math.hypot(h.x - was.x, h.y - was.y);
      stuck = gone < (T.speed * Math.min(dt, reach)) / 6 ? stuck + dt : 0;
      if (way.length && stuck > 0.3) {
        way = [];
        stuck = 0;
      }
    }
  };
  /** A held E, and a line in the water. */
  const holdOn = (t: number) => {
    if (hold && hold.on !== 'roast') {
      if (t - chopped > CHOP_EVERY) {
        chopped = t;
        const s = SPOT_BY_ID[hold.on];
        heard({ k: 'chop', spot: hold.on, at: { x: s.x, y: s.y } });
      }
      if (t - hold.since >= holdSec(hold.on)) {
        const { on } = hold;
        hold = null;
        take(on);
      }
    }
    if (biteAt !== null) {
      const at = lineAt(biteAt, t);
      if (at === 'gone') {
        biteAt = null;
        line = null;
        did({ k: 'gotAway' });
      } else {
        if (at === 'bite' && line === 'wait') heard({ k: 'bite', at: SPOT_BY_ID.fish });
        line = at;
      }
    }
  };

  // ── Everyone else's ──
  const moveOthers = () => {
    const at = now();
    for (const h of hikers) {
      if (h.seat === mySeat) continue;
      const o = others[h.seat];
      const p = o && placeAt(o.smooth, at);
      if (!o || !p || !o.last) continue;
      const step = Math.hypot(p.x - h.x, p.y - h.y);
      // The first place, or a jump: no path behind it.
      if (!h.here || step > JUMP) paths[h.seat] = [];
      Object.assign(h, { x: p.x, y: p.y, f: o.last.f, walking: p.moving, here: true });
      const doing = readDoing(o.last.d);
      if (doingText(doing) !== doingText(h.doing)) {
        h.doing = doing;
        h.since = time();
      }
    }
  };
  const follow = () => {
    const { hikers: many } = link.now();
    for (const h of hikers) {
      if (h.here) paths[h.seat] = layPath(paths[h.seat] ?? [], h);
      h.followers = followersAt(h, paths[h.seat] ?? [], Math.max(0, (many[h.seat] ?? 1) - 1));
    }
  };

  // ── The pinecone ──
  const touchCone = (t: number) => {
    const h = me();
    if (!h || h.doing.tent || (goal && t - goal.at < T.goalSec)) return;
    const mine = kickFrom(cone, h) ?? h.followers.map((f) => kickFrom(cone, f, true)).find(Boolean);
    if (!mine || !h.walking) return;
    cone = { ...cone, ...mine };
    myKick = t;
    if (t - sentKick < KICK_EVERY) return;
    sentKick = t;
    heard({ k: 'kick', at: cone });
    if (!isHost()) link.send(0, { t: 'kick', vx: mine.vx, vy: mine.vy });
  };
  const moveCone = (dt: number, t: number) => {
    const scored = goal && t - goal.at < T.goalSec;
    if (!scored) cone = rollCone(cone, dt, hikers.length);
    if (isHost()) {
      if (goal && !scored && goal.what >= 0 && coneIn) {
        coneIn = false;
        cone = newCone();
      }
      const side = scored || coneIn ? null : goalOf(cone);
      if (side !== null) {
        score = side === 0 ? [score[0] + 1, score[1]] : [score[0], score[1] + 1];
        cone = { ...cone, vx: 0, vy: 0 };
        coneIn = true;
        seeGoal(side);
        link.toAll({ t: 'lobEvent', p: 0, e: { k: 'goal', side } });
      }
      return;
    }
    if (!hostCone || t - myKick < MY_KICK) return;
    hostCone = rollCone(hostCone, dt, hikers.length);
    const gap = Math.hypot(hostCone.x - cone.x, hostCone.y - cone.y);
    if (gap > CONE_JUMP) cone = { ...hostCone };
    else {
      const k = 1 - Math.exp(-T.coneEase * dt);
      cone = {
        x: cone.x + (hostCone.x - cone.x) * k,
        y: cone.y + (hostCone.y - cone.y) * k,
        vx: hostCone.vx,
        vy: hostCone.vy,
      };
    }
  };
  /** The host: the pinecone is in the goal, and goes back to the middle in a moment. */
  let coneIn = false;

  const arch = (dt: number) => {
    const s = link.now();
    waited = archWait(
      waited,
      hikers.map((h) => h.here && !h.doing.tent && underArch(h)),
      s.hikers.every((n) => n > 0),
      dt,
    );
    if (waited >= T.archSec && !started) {
      started = true;
      link.start();
    }
    if (waited === 0) started = false;
  };

  const step = () => {
    const t = time();
    let rest = Math.min(CATCH_UP, t - last);
    last = t;
    if (!link.now().here) return;
    moveOthers();
    while (rest > 1e-4) {
      const dt = Math.min(STEP, rest);
      rest -= dt;
      moveMe(dt);
      follow();
      touchCone(t);
      moveCone(dt, t);
      if (isHost()) arch(dt);
    }
    if (isHost()) {
      const back = findsBack(finds, t);
      if (back !== finds) setFinds(back);
    }
    holdOn(t);
    setDoing();
    lookNear();
    leaving = leaving.filter((h) => t - h.at < T.fadeSec);
    lookAgain();
  };

  // ── The messages ──
  const myPlace = (): LobPlace | null => {
    const h = me();
    return h ? { x: h.x, y: h.y, f: h.f, d: doingText(h.doing) } : null;
  };
  const campNow = (): CampNow => ({ cone, score, best, left, waited });
  const sendPlaces = () => {
    if (hikers.length < 2 || !link.now().here) return;
    seq += 1;
    const mine = myPlace();
    if (isHost()) {
      const at = hikers.map((h) => (h.seat === mySeat ? mine : (others[h.seat]?.last ?? null)));
      link.toAll({ t: 'lob', seq, at, camp: campNow() });
    } else link.send(0, { t: 'lob', seq, at: [mine] });
  };
  const placeOf = (seat: number, p: LobPlace, n: number) => {
    const o = (others[seat] ??= { smooth: emptySmooth(), last: null, seq: 0 });
    if (n <= o.seq) return;
    const moving = !!o.last && Math.hypot(p.x - o.last.x, p.y - o.last.y) > 0.05;
    o.seq = n;
    o.last = p;
    o.smooth = addPlace(o.smooth, { x: p.x, y: p.y, moving, seq: n }, now());
  };

  const hear = (msg: CampMsg, seat: number) => {
    const host = isHost();
    switch (msg.t) {
      case 'lob': {
        if (host) {
          const p = msg.at[0];
          if (p) placeOf(seat, p, msg.seq);
          return;
        }
        // Someone just came or left, and this device's list isn't there yet.
        if (msg.at.length !== hikers.length) return;
        msg.at.forEach((p, i) => {
          if (p && i !== mySeat) placeOf(i, p, msg.seq);
        });
        if (msg.camp) {
          hostCone = { ...msg.camp.cone };
          score = [...msg.camp.score];
          best = Math.max(best, msg.camp.best);
          left = [...msg.camp.left];
          waited = msg.camp.waited;
        }
        return;
      }
      case 'kick':
        if (host && !coneIn) {
          cone = { ...cone, vx: msg.vx, vy: msg.vy };
          heard({ k: 'kick', at: cone });
        }
        return;
      case 'take': {
        if (!host) return;
        const next = takeFind(finds, msg.spot, time());
        if (next) setFinds(next);
        link.send(seat, { t: 'took', spot: msg.spot, ok: !!next });
        lookAgain();
        return;
      }
      case 'took':
        if (host) return;
        if (msg.ok) found(msg.spot);
        else did({ k: 'none' });
        return;
      case 'lobEvent': {
        // A joiner's own seat is the host's to say.
        const by = host ? seat : msg.p;
        if (host) {
          if (msg.e.k === 'goal') return;
          hikers.forEach((h) => {
            if (h.seat && h.seat !== by) link.send(h.seat, { t: 'lobEvent', p: by, e: msg.e });
          });
        }
        if (msg.e.k === 'goal') seeGoal(msg.e.side);
        else if (by !== mySeat) see(by, msg.e);
        lookAgain();
        return;
      }
      case 'give':
        if (msg.to === mySeat) {
          pouch = withMade(pouch, { id: msg.id, q: msg.q });
          notify();
        } else if (host && msg.to > 0) link.send(msg.to, msg);
        return;
    }
  };

  const roomChanged = () => {
    const s = link.now();
    const change = whoChanged(who, s.who);
    const first = !who.length;
    const t = time();
    if (!change.left.length && !change.joined.length) {
      mySeat = s.mySeat;
      names = [...s.names];
      colors = [...s.colors];
      return;
    }
    for (const seat of [...change.left].reverse()) {
      const gone = hikers[seat];
      if (gone) leaving.push({ ...gone, at: t, colorId: colors[seat] ?? '' });
      if (names[seat] !== undefined) tell({ k: 'left', name: names[seat], seat });
      hikers.splice(seat, 1);
      others.splice(seat, 1);
      paths.splice(seat, 1);
      stones.clear();
      tents.pop();
      folded = { what: hikers.length, at: t };
    }
    for (const seat of change.joined) {
      const mine = seat === s.mySeat;
      const from = mine && seat ? WALK_IN.from : mine ? HOST_START : WALK_IN.from;
      hikers.push({ ...blank(seat, from), here: mine });
      others.push({ smooth: emptySmooth(), last: null, seq: 0 });
      paths.push([]);
      tents.push(first ? t - 9 : t);
      if (!first) tell({ k: 'joined', name: s.names[seat] ?? '', seat });
      // A joiner walks in from the bottom path.
      if (mine && seat) way = [{ x: WALK_IN.to.x + (seat - 2) * 10, y: WALK_IN.to.y }];
    }
    hikers.forEach((h, i) => {
      h.seat = i;
    });
    who = [...s.who];
    names = [...s.names];
    colors = [...s.colors];
    mySeat = s.mySeat;
    if (sit !== null && taken().includes(sit)) letGo();
    // Someone new: the count starts again.
    if (change.joined.length) waited = 0;
    lookNear();
    lookAgain();
    notify();
  };

  const tell = (what: CampToast) => {
    toast = { what, at: time() };
    lookAgain();
  };

  const beside = (): number | null => {
    const h = me();
    if (!h) return null;
    let by: number | null = null;
    let least: number = T.giveReach;
    for (const o of hikers) {
      if (o.seat === mySeat || !o.here || o.doing.tent) continue;
      const d = Math.hypot(o.x - h.x, o.y - h.y);
      if (d < least) [by, least] = [o.seat, d];
    }
    return by;
  };

  const camp: Camp = {
    get hikers() {
      return hikers;
    },
    get leaving() {
      return leaving;
    },
    get cone() {
      return cone;
    },
    get score() {
      return score;
    },
    get best() {
      return best;
    },
    get goal() {
      return goal;
    },
    get left() {
      return left;
    },
    get waited() {
      return waited;
    },
    get pouch() {
      return pouch;
    },
    get toast() {
      return toast;
    },
    get steamAt() {
      return steamAt;
    },
    get tents() {
      return tents;
    },
    get folded() {
      return folded;
    },
    get window() {
      return win;
    },
    get near() {
      return near;
    },
    get hold() {
      return hold;
    },
    get line() {
      return line;
    },
    get stones() {
      return stones;
    },
    get behindBoard() {
      return behindBoard();
    },
    time,
    keys(x, y) {
      dx = x;
      dy = y;
    },
    walkTo(p) {
      const h = me();
      if (!h || win) return;
      stuck = 0;
      way = wayTo(sit === null ? h : offStump(sit), p, hikers.length);
    },
    press() {
      const h = me();
      if (!h || win || hold) return;
      step();
      const t = time();
      if (biteAt !== null) {
        const bit = lineAt(biteAt, t) === 'bite';
        biteAt = null;
        line = null;
        if (bit) found('fish');
        else did({ k: 'tooSoon' });
        return;
      }
      way = [];
      if (!near) return;
      switch (near.at) {
        case 'tent':
        case 'board':
        case 'kitchen':
        case 'bench':
          camp.open(near.at);
          return;
        case 'theirTent':
          return;
        case 'stump':
          sit = near.stump;
          Object.assign(h, seatOn(sit), { f: seatOn(sit).face });
          paths[mySeat] = layPath(paths[mySeat] ?? [], h);
          break;
        case 'fire':
          hold = { on: 'roast', since: t };
          break;
        case 'dock': {
          did({ k: 'skip', n: skipCount(random) });
          break;
        }
        case 'spot':
          if (near.spot === 'fish') {
            biteAt = castLine(t, random);
            line = 'wait';
            h.f = 1;
            heard({ k: 'cast', at: { x: h.x, y: h.y } });
          } else if (left[SPOTS.findIndex((s) => near?.at === 'spot' && s.id === near.spot)] === 0)
            did({ k: 'none' });
          else if (holdSec(near.spot)) {
            hold = { on: near.spot, since: t };
            chopped = 0;
          } else take(near.spot);
      }
      setDoing();
      lookNear();
      lookAgain();
    },
    release() {
      if (!hold) return;
      const { on, since } = hold;
      hold = null;
      if (on === 'roast') did({ k: 'roast', i: roastOf(time() - since) });
      setDoing();
      lookAgain();
    },
    say: (i) => did({ k: 'say', i }),
    open(w) {
      const h = me();
      if (!h) return;
      letGo();
      way = [];
      win = w;
      if (w === 'tent') {
        const door = atTentDoor(mySeat);
        Object.assign(h, { x: door.x, y: door.y, walking: false });
      }
      setDoing();
      lookNear();
      lookAgain();
    },
    close() {
      if (!win) return;
      win = null;
      setDoing();
      lookNear();
      lookAgain();
    },
    make(id, q) {
      const def = ITEMS[id];
      const next = def && make(pouch, def, q);
      if (!next) return false;
      pouch = next;
      did({ k: 'made', id });
      notify();
      return true;
    },
    eat(at) {
      if (!pouch.made[at]) return;
      pouch = without(pouch, at);
      did({ k: 'eat' });
      notify();
    },
    show(at) {
      const item = pouch.made[at];
      if (item) did({ k: 'show', id: item.id });
    },
    give(at) {
      const item = pouch.made[at];
      const to = beside();
      if (!item || to === null) return;
      pouch = without(pouch, at);
      const msg: CampMsg = { t: 'give', to, id: item.id, q: item.q };
      link.send(isHost() ? to : 0, msg);
      did({ k: 'give', to, id: item.id });
      notify();
    },
    beside,
    tell,
    hear,
    roomChanged,
    step,
    run() {
      if (timer) return;
      last = time();
      timer = setInterval(() => {
        step();
        sendPlaces();
      }, 1000 / T.sendPerSec);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    version: () => ver,
    onHeard(fn) {
      ears.add(fn);
      return () => ears.delete(fn);
    },
  };
  cone = { ...PITCH_MIDDLE, vx: 0, vy: 0 };
  roomChanged();
  return camp;
}
