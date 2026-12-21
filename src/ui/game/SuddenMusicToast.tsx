/**
 * Music is paused after the game closed suddenly (75-phone-memory-for-real.md,
 * section 6): a paper toast at the top, over the trail or the station, with
 * PLAY MUSIC (Wyatt, Dec 21).
 */
import type { CSSProperties } from 'react';
import styles from './SuddenMusicToast.module.css';

export const SUDDEN_MUSIC_TEXT =
  'Music is paused after the game closed suddenly. It comes back next phase.';

export function SuddenMusicToast({
  onPlay,
  style,
  phone = false,
}: {
  onPlay(): void;
  /** The phone layout's place under the top row. */
  style?: CSSProperties | undefined;
  phone?: boolean;
}) {
  return (
    <div className={styles.toast} role="status" style={style} data-phone={phone || undefined}>
      <span>{SUDDEN_MUSIC_TEXT}</span>
      <button type="button" className={styles.play} onClick={onPlay}>
        PLAY MUSIC
      </button>
    </div>
  );
}
