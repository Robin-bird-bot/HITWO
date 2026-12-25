/** Firefly Catch: where this player's jar ring is (96, section 1). */
import type { Ghost } from '../ghosts';
import { current, playing } from '../quick/turns';
import type { FireflyState } from './logic';

export function ghostOf(s: FireflyState): Ghost | null {
  const id = current(s.turns);
  if (!id || s.over || !playing(s.turns)) return null;
  return { id, x: s.ringAt.x, y: s.ringAt.y };
}
