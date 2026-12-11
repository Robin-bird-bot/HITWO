/**
 * A pixel flag on its pole (55-medium-fixes-caps-and-the-shop.md, section
 * 18): the 12 × 8 cloth beside a pole one art pixel wide, crisp at any
 * size. It waves like the summit's flag (each column bobs by a pixel), three
 * frames in turn; under reduced motion it holds still.
 *
 * A moving flag (56-custom-black-diamond-and-shop.md, sections 19.5 and 20:
 * Fiery, Tie Dye, Icy, or Party Color in an animated player color) passes
 * `at`, and is drawn on a canvas a frame at a time, each pixel by time. Under
 * reduced motion it's the still cloth.
 */
import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { FLAG_H, FLAG_W } from '../../content/flags';
import { useReducedMotion } from '../app/useReducedMotion';
import { flagWave, WAVE_FPS, WAVE_FRAMES, type Cloth } from './flagLook';
import { MOVING_FLAG_FPS } from './flagMotion';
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
  at,
  px,
  pole = FLAG_H + 9,
  wave = true,
  phase = 0,
  className,
  style,
}: {
  cloth: Cloth;
  /** A moving flag: its cloth at `t` seconds (drawn on a canvas unless motion is reduced). */
  at?: ((t: number) => Cloth) | undefined;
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
  const reduced = useReducedMotion();
  if (at && !reduced) {
    return (
      <MovingFlag
        at={at}
        px={px}
        pole={pole}
        wave={wave}
        phase={phase}
        className={className}
        style={style}
      />
    );
  }
  return (
    <StillFlag
      cloth={cloth}
      px={px}
      pole={pole}
      wave={wave}
      phase={phase}
      className={className}
      style={style}
    />
  );
}

interface FlagProps {
  px: number;
  pole: number;
  wave: boolean;
  phase: number;
  className?: string | undefined;
  style?: CSSProperties | undefined;
}

/** A still design: three SVG frames of its wave, one showing at a time. */
function StillFlag({
  cloth,
  px,
  pole,
  wave,
  phase,
  className,
  style,
}: FlagProps & { cloth: Cloth }) {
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

/** A moving flag's frames a second (its pixels change; the wave keeps its own 7). */
const MOVING_FPS = MOVING_FLAG_FPS;

/** Every moving flag on screen redraws on one shared clock. */
const drawers = new Set<(t: number) => void>();
let raf = 0;
function tick(now: number) {
  for (const draw of drawers) draw(now / 1000);
  raf = drawers.size ? requestAnimationFrame(tick) : 0;
}
function onClock(draw: (t: number) => void): () => void {
  drawers.add(draw);
  if (!raf) raf = requestAnimationFrame(tick);
  return () => {
    drawers.delete(draw);
  };
}

/** A moving flag on a canvas, one art pixel a canvas pixel, scaled up crisp. */
function MovingFlag({
  at,
  px,
  pole,
  wave,
  phase,
  className,
  style,
}: FlagProps & {
  at: (t: number) => Cloth;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = FLAG_W + 1;
  const h = Math.max(pole, FLAG_H) + 2;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    let last = -Infinity;
    return onClock((t) => {
      if (t - last < 1 / MOVING_FPS) return;
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = POLE;
      ctx.fillRect(0, 1, 1, pole);
      const frame = wave ? Math.floor((t + phase) * WAVE_FPS) % WAVE_FRAMES : 0;
      at(t).forEach((row, y) =>
        row.forEach((color, x) => {
          ctx.fillStyle = color;
          ctx.fillRect(x + 1, y + 1 + flagWave(x, frame), 1, 1);
        }),
      );
    });
  }, [at, w, h, pole, wave, phase]);
  return (
    <canvas
      ref={ref}
      className={[styles.flag, styles.canvas, className].filter(Boolean).join(' ')}
      width={w}
      height={h}
      data-moving-flag=""
      aria-hidden="true"
      style={{ width: w * px, height: h * px, ...style }}
    />
  );
}
