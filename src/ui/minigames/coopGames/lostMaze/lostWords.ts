/** Lost in the Maze's words that change as it goes (97-game-text.md, section 8). */
import type { MarkKind } from '../../../../minigames/coopGames/lostMaze/garden';
import { needs, type LostState } from '../../../../minigames/coopGames/lostMaze/logic';

/** The landmarks' name tags. */
export const MARK_NAMES: Record<MarkKind, string> = {
  bench: 'BENCH',
  statue: 'STATUE',
  sundial: 'SUNDIAL',
  lamp: 'LAMP',
};

/** `NOT YET · MOM STILL NEEDS 1`, or everyone who does. */
export function notYet(s: LostState, name: (place: number) => string): string {
  const who = s.walkers.flatMap((_, i) => (needs(s, i) ? [{ name: name(i), n: needs(s, i) }] : []));
  if (who.length === 1) return `NOT YET · ${who[0]!.name} STILL NEEDS ${who[0]!.n}`;
  return `NOT YET · STILL TO FIND: ${who.map((w) => `${w.name} ${w.n}`).join(', ')}`;
}
