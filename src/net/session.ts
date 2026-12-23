/**
 * Play Together's state (61-play-together-test.md, sections 4 to 6): a pure
 * reducer whose states are the screens, a driver that runs it with links and
 * timers, and `usePlayTogether()`, the hook the screens use.
 *
 * The flow: `pick` → `hosting` (the code shown, waiting) or `joining`
 * (typing) → `connecting` → `lobby` (both in) → `test` → back to `lobby`;
 * `lost` from a linked state; `hostLeft` for the joiner when the host says
 * `bye`. LEAVE and CANCEL say `bye` and go back to `pick`, except the host's
 * LEAVE in the test, which ends it for both (`back`).
 *
 * The reducer returns the next state and what to do (send, close, open a
 * room, join): the driver does those. `pos` messages skip the reducer (30 a
 * second would redraw the screens for nothing): the test reads them through
 * `onPos`.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { BALANCE } from '../config/balance';
import { hostLocal, joinLocal } from './localLink';
import { addRoundTrip, averagePing } from './ping';
import { startPretend, type PretendOptions } from './pretend';
import {
  fixJoinerColor,
  helloOf,
  sameVersion,
  PROTOCOL_VERSION,
  type Msg,
  type PlayerCard,
} from './protocol';
import { makeRoomCode, readRoomCode, sameRoom, type RoomCode } from './roomCode';
import {
  JoinFailure,
  type JoinFailReason,
  type LinkDetails,
  type LinkKind,
  type LinkNews,
  type RoomState,
  type Transport,
} from './transport';

const T = BALANCE.together;

export type Screen =
  'pick' | 'hosting' | 'joining' | 'connecting' | 'lobby' | 'test' | 'lost' | 'hostLeft';

export type Role = 'host' | 'joiner';

/** Why joining failed (§6.4; 65 §4): see `JoinFailReason`; or the room was full, or has another version. */
export type JoinError = JoinFailReason | 'full' | 'version';

/** Where joining is (65 §4): finding the room, found it, or connecting for a while. */
export type JoinStep = 'finding' | 'found' | 'still';

export interface SessionState {
  screen: Screen;
  role: Role | null;
  code: RoomCode | null;
  /** The joining box's text. */
  typed: string;
  joinError: JoinError | null;
  /** This computer's card as the pass gives it, and its spots' colors. */
  myCard: PlayerCard;
  myColors: readonly string[];
  /** This computer's card in the room: the joiner's color as the host fixed it. */
  me: PlayerCard;
  /** The other player (kept through Lost the connection and The host left, for their name). */
  other: PlayerCard | null;
  /** The link to the other player. */
  conn: number | null;
  kind: LinkKind | null;
  /** The last round trips (ms), and the lowest and highest since the link opened. */
  pings: readonly number[];
  pingLow: number | null;
  pingHigh: number | null;
  /** What Lost the connection shows over. */
  lostOver: 'lobby' | 'test' | null;
  /** When the join started (ms), to give up after `joinGiveUpSec`. */
  joinSince: number;
  joinStep: JoinStep;
  /** When the room was found (ms), for STILL CONNECTING. */
  foundSince: number;
  /** This device and the room server (65 §3), and what went wrong; null before HOST or JOIN reaches for it. */
  room: RoomState | null;
  roomError: string | null;
  /** The Details panel's relay and link (65 §5). */
  details: LinkDetails;
  /** The room is the pretend player's (§9). */
  pretend: boolean;
}

const NO_DETAILS: LinkDetails = { relay: null, ice: null, ways: null };

export type SessionEvent =
  // The player.
  | { type: 'host'; code: RoomCode }
  | { type: 'pretend'; code: RoomCode }
  | { type: 'join' }
  | { type: 'type'; text: string }
  | { type: 'submit'; now: number }
  | { type: 'start' }
  /** LEAVE, CANCEL, ‹ BACK, OK and Esc: wherever it is, a step back. */
  | { type: 'leave' }
  | { type: 'retry'; now: number }
  // The links.
  | { type: 'taken'; code: RoomCode }
  | { type: 'connected'; conn: number }
  | { type: 'joinFailed'; why: JoinFailReason }
  | { type: 'roomState'; room: RoomState; error: string | null }
  | { type: 'found'; now: number }
  | { type: 'details'; now: Partial<LinkDetails> }
  | { type: 'msg'; conn: number; msg: Msg; now: number }
  | { type: 'closed'; conn: number }
  | { type: 'kind'; kind: LinkKind | null }
  // The clock, every `pingEverySec`: how long the link has been quiet.
  | { type: 'tick'; now: number; quietMs: number };

/** What the driver does for the reducer. */
export type Effect =
  | { do: 'openHost'; code: RoomCode }
  | { do: 'openPretend' }
  /** Closes the room and every link still open. */
  | { do: 'closeHost' }
  | { do: 'join'; code: RoomCode }
  | { do: 'cancelJoin' }
  | { do: 'send'; conn: number; msg: Msg }
  | { do: 'close'; conn: number };

export interface Step {
  state: SessionState;
  effects: Effect[];
}

export function initialSession(card: PlayerCard, colors: readonly string[]): SessionState {
  return {
    screen: 'pick',
    role: null,
    code: null,
    typed: '',
    joinError: null,
    myCard: card,
    myColors: [...colors],
    me: card,
    other: null,
    conn: null,
    kind: null,
    pings: [],
    pingLow: null,
    pingHigh: null,
    lostOver: null,
    joinSince: 0,
    joinStep: 'finding',
    foundSince: 0,
    room: null,
    roomError: null,
    details: NO_DETAILS,
    pretend: false,
  };
}

/** Back to the start, keeping this computer's card. */
const fresh = (s: SessionState): SessionState => initialSession(s.myCard, s.myColors);

/** A new link: its pings start over. */
const linked = (s: SessionState, conn: number): SessionState => ({
  ...s,
  conn,
  pings: [],
  pingLow: null,
  pingHigh: null,
  lostOver: null,
});

/** Whether `now` says anything new. */
function changes(was: LinkDetails, now: Partial<LinkDetails>): boolean {
  if (now.relay !== undefined && now.relay !== was.relay) return true;
  if (now.ice !== undefined && now.ice !== was.ice) return true;
  const w = now.ways;
  if (w === undefined || w === was.ways) return false;
  return (
    !w ||
    !was.ways ||
    w.wifi !== was.ways.wifi ||
    w.internet !== was.ways.internet ||
    w.relay !== was.ways.relay
  );
}

const isLinked = (s: SessionState): boolean =>
  (s.screen === 'lobby' || s.screen === 'test') && s.conn !== null;

/** Joining starts from finding the room (65 §4). */
const finding = (s: SessionState, code: RoomCode, now: number): SessionState => ({
  ...s,
  screen: 'connecting',
  code,
  joinError: null,
  joinSince: now,
  joinStep: 'finding',
  foundSince: 0,
  room: null,
  roomError: null,
  details: NO_DETAILS,
});

/** Says `bye` and closes the link, if there is one. */
const byeAndClose = (s: SessionState): Effect[] =>
  s.conn === null
    ? []
    : [
        { do: 'send', conn: s.conn, msg: { t: 'bye' } },
        { do: 'close', conn: s.conn },
      ];

export function reduce(s: SessionState, e: SessionEvent): Step {
  const to = (state: SessionState, ...effects: Effect[]): Step => ({ state, effects });
  const same: Step = { state: s, effects: [] };
  switch (e.type) {
    case 'host':
      if (s.screen !== 'pick') return same;
      return to(
        { ...fresh(s), screen: 'hosting', role: 'host', code: e.code, room: 'starting' },
        { do: 'openHost', code: e.code },
      );
    case 'pretend':
      if (s.screen !== 'pick') return same;
      return to(
        { ...fresh(s), screen: 'hosting', role: 'host', code: e.code, pretend: true },
        { do: 'openPretend' },
      );
    case 'join':
      if (s.screen !== 'pick') return same;
      return to({ ...fresh(s), screen: 'joining', role: 'joiner' });
    case 'type':
      if (s.screen !== 'joining') return same;
      return to({ ...s, typed: e.text, joinError: null });
    case 'submit': {
      const code = s.screen === 'joining' ? readRoomCode(s.typed) : null;
      if (!code) return same;
      return to(finding(s, code, e.now), { do: 'join', code });
    }
    case 'start':
      if (s.role !== 'host' || s.screen !== 'lobby' || s.conn === null) return same;
      return to({ ...s, screen: 'test' }, { do: 'send', conn: s.conn, msg: { t: 'start' } });
    case 'leave':
      return leave(s);
    case 'retry':
      if (s.screen !== 'lost' || !s.code) return same;
      if (s.role === 'host') {
        return to(
          { ...s, screen: 'hosting', other: null, conn: null, lostOver: null },
          s.pretend ? { do: 'openPretend' } : { do: 'openHost', code: s.code },
        );
      }
      return to(finding({ ...s, other: null, conn: null, lostOver: null }, s.code, e.now), {
        do: 'join',
        code: s.code,
      });
    case 'taken':
      // PeerJS says the code is in use: quietly another.
      if (s.screen !== 'hosting' || s.pretend) return same;
      return to(
        { ...s, code: e.code, room: 'starting', roomError: null },
        { do: 'closeHost' },
        { do: 'openHost', code: e.code },
      );
    case 'connected':
      if (s.screen !== 'connecting' || s.conn !== null) {
        return to(s, { do: 'close', conn: e.conn });
      }
      return to(
        { ...s, conn: e.conn },
        { do: 'send', conn: e.conn, msg: helloOf(s.myCard, s.myColors) },
      );
    case 'joinFailed':
      if (s.screen !== 'connecting') return same;
      return to({ ...s, screen: 'joining', joinError: e.why, conn: null });
    case 'roomState':
      if (s.screen === 'pick' || (e.room === s.room && e.error === s.roomError)) return same;
      return to({ ...s, room: e.room, roomError: e.error });
    case 'found':
      if (s.screen !== 'connecting' || s.joinStep !== 'finding') return same;
      return to({ ...s, joinStep: 'found', foundSince: e.now });
    case 'details':
      return s.screen !== 'pick' && changes(s.details, e.now)
        ? to({ ...s, details: { ...s.details, ...e.now } })
        : same;
    case 'msg':
      return onMsg(s, e.conn, e.msg, e.now);
    case 'closed':
      if (e.conn !== s.conn) return same;
      if (s.screen === 'connecting') {
        return to({ ...s, screen: 'joining', joinError: 'unreachable', conn: null });
      }
      if (s.screen === 'lobby' || s.screen === 'test') {
        return to({ ...s, screen: 'lost', lostOver: s.screen, conn: null });
      }
      return to({ ...s, conn: null });
    case 'kind':
      return e.kind === s.kind ? same : to({ ...s, kind: e.kind });
    case 'tick':
      if (s.screen === 'connecting' && e.now - s.joinSince >= T.joinGiveUpSec * 1000) {
        return to(
          {
            ...s,
            screen: 'joining',
            // Found, but never linked; one that linked and said nothing is something else.
            joinError: s.joinStep !== 'finding' && s.conn === null ? 'noPath' : 'unreachable',
            conn: null,
          },
          { do: 'cancelJoin' },
          ...(s.conn === null ? [] : [{ do: 'close', conn: s.conn } as const]),
        );
      }
      if (
        s.screen === 'connecting' &&
        s.joinStep === 'found' &&
        e.now - s.foundSince >= T.stillConnectingSec * 1000
      ) {
        return to({ ...s, joinStep: 'still' });
      }
      if (!isLinked(s) || s.conn === null) return same;
      if (e.quietMs >= T.lostAfterSec * 1000) {
        return to(
          { ...s, screen: 'lost', lostOver: s.screen === 'test' ? 'test' : 'lobby', conn: null },
          { do: 'close', conn: s.conn },
        );
      }
      return to(s, { do: 'send', conn: s.conn, msg: { t: 'ping', id: e.now } });
  }
}

/** LEAVE, CANCEL, ‹ BACK, OK or Esc, on each screen. */
function leave(s: SessionState): Step {
  const home = fresh(s);
  switch (s.screen) {
    case 'pick':
      return { state: s, effects: [] };
    case 'hosting':
      return { state: home, effects: [...byeAndClose(s), { do: 'closeHost' }] };
    case 'joining':
    case 'hostLeft':
      return { state: home, effects: [] };
    case 'connecting':
      return { state: home, effects: [{ do: 'cancelJoin' }, ...byeAndClose(s)] };
    case 'test':
      // The host's ends the test for both; the joiner's leaves the room.
      if (s.role === 'host' && s.conn !== null) {
        return {
          state: { ...s, screen: 'lobby' },
          effects: [{ do: 'send', conn: s.conn, msg: { t: 'back' } }],
        };
      }
      return { state: home, effects: byeAndClose(s) };
    case 'lobby':
    case 'lost':
      return {
        state: home,
        effects: [...byeAndClose(s), ...(s.role === 'host' ? [{ do: 'closeHost' } as const] : [])],
      };
  }
}

function onMsg(s: SessionState, conn: number, msg: Msg, now: number): Step {
  const to = (state: SessionState, ...effects: Effect[]): Step => ({ state, effects });
  const same: Step = { state: s, effects: [] };
  const send = (m: Msg): Effect => ({ do: 'send', conn, msg: m });
  const close: Effect = { do: 'close', conn };

  // The host: a hello from anyone who reached the room.
  if (msg.t === 'hello') {
    if (s.role !== 'host' || conn === s.conn) return same;
    if (!sameVersion(msg.v) || !msg.card) {
      return to(s, send({ t: 'version', v: PROTOCOL_VERSION }), close);
    }
    if (s.conn !== null) return to(s, send({ t: 'full' }), close);
    if (s.screen !== 'hosting' && s.screen !== 'lobby' && s.screen !== 'lost') {
      return to(s, close);
    }
    const joiner = fixJoinerColor(msg.card, msg.colors, s.me.colorId);
    return to(
      { ...linked(s, conn), screen: 'lobby', other: joiner },
      send({ t: 'welcome', host: s.me, joiner }),
    );
  }
  if (conn !== s.conn) return same;

  switch (msg.t) {
    case 'welcome':
      if (s.role !== 'joiner' || s.screen !== 'connecting') return same;
      return to({
        ...linked(s, conn),
        screen: 'lobby',
        me: msg.joiner,
        other: msg.host,
        joinError: null,
      });
    case 'full':
    case 'version':
      if (s.screen !== 'connecting') return same;
      return to({ ...s, screen: 'joining', joinError: msg.t, conn: null }, close);
    case 'start':
      if (s.role !== 'joiner' || s.screen !== 'lobby') return same;
      return to({ ...s, screen: 'test' });
    case 'back':
      if (s.role !== 'joiner' || s.screen !== 'test') return same;
      return to({ ...s, screen: 'lobby' });
    case 'ping':
      return to(s, send({ t: 'pong', id: msg.id }));
    case 'pong': {
      const ms = now - msg.id;
      if (ms < 0) return same;
      return to({
        ...s,
        pings: addRoundTrip(s.pings, ms),
        pingLow: Math.min(s.pingLow ?? ms, ms),
        pingHigh: Math.max(s.pingHigh ?? ms, ms),
      });
    }
    case 'bye':
      if (s.role === 'host') {
        // The joiner left: the lobby, with their spot empty.
        if (s.screen !== 'lobby' && s.screen !== 'test') return to({ ...s, conn: null }, close);
        return to({ ...s, screen: 'lobby', other: null, conn: null }, close);
      }
      if (s.screen === 'connecting') {
        return to({ ...s, screen: 'joining', joinError: 'noRoom', conn: null }, close);
      }
      return to({ ...s, screen: 'hostLeft', conn: null, lostOver: null }, close);
    case 'pos':
      return same;
  }
}

// ── The driver ─────────────────────────────────────────────────────────────

export interface Room {
  close(): void;
  /** Still open (PeerJS can drop): TRY AGAIN keeps a room that is. */
  alive(): boolean;
}

/** How the session hosts and joins: the real links, or memory ones in tests. */
export interface Links {
  host(code: RoomCode, on: { join(t: Transport): void; taken(): void } & LinkNews): Room;
  /** Fails with a `JoinFailure` when no host answers. */
  join(code: RoomCode, on: LinkNews): { result: Promise<Transport>; cancel(): void };
}

export interface SessionDeps {
  card: PlayerCard;
  colors: readonly string[];
  links: Links;
  /** The pretend player's link (where debug is on). */
  pretend?: () => Transport;
  /** For new room codes. */
  random?: () => number;
}

/** The `N` box's numbers (§8). */
export interface NetNumbers {
  sentPerSec: number;
  gotPerSec: number;
  /** How long since the last message (ms), or null with no link. */
  lastAgoMs: number | null;
  pingLow: number | null;
  pingAvg: number | null;
  pingHigh: number | null;
  kind: LinkKind | null;
}

export type PosListener = (pos: Extract<Msg, { t: 'pos' }>, at: number) => void;

export type SessionAction = 'host' | 'pretend' | 'join' | 'submit' | 'start' | 'leave' | 'retry';

export interface Session {
  get(): SessionState;
  subscribe(fn: () => void): () => void;
  act(a: SessionAction): void;
  /** The joining box's text. */
  type(text: string): void;
  /** In the test: where this computer's hiker is (scene units). */
  sendPos(x: number, y: number, moving: boolean): void;
  /** In the test: each place the other hiker reports, with when it arrived (ms). */
  onPos(fn: PosListener): () => void;
  numbers(): NetNumbers;
  /** Starts the clock. */
  run(): void;
  /** Leaves whatever it was in (saying `bye`), and stops the clock. */
  stop(): void;
}

export function createSession(deps: SessionDeps): Session {
  const random = deps.random ?? Math.random;
  const now = () => Date.now();
  let state = initialSession(deps.card, deps.colors);
  const subs = new Set<() => void>();
  const posFns = new Set<PosListener>();
  const links = new Map<number, { t: Transport; off: () => void }>();
  let nextConn = 1;
  let room: Room | null = null;
  let roomCode: RoomCode | null = null;
  let joining: { cancel(): void } | null = null;
  /** The join whose news still counts: it goes on telling how its link is doing once it's up. */
  let joinToken: object | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastHeard = 0;
  let sent: number[] = [];
  let got: number[] = [];
  let seq = 0;
  const queue: SessionEvent[] = [];
  let busy = false;

  const recent = (list: number[], at: number) => list.filter((t) => at - t < 1000);

  const forget = (conn: number) => {
    links.get(conn)?.off();
    links.delete(conn);
  };
  const closeAll = () => {
    for (const [conn, { t }] of [...links]) {
      forget(conn);
      t.close();
    }
  };
  const closeRoom = () => {
    room?.close();
    room = null;
    roomCode = null;
  };

  const register = (t: Transport): number => {
    const conn = nextConn++;
    const offMsg = t.onMessage((msg) => {
      const at = now();
      if (conn === state.conn) {
        lastHeard = at;
        got = [...recent(got, at), at];
      }
      if (msg.t === 'pos') {
        if (conn === state.conn && state.screen === 'test')
          for (const fn of [...posFns]) fn(msg, at);
        return;
      }
      dispatch({ type: 'msg', conn, msg, now: at });
    });
    const offClose = t.onClose(() => {
      forget(conn);
      dispatch({ type: 'closed', conn });
    });
    links.set(conn, {
      t,
      off: () => {
        offMsg();
        offClose();
      },
    });
    return conn;
  };

  /** What a link tells as it goes, while it's still the one. */
  const newsWhile = (mine: () => boolean): Required<LinkNews> => ({
    room: (room, error) => {
      if (mine()) dispatch({ type: 'roomState', room, error });
    },
    details: (d) => {
      if (mine()) dispatch({ type: 'details', now: d });
    },
    found: () => {
      if (mine()) dispatch({ type: 'found', now: now() });
    },
  });

  const run = (fx: Effect) => {
    switch (fx.do) {
      case 'openHost': {
        if (room && sameRoom(roomCode, fx.code) && room.alive()) return;
        closeRoom();
        const token = {};
        let mine: object | null = token;
        const opened = deps.links.host(fx.code, {
          join: (t) => {
            if (mine !== token) t.close();
            else register(t);
          },
          taken: () => {
            if (mine === token) dispatch({ type: 'taken', code: makeRoomCode(random) });
          },
          ...newsWhile(() => mine === token),
        });
        room = {
          close: () => {
            mine = null;
            opened.close();
          },
          alive: () => opened.alive(),
        };
        roomCode = fx.code;
        return;
      }
      case 'openPretend':
        closeRoom();
        if (deps.pretend) register(deps.pretend());
        return;
      case 'closeHost':
        closeRoom();
        closeAll();
        return;
      case 'join': {
        joining?.cancel();
        const token = {};
        joinToken = token;
        const attempt = deps.links.join(
          fx.code,
          newsWhile(() => joinToken === token),
        );
        joining = attempt;
        attempt.result.then(
          (t) => {
            if (joining !== attempt) {
              t.close();
              return;
            }
            joining = null;
            dispatch({ type: 'connected', conn: register(t) });
          },
          (err: unknown) => {
            if (joining !== attempt) return;
            joining = null;
            dispatch({
              type: 'joinFailed',
              why: err instanceof JoinFailure ? err.why : 'unreachable',
            });
          },
        );
        return;
      }
      case 'cancelJoin':
        joining?.cancel();
        joining = null;
        joinToken = null;
        return;
      case 'send': {
        const link = links.get(fx.conn);
        if (!link) return;
        link.t.send(fx.msg);
        if (fx.conn === state.conn) {
          const at = now();
          sent = [...recent(sent, at), at];
        }
        return;
      }
      case 'close': {
        const link = links.get(fx.conn);
        forget(fx.conn);
        link?.t.close();
        return;
      }
    }
  };

  const notify = () => {
    for (const fn of [...subs]) fn();
  };

  function dispatch(e: SessionEvent) {
    queue.push(e);
    if (busy) return;
    busy = true;
    const before = state;
    try {
      while (queue.length) {
        const was = state.conn;
        const step = reduce(state, queue.shift()!);
        state = step.state;
        for (const fx of step.effects) run(fx);
        if (state.conn !== was) {
          // A new link (or none): its quiet time and counts start now.
          lastHeard = now();
          sent = [];
          got = [];
        }
        // The kind follows the link; with none (Lost), the frozen test keeps showing the last one.
        if (state.conn !== null) {
          const kind = links.get(state.conn)?.t.kind ?? null;
          if (kind !== state.kind) state = reduce(state, { type: 'kind', kind }).state;
        }
      }
    } finally {
      busy = false;
    }
    if (state !== before) notify();
  }

  const act = (a: SessionAction) => {
    switch (a) {
      case 'host':
      case 'pretend':
        return dispatch({ type: a, code: makeRoomCode(random) });
      case 'join':
      case 'start':
      case 'leave':
        return dispatch({ type: a });
      case 'submit':
      case 'retry':
        return dispatch({ type: a, now: now() });
    }
  };

  return {
    get: () => state,
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    act,
    type: (text) => dispatch({ type: 'type', text }),
    sendPos(x, y, moving) {
      if (state.screen !== 'test' || state.conn === null) return;
      seq += 1;
      run({ do: 'send', conn: state.conn, msg: { t: 'pos', seq, x, y, moving } });
    },
    onPos(fn) {
      posFns.add(fn);
      return () => posFns.delete(fn);
    },
    numbers() {
      const at = now();
      sent = recent(sent, at);
      got = recent(got, at);
      return {
        sentPerSec: sent.length,
        gotPerSec: got.length,
        lastAgoMs: state.conn === null ? null : at - lastHeard,
        pingLow: state.pingLow,
        pingAvg: averagePing(state.pings),
        pingHigh: state.pingHigh,
        kind: state.kind,
      };
    },
    run() {
      if (timer) return;
      timer = setInterval(() => {
        const at = now();
        dispatch({ type: 'tick', now: at, quietMs: at - lastHeard });
      }, T.pingEverySec * 1000);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
      for (const fx of byeAndClose(state)) run(fx);
      joining?.cancel();
      joining = null;
      joinToken = null;
      closeRoom();
      closeAll();
      const before = state;
      state = fresh(state);
      if (state !== before) notify();
    },
  };
}

// ── The real links ─────────────────────────────────────────────────────────

/**
 * Hosting opens the room's `BroadcastChannel` and a PeerJS peer with its id;
 * joining asks the channel first and uses PeerJS only if no window answers.
 * PeerJS is loaded only here, when it's needed.
 */
export function realLinks(): Links {
  return {
    host(code, on) {
      const local = hostLocal(code, on.join);
      let peer: Room | null = null;
      let closed = false;
      let again: ReturnType<typeof setTimeout> | undefined;
      const load = () => {
        import('./peerLink')
          .then((m) => {
            if (!closed) peer = m.hostPeer(code, on);
          })
          .catch(() => {
            // PeerJS didn't load (offline): two windows still work, and it's asked for again.
            if (closed) return;
            on.room?.('retrying', 'offline');
            again = setTimeout(load, T.reconnectSec.every * 1000);
          });
      };
      load();
      return {
        close() {
          closed = true;
          clearTimeout(again);
          local.close();
          peer?.close();
        },
        alive: () => !closed && local.alive() && (peer?.alive() ?? true),
      };
    },
    join(code, on) {
      const signal = { cancelled: false };
      let cancelPeer = () => {};
      const result = (async () => {
        const local = await joinLocal(code, { signal });
        if (local) return local;
        if (signal.cancelled) throw new JoinFailure('unreachable');
        const m = await import('./peerLink').catch(() => {
          throw new JoinFailure('unreachable');
        });
        if (signal.cancelled) throw new JoinFailure('unreachable');
        const attempt = m.joinPeer(code, on);
        cancelPeer = attempt.cancel;
        return attempt.result;
      })();
      return {
        result,
        cancel() {
          signal.cancelled = true;
          cancelPeer();
        },
      };
    },
  };
}

// ── The hook ───────────────────────────────────────────────────────────────

export interface PlayTogetherOptions {
  /** This computer's card (the pass's name, favorite and first color) and its spots' colors. */
  card: PlayerCard;
  colors: readonly string[];
  /** Where debug is on: the pretend player (§9). */
  pretend?: PretendOptions | null;
}

/**
 * Play Together with real links and timers. Read when the screen opens; the
 * session leaves (saying `bye`) when it closes or the window goes.
 */
export function usePlayTogether(opts: PlayTogetherOptions): {
  state: SessionState;
  session: Session;
} {
  const [session] = useState(() => {
    const pretend = opts.pretend;
    return createSession({
      card: opts.card,
      colors: opts.colors,
      links: realLinks(),
      ...(pretend ? { pretend: () => startPretend(pretend).transport } : {}),
    });
  });
  useEffect(() => {
    session.run();
    const bye = () => session.stop();
    window.addEventListener('pagehide', bye);
    return () => {
      window.removeEventListener('pagehide', bye);
      session.stop();
    };
  }, [session]);
  const state = useSyncExternalStore(session.subscribe, session.get, session.get);
  return { state, session };
}

/** When the test's next `pos` is due (§8): 30 a second while moving, 4 standing still. */
export const posDue = (lastAt: number, now: number, moving: boolean): boolean =>
  now - lastAt >= 1000 / (moving ? T.sendMovingPerSec : T.sendStillPerSec);
