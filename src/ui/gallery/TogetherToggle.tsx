/** PLAY TOGETHER, in the Gallery's list while a Play Together link is up (88-minigames-online.md, section 8). */
import { PLAY_TOGETHER } from './friends';
import styles from './Gallery.module.css';

export function TogetherToggle({ on, onChange }: { on: boolean; onChange(on: boolean): void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className={styles.together}
      data-play-together
      onClick={() => onChange(!on)}
    >
      <i aria-hidden="true" />
      {PLAY_TOGETHER}
    </button>
  );
}
