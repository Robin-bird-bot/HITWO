/**
 * No blank moments (63-phone-patch.md, section 8): anything that can take a
 * moment to show fades in over [0.2 s] instead of popping, and if it still
 * isn't ready after [0.4 s], a small loading mark shows in its middle: three
 * pixel dots lit in turn, in the TrailMate's light green (G9). The mark has
 * no words (63-game-text.md, "Loading").
 *
 * - **`FadeIn`** wraps something in a box that fades in as it mounts and
 *   holds the mark. The box is the positioned element (pass its class), so
 *   its z-index and stacking stay the caller's.
 * - **`FADE_IN` and `fadeStyle()`** (`fade.ts`) put the same fade on a
 *   screen's own root, and **`useLate()` with `LoadingMark`** add the mark
 *   there.
 *
 * "Ready" is whatever the screen already waits on (its pictures decoded, its
 * game mounted). Nothing waits for the fade: it's only opacity, so input and
 * timing go on underneath, and a computer is never slower for it.
 *
 * Reduced motion: the app turns every animation off (styles/global.css), so
 * nothing fades and the dots stay lit (Claude's call).
 */
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { BALANCE } from '../../config/balance';
import { g } from '../../minigames/greens';
import { useStage } from '../stage/StageContext';
import { FADE_IN, fadeStyle, useLate } from './fade';
import styles from './FadeIn.module.css';

const S = BALANCE.phone.screens;

/**
 * The loading mark: three pixel dots in the middle of its box, lit in turn.
 * `scale` is CSS px per px of the box (the stage's scale on the stage, 1 on
 * the phone's own layers), so the dots are the same size everywhere.
 */
export function LoadingMark({ scale }: { scale?: number }) {
  const stage = useStage();
  const k = scale ?? stage.scale;
  const M = S.mark;
  const px = M.dotPx / (k > 0 ? k : 1);
  return (
    <span
      className={styles.mark}
      data-loading-mark=""
      aria-hidden="true"
      style={
        {
          '--dot': `${px}px`,
          '--gap': `${(M.gapPx / M.dotPx) * px}px`,
          '--dot-sec': `${M.dotSec}s`,
          '--lit': g(9),
          '--edge': g(0),
        } as CSSProperties
      }
    >
      {[0, 1, 2].map((i) => (
        <i key={i} style={{ '--i': i } as CSSProperties} />
      ))}
    </span>
  );
}

type BoxProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> &
  Record<`data-${string}`, unknown>;

/**
 * A box that fades in as it mounts (over `sec`, [0.2 s] unless given), with
 * the loading mark in its middle while `ready` is false past [0.4 s].
 */
export function FadeIn({
  ready = true,
  sec,
  scale,
  className,
  style,
  children,
  ...rest
}: BoxProps & {
  /** Its content can show (default: at once, the fade alone). */
  ready?: boolean;
  sec?: number;
  /** CSS px per px of the box, for the mark (the stage's scale unless given). */
  scale?: number;
  children?: ReactNode;
}) {
  const late = useLate(ready);
  return (
    <div
      {...rest}
      className={className ? `${FADE_IN} ${className}` : `${FADE_IN} ${styles.box}`}
      style={{ ...fadeStyle(sec), ...style }}
    >
      {children}
      {late && <LoadingMark {...(scale !== undefined ? { scale } : {})} />}
    </div>
  );
}
