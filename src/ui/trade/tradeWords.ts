/** The trade window's words (97-game-text.md, section 4). Pure. */
import type { TradeEnd } from '../../net/trades';

const up = (s: string) => s.toUpperCase();

export const TRADE = {
  button: 'TRADE',
  tooFar: 'TOO FAR TO TRADE',
  how: (walkie: boolean) => `TRADE · ${walkie ? 'BY WALKIE-TALKIE' : 'SAME TILE'}`,
  with: (player: string) => `Trade with ${player}`,
  from: (player: string) => `Trade from ${player}`,
  sentA: (player: string) => `${up(player)} SENT A TRADE`,
  changedIt: (player: string) => `${up(player)} CHANGED IT`,
  yourAnswer: (player: string) => `${up(player)}, YOUR ANSWER`,
  bag: (hiker: string) => `${up(hiker)}’S BAG`,
  resources: 'RESOURCES',
  empty: 'Nothing yet. Drag or click things in.',
  nothing: 'Nothing',
  hint: (player: string) =>
    `Drag or click things in. Click a number to change how many. ${player} can accept it, decline it or change it.`,
  replyHint: (player: string) => `Change it to send a different trade back to ${player}.`,
  pickOne: 'Pick at least one thing',
  send: 'SEND REQUEST',
  sendBack: 'SEND BACK',
  cancel: 'CANCEL',
  accept: 'ACCEPT',
  decline: 'DECLINE',
  change: 'CHANGE IT',
  waiting: (player: string) => `SENT · WAITING FOR ${up(player)}`,
  chip: (player: string) => `TRADE FROM ${up(player)}`,
  traded: 'TRADED',
  cant: 'THAT TRADE CAN’T HAPPEN NOW',
  already: (player: string) => `YOU ALREADY HAVE A TRADE OPEN WITH ${up(player)}`,
  all: 'ALL',
} as const;

/** What closed it, or null for this player's own doing. */
export function endedLine(end: TradeEnd, byMe: boolean, player: string): string | null {
  if (end === 'cant') return TRADE.cant;
  if (byMe) return null;
  return end === 'declined' ? `${up(player)} DECLINED` : `${up(player)} TOOK IT BACK`;
}

/** How a column reads: a new trade's, the other player's answer to it, or this player changing one. */
export type Reading = 'new' | 'reply' | 'change' | 'sent';

export interface ColumnWords {
  title: string;
  /** On a chosen stack: `TAKE 2`, `WANTS 1`. */
  tag(n: number): string;
  tray: string;
}

/**
 * A column's words. `mine`: this player's hiker's pack. `player` is the other
 * player, `theirHiker` and `myHiker` the two who trade.
 */
export function columnWords(
  reading: Reading,
  mine: boolean,
  who: { player: string; theirHiker: string; myHiker: string },
): ColumnWords {
  const [player, theirs, my] = [up(who.player), up(who.theirHiker), up(who.myHiker)];
  if (reading === 'reply') {
    return mine
      ? { title: `${player} WOULD LIKE`, tag: (n) => `WANTS ${n}`, tray: `FROM YOUR ${my}` }
      : { title: 'AND GIVES', tag: (n) => `GIVES ${n}`, tray: `TO YOUR ${my}` };
  }
  return mine
    ? { title: 'I’LL GIVE', tag: (n) => `GIVE ${n}`, tray: `TO ${player}’S ${theirs}` }
    : { title: 'I’D LIKE', tag: (n) => `TAKE ${n}`, tray: `FROM ${player}’S ${theirs}` };
}

/** The engine's reason, as the window says it: `FINN’S BAG IS FULL`. */
export const whyLine = (reason: string): string =>
  reason === `${TRADE.pickOne}.` ? TRADE.pickOne : up(reason.replace(/\.$/, ''));
