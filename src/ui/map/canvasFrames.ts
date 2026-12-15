/**
 * How often the map's water and weather canvases redraw (68-hike-lag-and-
 * crashes.md, section 3): [30] frames a second, and [15] with Lighter
 * effects on (a phone's default). Both stop while a window, the reveal or a
 * pop-up covers the map, keeping their last frame. Pure, so it's tested
 * without a DOM.
 */
import { MAP_STYLE } from '../../config/mapStyle';

export type MapCanvas = 'water' | 'weather';

/** Frames a second for a map canvas, with Lighter effects on or off. */
export function canvasFps(canvas: MapCanvas, lighter: boolean): number {
  const s = MAP_STYLE[canvas];
  return lighter ? s.lighterFps : s.fps;
}

/**
 * How early a frame may come and still count (a share of the step): the
 * screen's frames jitter, and one a hair early mustn't wait a whole frame
 * more (30 a second would fall to 20 on a 60 Hz screen).
 */
const EARLY = 0.1;

/**
 * A frame cap: `due(now)` is true at most `fps` times a second (the first
 * call always), and remembers that frame as drawn.
 */
export function frameCap(fps: number): { due(now: number): boolean } {
  const step = 1000 / fps;
  let last = -Infinity;
  return {
    due(now) {
      if (now - last < step * (1 - EARLY)) return false;
      last = now;
      return true;
    },
  };
}

/**
 * Whether the weather's loop runs: not while the map is covered (it keeps its
 * last frame), not under reduced motion (it draws once), and not once
 * there's nothing to draw and nothing coming.
 */
export const weatherRuns = (o: { paused: boolean; reduced: boolean; idle: boolean }): boolean =>
  !o.paused && !o.reduced && !o.idle;

/**
 * The weather's steps for the time since its last frame (s): at most
 * `maxGapSec` in all (after a hidden tab or a pause), in steps of at most
 * `maxStepSec`, so a slower frame rate moves the particles as far.
 */
export function weatherSteps(gapSec: number): number[] {
  const W = MAP_STYLE.weather;
  let left = Math.max(0, Math.min(W.maxGapSec, gapSec));
  const out: number[] = [];
  while (left > 1e-9) {
    const dt = Math.min(W.maxStepSec, left);
    out.push(dt);
    left -= dt;
  }
  return out;
}
