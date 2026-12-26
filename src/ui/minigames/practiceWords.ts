/** What practice says (docs/design/94-game-text.md, "Practice"). */
import type { NamedPlayer } from './gpsStop';

export const clickToPractice = (phone: boolean): string =>
  phone ? 'TAP TO PRACTICE' : 'CLICK TO PRACTICE';
export const practiceLabel = (game: string): string => `Practice ${game}`;
export const NO_PRACTICES_LEFT = 'NO PRACTICES LEFT';
export const leftWords = (n: number): string => `${n} LEFT`;
export const NOTHING_COUNTS = 'NOTHING COUNTS';
/** The end's subtitle. */
export const PRACTICE_NOTHING_COUNTS = `PRACTICE · ${NOTHING_COUNTS}`;
export const PRACTICE_PASSED = 'PRACTICE PASSED';
export const PRACTICE_FAILED = 'PRACTICE FAILED';
export const RESTART = 'RESTART';
export const EXIT = 'EXIT';
export const PRACTICE_AGAIN = 'PRACTICE AGAIN';
export const BACK_TO_PREPARE = 'BACK TO PREPARE';

// ---- Online: the others, and watching (docs/design/97-game-text.md)

/** Another player, while this one practices: READY, practicing too, or still at Prepare. */
export const PEER_STATE = {
  ready: 'READY',
  practicing: 'PRACTICING',
  choosing: 'CHOOSING',
} as const;
export interface PracticePeer extends NamedPlayer {
  state: keyof typeof PEER_STATE;
}
/** Everyone else is READY: the game waits only for this player. */
export const othersReady = (peers: readonly PracticePeer[]): boolean =>
  peers.length > 0 && peers.every((p) => p.state === 'ready');
export const EVERYONE_ELSE_IS_READY = 'EVERYONE ELSE IS READY';
export const WATCH = 'WATCH';
export const BACK = 'BACK';
/** `WATCHING MOM’S PRACTICE`, with the name on its own to be in their color. */
export const watchingWords = (name: string): readonly [string, string, string] => [
  'WATCHING ',
  name.toUpperCase(),
  '’S PRACTICE',
];
/** `MOM IS WATCHING`, `2 PLAYERS ARE WATCHING`. */
export const areWatching = (names: readonly string[]): string =>
  names.length === 1
    ? `${names[0]!.toUpperCase()} IS WATCHING`
    : `${names.length} PLAYERS ARE WATCHING`;
export const GAME_IS_STARTING = 'THE GAME IS STARTING';
