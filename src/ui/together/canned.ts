/**
 * Play Together's screens as they look, with made-up players and no link
 * (`#debug-together?show=lobbyJoiner`, and the tests): each a session
 * state. The live screens reach the same states through `session.ts`.
 */
import type { PlayerCard } from '../../net/protocol';
import { PRETEND_NAME, PRETEND_PORTRAIT } from '../../net/pretend';
import type { RoomCode } from '../../net/roomCode';
import { initialSession, type SessionState } from '../../net/session';

export const CANNED = [
  'pick',
  'hosting',
  'joining',
  'joinTyped',
  'joinError',
  'connecting',
  'lobby',
  'lobbyJoiner',
  'lobbyEmpty',
  'lostLobby',
  'lost',
  'hostLeft',
] as const;

export type Canned = (typeof CANNED)[number];

export const isCanned = (v: string | null): v is Canned =>
  v !== null && (CANNED as readonly string[]).includes(v);

const CODE: RoomCode = { word: 'MAPLE', n: 42 };

/** The other player in a canned screen: the pretend player, in the next default color. */
const OTHER: PlayerCard = { name: PRETEND_NAME, portrait: PRETEND_PORTRAIT, colorId: 'blue' };

/** The session state that shows `show`, for this computer's card and colors. */
export function cannedState(
  show: Canned,
  card: PlayerCard,
  colors: readonly string[],
): SessionState {
  const s = initialSession(card, colors);
  const host = { ...s, role: 'host' as const, code: CODE };
  const joiner = { ...s, role: 'joiner' as const };
  const linked = { conn: 1, kind: 'lan' as const, pings: [9, 8, 10], pingLow: 7, pingHigh: 14 };
  // The other color, moved off a clash as the host would (protocol.ts).
  const other = { ...OTHER, colorId: card.colorId === 'blue' ? 'orange' : 'blue' };
  switch (show) {
    case 'pick':
      return s;
    case 'hosting':
      return { ...host, screen: 'hosting' };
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
    case 'connecting':
      return { ...joiner, screen: 'connecting', typed: 'MAPLE 42', code: CODE };
    case 'lobby':
      return { ...host, ...linked, screen: 'lobby', other };
    case 'lobbyJoiner':
      return { ...joiner, ...linked, code: CODE, screen: 'lobby', me: card, other };
    case 'lobbyEmpty':
      return { ...host, screen: 'lobby', other: null };
    case 'lostLobby':
      return { ...host, screen: 'lost', lostOver: 'lobby', other };
    case 'lost':
      return { ...host, screen: 'lost', lostOver: null, other };
    case 'hostLeft':
      return { ...joiner, code: CODE, screen: 'hostLeft', other };
  }
}
