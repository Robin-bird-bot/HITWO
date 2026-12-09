/**
 * The day bar's words: `DAY 9`, or with Custom's Speed Hike `DAY 9 OF 21`
 * (56-custom-black-diamond-and-shop.md, section 2.6; 56-game-text.md).
 */
import { speedHikeDays } from '../../engine/custom';
import type { GameState } from '../../engine/types';

export function dayWords(state: GameState): string {
  const limit = speedHikeDays(state);
  return limit === null ? `DAY ${state.day}` : `DAY ${state.day} OF ${limit}`;
}
