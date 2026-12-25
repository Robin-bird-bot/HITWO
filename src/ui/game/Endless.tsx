/**
 * Endless on screen (56-custom-black-diamond-and-shop.md, section 15; words
 * in 56-game-text.md, "Endless"): the choice at Black Diamond's summit, and
 * the rows climbed beside the day bar.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { blackDiamondScore } from '../../engine/score';
import type { GameState } from '../../engine';
import { Tri } from '../icons/Tri';
import { endlessRowsWords } from '../map/areaLook';
import screen from '../weather/WeatherScreen.module.css';
import notice from '../weather/StormNotice.module.css';
import styles from './Endless.module.css';

/** THE TRAIL GOES ON (15.1): before the end board, KEEP GOING or END THE HIKE. */
export function TrailGoesOn({
  onKeepGoing,
  onEndHike,
}: {
  onKeepGoing(): void;
  onEndHike(): void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <div
      className={screen.screen}
      data-wide-dim=""
      role="dialog"
      aria-modal="true"
      aria-label="The trail goes on"
    >
      <div className={screen.blur} aria-hidden="true" />
      <div className={screen.content}>
        <h2 className={notice.title}>THE TRAIL GOES ON</h2>
        <p className={notice.body}>
          The Nightmare Lands don’t end here. Keep going as far as you can? Everyone keeps
          everything they have.
        </p>
        <div className={styles.choice}>
          <button ref={button} type="button" className={screen.ready} onClick={onKeepGoing}>
            KEEP GOING <Tri dir="right" />
          </button>
          <button type="button" className={`${screen.ready} ${styles.end}`} onClick={onEndHike}>
            END THE HIKE
          </button>
        </div>
      </div>
    </div>
  );
}

/** By the day bar in Endless. */
export function EndlessRows({
  state,
  best,
  style,
}: {
  state: GameState;
  best: number | null | undefined;
  style: CSSProperties;
}) {
  if (!state.endless) return null;
  const rows = blackDiamondScore(state).climbed;
  return (
    <div className={styles.rows} style={style} role="status" aria-label="Rows climbed">
      <i aria-hidden="true">◆</i>
      {endlessRowsWords(rows, best)}
    </div>
  );
}
