/**
 * A crafting table skin as the craft tab's bench wears it (55, section 19;
 * shop-tables.png): the skin's surface, its slots along the top left (four
 * holding resources), the arrow, the well the result sits in and the bench's
 * buttons (faint, as before a recipe is ready). Drawn at the bench's own
 * 1140 × 200 and scaled to `width`.
 */
import type { CSSProperties } from 'react';
import { ASSETS } from '../../../config/assets';
import type { TableSkin } from '../../../content/tableSkins';
import { benchArt, benchVars } from '../../cosmetics/tableSkin';
import styles from './BenchPreview.module.css';
import { BENCH_CLEAR, BENCH_CRAFT } from './tableWords';

const SLOTS = 8;
const SHOWN = ['wood', 'stone', 'fur', 'flint'] as const;

export function BenchPreview({ skin, width }: { skin: TableSkin; width: number }) {
  const k = width / 1140;
  return (
    <div
      className={styles.preview}
      style={{ width, height: 200 * k }}
      data-bench-preview={skin.id}
      aria-hidden="true"
    >
      <div
        className={styles.bench}
        data-skin={skin.id}
        style={
          {
            ...benchVars(skin),
            backgroundImage: `url(${benchArt(skin)})`,
            transform: `scale(${k})`,
          } as CSSProperties
        }
      >
        {Array.from({ length: SLOTS }, (_, i) => {
          const res = SHOWN[i];
          return (
            <span key={i} className={styles.slot} style={{ left: 22 + i * 68 }}>
              {res && <img src={ASSETS.resources[res]} alt="" />}
            </span>
          );
        })}
        <svg className={styles.arrow} viewBox="0 0 46 40">
          <path
            d="M2 20h36M26 6l14 14-14 14"
            fill="none"
            stroke="currentColor"
            strokeWidth={5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className={styles.well}>
          <span className={styles.q}>?</span>
        </span>
        <span className={styles.buttons}>
          <span className={styles.go}>{BENCH_CRAFT}</span>
          <span className={styles.clear}>{BENCH_CLEAR}</span>
        </span>
      </div>
    </div>
  );
}
