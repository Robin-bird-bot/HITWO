/**
 * The Safari tip (60-phone-controls.md, section 4): a paper tip saying how to
 * add the game to the Home Screen, with Safari's share icon. GOT IT closes it
 * for this launch; DON'T SHOW AGAIN for good (`hitwo.homeTip`).
 */
import { HOME_TIP_SETTING } from '../app/device';
import { Icon } from '../icons/Icon';
import styles from './HomeScreenTip.module.css';

export function HomeScreenTip({ onClose }: { onClose(): void }) {
  return (
    <div className={styles.dim}>
      <div className={styles.tip} role="dialog" aria-label="Play full screen">
        <Icon name="share" size={34} strokeWidth={2} className={styles.icon} />
        <p className={styles.first}>
          <b>Play full screen:</b> tap Share, then <b>Add to Home Screen</b>. Open the game from
          there.
        </p>
        <p className={styles.second}>
          A Home Screen game keeps its own saves: use your save code to bring your pass over.
        </p>
        <div className={styles.buttons}>
          <button type="button" className={styles.button} onClick={onClose}>
            GOT IT
          </button>
          <button
            type="button"
            className={styles.button}
            onClick={() => {
              HOME_TIP_SETTING.set('never');
              onClose();
            }}
          >
            DON&rsquo;T SHOW AGAIN
          </button>
        </div>
      </div>
    </div>
  );
}
