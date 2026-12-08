/**
 * A pixel flag on its pole (55-medium-fixes-caps-and-the-shop.md, section
 * 18): the 12 × 8 cloth beside a pole one art pixel wide, crisp at any
 * size. It waves like the summit's flag (each column bobs by a pixel), three
 * frames in turn; under reduced motion it holds still.
 */
import { useMemo, type CSSProperties } from 'react';
import { FLAG_H, FLAG_W } from '../../content/flags';
import { flagWave, WAVE_FPS, WAVE_FRAMES, type Cloth } from './flagLook';
import styles from './PixelFlag.module.css';

/** The pole's color, as at the summit. */
const POLE = '#3a2a1a';

/** One frame of the wave as a path per color (fewer nodes than a rect per pixel). */
function framePaths(cloth: Cloth, frame: number): [string, string][] {
  const byColor = new Map<string, string>();
  cloth.forEach((row, y) =>
    row.forEach((color, x) => {
      const yy = y + flagWave(x, frame);
      byColor.set(color, `${byColor.get(color) ?? ''}M${x + 1} ${yy}h1v1h-1z`);
    }),
  );
  return [...byColor.entries()];
}

export function PixelFlag({
  cloth,
  px,
  pole = FLAG_H + 9,
  wave = true,
  phase = 0,
  className,
  style,
}: {
  cloth: Cloth;
  /** Screen pixels per art pixel. */
  px: number;
  /** The pole's height in art pixels, from the cloth's top. */
  pole?: number;
  /** Waves (else the first frame, still). */
  wave?: boolean;
  /** Where in its wave it starts (seconds), so flags side by side don't wave together. */
  phase?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const w = FLAG_W + 1;
  const h = Math.max(pole, FLAG_H) + 2;
  const cycle = WAVE_FRAMES / WAVE_FPS;
  const frames = wave ? WAVE_FRAMES : 1;
  // The paths only change with the cloth, not on every render of the map.
  const paths = useMemo(
    () => Array.from({ length: frames }, (_, i) => framePaths(cloth, i)),
    [cloth, frames],
  );
  return (
    <svg
      className={[styles.flag, className].filter(Boolean).join(' ')}
      width={w * px}
      height={h * px}
      viewBox={`0 -1 ${w} ${h}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={style}
    >
      <rect x={0} y={0} width={1} height={pole} fill={POLE} />
      {paths.map((framePath, i) => (
        <g
          key={i}
          className={wave ? styles.frame : undefined}
          data-frame={i}
          style={
            wave
              ? ({
                  animationDuration: `${cycle}s`,
                  animationDelay: `${((i * cycle) / WAVE_FRAMES - cycle - phase).toFixed(3)}s`,
                } as CSSProperties)
              : undefined
          }
        >
          {framePath.map(([color, d]) => (
            <path key={color} d={d} fill={color} />
          ))}
        </g>
      ))}
    </svg>
  );
}
