/**
 * Raccoon Shuffle, the opportunity, on the GPS (was Rocco's Shell Game:
 * 48-hikers-games-and-gallery.md, section 6.10; 77, section 7): Raccoon
 * Shuffle's screen, giving. The raccoons in the bins hold up prize cards,
 * the bins shuffle, and the hiker picks one to win its card.
 */
import type { PuzzleRunProps } from '../puzzleProps';
import { RaccoonShuffle } from '../quick/RaccoonShuffle';

export { Rocco } from './Rocco';

export function RoccoShellGame(props: PuzzleRunProps) {
  return <RaccoonShuffle {...props} giving />;
}
