/**
 * Pass and play's words (72-game-text.md), pure so they can be tested
 * without a page. `{player}` and `{hiker}` names show in capitals where the
 * Edit Undo text around them does.
 */
import {
  isOnline,
  nextTurn,
  playerAt,
  playerUp,
  type CoopOrder,
  type PlayerIndex,
} from '../../engine/coop';
import type { CoopColumn, HikerColumn } from '../../engine/coopScore';
import type { RowId } from '../../engine/score';
import type { GameState, Hiker } from '../../engine/types';

const up = (s: string) => s.toUpperCase();

/** How do you take turns?: each order's name and line. */
export function orderLine(order: CoopOrder, p1: string, p2: string): string {
  switch (order) {
    case 'normal':
      return `${p1} plays first, then ${p2}. The same every phase.`;
    case 'serpentine':
      return 'Whoever went second goes first next phase.';
  }
}

/** Who goes first in each of four phases from Morning, for the order pictures (0: player 1). */
export function orderPicture(order: 'normal' | 'serpentine'): (0 | 1)[] {
  return order === 'normal' ? [0, 0, 0, 0] : [0, 1, 0, 1];
}

/** The turn chip: `WYATT’S TURN`. */
export function turnChip(state: GameState): string {
  const c = state.coop;
  if (!c) return '';
  return `${up(playerAt(c, playerUp(state)).name)}’S TURN`;
}

/**
 * The END button's label: `DONE · MOM’S TURN`, or undefined on the last
 * turn, where it ends the phase as today.
 */
export function doneLabel(state: GameState): string | undefined {
  const c = state.coop;
  const next = nextTurn(state);
  if (!c || !next) return undefined;
  return `DONE · ${up(playerAt(c, next.player).name)}’S TURN`;
}

/** The END check's words when a turn ends with hikers who haven't acted. */
export function endTurnCheck(names: readonly string[]): {
  title: string;
  message: string;
  keep: string;
  end: string;
} {
  const list =
    names.length <= 1
      ? (names[0] ?? '')
      : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return {
    title: 'End your turn?',
    message: `${list} ${names.length === 1 ? 'hasn’t' : 'haven’t'} acted yet. End your turn anyway?`,
    keep: 'KEEP PLAYING',
    end: 'END MY TURN',
  };
}

/** The other player's hiker's label: `MOM’S HIKER`. */
export function theirHikerLabel(state: GameState, hiker: Pick<Hiker, 'id'>): string {
  const c = state.coop;
  if (!c) return '';
  return `${up(playerAt(c, c.owner[hiker.id] ?? 0).name)}’S HIKER`;
}

/**
 * The hiker panel's header and the map's action tip: single player keeps
 * `{HIKER}’S TURN`; pass and play and online name the picked hiker alone.
 */
export function panelHeader(state: GameState, name: string): string {
  return state.coop ? up(name) : `${up(name)}’S TURN`;
}

/** The acted count: the current player's hikers (single player: the party's). */
export function actedCount(state: GameState): { acted: number; of: number } {
  const c = state.coop;
  const able = state.hikers.filter((h) => h.status === 'active');
  const mine =
    c && !isOnline(state) ? able.filter((h) => (c.owner[h.id] ?? 0) === c.turn.player) : able;
  return { acted: mine.filter((h) => h.acted).length, of: mine.length };
}

/** `Gdog`, `Gdog and Catie`, `Gdog, Catie and Loki`. */
export function andList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Move all's question to the other player (74-game-text.md, "Move all"). */
export interface BringAsk {
  title: string;
  /** `MOM’S HIKERS` (one: `MOM’S HIKER`). */
  chip: string;
  message: string;
  /** Under the message: what No does. */
  line: string;
  /** The cancel button. */
  no: string;
  /** The confirm button. */
  yes: string;
  /** The small button that calls the move off. */
  dontMove: string;
}

const PHASE_NAME = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' } as const;

/**
 * The words of Move all's question (74, section 1.2): `player` owns the
 * hikers being brought, `mover` is the moving hiker's player, `tile` the
 * tile's name as the map labels it (or `the Summit`).
 */
export function bringAsk({
  player,
  mover,
  hikers,
  tile,
  phase,
}: {
  player: string;
  mover: string;
  hikers: readonly string[];
  tile: string;
  phase: GameState['phase'];
}): BringAsk {
  const one = hikers.length === 1 ? hikers[0]! : null;
  const where = /^the /i.test(tile) ? tile : `the ${tile}`;
  const when = `use their action this ${PHASE_NAME[phase]}.`;
  return {
    title: `${player}, can ${andList(hikers)} come?`,
    chip: `${up(player)}’S ${one ? 'HIKER' : 'HIKERS'}`,
    message: `${mover} is moving the group to ${where}. ${one ? `${one} would` : 'They’d'} go too, and ${when}`,
    line: `No: the group goes without ${one ?? 'them'}.`,
    no: one ? `No, ${one} stays` : 'No, they stay',
    yes: one ? `Yes, bring ${one}` : 'Yes, bring them',
    dontMove: 'Don’t move',
  };
}

/** The handoff's big line: `MOM’S TURN`. */
export const handoffTitle = (state: GameState, player: PlayerIndex): string =>
  `${up(state.coop?.players[player]?.name ?? '')}’S TURN`;

// ----------------------------------------------------------------- The score

/** The team's column head on the board (72-game-text.md, "The score"). */
export const PARTY_HEAD = 'THE PARTY';

/**
 * A player's column head: `WYATT · 3 HIKERS` (`HIKER` for one). With 3 or 4
 * players the columns are narrow, so only the name (87, section 7).
 */
export const columnHead = (c: Pick<CoopColumn, 'name' | 'hikers'>, players = 2): string =>
  players > 2 ? up(c.name) : `${up(c.name)} · ${c.hikers} ${c.hikers === 1 ? 'HIKER' : 'HIKERS'}`;

/** The board's two ways to see who added what (92-co-op-shared-grade.md, section 2). */
export type BoardSide = 'player' | 'hiker';
export const SIDE_WORDS: Record<BoardSide, string> = { player: 'BY PLAYER', hiker: 'BY HIKER' };

/** Under the board (DM Sans): whose the grade is, and what a column shows. */
export const BOARD_NOTES: Record<BoardSide, string> = {
  player:
    'The grade is the party’s: every letter and the overall grade belong to everyone. Each player’s column shows what their hikers added, and their share of the row.',
  hiker:
    'The grade is the party’s: every letter and the overall grade belong to everyone. Each hiker’s column shows what they added, and their share of the row, in their player’s color.',
};

/** A hiker's column head: their name. */
export const hikerHead = (c: Pick<HikerColumn, 'name'>): string => up(c.name);

/** A share, under its bar. */
export const shareWords = (percent: number): string => `${percent}%`;

/** A Past Hike played with someone, under its name. */
export const coopWithLine = (name: string): string => `CO-OP WITH ${up(name)}`;

/**
 * A player's or hiker's cell in a board row: its number (the pixel font) and
 * a small line after it (DM Sans). Days are the team's, and so is Party level
 * on a hike from before XP was counted by hiker (92, section 3).
 */
export function coopCell(
  c: CoopColumn | HikerColumn,
  row: RowId,
): { main: string; small?: string } {
  switch (row) {
    case 'challenges':
      return { main: String(c.passes), small: `/${c.attempts}` };
    case 'caps':
      return c.shared > 0
        ? { main: String(c.caps), small: `+${c.shared} shared` }
        : { main: String(c.caps) };
    case 'crafted':
      return { main: String(c.crafted) };
    case 'level':
      return c.xp === undefined ? { main: 'team' } : { main: String(c.xp), small: 'XP' };
    case 'days':
      return { main: 'team' };
    case 'injuries':
      if ('hikerId' in c) return { main: String(c.injuries) };
      return { main: String(c.injuries), small: c.hikers === 1 ? 'of 1' : `of ${c.hikers} hikers` };
    case 'abandoned':
      return { main: String(c.abandoned) };
  }
}
