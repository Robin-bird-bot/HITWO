/**
 * Play Together's screens as they look, with made-up players and no link
 * (`#debug-together?show=lobbyJoiner`, and the tests): each a session
 * state. The live screens reach the same states through `session.ts`.
 */
import type { PlayerCard } from '../../net/protocol';
import type { CannedDetails } from './useDetails';
import { PRETEND_NAME, PRETEND_PORTRAIT } from '../../net/pretend';
import type { RoomCode } from '../../net/roomCode';
import { DEFAULT_SETUP, newSettings } from '../../net/roomSettings';
import { initialSession, type Seat, type SessionState } from '../../net/session';

export const CANNED = [
  'pick',
  'hosting',
  'hostStarting',
  'hostRetrying',
  'joining',
  'joinTyped',
  'joinError',
  'serverDown',
  'noPath',
  'noPathNoRelay',
  'unreachable',
  'connecting',
  'connectingFound',
  'connectingStill',
  'lobby',
  'lobbyJoiner',
  'lobbyFull',
  'lobbyEmpty',
  'lostLobby',
  'lost',
  'hostLeft',
] as const;

export type Canned = (typeof CANNED)[number];

export const isCanned = (v: string | null): v is Canned =>
  v !== null && (CANNED as readonly string[]).includes(v);

/** Made-up addresses, for how many the row counts. */
const CANNED_RELAY = [1, 2, 3, 4].map((n) => `turn:relay${n}.example`);

const CODE: RoomCode = { word: 'MAPLE', n: 42 };

/** The other player in a canned screen: the pretend player, in the next default color. */
const OTHER: PlayerCard = { name: PRETEND_NAME, portrait: PRETEND_PORTRAIT, colorId: 'blue' };

/** Two more, for a full room. */
const THIRD: PlayerCard = { name: 'Mom', portrait: 'mom', colorId: 'yellow' };
const FOURTH: PlayerCard = { name: '', portrait: 'ellie', colorId: 'purple' };

/** The Details panel's own part: a made-up relay that answered, on this device. */
export const CANNED_DETAILS: CannedDetails = {
  open: false,
  setup: { iceServers: [], relayServers: [{ urls: CANNED_RELAY }], relay: 'set' },
  check: 'works',
};

/** The session state that shows `show`, for this computer's card and colors. */
export function cannedState(
  show: Canned,
  card: PlayerCard,
  colors: readonly string[],
): SessionState {
  const s = initialSession(card, colors);
  const host = { ...s, role: 'host' as const, code: CODE };
  const joiner = { ...s, role: 'joiner' as const };
  const typed = { ...joiner, code: CODE, typed: 'MAPLE 42' };
  /** Found the room through the room server, with these ways to it. */
  const found = {
    room: 'ready' as const,
    details: { relay: 'set' as const, ice: 'checking', ways: { wifi: 2, internet: 1, relay: 4 } },
  };
  const link = { ...found, details: { ...found.details, ice: 'connected' } };
  const linked = {
    ...link,
    conn: 1,
    kind: 'lan' as const,
    pings: [9, 8, 10],
    pingLow: 7,
    pingHigh: 14,
  };
  const dropped = { ...link, details: { ...link.details, ice: 'disconnected' } };
  // The other color, moved off a clash as the host would (protocol.ts).
  const other = { ...OTHER, colorId: card.colorId === 'blue' ? 'orange' : 'blue' };
  const seat = (c: PlayerCard, kind: Seat['kind'], ping: number | null): Seat => ({
    card: c,
    conn: null,
    kind,
    pings: [],
    ping,
    unlocked: [],
    pass: '',
  });
  const mine = seat(card, null, null);
  const theirs = { ...seat(other, 'lan', 9), conn: 1 };
  /** The settings board, for so many players. */
  const board = (players: number) => newSettings(DEFAULT_SETUP, players);
  switch (show) {
    case 'pick':
      return s;
    case 'hosting':
      return { ...host, screen: 'hosting', room: 'ready' };
    case 'hostStarting':
      return { ...host, screen: 'hosting', room: 'starting' };
    case 'hostRetrying':
      return { ...host, screen: 'hosting', room: 'retrying', roomError: 'socket-closed' };
    case 'joining':
      return { ...joiner, screen: 'joining' };
    case 'joinTyped':
      return { ...joiner, screen: 'joining', typed: 'MAPLE 4' };
    case 'joinError':
      return {
        ...joiner,
        screen: 'joining',
        typed: 'MAPLE 24',
        code: { word: 'MAPLE', n: 24 },
        joinError: 'noRoom',
      };
    case 'serverDown':
      return {
        ...typed,
        screen: 'joining',
        joinError: 'serverDown',
        room: 'retrying',
        roomError: 'network',
      };
    case 'noPath':
    case 'noPathNoRelay': {
      const relay = show === 'noPath';
      const details = {
        relay: relay ? ('set' as const) : ('none' as const),
        ice: 'failed',
        ways: { wifi: 2, internet: 1, relay: relay ? 4 : 0 },
      };
      return { ...typed, screen: 'joining', joinError: 'noPath', room: 'ready', details };
    }
    case 'unreachable':
      return { ...typed, screen: 'joining', joinError: 'unreachable', room: 'ready' };
    case 'connecting':
      return { ...typed, screen: 'connecting', room: 'starting' };
    case 'connectingFound':
      return { ...typed, ...found, screen: 'connecting', joinStep: 'found' };
    case 'connectingStill':
      return { ...typed, ...found, screen: 'connecting', joinStep: 'still' };
    case 'lobby':
      return { ...host, ...linked, screen: 'lobby', other, seats: [mine, theirs], board: board(2) };
    case 'lobbyJoiner':
      return {
        ...joiner,
        ...linked,
        code: CODE,
        screen: 'lobby',
        me: card,
        other,
        seats: [seat(other, null, null), seat(card, 'lan', 9)],
        mySeat: 1,
        board: board(2),
      };
    case 'lobbyFull':
      return {
        ...host,
        ...linked,
        screen: 'lobby',
        other,
        seats: [mine, theirs, seat(THIRD, 'internet', 48), seat(FOURTH, 'relay', 96)],
        board: board(4),
      };
    case 'lobbyEmpty':
      return { ...host, screen: 'lobby', other: null, seats: [mine], board: board(1) };
    case 'lostLobby':
      return { ...host, ...dropped, screen: 'lost', lostOver: 'lobby', other };
    case 'lost':
      return { ...host, ...dropped, screen: 'lost', lostOver: null, other };
    case 'hostLeft':
      return { ...joiner, code: CODE, screen: 'hostLeft', other };
  }
}
