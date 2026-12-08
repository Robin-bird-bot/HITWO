/**
 * A hiker's map token as a shop's picture (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1): the portrait ringed in their color, and the token ring
 * round it, drawn as the map draws them at `size` px (its color ring `edge`
 * px wide).
 */
import type { CSSProperties } from 'react';
import type { TokenRing as Ring } from '../../content/tokenRings';
import { HikerPortrait } from '../hikers/HikerPortrait';
import { TokenRing } from './TokenRing';
import styles from './RingedToken.module.css';

export function RingedToken({
  hikerId,
  color,
  size,
  edge,
  ring,
  style,
}: {
  hikerId: string;
  color: string;
  size: number;
  edge: number;
  ring: Ring | undefined;
  style?: CSSProperties;
}) {
  return (
    <span
      className={styles.token}
      data-ring={ring?.id}
      style={{
        width: size,
        height: size,
        boxShadow: `0 0 0 ${edge}px ${color}, 0 ${edge * 2}px ${edge * 3}px rgba(0, 0, 0, 0.25)`,
        ...style,
      }}
    >
      <HikerPortrait hikerId={hikerId} className={styles.face} />
      {ring && <TokenRing ring={ring} size={size} gap={edge} />}
    </span>
  );
}
