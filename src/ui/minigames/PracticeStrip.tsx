/**
 * The strip at the top left of a practice's screen
 * (94-practice-postcards-and-version.md, section 2.2): PRACTICE · NOTHING
 * COUNTS, or how many are left. Laid out at the game's 1280 × 960, over Line
 * up, the count-in and the game; it takes no clicks. On a phone the game fills
 * the screen's height, so it's beside it, above the hint.
 */
import { leftWords, NOTHING_COUNTS } from './practiceWords';
import styles from './PracticeStrip.module.css';

export function PracticeStrip({
  left,
  beside = false,
}: {
  left: number | null;
  /** Phone mode: beside the game, in its left strip. */
  beside?: boolean;
}) {
  return (
    <p className={beside ? styles.beside : styles.strip} data-practice-strip="">
      <b>PRACTICE</b> {beside ? null : '· '}
      {left === null ? NOTHING_COUNTS : leftWords(left)}
    </p>
  );
}
