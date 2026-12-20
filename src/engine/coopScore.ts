/**
 * The score split by player (72-pass-and-play.md, section 8). The board and
 * its grade stay the team's; each player's column adds up their own hikers'
 * counts (`state.score.byHiker`).
 *
 * - **Challenges passed:** their hikers' passes and tries, retries included.
 * - **Caps collected:** their hikers' caps; caps no hiker earned are
 *   `shared`, shown in player 1's column.
 * - **Items crafted, injuries, hikers abandoned:** their hikers'.
 * - **Party level and Days** are the team's (no number of their own).
 *
 * Over both columns (with the shared caps) they add up to the party's.
 */
import type { PlayerColorId } from '../content/playerColors';
import type { PlayerIndex } from './coop';
import { freshHikerScore } from './score';
import type { GameState } from './types';

/** One player's column on the board. */
export interface CoopColumn {
  player: PlayerIndex;
  name: string;
  colorId: PlayerColorId;
  /** How many hikers they played. */
  hikers: number;
  passes: number;
  attempts: number;
  caps: number;
  /** Caps no hiker earned (player 1's column only; 0 in player 2's). */
  shared: number;
  crafted: number;
  injuries: number;
  abandoned: number;
}

/** Each player's column, or null for a single-player hike. */
export function coopColumns(state: GameState): CoopColumn[] | null {
  const coop = state.coop;
  if (!coop) return null;
  const t = state.score;
  return coop.players.map((p, i): CoopColumn => {
    const player = i as PlayerIndex;
    const mine = state.hikers.filter((h) => (coop.owner[h.id] ?? 0) === player);
    const col: CoopColumn = {
      player,
      name: p.name,
      colorId: p.colorId,
      hikers: mine.length,
      passes: 0,
      attempts: 0,
      caps: 0,
      shared: player === 0 ? (t?.sharedCaps ?? 0) : 0,
      crafted: 0,
      injuries: 0,
      abandoned: mine.filter((h) => h.status === 'abandoned').length,
    };
    for (const h of mine) {
      const s = t?.byHiker?.[h.id] ?? freshHikerScore();
      col.passes += s.passes;
      col.attempts += s.attempts;
      col.caps += s.capsGained;
      col.crafted += s.crafted;
      col.injuries += s.injuries;
    }
    return col;
  });
}
