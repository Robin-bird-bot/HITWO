/**
 * The wind chip (53-dec-7-fixes-games-and-dodge-weather.md, section 9.2;
 * `game:dodge:windChip`, "WIND {arrow} · CALM"): just outside the box's top
 * edge, under the attacker. While a gust blows it says WIND with an arrow
 * the way the wind pushes; in the lull it goes grey and says CALM; for the
 * moment before the next gust, the new arrow blinks (steady under reduced
 * motion). Scene units.
 */
import { BALANCE } from '../../../config/balance';
import type { WindState } from '../../../minigames/dodge/types';
import styles from './Dodge.module.css';

const W = BALANCE.minigames.dodge.weather.wind;

export function WindChip({
  wind,
  time,
  x,
  bottom,
  reduced,
}: {
  wind: WindState;
  time: number;
  /** The box's middle, and its top edge (the chip sits just above it). */
  x: number;
  bottom: number;
  reduced: boolean;
}) {
  const calm = wind.phase === 'calm';
  // The new arrow blinks before its gust.
  const lit = wind.phase !== 'warn' || reduced || Math.floor(time * W.blinkPerSec * 2) % 2 === 0;
  return (
    <span className={styles.windChip} data-wind={wind.phase} style={{ left: x, top: bottom }}>
      {calm ? (
        'CALM'
      ) : (
        <>
          WIND
          <svg
            className={styles.windArrow}
            viewBox="-3 -3 6 6"
            aria-hidden="true"
            style={{ transform: `rotate(${wind.dir * 45}deg)`, opacity: lit ? 1 : 0.15 }}
          >
            <path d="M-2.4 0H1.2M0 -1.6L2.2 0L0 1.6" />
          </svg>
        </>
      )}
    </span>
  );
}
