/**
 * The tool in a player's hand (89-co-op-games.md, section 3.9). It's their
 * own: nobody else sees it, only what it shows. Pure.
 */
import type { Tool } from '../../../../minigames/coopGames/sortResource/words';

/** What was tapped. */
export type Tapped =
  /** One of their tools, on the rack. */
  | { on: 'tool'; tool: Tool; cooling: boolean }
  /** Something on the table. */
  | { on: 'thing' }
  /** The rack, the table's empty space, or Esc. */
  | { on: 'rack' | 'table' | 'esc' };

export interface Hand {
  held: Tool | null;
  /** What the tap does besides: uses the tool, points, or says it's still cooling down. */
  does: 'use' | 'point' | 'cooling' | null;
}

export function tapWith(held: Tool | null, tap: Tapped): Hand {
  switch (tap.on) {
    case 'tool':
      if (tap.cooling) return { held, does: 'cooling' };
      // Its own shelf: put back. Another tool: that one instead.
      return { held: tap.tool === held ? null : tap.tool, does: null };
    case 'thing':
      return { held: null, does: held ? 'use' : 'point' };
    default:
      return { held: null, does: null };
  }
}
