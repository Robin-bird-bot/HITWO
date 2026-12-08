/**
 * A hiker's hats over their portrait (55-medium-fixes-caps-and-the-shop.md,
 * section 17.2): a layer the size of the 750 × 620 picture, placed by the
 * caller exactly where the picture is drawn, with each hat in it by its
 * anchor. It isn't clipped, so a hat sticks out over a round frame's ring or
 * a card's window and header. The face hat draws under the head hat.
 *
 * Nothing for a variant, a hiker with no anchors, or no hats.
 */
import type { CSSProperties } from 'react';
import { canWearHats, type HatsWorn } from '../../content/hats';
import { portraitFileOf, useHatAnchors, type HatAnchors } from './hatAnchors';
import { hatBoxes } from './hatFit';
import styles from './HatLayer.module.css';

const pct = (n: number) => `${n * 100}%`;

export function HatLayer({
  hikerId,
  worn,
  className,
  style,
  anchors: given,
}: {
  hikerId: string;
  worn: HatsWorn | null | undefined;
  className?: string | undefined;
  /** Where the picture is: left, top and width (its height follows from 750 × 620). */
  style?: CSSProperties | undefined;
  /** The Hat Fitter's anchors being fitted, over the saved ones. */
  anchors?: HatAnchors | undefined;
}) {
  const saved = useHatAnchors(canWearHats(hikerId) ? portraitFileOf(hikerId) : undefined);
  const anchors = canWearHats(hikerId) ? (given ?? saved) : undefined;
  if (!anchors || !worn) return null;
  const boxes = hatBoxes(anchors, worn);
  if (!boxes.length) return null;
  return (
    <span
      className={className ? `${styles.layer} ${className}` : styles.layer}
      style={style}
      data-hats={boxes.map((b) => b.id).join(' ')}
      aria-hidden="true"
    >
      {boxes.map((b, i) => (
        <img
          key={`${b.id}-${i}`}
          className={styles.hat}
          src={b.src}
          alt=""
          draggable={false}
          data-hat={b.id}
          style={{
            left: pct(b.left),
            top: pct(b.top),
            width: pct(b.width),
            height: pct(b.height),
            transform: b.tilt ? `rotate(${b.tilt}deg)` : undefined,
            transformOrigin: `50% ${pct(b.origin)}`,
          }}
        />
      ))}
    </span>
  );
}
