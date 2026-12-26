/**
 * Play Together's state (61-play-together-test.md, sections 4 to 6;
 * 87-online-co-op.md, sections 2 and 3): a pure reducer whose states are the
 * screens, a driver that runs it with links and timers, and the online
 * store's hook (onlineStore.ts).
 *
 * The flow: `pick` → `hosting` (the code shown, waiting) or `joining`
 * (typing) → `connecting` → `lobby` (2 to 4 in) → `test` or `select`
 * (Hiker Select online) → back to `lobby`; `lost` from a linked state;
 * `hostLeft` for a joiner when the host says `bye`. LEAVE and CANCEL say
 * `bye` and go back to `pick`, except the host's LEAVE in the test and BACK
 * in Hiker Select, which end those for everyone (`back`).
 *
 * The room is a star (87, section 2): the host has a link to each joiner and
 * passes on what each needs. `seats` are the players, the host first; `conn`
 * and its pings are this device's main link (a joiner's to the host, the
 * host's to the first joiner).
 *
 * Then the `hike` (87, sections 5 and 5.3), on every device at once. From the
 * moment it's on its way the spots are the hike's players and never move: a
 * lost link leaves its spot `away`, waiting for the same pass to come back
 * with the same code. A joiner whose host is gone stays on the hike and keeps
 * trying the room; a host who left opens it again from their slot (`reopen`).
 * Or everyone goes from the lobby straight into one of the host's saved hikes
 * (93-co-op-continue-and-resume.md, section 2; `resumed`).
 *
 * The reducer returns the next state and what to do (send, close, open a
 * room, join): the driver does those. `pos` messages skip the reducer (30 a
 * second would redraw the screens for nothing): the test reads them through
 * `onPos`. The hike's own messages (every action) skip it too: `onHike`; and
 * so do the Trailhead's (87, section 2.3): `onCamp`.
 */
import { BALANCE } from '../config/balance';
import { isPlayerColorId } from '../content/playerColors';
import { hostLocal, joinLocal } from './localLink';
import { addRoundTrip, averagePing } from './ping';
import {
  fixJoinerColor,
  helloOf,
  sameVersion,
  PROTOCOL_VERSION,
  type LobbySpot,
  type Msg,
  type PlayerCard,
} from './protocol';
import { makeRoomCode, readRoomCode, sameRoom, type RoomCode } from './roomCode';
import { isCampMsg, type CampMsg } from './campMsgs';
import { placeLooks } from './continueHike';
import {
  boxesAfterJoin,
  boxesAfterLeave,
  changeBoard,
  DEFAULT_SETUP,
  newSettings,
  pickedSave,
  savesAfterJoin,
  seatSaves,
  withoutHiker,
  type BoardChange,
  type BoardNews,
  type BoardSetup,
  type RoomSettings,
} from './roomSettings';
import {
  applySelect,
  hearSelect,
  newSelect,
  type SelectOp,
  type SelectShared,
} from './selectRules';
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
const O = BALANCE.online;

export type Screen =
  | 'pick'
  | 'hosting'
  | 'joining'
  | 'connecting'
  | 'lobby'
  | 'test'
  | 'select'
  | 'hike'
  | 'lost'
  | 'hostLeft';

export type Role = 'host' | 'joiner';

/** Why joining failed (§6.4; 65 §4): see `JoinFailReason`; or the room was full, its hike has started without you, or it has another version. */
export type JoinError = JoinFailReason | 'full' | 'started' | 'version';

/** Where joining is (65 §4): finding the room, found it, or connecting for a while. */
export type JoinStep = 'finding' | 'found' | 'still';

/** A player in the room (87, section 2). */
export interface Seat {
  card: PlayerCard;
  /** The host's link to them; null on a joiner's device (but the host's own link), and for this device. */
  conn: number | null;
  kind: LinkKind | null;
  /** The last round trips (ms), the host's own measure. */
  pings: readonly number[];
  /** Their average ping, as the chip shows it. */
  ping: number | null;
  /** The Locked hikers their pass has opened (the host knows everyone's; a joiner its own). */
  unlocked: readonly string[];
  /** Their pass's id, which gives them their spot back (the host's to know). */
  pass: string;
  /** In a hike: not linked right now. */
  away?: true;
  /** In a hike: they've left it for good, and the host has their hikers. */
  gone?: true;
}

/** A saved hike's player, for opening its room again. */
export interface HikePlayer {
  card: PlayerCard;
  pass: string;
  gone?: boolean;
}

export interface SessionState {
  screen: Screen;
  role: Role | null;
  code: RoomCode | null;
  /** The joining box's text. */
  typed: string;
  joinError: JoinError | null;
  /** This device's card as the pass gives it, its spots' colors and its unlocked hikers. */
  myCard: PlayerCard;
  myColors: readonly string[];
  myUnlocked: readonly string[];
  myPass: string;
  /** What this pass gives the settings board when it hosts. */
  mySetup: BoardSetup;
  /** Everyone in the room, the host first; and which is this device. */
  seats: readonly Seat[];
  mySeat: number;
  /** This device's card in the room: the joiner's color as the host fixed it. */
  me: PlayerCard;
  /** The main link's player (kept through Lost the connection and The host left, for their name). */
  other: PlayerCard | null;
  /** The main link. */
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
  /** Hiker Select online as the host has it (87, section 3), and this device's changes not heard yet. */
  select: SelectShared | null;
  asked: readonly { n: number; op: SelectOp }[];
  /** The settings board (87, section 2.3) as the host has it. */
  board: RoomSettings | null;
  /** What the host last changed on it, counting up, for the toast. */
  boardNews: { n: number; news: BoardNews } | null;
  /**
   * Everyone's on the way into a saved hike (93, section 2.4), their seats now
   * its places: on the host its slot, on a joiner null.
   */
  resumed: { slot: number | null } | null;
  /** The player whose color this device asked for, counting up, for the toast. */
  clash: { n: number; seat: number } | null;
  /** When the lobby last went out (ms). */
  lobbySent: number;
  /** A joiner in a hike whose host is gone: looking for the room now, and since when (ms). */
  seeking: boolean;
  soughtAt: number;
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
  /** The host, alone with the code: waiting at the Trailhead. */
  | { type: 'toTrailhead' }
  /** The host changes the settings board. */
  | { type: 'board'; change: BoardChange }
  /** This player's color, from their tent. */
  | { type: 'color'; colorId: string }
  /** This device's pass has more now (the Trading Post). */
  | { type: 'pass'; unlocked: readonly string[]; colors: readonly string[] }
  /** START HIKE: Hiker Select opens on every device. */
  | { type: 'startHike' }
  /** A change in Hiker Select. */
  | { type: 'select'; op: SelectOp }
  /** The host's: everyone back to the lobby. */
  | { type: 'toLobby' }
  /** The hike is on: the host has made it, or this joiner has the whole of it. */
  | { type: 'hikeOn' }
  /** The host opens a saved hike's room again: its code, and its players. */
  | { type: 'reopen'; code: RoomCode; players: readonly HikePlayer[] }
  /** The host: this player has left the hike for good. */
  | { type: 'gone'; seat: number }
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
  | { type: 'kind'; conn: number; kind: LinkKind | null }
  // The clock, every `pingEverySec`: how long each link has been quiet (ms).
  | { type: 'tick'; now: number; quiet: (conn: number) => number };

/** What the driver does for the reducer. */
export type Effect =
  | { do: 'openHost'; code: RoomCode }
  /** The room server still has this code from before: ask for it again in a moment. */
  | { do: 'openHostAgain'; code: RoomCode }
  | { do: 'openPretend' }
  /** Closes the room and every link still open. */
  | { do: 'closeHost' }
  | { do: 'join'; code: RoomCode }
  | { do: 'cancelJoin' }
  | { do: 'send'; conn: number; msg: Msg }
  | { do: 'close'; conn: number }
  /** The host: this seat's player is back in the hike. */
  | { do: 'back'; seat: number };

export interface Step {
  state: SessionState;
  effects: Effect[];
}

export function initialSession(
  card: PlayerCard,
  colors: readonly string[],
  unlocked: readonly string[] = [],
  pass = '',
  setup: BoardSetup = DEFAULT_SETUP,
): SessionState {
  return {
    screen: 'pick',
    role: null,
    code: null,
    typed: '',
    joinError: null,
    myCard: card,
    myColors: [...colors],
    myUnlocked: [...unlocked],
    myPass: pass,
    mySetup: setup,
    seats: [],
    mySeat: 0,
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
    select: null,
    asked: [],
    board: null,
    boardNews: null,
    resumed: null,
    clash: null,
    lobbySent: 0,
    seeking: false,
    soughtAt: 0,
  };
}

/** Back to the start, keeping this device's card. */
const fresh = (s: SessionState): SessionState =>
  initialSession(s.myCard, s.myColors, s.myUnlocked, s.myPass, s.mySetup);

/** The host's own seat, as a room opens. */
const hostSeat = (s: SessionState): Seat => ({
  card: s.myCard,
  conn: null,
  kind: null,
  pings: [],
  ping: null,
  unlocked: s.myUnlocked,
  pass: s.myPass,
});

/** On a hike, or on the way to one: the spots are its players', and stay where they are. */
export const inHike = (s: SessionState): boolean => s.screen === 'hike' || onTheWay(s);

/** A new main link: its pings start over. */
const linked = (s: SessionState, conn: number): SessionState => ({
  ...s,
  conn,
  kind: null,
  pings: [],
  pingLow: null,
  pingHigh: null,
  lostOver: null,
});

/** The seat a link is, or -1. */
const seatOfConn = (s: SessionState, conn: number): number =>
  s.seats.findIndex((x) => x.conn === conn);

/** The host's main link follows the first joiner still in. */
function withMain(s: SessionState): SessionState {
  if (s.role !== 'host') return s;
  const first = s.seats.find((x) => x.conn !== null);
  if (!first) return { ...s, conn: null };
  if (first.conn === s.conn) return { ...s, other: first.card };
  return { ...linked(s, first.conn!), kind: first.kind, pings: first.pings, other: first.card };
}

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

/** Every link this device has in the room. */
const links = (s: SessionState): number[] =>
  s.role === 'host'
    ? s.seats.flatMap((x) => (x.conn === null ? [] : [x.conn]))
    : s.conn === null
      ? []
      : [s.conn];

/** Says `bye` and closes every link, if there are any. */
const byeAndClose = (s: SessionState): Effect[] =>
  links(s).flatMap((conn): Effect[] => [
    { do: 'send', conn, msg: { t: 'bye' } },
    { do: 'close', conn },
  ]);

/** The host says the same to every joiner. */
const toAll = (s: SessionState, msg: Msg): Effect[] =>
  links(s).map((conn) => ({ do: 'send', conn, msg }));

/** The lobby to every joiner, each with their own seat (87, section 5.1). */
function lobbyOut(s: SessionState): Effect[] {
  const spots: LobbySpot[] = s.seats.map((x) => ({
    card: x.card,
    kind: x.kind,
    ping: x.ping,
    ...(x.away ? { away: true as const } : {}),
  }));
  return s.seats.flatMap((x, you): Effect[] =>
    x.conn === null ? [] : [{ do: 'send', conn: x.conn, msg: { t: 'lobby', you, spots } }],
  );
}

/** The players with no hiker on the settings board, by seat (a saved hike has its own). */
export const noHiker = (s: SessionState): number[] =>
  s.board && s.board.resume === null ? withoutHiker(s.board.boxes, s.seats.length) : [];

/** Everyone's pass, by seat: the host's to know. */
const passesOf = (seats: readonly Seat[]): string[] => seats.map((x) => x.pass);

/** Whether the host has anyone to play with, and everyone a hiker. */
export const canStartHike = (s: SessionState): boolean =>
  s.role === 'host' && s.screen === 'lobby' && s.seats.length > 1 && !noHiker(s).length;

/** The host's board to every joiner. */
const boardOut = (s: SessionState, news?: BoardNews): Effect[] =>
  s.board ? toAll(s, { t: 'settings', settings: s.board, ...(news ? { news } : {}) }) : [];

/** One more thing for everyone to hear about the board. */
const withNews = (s: SessionState, news: BoardNews | null | undefined): SessionState =>
  news ? { ...s, boardNews: { n: (s.boardNews?.n ?? 0) + 1, news } } : s;

/** Another player's color can't be taken. */
const withClash = (s: SessionState, seat: number): SessionState => ({
  ...s,
  clash: { n: (s.clash?.n ?? 0) + 1, seat },
});

/** The host: this seat's color from now on, or whose it is already. */
function wear(
  s: SessionState,
  seat: number,
  colorId: string,
): { state: SessionState; by?: number } {
  const by = s.seats.findIndex((x, i) => i !== seat && x.card.colorId === colorId);
  if (by >= 0) return { state: s, by };
  const card = { ...s.seats[seat]!.card, colorId };
  const seats = s.seats.map((x, i) => (i === seat ? { ...x, card } : x));
  return {
    state: withMain({ ...s, seats, ...(seat === s.mySeat ? { me: card, myCard: card } : {}) }),
  };
}

/** More on a player's pass, from the Trading Post. */
const withPass = (s: SessionState, seat: number, unlocked: readonly string[]): SessionState => ({
  ...s,
  seats: s.seats.map((x, i) => (i === seat ? { ...x, unlocked: [...unlocked] } : x)),
});

/**
 * Hiker Select as this device shows it: the host's word, with this player's
 * own changes that haven't been heard yet on top, so a pick lands at once.
 */
export function shownSelect(s: SessionState): SelectShared | null {
  const base = s.select;
  if (!base) return null;
  const heard = base.heard[s.mySeat] ?? 0;
  const locks = s.seats.map((x) => x.unlocked);
  return s.asked
    .filter((a) => a.n > heard)
    .reduce((at, a) => applySelect(at, s.mySeat, a.op, locks), base);
}

/** More unlocked hikers on a player's list (a key used while picking). */
const withUnlocked = (s: SessionState, seat: number, ids: readonly string[]): SessionState => ({
  ...s,
  seats: s.seats.map((x, i) =>
    i === seat ? { ...x, unlocked: [...new Set([...x.unlocked, ...ids])] } : x,
  ),
});

/** The host hears a change in Hiker Select, its own or a joiner's, and tells everyone. */
function hear(s0: SessionState, seat: number, n: number, op: SelectOp): Step {
  if (s0.role !== 'host' || s0.screen !== 'select' || !s0.select) return { state: s0, effects: [] };
  const s = op.op === 'unlocked' ? withUnlocked(s0, seat, op.ids) : s0;
  const select = hearSelect(
    s0.select,
    seat,
    n,
    op,
    s.seats.map((x) => x.unlocked),
  );
  const state = { ...s, select };
  if (onTheWay(s0) && !onTheWay(state) && state.seats.some((x) => x.away || x.gone)) {
    return withoutLost(state);
  }
  return { state, effects: toAll(state, { t: 'selected', state: select }) };
}

export function reduce(s: SessionState, e: SessionEvent): Step {
  const to = (state: SessionState, ...effects: Effect[]): Step => ({ state, effects });
  const same: Step = { state: s, effects: [] };
  switch (e.type) {
    case 'host':
      if (s.screen !== 'pick') return same;
      return to(
        {
          ...fresh(s),
          screen: 'hosting',
          role: 'host',
          code: e.code,
          room: 'starting',
          seats: [hostSeat(s)],
          board: newSettings(s.mySetup),
        },
        { do: 'openHost', code: e.code },
      );
    case 'pretend':
      if (s.screen !== 'pick') return same;
      return to(
        {
          ...fresh(s),
          screen: 'hosting',
          role: 'host',
          code: e.code,
          pretend: true,
          seats: [hostSeat(s)],
          board: newSettings(s.mySetup),
        },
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
      return to({ ...s, screen: 'test' }, ...toAll(s, { t: 'start' }));
    case 'toTrailhead':
      return s.screen === 'hosting' ? to({ ...s, screen: 'lobby' }) : same;
    case 'board': {
      if (s.role !== 'host' || !s.board || inHike(s)) return same;
      const { settings, news } = changeBoard(s.board, e.change, passesOf(s.seats));
      if (settings === s.board) return same;
      const state = withNews({ ...s, board: settings }, news);
      return to(state, ...boardOut(state, news ?? undefined));
    }
    case 'color': {
      if (s.screen !== 'lobby' || !isPlayerColorId(e.colorId) || e.colorId === s.me.colorId) {
        return same;
      }
      if (s.role !== 'host') {
        const by = s.seats.findIndex((x, i) => i !== s.mySeat && x.card.colorId === e.colorId);
        if (by >= 0) return to(withClash(s, by));
        return to(s, ...toAll(s, { t: 'color', colorId: e.colorId }));
      }
      const { state, by } = wear(s, 0, e.colorId);
      return by === undefined ? to(state, ...lobbyOut(state)) : to(withClash(s, by));
    }
    case 'pass': {
      const mine = withPass(
        { ...s, myUnlocked: [...e.unlocked], myColors: [...e.colors] },
        s.mySeat,
        e.unlocked,
      );
      if (s.role !== 'joiner') return to(mine);
      const msg: Msg = { t: 'pass', unlocked: [...e.unlocked], colors: [...e.colors] };
      return to(mine, ...toAll(s, msg));
    }
    case 'startHike': {
      if (!canStartHike(s) || !s.board) return same;
      if (s.board.resume !== null) return resume(s);
      const select = newSelect(
        s.seats.map((x) => x.card.colorId),
        s.board.boxes,
      );
      return to(
        { ...s, screen: 'select', select, asked: [] },
        ...toAll(s, { t: 'selected', state: select }),
      );
    }
    case 'select': {
      if (s.screen !== 'select' || !s.select) return same;
      if (s.role === 'host') return hear(s, 0, 0, e.op);
      if (s.conn === null) return same;
      const n = Math.max(s.select.heard[s.mySeat] ?? 0, s.asked.at(-1)?.n ?? 0) + 1;
      const mine = e.op.op === 'unlocked' ? withUnlocked(s, s.mySeat, e.op.ids) : s;
      return to(
        { ...mine, asked: [...s.asked, { n, op: e.op }] },
        { do: 'send', conn: s.conn, msg: { t: 'select', n, op: e.op } },
      );
    }
    case 'toLobby':
      if (s.role !== 'host' || (s.screen !== 'test' && s.screen !== 'select')) return same;
      return to({ ...s, screen: 'lobby', select: null, asked: [] }, ...toAll(s, { t: 'back' }));
    case 'hikeOn':
      if (s.screen === 'hike') return same;
      if (s.role === 'host') {
        return s.screen === 'select' ? to({ ...s, screen: 'hike', select: null, asked: [] }) : same;
      }
      if (s.conn === null) return same;
      return to({ ...s, screen: 'hike', select: null, asked: [], joinError: null });
    case 'reopen': {
      if (s.screen !== 'pick') return same;
      const others = e.players.slice(1).map((p): Seat => ({
        card: p.card,
        conn: null,
        kind: null,
        pings: [],
        ping: null,
        unlocked: [],
        pass: p.pass,
        away: true,
        ...(p.gone ? { gone: true as const } : {}),
      }));
      return to(
        {
          ...fresh(s),
          screen: 'hike',
          role: 'host',
          code: e.code,
          room: 'starting',
          me: e.players[0]?.card ?? s.myCard,
          seats: [{ ...hostSeat(s), card: e.players[0]?.card ?? s.myCard }, ...others],
        },
        { do: 'openHost', code: e.code },
      );
    }
    case 'gone':
      if (s.role !== 'host' || !s.seats[e.seat]) return same;
      return to({
        ...s,
        seats: s.seats.map((x, i) => (i === e.seat ? { ...x, gone: true } : x)),
      });
    case 'leave':
      return leave(s);
    case 'retry':
      if (s.screen !== 'lost' || !s.code) return same;
      if (s.role === 'host') {
        return to(
          {
            ...s,
            screen: 'hosting',
            other: null,
            conn: null,
            lostOver: null,
            seats: s.seats.slice(0, 1),
          },
          s.pretend ? { do: 'openPretend' } : { do: 'openHost', code: s.code },
        );
      }
      return to(finding({ ...s, other: null, conn: null, lostOver: null }, s.code, e.now), {
        do: 'join',
        code: s.code,
      });
    case 'taken':
      // A hike's room keeps its code, so the others can find it: the server lets go of it soon.
      if (s.screen === 'hike' && s.code) return to(s, { do: 'openHostAgain', code: s.code });
      // PeerJS says the code is in use: quietly another.
      if (s.screen !== 'hosting' || s.pretend) return same;
      return to(
        { ...s, code: e.code, room: 'starting', roomError: null },
        { do: 'closeHost' },
        { do: 'openHost', code: e.code },
      );
    case 'connected':
      if ((s.screen !== 'connecting' && !s.seeking) || s.conn !== null) {
        return to(s, { do: 'close', conn: e.conn });
      }
      return to(
        { ...s, conn: e.conn },
        { do: 'send', conn: e.conn, msg: helloOf(s.myCard, s.myColors, s.myUnlocked, s.myPass) },
      );
    case 'joinFailed':
      // The host isn't back yet: the clock tries again.
      if (s.seeking) return to({ ...s, seeking: false });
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
      if (s.role === 'host') return seatOfConn(s, e.conn) < 0 ? same : dropSeat(s, e.conn, 'lost');
      if (e.conn !== s.conn) return same;
      if (s.screen === 'connecting') {
        return to({ ...s, screen: 'joining', joinError: 'unreachable', conn: null });
      }
      if (s.screen === 'hike') return to(hostGone(s));
      return isIn(s) ? to(lose(s)) : to({ ...s, conn: null });
    case 'kind': {
      const seat = seatOfConn(s, e.conn);
      const main = e.conn === s.conn && e.kind !== s.kind;
      if (!main && (seat < 0 || s.seats[seat]!.kind === e.kind)) return same;
      return to({
        ...s,
        ...(e.conn === s.conn ? { kind: e.kind } : {}),
        seats: s.seats.map((x, i) => (i === seat ? { ...x, kind: e.kind } : x)),
      });
    }
    case 'tick':
      return tick(s, e.now, e.quiet);
  }
}

/** In the room with everyone: the lobby, the test, Hiker Select or the hike. */
const isIn = (s: SessionState): boolean =>
  s.screen === 'lobby' || s.screen === 'test' || s.screen === 'select' || s.screen === 'hike';

/** A joiner in a hike whose host is gone: it stays up, and the clock looks for the room. */
const hostGone = (s: SessionState): SessionState => ({
  ...s,
  conn: null,
  seeking: false,
  seats: s.seats.map((x, i) => (i === 0 ? { ...x, conn: null, away: true as const } : x)),
});

/** Packing: every device is on the way to the hike the host is starting. */
export const onTheWay = (s: SessionState): boolean =>
  s.screen === 'select' && s.select?.stage === 'going';

/** This device's link to everyone else in the hike it's in is up. */
export const hostHere = (s: SessionState): boolean => s.role === 'host' || !s.seats[0]?.away;

/** Back, or here all along. */
const present = ({ away: _away, ...seat }: Seat): Seat => {
  void _away;
  return seat;
};

/** Lost the connection, over the test when it was lost there. */
const lose = (s: SessionState): SessionState => ({
  ...s,
  screen: 'lost',
  lostOver: s.screen === 'test' ? 'test' : 'lobby',
  conn: null,
  select: null,
  asked: [],
});

/**
 * The host: a joiner is gone, by leaving (`bye`) or losing the link. The
 * others move up a spot and carry on; Hiker Select goes back to the lobby,
 * as its spots were shared out for one more. Losing the only one shows Lost
 * the connection, but at the Trailhead the host just waits there again.
 */
function dropSeat(s: SessionState, conn: number, how: 'bye' | 'lost'): Step {
  if (inHike(s)) {
    // Their spot waits for them (87, section 5.3).
    const state = withMain({
      ...s,
      seats: s.seats.map((x) =>
        x.conn === conn ? { ...x, conn: null, kind: null, pings: [], ping: null, away: true } : x,
      ),
    });
    return {
      state,
      effects: [...(how === 'bye' ? [{ do: 'close', conn } as const] : []), ...lobbyOut(state)],
    };
  }
  const seat = seatOfConn(s, conn);
  const seats = s.seats.filter((x) => x.conn !== conn);
  const board =
    s.board &&
    seatSaves({ ...s.board, boxes: boxesAfterLeave(s.board, seat, seats.length) }, passesOf(seats));
  const gone = s.seats.find((x) => x.conn === conn)?.card ?? null;
  const alone = seats.length < 2;
  const close: Effect[] = how === 'bye' ? [{ do: 'close', conn }] : [];
  if (!isIn(s)) return { state: withMain({ ...s, seats, board }), effects: close };
  if (alone && how === 'lost' && s.screen !== 'lobby') {
    return { state: { ...lose(s), seats, board, other: gone }, effects: [] };
  }
  const base: SessionState = { ...s, seats, board, ...(alone ? { conn: null, other: null } : {}) };
  const next = withMain(base);
  const home = alone || s.screen === 'select';
  const state: SessionState = home ? { ...next, screen: 'lobby', select: null, asked: [] } : next;
  return {
    state,
    effects: [
      ...close,
      ...(s.screen === 'select' ? toAll(state, { t: 'back' }) : []),
      ...lobbyOut(state),
      ...boardOut(state),
    ],
  };
}

/**
 * The host goes back from packing with a player lost or gone since: their
 * spot goes now, and everyone's at the Trailhead, as when one is lost in
 * Hiker Select.
 */
function withoutLost(s: SessionState): Step {
  const lost = (x: Seat) => !!(x.away || x.gone);
  const seats = s.seats.filter((x) => !lost(x));
  let { board } = s;
  // From the last one up, so the numbers before it stay true.
  for (let i = s.seats.length - 1, left = i; i > 0; i--) {
    if (!lost(s.seats[i]!)) continue;
    board = board && { ...board, boxes: boxesAfterLeave(board, i, left) };
    left -= 1;
  }
  board = board && seatSaves(board, passesOf(seats));
  const alone = seats.length < 2;
  const state = withMain({
    ...s,
    seats,
    board,
    screen: 'lobby',
    select: null,
    asked: [],
    ...(alone ? { conn: null, other: null } : {}),
  });
  return {
    state,
    effects: [...toAll(state, { t: 'back' }), ...lobbyOut(state), ...boardOut(state)],
  };
}

function tick(s0: SessionState, now: number, quiet: (conn: number) => number): Step {
  const to = (state: SessionState, ...effects: Effect[]): Step => ({ state, effects });
  if (s0.screen === 'connecting') {
    if (now - s0.joinSince >= T.joinGiveUpSec * 1000) {
      return to(
        {
          ...s0,
          screen: 'joining',
          // Found, but never linked; one that linked and said nothing is something else.
          joinError: s0.joinStep !== 'finding' && s0.conn === null ? 'noPath' : 'unreachable',
          conn: null,
        },
        { do: 'cancelJoin' },
        ...(s0.conn === null ? [] : [{ do: 'close', conn: s0.conn } as const]),
      );
    }
    if (s0.joinStep === 'found' && now - s0.foundSince >= T.stillConnectingSec * 1000) {
      return to({ ...s0, joinStep: 'still' });
    }
    return to(s0);
  }
  if (!isIn(s0)) return to(s0);
  if (s0.screen === 'hike' && s0.role === 'joiner' && s0.seats[0]?.away) return seek(s0, now);
  const tooQuiet = links(s0).filter((c) => quiet(c) >= T.lostAfterSec * 1000);
  if (s0.role !== 'host') {
    const [conn] = tooQuiet;
    if (conn !== undefined) {
      return to(s0.screen === 'hike' ? hostGone(s0) : lose(s0), { do: 'close', conn });
    }
    return to(s0, ...toAll(s0, { t: 'ping', id: now }));
  }
  // The host: a quiet joiner is dropped, the others are pinged, and the lobby goes out now and then.
  let s = s0;
  const effects: Effect[] = [];
  for (const conn of tooQuiet) {
    const step = dropSeat(s, conn, 'lost');
    s = step.state;
    effects.push({ do: 'close', conn }, ...step.effects);
  }
  if (!isIn(s)) return { state: s, effects };
  effects.push(...toAll(s, { t: 'ping', id: now }));
  if (
    now - s.lobbySent >= O.lobbyEverySec * 1000 &&
    (s.screen === 'lobby' || s.screen === 'hike')
  ) {
    s = { ...s, lobbySent: now };
    effects.push(...lobbyOut(s));
  }
  return { state: s, effects };
}

/** A joiner whose host is gone tries the room now and then, one try at a time. */
function seek(s: SessionState, now: number): Step {
  const since = now - s.soughtAt;
  if (s.seeking) {
    if (since < T.joinGiveUpSec * 1000) return { state: s, effects: [] };
    return {
      state: { ...s, seeking: false, conn: null },
      effects: [
        { do: 'cancelJoin' },
        ...(s.conn === null ? [] : [{ do: 'close', conn: s.conn } as const]),
      ],
    };
  }
  if (!s.code || since < O.rejoinEverySec * 1000) return { state: s, effects: [] };
  return {
    state: { ...s, seeking: true, soughtAt: now },
    effects: [{ do: 'join', code: s.code }],
  };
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
    case 'select':
      // The host's ends it for everyone; a joiner's leaves the room.
      if (s.role === 'host' && links(s).length) return reduce(s, { type: 'toLobby' });
      return { state: home, effects: byeAndClose(s) };
    case 'hike':
      return {
        state: home,
        effects: [
          ...byeAndClose(s),
          { do: 'cancelJoin' },
          ...(s.role === 'host' ? [{ do: 'closeHost' } as const] : []),
        ],
      };
    case 'lobby':
    case 'lost':
      return {
        state: home,
        effects: [...byeAndClose(s), ...(s.role === 'host' ? [{ do: 'closeHost' } as const] : [])],
      };
  }
}

/** The host: a hello from anyone who reached the room. */
function onHello(s: SessionState, conn: number, msg: Extract<Msg, { t: 'hello' }>): Step {
  const same: Step = { state: s, effects: [] };
  const close: Effect = { do: 'close', conn };
  const answer = (m: Msg): Step => ({
    state: s,
    effects: [{ do: 'send', conn, msg: m }, close],
  });
  if (s.role !== 'host' || seatOfConn(s, conn) >= 0) return same;
  if (!sameVersion(msg.v) || !msg.card) return answer({ t: 'version', v: PROTOCOL_VERSION });
  if (inHike(s)) return comeBack(s, conn, msg.pass);
  if (s.seats.length >= O.players) return answer({ t: 'full' });
  if (s.screen !== 'hosting' && s.screen !== 'lobby' && s.screen !== 'lost') {
    return { state: s, effects: [close] };
  }
  const seat: Seat = {
    card: fixJoinerColor(
      msg.card,
      s.seats.map((x) => x.card.colorId),
    ),
    conn,
    kind: null,
    pings: [],
    ping: null,
    unlocked: msg.unlocked,
    pass: msg.pass,
  };
  const seats = [...s.seats, seat];
  // A picked saved hike with no place for one more isn't any longer (93, section 2.2).
  const joined =
    s.board &&
    savesAfterJoin(
      { ...s.board, boxes: boxesAfterJoin(s.board, seats.length) },
      passesOf(seats),
      seat.card.name || `Player ${seats.length}`,
    );
  const news = joined?.news ?? null;
  const board = joined?.settings ?? null;
  const state = withMain(withNews({ ...s, screen: 'lobby', lostOver: null, seats, board }, news));
  return {
    state,
    effects: [
      {
        do: 'send',
        conn,
        msg: { t: 'welcome', you: seats.length - 1, cards: seats.map((x) => x.card) },
      },
      ...lobbyOut(state).filter((fx) => fx.do === 'send' && fx.conn !== conn),
      ...boardOut(state, news ?? undefined),
    ],
  };
}

/**
 * CONTINUE HIKE (93, sections 2.3 and 2.4): the seats become the save's
 * places. A player who isn't here is away, as one who has dropped out, and
 * the hike waits for them. The host's app opens the slot (`resumed`).
 */
function resume(s: SessionState): Step {
  const save = s.board && pickedSave(s.board);
  if (!save) return { state: s, effects: [] };
  const looks = placeLooks(
    save,
    save.by,
    s.seats.map((x) => x.card),
  );
  const seats = save.by.map((seat, place): Seat => {
    const here = seat === null ? undefined : s.seats[seat];
    if (here) return here;
    const saved = save.players[place]!;
    return {
      // Only their name and color are saved: they bring their own portrait back.
      card: { ...s.me, ...looks[place]! },
      conn: null,
      kind: null,
      pings: [],
      ping: null,
      unlocked: [],
      pass: saved.pass,
      away: true,
      ...(saved.left ? { gone: true as const } : {}),
    };
  });
  const state = withMain({
    ...s,
    screen: 'hike',
    seats,
    select: null,
    asked: [],
    resumed: { slot: save.slot },
  });
  const cards = seats.map((x) => x.card);
  return {
    state,
    effects: [
      ...seats.flatMap((x, you): Effect[] =>
        x.conn === null ? [] : [{ do: 'send', conn: x.conn, msg: { t: 'resumed', you, cards } }],
      ),
      ...lobbyOut(state),
    ],
  };
}

/**
 * The hike is on: only its own players come in, each to their own spot (the
 * same pass). One whose link still looks open has just come back on a new one.
 */
function comeBack(s: SessionState, conn: number, pass: string): Step {
  const theirs = (x: Seat, i: number) => i > 0 && !x.gone && x.pass === pass;
  const away = s.seats.findIndex((x, i) => theirs(x, i) && x.away);
  const seat = away >= 0 ? away : pass ? s.seats.findIndex(theirs) : -1;
  if (seat < 0) {
    return {
      state: s,
      effects: [
        { do: 'send', conn, msg: { t: 'started' } },
        { do: 'close', conn },
      ],
    };
  }
  const old = s.seats[seat]!.conn;
  const state = withMain({
    ...s,
    seats: s.seats.map((x, i) =>
      i === seat ? { ...present(x), conn, kind: null, pings: [], ping: null } : x,
    ),
  });
  const cards = state.seats.map((x) => x.card);
  return {
    state,
    effects: [
      ...(old === null ? [] : [{ do: 'close', conn: old } as const]),
      { do: 'send', conn, msg: { t: 'welcome', you: seat, cards, hike: true } },
      // Still getting ready: they wait with the others.
      ...(s.screen === 'select' && s.select
        ? [{ do: 'send', conn, msg: { t: 'selected', state: s.select } } as const]
        : []),
      ...lobbyOut(state),
      { do: 'back', seat },
    ],
  };
}

/** A joiner's seats as the host's lobby says: this device's own list and the host's link kept. */
const seatsFrom = (s: SessionState, spots: readonly LobbySpot[], you: number): Seat[] =>
  spots.map((x, i) => ({
    card: x.card,
    conn: i === 0 ? s.conn : null,
    kind: x.kind,
    pings: [],
    ping: x.ping,
    unlocked: i === you ? (s.seats[s.mySeat]?.unlocked ?? s.myUnlocked) : [],
    pass: i === you ? s.myPass : '',
    // The host is here (it said so), and so is this device.
    ...(x.away && i !== 0 && i !== you ? { away: true as const } : {}),
  }));

function onMsg(s: SessionState, conn: number, msg: Msg, now: number): Step {
  const to = (state: SessionState, ...effects: Effect[]): Step => ({ state, effects });
  const same: Step = { state: s, effects: [] };
  const close: Effect = { do: 'close', conn };

  if (msg.t === 'hello') return onHello(s, conn, msg);
  const seat = seatOfConn(s, conn);
  if (conn !== s.conn && (s.role !== 'host' || seat < 0)) return same;
  const joiner = s.role === 'joiner';

  switch (msg.t) {
    case 'welcome': {
      if (!joiner || (s.screen !== 'connecting' && !s.seeking)) return same;
      const seats = seatsFrom(
        s,
        msg.cards.map((card) => ({ card, kind: null, ping: null })),
        msg.you,
      );
      // Back on the hike, or into one that's on: the hike comes next, and the screen with it.
      if (msg.hike) {
        return to({
          ...linked(s, conn),
          seeking: false,
          seats,
          mySeat: msg.you,
          me: msg.cards[msg.you]!,
          other: msg.cards[0]!,
          joinError: null,
        });
      }
      return to({
        ...linked(s, conn),
        screen: 'lobby',
        resumed: null,
        seats,
        mySeat: msg.you,
        me: msg.cards[msg.you]!,
        other: msg.cards[0]!,
        joinError: null,
      });
    }
    case 'lobby': {
      if (!joiner || !isIn(s)) return same;
      return to({
        ...s,
        seats: seatsFrom(s, msg.spots, msg.you),
        mySeat: msg.you,
        me: msg.spots[msg.you]!.card,
        other: msg.spots[0]!.card,
      });
    }
    case 'resumed': {
      if (!joiner || s.screen !== 'lobby') return same;
      const spots = msg.cards.map((card) => ({ card, kind: null, ping: null }));
      return to({
        ...s,
        seats: seatsFrom(s, spots, msg.you),
        mySeat: msg.you,
        me: msg.cards[msg.you]!,
        other: msg.cards[0]!,
        resumed: { slot: null },
      });
    }
    case 'settings':
      if (!joiner || !isIn(s)) return same;
      return to(withNews({ ...s, board: msg.settings }, msg.news));
    case 'color': {
      if (s.role !== 'host' || s.screen !== 'lobby' || !isPlayerColorId(msg.colorId)) return same;
      const { state, by } = wear(s, seat, msg.colorId);
      return by === undefined
        ? to(state, ...lobbyOut(state))
        : to(s, { do: 'send', conn, msg: { t: 'colorNo', seat: by } });
    }
    case 'colorNo':
      return joiner && s.seats[msg.seat] ? to(withClash(s, msg.seat)) : same;
    case 'pass':
      return s.role === 'host' ? to(withPass(s, seat, msg.unlocked)) : same;
    case 'full':
    case 'started':
    case 'version':
      // Another room has this code now: not this hike's.
      if (s.seeking) return to({ ...s, seeking: false, conn: null }, close);
      if (s.screen !== 'connecting') return same;
      return to({ ...s, screen: 'joining', joinError: msg.t, conn: null }, close);
    case 'start':
      if (!joiner || s.screen !== 'lobby') return same;
      return to({ ...s, screen: 'test' });
    case 'back':
      if (!joiner || (s.screen !== 'test' && s.screen !== 'select')) return same;
      return to({ ...s, screen: 'lobby', select: null, asked: [] });
    case 'select':
      return hear(s, seat, msg.n, msg.op);
    case 'selected': {
      if (!joiner || (s.screen !== 'lobby' && s.screen !== 'select' && s.screen !== 'connecting')) {
        return same;
      }
      const heard = msg.state.heard[s.mySeat] ?? 0;
      return to({
        ...s,
        screen: 'select',
        select: msg.state,
        asked: s.screen === 'select' ? s.asked.filter((a) => a.n > heard) : [],
      });
    }
    case 'ping':
      return to(s, { do: 'send', conn, msg: { t: 'pong', id: msg.id } });
    case 'pong': {
      const ms = now - msg.id;
      if (ms < 0) return same;
      const seats = s.seats.map((x, i) => {
        if (i !== seat) return x;
        const pings = addRoundTrip(x.pings, ms);
        return { ...x, pings, ping: averagePing(pings) };
      });
      if (conn !== s.conn) return to({ ...s, seats });
      return to({
        ...s,
        seats,
        pings: addRoundTrip(s.pings, ms),
        pingLow: Math.min(s.pingLow ?? ms, ms),
        pingHigh: Math.max(s.pingHigh ?? ms, ms),
      });
    }
    case 'bye':
      if (s.role === 'host') return dropSeat(s, conn, 'bye');
      if (s.screen === 'connecting') {
        return to({ ...s, screen: 'joining', joinError: 'noRoom', conn: null }, close);
      }
      if (s.screen === 'hike') return to(hostGone(s), close);
      return to({ ...lose(s), screen: 'hostLeft', lostOver: null }, close);
    case 'pos':
    case 'act':
    case 'applied':
    case 'refused':
    case 'fp':
    case 'state':
    case 'nudge':
    case 'tradeOffer':
    case 'tradeReply':
    case 'mg':
    case 'mgIs':
    case 'mgLive':
    case 'galHikers':
    case 'galPlay':
    case 'galStop':
    case 'gal':
    case 'packRun':
    case 'pack':
    case 'packed':
    case 'packNo':
    case 'lob':
    case 'kick':
    case 'take':
    case 'took':
    case 'lobEvent':
    case 'give':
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
  /** The Locked hikers this device's pass has opened. */
  unlocked?: readonly string[];
  /** This device's pass (its id): how a hike's host knows a player who comes back. */
  pass?: string;
  /** What the pass gives the settings board when it hosts. */
  setup?: BoardSetup;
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

/** A hiker's place in the test, whose it is (their seat), and when it arrived (ms). */
export type PosListener = (pos: Extract<Msg, { t: 'pos' }>, at: number, seat: number) => void;

/** The hike's own messages (87, section 5.1): the reducer doesn't need them. */
export type HikeMsg = Extract<
  Msg,
  {
    t:
      | 'act'
      | 'applied'
      | 'refused'
      | 'fp'
      | 'state'
      | 'nudge'
      | 'tradeOffer'
      | 'tradeReply'
      | 'mg'
      | 'mgIs'
      | 'mgLive'
      | 'galHikers'
      | 'galPlay'
      | 'galStop'
      | 'gal'
      | 'packRun'
      | 'pack'
      | 'packed'
      | 'packNo';
  }
>;
const HIKE_MSGS = new Set<Msg['t']>([
  'act',
  'applied',
  'refused',
  'fp',
  'state',
  'nudge',
  'tradeOffer',
  'tradeReply',
  'mg',
  'mgIs',
  'mgLive',
  // The Gallery with friends goes by the same frames.
  'galHikers',
  'galPlay',
  'galStop',
  'gal',
  // Packing, before the hike (87, section 3.2).
  'packRun',
  'pack',
  'packed',
  'packNo',
]);
const isHikeMsg = (m: Msg): m is HikeMsg => HIKE_MSGS.has(m.t);

/** What the hike hears from the room. */
export interface HikeListener {
  msg(msg: HikeMsg, seat: number): void;
  /** The host: this player is back. */
  back?(seat: number): void;
}

/** The Trailhead's: every camp message, and whose it is (their seat). */
export type CampListener = (msg: CampMsg, seat: number, at: number) => void;

export type SessionAction =
  | 'host'
  | 'pretend'
  | 'join'
  | 'submit'
  | 'toTrailhead'
  | 'start'
  | 'startHike'
  | 'toLobby'
  | 'hikeOn'
  | 'leave'
  | 'retry';

export interface Session {
  get(): SessionState;
  subscribe(fn: () => void): () => void;
  act(a: SessionAction): void;
  /** The joining box's text. */
  type(text: string): void;
  /** The host's change on the settings board. */
  board(change: BoardChange): void;
  /** This player's color, from their tent. */
  color(colorId: string): void;
  /** What this device's pass has now, after the Trading Post. */
  pass(unlocked: readonly string[], colors: readonly string[]): void;
  /** A change in Hiker Select online. */
  select(op: SelectOp): void;
  /** In the test: where this device's hiker is (scene units). */
  sendPos(x: number, y: number, moving: boolean): void;
  /** In the test: each place another hiker reports. */
  onPos(fn: PosListener): () => void;
  /** A message to a seat: the host's to a joiner, or a joiner's to the host (0). */
  send(seat: number, msg: Msg): void;
  /** The host's to every joiner who's here. */
  toAll(msg: Msg): void;
  /** The hike's messages (one listener: the hike's). */
  onHike(listener: HikeListener | null): void;
  /** The Trailhead's messages (one listener: the camp's). */
  onCamp(listener: CampListener | null): void;
  /** The host opens a saved hike's room again. */
  reopen(code: RoomCode, players: readonly HikePlayer[]): void;
  /** The host: this player has left the hike for good. */
  gone(seat: number): void;
  numbers(): NetNumbers;
  /** Starts the clock. */
  run(): void;
  /** Leaves whatever it was in (saying `bye`), and stops the clock. */
  stop(): void;
}

export function createSession(deps: SessionDeps): Session {
  const random = deps.random ?? Math.random;
  const now = () => Date.now();
  let state = initialSession(deps.card, deps.colors, deps.unlocked, deps.pass, deps.setup);
  const subs = new Set<() => void>();
  const posFns = new Set<PosListener>();
  const links = new Map<number, { t: Transport; off: () => void; heard: number }>();
  let nextConn = 1;
  let room: Room | null = null;
  let roomCode: RoomCode | null = null;
  let joining: { cancel(): void } | null = null;
  /** The join whose news still counts: it goes on telling how its link is doing once it's up. */
  let joinToken: object | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let sent: number[] = [];
  let got: number[] = [];
  let seq = 0;
  const queue: SessionEvent[] = [];
  let busy = false;
  let hike: HikeListener | null = null;
  let camp: CampListener | null = null;
  let again: ReturnType<typeof setTimeout> | null = null;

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
      const link = links.get(conn);
      if (link) link.heard = at;
      if (conn === state.conn) got = [...recent(got, at), at];
      if (msg.t === 'pos') {
        if (state.screen === 'test') onPlace(conn, msg, at);
        return;
      }
      if (isHikeMsg(msg) || isCampMsg(msg)) {
        // Only from someone in the room.
        const seat = state.role === 'host' ? seatOfConn(state, conn) : conn === state.conn ? 0 : -1;
        if (seat < 0) return;
        if (isCampMsg(msg)) camp?.(msg, seat, at);
        else hike?.msg(msg, seat);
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
      heard: now(),
    });
    return conn;
  };

  /** A place in the test: the host passes a joiner's on to the other joiners, with their seat. */
  const onPlace = (conn: number, msg: Extract<Msg, { t: 'pos' }>, at: number) => {
    const host = state.role === 'host';
    const seat = host ? state.seats.findIndex((x) => x.conn === conn) : (msg.p ?? 0);
    if (seat < 0 || seat === state.mySeat) return;
    if (host) {
      for (const x of state.seats) {
        if (x.conn !== null && x.conn !== conn) links.get(x.conn)?.t.send({ ...msg, p: seat });
      }
    }
    for (const fn of [...posFns]) fn(msg, at, seat);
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
      case 'openHostAgain':
        if (again) clearTimeout(again);
        again = setTimeout(() => {
          again = null;
          if (state.screen !== 'hike' || state.role !== 'host') return;
          closeRoom();
          run({ do: 'openHost', code: fx.code });
        }, O.keepCodeEverySec * 1000);
        return;
      case 'back':
        // Once the reducer is done: what the hike sends goes after its welcome.
        queueMicrotask(() => hike?.back?.(fx.seat));
        return;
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
          // A new main link (or none): its counts start now.
          sent = [];
          got = [];
        }
        // The kinds follow the links; with none (Lost), the frozen test keeps showing the last one.
        for (const [conn, { t }] of links)
          state = reduce(state, { type: 'kind', conn, kind: t.kind }).state;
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
      case 'toTrailhead':
      case 'start':
      case 'startHike':
      case 'toLobby':
      case 'hikeOn':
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
    board: (change) => dispatch({ type: 'board', change }),
    color: (colorId) => dispatch({ type: 'color', colorId }),
    pass: (unlocked, colors) => dispatch({ type: 'pass', unlocked, colors }),
    select: (op) => dispatch({ type: 'select', op }),
    sendPos(x, y, moving) {
      if (state.screen !== 'test') return;
      seq += 1;
      const msg: Msg = { t: 'pos', seq, x, y, moving, ...(state.role === 'host' ? { p: 0 } : {}) };
      const to = state.role === 'host' ? state.seats.map((x) => x.conn) : [state.conn];
      for (const conn of to) if (conn !== null) run({ do: 'send', conn, msg });
    },
    onPos(fn) {
      posFns.add(fn);
      return () => posFns.delete(fn);
    },
    send(seat, msg) {
      const conn = state.role === 'host' ? (state.seats[seat]?.conn ?? null) : state.conn;
      if (conn !== null) run({ do: 'send', conn, msg });
    },
    toAll(msg) {
      for (const x of state.seats) if (x.conn !== null) run({ do: 'send', conn: x.conn, msg });
    },
    onHike(listener) {
      hike = listener;
    },
    onCamp(listener) {
      camp = listener;
    },
    reopen: (code, players) => dispatch({ type: 'reopen', code, players }),
    gone: (seat) => dispatch({ type: 'gone', seat }),
    numbers() {
      const at = now();
      sent = recent(sent, at);
      got = recent(got, at);
      return {
        sentPerSec: sent.length,
        gotPerSec: got.length,
        lastAgoMs: state.conn === null ? null : at - (links.get(state.conn)?.heard ?? at),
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
        dispatch({
          type: 'tick',
          now: at,
          quiet: (conn) => at - (links.get(conn)?.heard ?? at),
        });
      }, T.pingEverySec * 1000);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
      if (again) clearTimeout(again);
      again = null;
      hike = null;
      camp = null;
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

/** When the test's next `pos` is due (§8): 30 a second while moving, 4 standing still. */
export const posDue = (lastAt: number, now: number, moving: boolean): boolean =>
  now - lastAt >= 1000 / (moving ? T.sendMovingPerSec : T.sendStillPerSec);
