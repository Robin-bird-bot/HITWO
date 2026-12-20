/**
 * Pass and play's words (72-game-text.md), pure so they can be tested
 * without a page. `{player}` and `{hiker}` names show in capitals where the
 * Edit Undo text around them does.
 */
import { hikerUp, nextTurn, playerUp, type CoopOrder, type PlayerIndex } from '../../engine/coop';
import type { GameState, Hiker, HikerId } from '../../engine/types';

const up = (s: string) => s.toUpperCase();
const hikerName = (state: GameState, id: HikerId | undefined) =>
  state.hikers.find((h) => h.id === id)?.name ?? '';

/** The menu's Multiplayer line (was `CO-OP AND VERSUS ON ONE SCREEN · COMING LATER`). */
export const MULTI_LINE = 'PASS AND PLAY ON ONE DEVICE';

/** How do you take turns?: each order's name and line. */
export function orderLine(order: CoopOrder, p1: string, p2: string): string {
  switch (order) {
    case 'normal':
      return `${p1} plays first, then ${p2}. The same every phase.`;
    case 'serpentine':
      return 'Whoever went second goes first next phase.';
    case 'chosen':
      return 'Each morning, put the hikers in order. It holds for the whole day.';
  }
}

/** Who goes first in each of four phases from Morning, for the order pictures (0: player 1). */
export function orderPicture(order: 'normal' | 'serpentine'): PlayerIndex[] {
  return order === 'normal' ? [0, 0, 0, 0] : [0, 1, 0, 1];
}

/** The turn chip: `WYATT’S TURN`, or Chosen's `CATIE’S TURN`. */
export function turnChip(state: GameState): string {
  const c = state.coop;
  if (!c) return '';
  if (c.order === 'chosen') {
    const h = hikerUp(state);
    if (h) return `${up(h.name)}’S TURN`;
  }
  return `${up(c.players[playerUp(state)].name)}’S TURN`;
}

/**
 * The END button's label: `DONE · MOM’S TURN` (Chosen: the next hiker's),
 * or undefined on the last turn, where it ends the phase as today.
 */
export function doneLabel(state: GameState): string | undefined {
  const c = state.coop;
  const next = nextTurn(state);
  if (!c || !next) return undefined;
  const who = next.hikerId ? hikerName(state, next.hikerId) : c.players[next.player].name;
  return `DONE · ${up(who)}’S TURN`;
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
  return `${up(c.players[c.owner[hiker.id] ?? 0].name)}’S HIKER`;
}

/**
 * The hiker panel's header and the map's action tip: Chosen keeps
 * `{HIKER}’S TURN`; Normal and Serpentine name the picked hiker alone.
 */
export function panelHeader(state: GameState, name: string): string {
  return !state.coop || state.coop.order === 'chosen' ? `${up(name)}’S TURN` : up(name);
}

/** The acted count: the current player's hikers (Chosen and single player: the party's). */
export function actedCount(state: GameState): { acted: number; of: number } {
  const c = state.coop;
  const able = state.hikers.filter((h) => h.status === 'active');
  const mine =
    c && c.order !== 'chosen' ? able.filter((h) => (c.owner[h.id] ?? 0) === c.turn.player) : able;
  return { acted: mine.filter((h) => h.acted).length, of: mine.length };
}

/** The handoff's big line: `MOM’S TURN`. */
export const handoffTitle = (state: GameState, player: PlayerIndex): string =>
  `${up(state.coop?.players[player].name ?? '')}’S TURN`;
