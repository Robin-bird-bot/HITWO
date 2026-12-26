/**
 * The strip at the top left of a practice's screen
 * (94-practice-postcards-and-version.md, section 2.2): PRACTICE · NOTHING
 * COUNTS, or how many are left. Laid out at the game's 1280 × 960, over Line
 * up, the count-in and the game; it takes no clicks. On a phone the game fills
 * the screen's height, so it's beside it, above the hint.
 *
 * Online (97-co-op-changes.md, section 4.2) it also says who's watching, and
 * on a watching player's TrailMate it says whose practice it is.
 */
import type { CSSProperties } from 'react';
import type { NamedPlayer, PracticeSays } from './gpsStop';
import {
  areWatching,
  GAME_IS_STARTING,
  leftWords,
  NOTHING_COUNTS,
  watchingWords,
} from './practiceWords';
import styles from './PracticeStrip.module.css';

const colored = (p: NamedPlayer) => ({ '--c': p.color }) as CSSProperties;

export function PracticeStrip({
  left,
  says = {},
  beside = false,
}: {
  left: number | null;
  says?: PracticeSays | undefined;
  /** Phone mode: beside the game, in its left strip. */
  beside?: boolean;
}) {
  const { watchers = [], watching, starting } = says;
  const [before, name, after] = watching ? watchingWords(watching.name) : ['', '', ''];
  return (
    <p
      className={beside ? styles.beside : styles.strip}
      data-practice-strip=""
      {...(watching ? { role: 'status' } : {})}
    >
      {starting ? (
        <b>{GAME_IS_STARTING}</b>
      ) : watching ? (
        <b>
          {before}
          <span className={styles.name} style={colored(watching)}>
            {name}
          </span>
          {after}
        </b>
      ) : (
        <>
          <b>PRACTICE</b> {beside ? null : '· '}
          {left === null ? NOTHING_COUNTS : leftWords(left)}
          {watchers.length > 0 && (
            <span className={styles.watchers} role="status">
              {beside ? null : ' · '}
              {watchers.map((w) => (
                <i key={w.name} className={styles.dot} style={colored(w)} aria-hidden="true" />
              ))}
              {areWatching(watchers.map((w) => w.name))}
            </span>
          )}
        </>
      )}
    </p>
  );
}
