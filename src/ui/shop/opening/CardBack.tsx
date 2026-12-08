/**
 * A hiker card face down, as it floats out of a pack (55-medium-fixes-caps-
 * and-the-shop.md, section 14): the Trail Post stamp's perforated edge, a
 * night-sky panel with a gold frame, and a gold mountain under the stars.
 * Drawn at the card's own 300 × 420 and scaled, like the card.
 */
import { useId } from 'react';
import { CARD_H, CARD_W } from '../../hikers/HikerCard';
import styles from './CardBack.module.css';

export function CardBack({ scale = 1 }: { scale?: number }) {
  const clip = `back-${useId().replace(/:/g, '')}`;
  return (
    <div
      className={styles.box}
      style={{ width: CARD_W * scale, height: CARD_H * scale }}
      data-card-back=""
    >
      <div className={styles.stamp} style={{ transform: `scale(${scale})` }}>
        <div className={styles.panel}>
          <span className={styles.top}>HIKE IN THE WOODS</span>
          <svg className={styles.art} viewBox="0 0 64 64" aria-hidden="true">
            <defs>
              <clipPath id={clip}>
                <circle cx="32" cy="32" r="25" />
              </clipPath>
            </defs>
            <circle cx="32" cy="32" r="29" className={styles.ring} />
            <g clipPath={`url(#${clip})`}>
              <rect x="0" y="0" width="64" height="64" className={styles.sky} />
              <g className={styles.stars}>
                <rect x="18" y="15" width="2" height="2" />
                <rect x="41" y="12" width="2" height="2" />
                <rect x="47" y="22" width="2" height="2" />
                <rect x="25" y="10" width="2" height="2" />
                <rect x="13" y="25" width="2" height="2" />
              </g>
              <path className={styles.peak} d="M4 47 L22 25 L29 33 L37 21 L60 47 Z" />
              <path
                className={styles.snow}
                d="M37 21 L42 28 L39.5 27 L37 29.5 L34.5 27 L32.5 28 Z"
              />
              <rect x="0" y="46" width="64" height="18" className={styles.ground} />
            </g>
          </svg>
          <span className={styles.bottom}>TRAIL POST</span>
        </div>
      </div>
    </div>
  );
}
