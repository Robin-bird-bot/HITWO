/**
 * Play Together's words (61-62-game-text.md, "Play Together";
 * 87-89-game-text.md, "The lobby"). Edit Undo unless a line says DM Sans. `{name}` and the like are filled in here.
 */
import type { LinkKind, RoomState } from '../../net/transport';
import type { JoinError, JoinStep } from '../../net/session';

export const TOGETHER_WORDS = {
  /** In the main menu's Settings → TESTING. */
  menu: { button: 'Play Together', small: '· Test the connection between two devices.' },

  /** HOST or JOIN. */
  pick: {
    chip: 'PLAY TOGETHER · TEST',
    back: '‹ BACK',
    host: { name: 'HOST', sub: 'START A ROOM ON THIS COMPUTER' },
    join: { name: 'JOIN', sub: 'TYPE IN A FRIEND’S ROOM CODE' },
    or: 'OR',
    foot: 'BOTH COMPUTERS NEED THE INTERNET · THE SAME WI-FI IS BEST',
    /** Where debug is on, under the bottom line. */
    pretend: 'TRY IT WITH A PRETEND PLAYER',
  },

  hosting: {
    small: 'PLAY TOGETHER · YOU’RE HOSTING',
    heading: 'Your room code',
    /** DM Sans, with the path in Edit Undo. */
    stepsBefore: 'On the other computer, open the game and go to ',
    stepsPath: 'SETTINGS → TESTING → PLAY TOGETHER → JOIN',
    stepsAfter: '. Then type this code.',
    /** The dots blink in turn. */
    waiting: 'WAITING FOR PLAYER 2',
    dots: '...',
    cancel: 'CANCEL',
    note: 'TWO WINDOWS ON THIS COMPUTER WORK TOO',
  },

  joining: {
    small: 'PLAY TOGETHER · JOIN A ROOM',
    heading: 'Type the room code',
    /** DM Sans. */
    under: 'It’s on the host’s screen: a word and a number.',
    back: '‹ BACK',
    join: 'JOIN',
    /** In a red circle before why joining failed. */
    bang: '!',
    cancel: 'CANCEL',
  },

  lobby: {
    heading: 'You’re connected!',
    /** DM Sans. */
    test: 'In the test, you each move your own hiker in Dodge’s box, with nothing to dodge. You’ll see the other hiker too, a little see-through.',
    leave: 'LEAVE',
    hike: 'START HIKE',
    start: 'START TEST',
    empty: 'WAITING FOR A PLAYER…',
    /** DM Sans, under a dim START HIKE. */
    alone: 'Needs at least one more player.',
    thisHost: 'THIS COMPUTER · HOST',
    host: 'HOST',
    joined: 'JOINED',
    thisJoiner: 'THIS COMPUTER',
  },

  test: {
    chip: 'PLAY TOGETHER TEST',
    you: 'YOU',
  },

  lost: {
    small: 'PLAY TOGETHER',
    heading: 'Lost the connection',
    again: 'TRY AGAIN',
    leave: 'LEAVE',
    hostLeft: 'The host left',
    ok: 'OK',
  },
} as const;

/** Where to open the game, under the steps (not on localhost). */
export const openLine = (address: string): string => `OPEN ${address}`;

/** WAITING FOR {HOST} TO START: the joiner's dim button in the lobby. */
export const waitingFor = (hostName: string): string =>
  `WAITING FOR ${hostName.toUpperCase()} TO START`;

/** Joining {CODE}. */
export const joiningHeading = (code: string): string => `Joining ${code}`;

/** PLAY TOGETHER · ROOM {CODE}. */
export const roomLine = (code: string): string => `PLAY TOGETHER · ROOM ${code}`;

/** Hosting: the line under the code (65-game-text.md). */
export const ROOM_LINES: Readonly<Record<RoomState, string>> = {
  starting: 'GETTING THE ROOM READY…',
  ready: 'READY. TYPE THIS CODE ON THE OTHER DEVICE.',
  retrying: 'CAN’T REACH THE ROOM SERVER. TRYING AGAIN…',
};

/** Connecting: the step (65-game-text.md). */
export const STEP_LINES: Readonly<Record<JoinStep, string>> = {
  finding: 'FINDING THE ROOM…',
  found: 'FOUND IT. CONNECTING…',
  still: 'STILL CONNECTING…',
};

/** When joining fails (DM Sans, after a red !). `relay`: this build has one set up (65 §4). */
export function joinErrorLine(why: JoinError, code: string, relay = false): string {
  switch (why) {
    case 'noRoom':
      return `No room called ${code}. Check the code on the host’s screen, and that the host is still waiting.`;
    case 'serverDown':
      return 'Couldn’t reach the room server. Check that this device is online, then try again.';
    case 'noPath':
      return relay
        ? 'Found the room, but the two devices couldn’t connect. Try again, or try another network.'
        : 'Found the room, but the two devices couldn’t connect directly, and the relay isn’t set up yet.';
    case 'unreachable':
      return 'Couldn’t reach the room. Check that this device is online. A VPN or an ad blocker can get in the way too.';
    case 'full':
      return 'This room already has four players.';
    case 'version':
      return 'The two computers have different versions of the game. Reload the game on both.';
  }
}

/** The link chip's kinds. */
export const KIND_WORDS: Readonly<Record<LinkKind, string>> = {
  local: 'SAME COMPUTER',
  lan: 'DIRECT ON YOUR WI-FI',
  internet: 'DIRECT OVER THE INTERNET',
  relay: 'THROUGH A RELAY',
};

/** The link chip, after the bars: `{KIND} · {N} MS` (each part once it's known). */
export function linkLine(kind: LinkKind | null, ms: number | null): string {
  return [kind ? KIND_WORDS[kind] : null, ms === null ? null : `${ms} MS`]
    .filter(Boolean)
    .join(' · ');
}

/** The card ribbon: PLAYER 1 … P1. */
export const ribbonWords = (n: number) => ({ left: `PLAYER ${n}`, right: `P${n}` });

/** A player with no pass. */
export const noPassName = (n: number): string => `Player ${n}`;

/** The test's top right chip. */
export const youChip = (n: number): string => (n === 1 ? 'YOU: P1 · HOST' : `YOU: P${n}`);

/** The test's bottom line, by device. */
export const moveLine = (phone: boolean): string =>
  phone ? 'MOVE WITH THE STICK' : 'MOVE WITH WASD OR THE ARROWS · ESC TO LEAVE';

/** Lost the connection: why (DM Sans). */
export const lostWhy = (name: string): string =>
  `${name}’s computer stopped answering. It may have gone to sleep, closed the game or lost the Wi-Fi.`;

/** The host left (DM Sans). */
export const hostLeftWhy = (name: string): string => `${name} closed the room.`;

/** The `N` box's lines. */
export function numbersLines(n: {
  sentPerSec: number;
  gotPerSec: number;
  lastAgoMs: number | null;
  pingLow: number | null;
  pingAvg: number | null;
  pingHigh: number | null;
  kind: LinkKind | null;
}): string[] {
  const ms = (v: number | null) => (v === null ? '–' : String(Math.round(v)));
  return [
    `SENT ${n.sentPerSec}/S`,
    `GOT ${n.gotPerSec}/S`,
    `LAST ${ms(n.lastAgoMs)} MS AGO`,
    `PING ${ms(n.pingLow)}–${ms(n.pingHigh)} MS, ${ms(n.pingAvg)} AVERAGE`,
    n.kind ? KIND_WORDS[n.kind] : '',
  ].filter(Boolean);
}

/** A player's name: their pass's, or `Player 1` to `Player 4` without a pass (their card's name is empty). */
export const playerName = (card: { name: string }, n: number): string => card.name || noPassName(n);
