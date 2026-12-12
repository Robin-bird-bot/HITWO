/**
 * The bot's input in the pop-up's demo on a phone (64-touch-reworks.md,
 * section 13), drawn over the demo's screen: a tap ring where the bot taps
 * (TAP), a short swipe arrow where it swipes (SWIPE, and a jump in TOUCH),
 * and a finger mark where it holds (DRAG). Knobs and lit buttons stay in
 * the strips' controls under the demo, as before.
 *
 * The marks come from the demo's store (`phone.mark`, `phone.finger`), in
 * scene units; `unit` is how many px a scene unit is on the demo's screen
 * (the scene fills it in Phone mode).
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../../config/balance';
import { SCENE } from '../../../minigames/screen';
import { arrowOf } from './markShapes';
import { useStoreVersion, type PhoneStore } from './store';
import styles from './phone.module.css';

const D = BALANCE.phone.touch.demo;

export function DemoMarks({ store, unit }: { store: PhoneStore; unit: number }) {
  useStoreVersion(store);
  const marks = store.marks();
  const finger = store.finger();
  if (!marks.length && !finger) return null;
  // Scene units: the svg's view box is the scene, drawn at the demo's size.
  const ring = 7;
  return (
    <div
      className={styles.marks}
      data-demo-marks=""
      style={{ '--mark-sec': `${D.markSec}s` } as CSSProperties}
    >
      <svg
        viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
        width={SCENE.width * unit}
        height={SCENE.height * unit}
        aria-hidden="true"
      >
        {marks.map(({ id, mark }) => {
          if (mark.kind === 'tap')
            return (
              <circle
                key={id}
                className={styles.tapMark}
                data-mark="tap"
                cx={mark.x}
                cy={mark.y}
                r={ring}
                strokeWidth={1.6}
              />
            );
          const a = arrowOf(mark);
          return (
            <g key={id} className={styles.swipeMark} data-mark="swipe" strokeWidth={2}>
              <circle cx={mark.x} cy={mark.y} r={3} stroke="none" />
              <path
                d={`M${mark.x} ${mark.y}L${a.end.x} ${a.end.y}M${a.left.x} ${a.left.y}L${a.end.x} ${a.end.y}L${a.right.x} ${a.right.y}`}
              />
            </g>
          );
        })}
        {finger && (
          <circle
            className={styles.fingerMark}
            data-mark="finger"
            cx={finger.x}
            cy={finger.y}
            r={6}
            strokeWidth={1.2}
          />
        )}
      </svg>
    </div>
  );
}
