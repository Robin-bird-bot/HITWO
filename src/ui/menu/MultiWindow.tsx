/**
 * Multiplayer's chooser (72-pass-and-play.md, section 1.1): PASS AND PLAY on
 * this device, and PLAY TOGETHER, each player on their own (87-online-co-op.md).
 * In How Do You Hike?'s look.
 */
import type { CSSProperties } from 'react';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import { MenuIcon } from './menuIcons';
import styles from './menuWindows.module.css';

const PURPLE = '#7A5AA6';

export function MultiWindow({
  passName,
  onPassAndPlay,
  onTogether,
  onClose,
}: {
  passName: string;
  onPassAndPlay(): void;
  onTogether(): void;
  onClose(): void;
}) {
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
          style={{ '--c': '#3E7F8C' } as CSSProperties}
          data-together=""
          aria-label="Play Together"
          onClick={onTogether}
        >
          <span className={styles.ic}>
            <MenuIcon name="map" size={52} />
          </span>
          <span className={styles.txt}>
            <b>Play Together</b>
            <small>2 to 4 players, each on their own device.</small>
          </span>
          <span className={`${styles.pix} ${styles.side}`}>
            ONLINE <Tri dir="right" />
          </span>
        </button>
      </div>
      <div className={styles.foot}>
        <button type="button" className={parch.btn} onClick={onClose}>
          <Tri dir="left" /> Back
        </button>
      </div>
    </ParchWindow>
  );
}
