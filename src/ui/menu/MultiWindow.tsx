/**
 * Multiplayer's chooser (72-pass-and-play.md, section 1.1): PASS AND PLAY,
 * and TWO SCREENS, coming later. In How Do You Hike?'s look.
 */
import { useRef, useState, type CSSProperties } from 'react';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import { MenuIcon } from './menuIcons';
import styles from './menuWindows.module.css';

const PURPLE = '#7A5AA6';

export function MultiWindow({
  passName,
  onPassAndPlay,
  onClose,
}: {
  passName: string;
  onPassAndPlay(): void;
  onClose(): void;
}) {
  const [shake, setShake] = useState(0);
  const [soon, setSoon] = useState(false);
  const timer = useRef(0);
  return (
    <ParchWindow
      kicker={`MULTIPLAYER · ${passName.toUpperCase()}`}
      kickerColor={PURPLE}
      title="How Do You Play?"
      box={{ left: 330, top: 220, width: 940, height: 560 }}
      onClose={onClose}
    >
      <div className={styles.modes}>
        <button
          type="button"
          className={styles.mode}
          style={{ '--c': PURPLE } as CSSProperties}
          data-pass-and-play=""
          onClick={onPassAndPlay}
        >
          <span className={styles.ic}>
            <MenuIcon name="multi" size={52} />
          </span>
          <span className={styles.txt}>
            <b>Pass and Play</b>
            <small>Two players take turns on this device.</small>
          </span>
          <span className={`${styles.pix} ${styles.side}`}>
            PLAYER 2 <Tri dir="right" />
          </span>
        </button>
        <button
          type="button"
          className={styles.mode}
          style={{ '--c': '#53636F' } as CSSProperties}
          data-soon=""
          data-shake={shake ? shake % 2 : undefined}
          aria-label="Two Screens: coming later"
          data-sound="ui.error"
          onClick={() => {
            setShake((n) => n + 1);
            setSoon(true);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => setSoon(false), 1300);
          }}
        >
          <span className={styles.ic}>
            <MenuIcon name="map" size={52} />
          </span>
          <span className={styles.txt}>
            <b>Two Screens</b>
          </span>
          <span className={`${styles.pix} ${styles.side}`}>
            <span className={styles.soon}>COMING LATER</span>
          </span>
        </button>
      </div>
      {soon && (
        <p className={`${styles.pix} ${styles.soonNote}`} role="status">
          TWO SCREENS: COMING LATER
        </p>
      )}
      <div className={styles.foot}>
        <button type="button" className={parch.btn} onClick={onClose}>
          <Tri dir="left" /> Back
        </button>
      </div>
    </ParchWindow>
  );
}
