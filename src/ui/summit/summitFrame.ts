/**
 * The summit screen's clock and its frame guard (51-past-hikes-pop-up-shops-
 * and-trail-signs.md, sections 1.4 and 1.5).
 *
 * The first frame's `requestAnimationFrame` timestamp is often a few
 * milliseconds before the `performance.now()` the screen started at, so the
 * clock is clamped at 0. And whatever a frame throws, the screen jumps to its
 * end (the title, the board, the grade and the buttons) instead of freezing.
 */

/** Seconds since the screen opened, plus any skip; never below 0. */
export function summitClock(now: number, start: number, offset: number): number {
  return Math.max(0, (now - start) / 1000 + offset);
}

export interface FrameGuard {
  /** Draws one moment. False once a frame has thrown: ask for no more frames. */
  run(t: number, quiet: boolean): boolean;
  /** Something failed outside a frame (building the scene): straight to the end. */
  crash(error: unknown): void;
  readonly broken: boolean;
}

/**
 * Runs each frame's `apply` (the words) and `draw` (the scene) in a try. On a
 * throw it records the error, stops drawing (the canvas keeps its last
 * frame) and shows the end at once; if even that fails, `onFail` shows the
 * safe board.
 */
export function guardFrames(opts: {
  apply(t: number, quiet: boolean): void;
  draw(t: number): void;
  /** The timeline's end: the buttons show from here. */
  end: number;
  onCrash(error: unknown): void;
  onFail(error: unknown): void;
}): FrameGuard {
  let broken = false;
  const crash = (error: unknown) => {
    if (broken) return;
    broken = true;
    opts.onCrash(error);
    try {
      opts.apply(opts.end + 1, true);
    } catch (again) {
      opts.onFail(again);
    }
  };
  return {
    run(t, quiet) {
      if (broken) return false;
      try {
        opts.apply(t, quiet);
        opts.draw(t);
        return true;
      } catch (error) {
        crash(error);
        return false;
      }
    },
    crash,
    get broken() {
      return broken;
    },
  };
}
