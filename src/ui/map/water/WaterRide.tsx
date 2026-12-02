/**
 * A hiker on a lake tile (43-phase-12f.md, section 7): only a look, nothing
 * about the tile changes.
 *
 * - **In a kayak** (far from the shore): a kayak in the hiker's party color
 *   with a dark rim, a darker cockpit and a double paddle, under the token.
 *   It bobs and rocks, the paddle swings, and a wake of three arcs trails it.
 * - **Waist-deep** (nearer the shore): the water's color over the token's
 *   lower part at a waterline that rises and falls, a ring round it, and two
 *   rings spreading out.
 *
 * It fades in once the token has walked onto the tile. Under reduced motion
 * it's drawn still.
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../../config/balance';
import { MAP_STYLE, u } from '../../../config/mapStyle';
import { shade } from '../../trails/stepLook';
import styles from './Water.module.css';

const R = MAP_STYLE.water.ride;

export type Ride = 'kayak' | 'wade';

export function WaterRide({
  kind,
  left,
  top,
  size,
  color,
  water,
  z,
}: {
  kind: Ride;
  /** The token's top left and size. */
  left: number;
  top: number;
  size: number;
  /** The hiker's party color. */
  color: string;
  /** The lake's color. */
  water: string;
  z: number;
}) {
  const vars = {
    '--ride-c': color,
    '--ride-dark': shade(color, 0.45),
    '--ride-water': water,
    '--ride-bob': `${u(R.bob)}px`,
    '--ride-rock': `${R.rock}rad`,
    '--ride-bob-s': `${R.bobCycle}s`,
    '--ride-line': `${u(R.waterline)}px`,
    '--ride-ring-s': `${R.ringCycle}s`,
    '--ride-fade': `${R.fade}s`,
    '--ride-walk': `${BALANCE.audio.walkSec}s`,
  } as CSSProperties;
  if (kind === 'kayak') {
    const w = size * 2.1;
    const h = size * 0.62;
    return (
      <span
        className={styles.kayak}
        aria-hidden="true"
        style={{
          ...vars,
          left: left + size / 2 - w / 2,
          top: top + size * 0.62,
          width: w,
          height: h,
          zIndex: z - 1,
        }}
      >
        <svg viewBox="0 0 84 25" width={w} height={h}>
          <g className={styles.wake}>
            {[0, 1, 2].map((i) => (
              <path key={i} d="M4 15 Q-6 12.5 4 10" style={{ animationDelay: `${-i * 0.55}s` }} />
            ))}
          </g>
          <g className={styles.hull}>
            <ellipse cx="44" cy="17" rx="36" ry="6" fill="rgba(10,40,60,.32)" />
            <ellipse
              cx="42"
              cy="12.5"
              rx="38"
              ry="9"
              fill="var(--ride-c)"
              stroke="var(--ride-dark)"
              strokeWidth="2.4"
            />
            <ellipse cx="42" cy="11.5" rx="14" ry="4.6" fill="var(--ride-dark)" />
            <g className={styles.paddle}>
              <line
                x1="12"
                y1="5"
                x2="72"
                y2="19"
                stroke="#C9A26A"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <ellipse
                cx="11"
                cy="4.7"
                rx="5.5"
                ry="2.6"
                fill="#E2B35A"
                transform="rotate(16 11 4.7)"
              />
              <ellipse
                cx="73"
                cy="19.3"
                rx="5.5"
                ry="2.6"
                fill="#E2B35A"
                transform="rotate(16 73 19.3)"
              />
            </g>
          </g>
        </svg>
      </span>
    );
  }
  return (
    <>
      <span
        className={styles.rings}
        aria-hidden="true"
        style={{
          ...vars,
          left: left - size * 0.35,
          top: top + size * 0.6,
          width: size * 1.7,
          height: size * 0.6,
          zIndex: z - 1,
        }}
      >
        <i />
        <i />
      </span>
      <span
        className={styles.waterline}
        aria-hidden="true"
        style={{
          ...vars,
          left: left - size * 0.06,
          top: top + size * 0.66,
          width: size * 1.12,
          height: size * 0.4,
          zIndex: z + 1,
        }}
      />
    </>
  );
}
