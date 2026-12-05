/**
 * Rocco's Shell Game on the GPS (48-hikers-games-and-gallery.md, section
 * 6.10): Raccoon Shuffle's screen, giving. The raccoons in the bins hold up
 * prize cards, the bins shuffle, and the hiker picks one to win its card.
 * Rocco watches from the corner.
 */
import type { PuzzleRunProps } from '../puzzleProps';
import { RaccoonShuffle } from '../quick/RaccoonShuffle';

export { Rocco } from './Rocco';

export function RoccoShellGame(props: PuzzleRunProps) {
  return <RaccoonShuffle {...props} giving />;
}
