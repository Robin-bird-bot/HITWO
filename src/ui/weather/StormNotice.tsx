/**
 * The storm's first-time notice (54-difficulty-storm-and-food.md, section
 * 6.4; words in 54-game-text.md): once a hike, before the first morning of
 * the first biome with the storm. It has the weather screen's look: the whole
 * screen blurs, and the words and KEEP MOVING sit on the blur.
 */
import { useEffect, useRef } from 'react';
import { Icon } from '../icons/Icon';
import screen from './WeatherScreen.module.css';
import styles from './StormNotice.module.css';

export function StormNotice({
  fast,
  speedUp = false,
  onClose,
}: {
  fast: boolean;
  /** Shown again as it speeds up (Black Diamond's last third). */
  speedUp?: boolean;
  onClose(): void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <div
      className={screen.screen}
      data-wide-dim=""
      role="dialog"
      aria-modal="true"
      aria-label="The storm is coming"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <div className={screen.blur} aria-hidden="true" />
      <div className={screen.content}>
        <span className={styles.cloud} aria-hidden="true">
          <Icon name="rain" size={96} strokeWidth={1.6} />
        </span>
        <h2 className={styles.title}>The storm is coming</h2>
        {speedUp ? (
          // It speeds up in the last third (56-custom-black-diamond-and-shop.md, section 13.1).
          <p className={styles.body}>The storm is speeding up: two rows a morning from here.</p>
        ) : (
          <>
            <p className={styles.body}>
              A storm is rolling in behind the trailhead. Each morning it moves up one row. Hikers
              caught in it get <b>Lost</b>: they lose Energy every phase they’re in it, and more
              each time.
            </p>
            {fast && (
              <p className={styles.body}>
                Here it moves <b>two rows</b> a morning.
              </p>
            )}
          </>
        )}
        <button ref={button} type="button" className={screen.ready} onClick={onClose}>
          KEEP MOVING
        </button>
      </div>
    </div>
  );
}
