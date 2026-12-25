/**
 * The smog's first screen (56-custom-black-diamond-and-shop.md, section
 * 14.1; words in 56-game-text.md, "Smog"): once a hike, at the first
 * afternoon in the Blaze. It has the weather screen's look.
 */
import { useEffect, useRef } from 'react';
import { Icon } from '../icons/Icon';
import screen from './WeatherScreen.module.css';
import styles from './StormNotice.module.css';

export function SmogNotice({ onClose }: { onClose(): void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <div
      className={screen.screen}
      data-wide-dim=""
      role="dialog"
      aria-modal="true"
      aria-label="Smog"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <div className={screen.blur} aria-hidden="true" />
      <div className={screen.content}>
        <span className={styles.cloud} data-smog="" aria-hidden="true">
          <Icon name="wind" size={96} strokeWidth={1.6} />
        </span>
        <h2 className={styles.title}>SMOG</h2>
        <p className={styles.body}>
          Smoke rolls in every afternoon and stays through the night. Mornings are clear: scout
          while you can.
        </p>
        <button ref={button} type="button" className={screen.ready} onClick={onClose}>
          KEEP MOVING
        </button>
      </div>
    </div>
  );
}
