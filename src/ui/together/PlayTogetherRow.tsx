/**
 * The main menu's Settings → TESTING: `Play Together` and its small line
 * (61-play-together-test.md, section 6.1), for the Dodge test: START TEST is at
 * the Trailhead (87-online-co-op.md, section 2.1). Only in the main menu's Settings,
 * not a hike's; TESTING itself shows only where the debug tools are on.
 */
import { TOGETHER_WORDS as W } from './togetherWords';
import styles from './PlayTogetherRow.module.css';

export function PlayTogetherRow({ onOpen }: { onOpen(): void }) {
  return (
    <div className={styles.row}>
      <button
        type="button"
        className={styles.go}
        data-sound="ui.confirm"
        data-play-together=""
        onClick={onOpen}
      >
        {W.menu.button}
      </button>
      <span className={styles.small}>{W.menu.small}</span>
    </div>
  );
}
