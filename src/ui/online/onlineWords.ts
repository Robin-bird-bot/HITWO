/**
 * An online hike's words (87-89-game-text.md, "87. The online hike"), pure so
 * they can be tested without a page. Edit Undo in capitals unless a line says
 * DM Sans.
 */
import type { Action } from '../../engine';
import { andList } from '../coop/coopWords';

const up = (s: string) => s.toUpperCase();

/** The page's title while something waits for you and the page is hidden (5.4). */
export const YOUR_MOVE_TITLE = 'YOUR MOVE! · HIKE IN THE WOODS';

/** Past Hikes, for a player who left (5.3). */
export const LEFT_EARLY = 'LEFT EARLY';

/** A player chip's states (section 6). */
export const CHIP_STATE = {
  planning: 'PLANNING',
  done: 'DONE',
  reading: 'READING',
  away: 'AWAY',
} as const;
export type ChipState = keyof typeof CHIP_STATE;

/** A planned move's tag on the map. */
export const WAITING_TAG = 'WAITING';
/** Everyone's done: a toast as the moves start. */
export const HERE_WE_GO = 'HERE WE GO';

/** `WAITING FOR MOM`, `WAITING FOR 2 PLAYERS`. */
export const waitingFor = (names: readonly string[]): string =>
  names.length === 1 ? `WAITING FOR ${up(names[0]!)}` : `WAITING FOR ${names.length} PLAYERS`;

/** `MOM IS PRACTICING`, `MOM AND ANA ARE PRACTICING`: a challenge's pop-up (94, section 2.5). */
export const arePracticing = (names: readonly string[]): string =>
  `${up(andList(names))} ${names.length === 1 ? 'IS' : 'ARE'} PRACTICING`;

/** The DONE button, before and after pressing, and with a request to answer first. */
export function doneButton({
  done,
  waiting,
  answer,
}: {
  done: boolean;
  /** The others still planning. */
  waiting: readonly string[];
  /** Whose Move All request waits for this player. */
  answer: string | null;
}): string {
  if (answer) return `ANSWER ${up(answer)} FIRST`;
  if (!done) return 'DONE';
  return waiting.length ? `DONE · ${waitingFor(waiting)}` : 'DONE';
}

/** DM Sans, under WAITING FOR {NAME} in an extra round. */
export const canStillAct = (hikers: readonly string[]): string =>
  `(${andList(hikers)} can still act)`;

/** DM Sans, under the CONTINUE strip and a vote's: who it still waits for. */
export const stillWaitingFor = (names: readonly string[]): string =>
  names.length ? `Waiting for ${andList(names)}.` : '';

// ------------------------------------------------- Move All requests (4.6)

export const REQUEST = {
  requested: (hiker: string) => `${up(hiker)} · REQUESTED`,
  coming: (hiker: string) => `${up(hiker)} · COMING`,
  staying: (hiker: string) => `${up(hiker)} · STAYING`,
  asks: (player: string, hiker: string, place: string) =>
    `${up(player)} WANTS TO BRING ${up(hiker)} TO ${up(place)}.`,
  yes: 'YES',
  no: 'NO',
  /** DM Sans: a yes takes the place of their plan. */
  replaces: (hiker: string) => `${hiker}’s planned move will be replaced.`,
  acted: (hiker: string) => `${up(hiker)} ALREADY ACTED.`,
  cancel: 'CANCEL REQUEST',
};

// ------------------------------------------------------------- Votes (4.7)

const WANTS = {
  end: 'TO END THE HIKE',
  abandon: 'TO ABANDON THE HIKE',
  keepGoing: 'TO KEEP GOING',
} as const;

export const VOTE = {
  wants: (player: string, what: keyof typeof WANTS) => `${up(player)} WANTS ${WANTS[what]}.`,
  agree: 'AGREE',
  notYet: 'NOT YET',
  /** DM Sans: a toast for everyone. */
  refused: (player: string, what: keyof typeof WANTS) =>
    `${player} isn’t ready ${WANTS[what].toLowerCase()}.`,
  /** DM Sans, under the Woods Monster's three tomes. */
  gift: 'Tap a tome. The most taps wins.',
};

/** What a vote is about. */
export const voteKind = (action: Pick<Action, 'type'>): keyof typeof WANTS =>
  action.type === 'keepGoing' ? 'keepGoing' : action.type === 'abandon' ? 'abandon' : 'end';

// ------------------------------------------------ Shops and giving (4.3)

export const SOLD_OUT = 'SOLD OUT';
/** DM Sans: another player bought the last one first. */
export const soldOutTo = (player: string): string =>
  `${player} got the last one. Your caps are back.`;
/** DM Sans: a toast on the other player's device. */
export const gave = (player: string, hiker: string, item: string): string =>
  `${player} gave ${hiker} ${item}.`;

// --------------------------------------------------- Dropping out (5.3)

export const DROP = {
  lost: (player: string) => `${up(player)} LOST CONNECTION`,
  wait: 'WAIT',
  play: (player: string) => `PLAY ${up(player)}’S HIKERS`,
  hostGone: (host: string) => `WAITING FOR ${up(host)}…`,
  /** DM Sans. */
  hostSafe: 'The hike is safe on their device.',
  /** DM Sans. */
  back: (player: string) => `${player} is back.`,
  /** Under a lost player's line: how they come back (Claude's words). */
  room: (code: string) => `ROOM ${code}`,
};

export const LEAVE = {
  button: 'LEAVE HIKE',
  title: (host: string) => `LEAVE THE HIKE? ${up(host)} WILL TAKE YOUR HIKERS.`,
  leave: 'LEAVE',
  stay: 'STAY',
};

/** DM Sans: a nudge. */
export const nudgeLine = (player: string): string => `${player} is waiting for you.`;

// ------------------------------------------------------- Reopening (7)

/** Continue on an online hike's slot: with the others, or without them. */
export const REOPEN = {
  title: 'Wait for the others?',
  /** DM Sans (Claude's words around the spec's buttons). */
  message: (names: readonly string[]) =>
    `${andList(names)} can join again with the same room code. Or play on alone: you take every hiker, and it becomes a single-player hike.`,
  wait: 'WAIT FOR PLAYERS',
  alone: 'PLAY ON ALONE',
  back: 'Back',
};

// ------------------------------------------------------- The timer (5.4)

export const TIMER = {
  label: 'TURN TIMER',
  value: (sec: number) => (sec > 0 ? `${sec} S` : 'OFF'),
};

/** A minigame another player is on (until they can be watched: spec 88). */
export const isPlaying = (player: string): string => `${up(player)} IS PLAYING`;

/** On the end screen, when the host's bot finished a player's game (88, section 1). */
export const resultLate = (player: string): string =>
  `${player}’s result came in late, so the bot finished for them.`;
