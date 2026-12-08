/**
 * Injury diamonds (55-medium-fixes-caps-and-the-shop.md, section 3): one for
 * each injury a hiker can carry. A taken one is a solid red diamond with a
 * black ✕ and a dark edge, in a thin cream halo so it reads on the
 * red-orange ribbons; an empty one is an outline. The diamond is a square
 * turned 45°, so its ✕ is drawn as a + inside it. The same look on the party
 * frames, How Hard?'s card and the Submit to injury confirm.
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import styles from './InjuryDiamonds.module.css';

interface InjuryDiamondsProps {
  taken: number;
  /** How many a hiker can carry: the level's injury limit. */
  limit: number;
  /** The square's side in pixels (its diagonal is about 1.4×). */
  size?: number;
  /** Outlines for a light background (parchment) instead of a dark or colored one. */
  light?: boolean;
  /** The last taken diamond pulses: the injury a confirm is about to give. */
  next?: boolean;
  className?: string;
  title?: string;
}

export function InjuryDiamonds({
  taken,
  limit,
  size = BALANCE.ui.injuryDiamond.size,
  light = false,
  next = false,
  className,
  title,
}: InjuryDiamondsProps) {
  return (
    <span
      className={`${styles.row}${className ? ` ${className}` : ''}`}
      style={{ '--d': `${size}px` } as CSSProperties}
      data-light={light || undefined}
      title={title}
      aria-label={title ?? `Injuries: ${taken} of ${limit}`}
      role="img"
    >
      {Array.from({ length: limit }, (_, i) => (
        <i
          key={i}
          data-on={i < taken || undefined}
          data-next={(next && i === taken - 1) || undefined}
        />
      ))}
    </span>
  );
}
